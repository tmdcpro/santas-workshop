"""OpenClaw-inspired SOUL.md Pod identity loader and Pi-minimal prompt composer."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


def estimate_token_count(text: str) -> int:
    """Fast conservative token estimate (~3.8 chars/token) for prompt-budget enforcement."""
    if not text:
        return 0
    return max(1, int(round(len(text) / 3.8)))


def parse_frontmatter(raw_text: str) -> tuple[dict[str, Any], str]:
    """Parse lightweight YAML-style frontmatter delimited by --- without extra dependencies."""
    stripped = raw_text.lstrip()
    if not stripped.startswith("---"):
        return {}, raw_text.strip()

    match = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", stripped, flags=re.DOTALL)
    if not match:
        return {}, raw_text.strip()

    meta_block, body = match.group(1), match.group(2).strip()
    meta: dict[str, Any] = {}
    for line in meta_block.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, val = line.split(":", 1)
        key = key.strip()
        val = val.strip()
        if val.startswith("[") and val.endswith("]"):
            inner = val[1:-1].strip()
            meta[key] = [item.strip().strip("'\"") for item in inner.split(",") if item.strip()] if inner else []
        elif val.lower() in ("true", "false"):
            meta[key] = val.lower() == "true"
        elif re.fullmatch(r"-?\d+", val):
            meta[key] = int(val)
        else:
            meta[key] = val.strip("'\"")
    return meta, body


class SoulDocument(BaseModel):
    pod_id: str
    name: str
    min_tier: int = Field(ge=0, le=3)
    max_tier: int = Field(ge=0, le=3)
    lane: str
    allowed_tools: list[str] = Field(default_factory=list)
    nice_list_oath: bool = True
    body: str
    source_path: str
    estimated_tokens: int


class SoulRegistry:
    """Loads, validates, and composes minimal Pod SOUL.md charters with progressive skill indexes."""

    MAX_SOUL_TOKENS = 1_000  # Pi minimal-harness system prompt budget

    def __init__(self, pods_dir: str | Path) -> None:
        self.pods_dir = Path(pods_dir)

    def load_all(self) -> dict[str, SoulDocument]:
        souls: dict[str, SoulDocument] = {}
        if not self.pods_dir.exists():
            return souls
        for soul_file in sorted(self.pods_dir.glob("*/SOUL.md")):
            doc = self.load_file(soul_file)
            souls[doc.pod_id] = doc
        return souls

    def load_file(self, path: Path) -> SoulDocument:
        raw = path.read_text(encoding="utf-8")
        meta, body = parse_frontmatter(raw)
        pod_id = str(meta.get("pod_id") or path.parent.name)
        tokens = estimate_token_count(body)
        if not meta.get("nice_list_oath", False):
            raise ValueError(f"SOUL charter {path} is missing required nice_list_oath: true")
        if tokens > self.MAX_SOUL_TOKENS:
            raise ValueError(f"SOUL charter {path} exceeds Pi minimal budget ({tokens} > {self.MAX_SOUL_TOKENS} tokens)")

        return SoulDocument(
            pod_id=pod_id,
            name=str(meta.get("name") or pod_id),
            min_tier=int(meta.get("min_tier", 0)),
            max_tier=int(meta.get("max_tier", 3)),
            lane=str(meta.get("lane") or "general"),
            allowed_tools=list(meta.get("allowed_tools") or ["read"]),
            nice_list_oath=bool(meta.get("nice_list_oath", False)),
            body=body,
            source_path=str(path),
            estimated_tokens=tokens,
        )

    def get(self, pod_id: str) -> SoulDocument:
        souls = self.load_all()
        if pod_id not in souls:
            raise KeyError(f"Unknown pod_id '{pod_id}'")
        return souls[pod_id]

    def compose_system_prompt(
        self,
        pod_id: str,
        skill_index: list[dict[str, Any]] | None = None,
    ) -> str:
        """Compose a cache-friendly minimal system prompt (SOUL + progressive-disclosure skill index only)."""
        soul = self.get(pod_id)
        parts = [soul.body]
        if skill_index:
            lines = ["", "## Available Skills (load on demand via `load_skill`)"]
            for s in skill_index:
                lines.append(f"- `{s['name']}` (v{s.get('version', 1)}): {s['description']}")
            parts.append("\n".join(lines))
        return "\n".join(parts)
