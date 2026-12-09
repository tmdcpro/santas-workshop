"""Pi-inspired 4-tool isolated sandbox (read/write/edit/bash) and headless `pi --mode rpc` worker adapter."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable

from pydantic import BaseModel, Field

from workshop.config import ActionClass, TierLevel
from workshop.policy.nice_list import NiceListPolicyEngine
from workshop.runtime.models import BaseModelAdapter, MockModelAdapter


class SandboxSecurityError(PermissionError):
    """Raised on path traversal, disallowed tier tool usage, or blocked shell commands."""


BLOCKED_BASH_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\brm\s+-rf\s+/(?:\s|$)"),
    re.compile(r"\bsudo\b"),
    re.compile(r"\bchmod\s+777\s+/"),
    re.compile(r"\b(curl|wget)\b.+\|\s*(sh|bash)\b"),
    re.compile(r"/etc/(passwd|shadow)"),
    re.compile(r"/opt/antigravity/tokens"),
]


class MinimalPiSandbox:
    """Implements Pi's minimal 4-tool substrate (read, write, edit, bash) confined strictly to a workspace root.

    - Tier 0 (Apprentice): `read` ONLY.
    - Tier 1-3 (Tinkerer+): `read`, `write`, `edit`, and timeout-bounded `bash`.
    """

    def __init__(self, workspace_root: str | Path, tier: TierLevel) -> None:
        self.root = Path(workspace_root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        self.tier = TierLevel(tier)

    def _safe_path(self, rel_or_abs: str) -> Path:
        raw = Path(rel_or_abs)
        candidate = (raw if raw.is_absolute() else (self.root / raw)).resolve()
        try:
            candidate.relative_to(self.root)
        except ValueError as exc:
            raise SandboxSecurityError(f"Path traversal blocked: '{rel_or_abs}' escapes sandbox root {self.root}") from exc
        return candidate

    def _require_write_tier(self, tool_name: str) -> None:
        if self.tier == TierLevel.APPRENTICE:
            raise SandboxSecurityError(
                f"Tier 0 (Apprentice) is read-only and cannot invoke '{tool_name}'."
            )

    def read(self, path: str, max_bytes: int = 32_768) -> str:
        target = self._safe_path(path)
        if not target.exists() or not target.is_file():
            raise FileNotFoundError(f"Sandbox file not found: {path}")
        return target.read_text(encoding="utf-8")[:max_bytes]

    def write(self, path: str, content: str) -> str:
        self._require_write_tier("write")
        target = self._safe_path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        return f"wrote {len(content)} bytes to {target.relative_to(self.root)}"

    def edit(self, path: str, old_text: str, new_text: str) -> str:
        self._require_write_tier("edit")
        target = self._safe_path(path)
        if not target.exists():
            raise FileNotFoundError(f"Sandbox file not found: {path}")
        current = target.read_text(encoding="utf-8")
        if old_text not in current:
            raise ValueError(f"Target snippet not found in {path}")
        updated = current.replace(old_text, new_text, 1)
        target.write_text(updated, encoding="utf-8")
        return f"edited {target.relative_to(self.root)}"

    def bash(self, command: str, timeout_seconds: int = 15) -> dict[str, Any]:
        self._require_write_tier("bash")
        for pat in BLOCKED_BASH_PATTERNS:
            if pat.search(command):
                raise SandboxSecurityError(f"Blocked unsafe shell command in sandbox: {command[:80]}")

        proc = subprocess.run(
            ["bash", "-lc", command],
            cwd=str(self.root),
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )
        return {
            "returncode": proc.returncode,
            "stdout": proc.stdout[:8_000],
            "stderr": proc.stderr[:4_000],
        }


class PiWorkerResult(BaseModel):
    backend: str  # "pi_rpc" | "python_minimal_fallback"
    status: str   # "COMPLETED" | "BLOCKED_POLICY" | "TIMEOUT" | "ERROR"
    output_text: str
    tokens_used: int = 0
    tool_events: list[dict[str, Any]] = Field(default_factory=list)
    error: str | None = None


class PiRpcWorkerAdapter:
    """Optional headless Pi (`pi --mode rpc`) coding worker with automatic fallback to Python minimal harness."""

    def __init__(
        self,
        policy: NiceListPolicyEngine,
        fallback_model: BaseModelAdapter | None = None,
        pi_binary: str | None = None,
        rpc_invoker: Callable[[list[str], str, Path, int], subprocess.CompletedProcess[str]] | None = None,
    ) -> None:
        self.policy = policy
        self.fallback_model = fallback_model or MockModelAdapter()
        self._pi_binary_override = pi_binary
        self.rpc_invoker = rpc_invoker or self._default_rpc_invoke

    def detect_pi_binary(self) -> str | None:
        if self._pi_binary_override is not None:
            return self._pi_binary_override or None
        return shutil.which("pi")

    def _default_rpc_invoke(
        self,
        cmd: list[str],
        stdin_payload: str,
        cwd: Path,
        timeout_seconds: int,
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            cmd,
            input=stdin_payload,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )

    def run_task(
        self,
        elf_id: str,
        tier: TierLevel,
        workspace_root: str | Path,
        system_prompt: str,
        task_prompt: str,
        timeout_seconds: int = 60,
    ) -> PiWorkerResult:
        # Enforce Tier & Nice List before spawning any worker
        action = ActionClass.RESEARCH_READ if tier == TierLevel.APPRENTICE else ActionClass.SANDBOX_BUILD
        dec = self.policy.evaluate(
            elf_id=elf_id,
            tier=tier,
            action_class=action,
            text_payload=f"{system_prompt}\n{task_prompt}",
            estimated_cost_cents=0,
            ai_disclosed=True,
        )
        if not dec.allowed:
            return PiWorkerResult(
                backend="policy_gate",
                status="BLOCKED_POLICY",
                output_text="",
                error="; ".join(dec.reasons),
            )

        ws_dir = Path(workspace_root).resolve()
        ws_dir.mkdir(parents=True, exist_ok=True)
        pi_bin = self.detect_pi_binary()

        # Tier 0 never spawns a full coding CLI — stays strictly inside read-only sandbox / fallback
        if pi_bin and tier >= TierLevel.TINKERER:
            cmd = [pi_bin, "--mode", "rpc", "--no-session"]
            rpc_req = json.dumps({"type": "prompt", "message": f"{system_prompt}\n\nTask:\n{task_prompt}"}) + "\n"
            try:
                proc = self.rpc_invoker(cmd, rpc_req, ws_dir, timeout_seconds)
            except subprocess.TimeoutExpired:
                return PiWorkerResult(
                    backend="pi_rpc",
                    status="TIMEOUT",
                    output_text="",
                    error=f"Pi RPC worker exceeded {timeout_seconds}s timeout",
                )
            except Exception as exc:
                return PiWorkerResult(
                    backend="pi_rpc",
                    status="ERROR",
                    output_text="",
                    error=str(exc),
                )

            if proc.returncode != 0:
                return PiWorkerResult(
                    backend="pi_rpc",
                    status="ERROR",
                    output_text=proc.stdout[:2_000],
                    error=proc.stderr.strip() or f"pi exited with code {proc.returncode}",
                )

            texts: list[str] = []
            tool_events: list[dict[str, Any]] = []
            tokens = 0
            for line in proc.stdout.splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    evt = json.loads(line)
                except json.JSONDecodeError:
                    texts.append(line)
                    continue
                etype = evt.get("type", "")
                if etype in ("message_end", "response", "assistant_message", "text"):
                    if isinstance(evt.get("text"), str):
                        texts.append(evt["text"])
                    elif isinstance(evt.get("message"), dict) and isinstance(evt["message"].get("content"), str):
                        texts.append(evt["message"]["content"])
                    tokens += int(evt.get("usage", {}).get("total_tokens", 0))
                elif etype in ("tool_execution_start", "tool_execution_end", "tool_call"):
                    tool_events.append(evt)

            return PiWorkerResult(
                backend="pi_rpc",
                status="COMPLETED",
                output_text="\n".join(texts).strip() or proc.stdout.strip(),
                tokens_used=tokens,
                tool_events=tool_events,
            )

        # Graceful fallback to Python minimal harness + Free-LLM Router
        resp = self.fallback_model.generate(
            prompt=task_prompt,
            system_prompt=system_prompt,
            max_tokens=1_024,
            model_tier="free_flash" if tier == TierLevel.APPRENTICE else "standard",
        )
        return PiWorkerResult(
            backend="python_minimal_fallback",
            status="COMPLETED",
            output_text=resp.text,
            tokens_used=resp.total_tokens,
        )

    def status(self) -> dict[str, Any]:
        pi_bin = self.detect_pi_binary()
        return {
            "pi_rpc_available": bool(pi_bin),
            "pi_binary_path": pi_bin,
            "active_mode": "pi_rpc" if pi_bin else "python_minimal_fallback",
            "tools_tier0": ["read"],
            "tools_tier1_plus": ["read", "write", "edit", "bash"],
        }
