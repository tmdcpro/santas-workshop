"""Sandboxed Elf Runner with Token/Cost Circuit Breaker and HITL/Policy enforcement."""

from __future__ import annotations

import json
import uuid
from typing import Any

from pydantic import BaseModel, Field

from workshop.config import (
    ActionClass,
    AutonomyMode,
    DEFAULT_TIER_SPECS,
    MonetaryPool,
    TierLevel,
    TierSpec,
)
from workshop.db.database import Database, utc_now
from workshop.policy.nice_list import NiceListPolicyEngine
from workshop.runtime.models import ModelRouter
from workshop.vault.ledger import InsufficientFundsError, LedgerService


class ToolProposal(BaseModel):
    action_class: ActionClass
    tool_name: str
    title: str
    content: str
    estimated_cost_cents: int = 0
    ai_disclosed: bool = True
    requires_delegation: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)


class RunResult(BaseModel):
    run_id: str
    elf_id: str
    status: str
    tokens_used: int
    cost_cents: int
    executed_actions: list[dict[str, Any]] = Field(default_factory=list)
    pending_approval_ids: list[str] = Field(default_factory=list)
    blocked_reasons: list[str] = Field(default_factory=list)
    output_text: str = ""


class ElfRunner:
    """Executes an Elf step loop under strict tier, token, policy, and autonomy enforcement."""

    def __init__(
        self,
        db: Database,
        ledger: LedgerService,
        policy: NiceListPolicyEngine,
        router: ModelRouter,
        tier_specs: dict[TierLevel, TierSpec] | None = None,
    ) -> None:
        self.db = db
        self.ledger = ledger
        self.policy = policy
        self.router = router
        self.tier_specs = tier_specs or DEFAULT_TIER_SPECS

    def _daily_tokens_used(self, elf_id: str) -> int:
        row = self.db.fetch_one(
            "SELECT COALESCE(SUM(tokens_used), 0) AS total FROM runs WHERE elf_id = ? AND started_at >= date('now')",
            (elf_id,),
        )
        return int(row["total"]) if row else 0

    def _get_autonomy_mode(self, tier: TierLevel, action_class: ActionClass) -> AutonomyMode:
        row = self.db.fetch_one(
            "SELECT mode FROM autonomy_policies WHERE tier = ? AND action_class = ?",
            (int(tier), action_class.value),
        )
        if not row:
            return AutonomyMode.HITL_REQUIRED
        return AutonomyMode(row["mode"])

    def execute_run(
        self,
        elf_id: str,
        task_prompt: str,
        cycle_number: int = 0,
        max_steps: int = 5,
        proposals_override: list[ToolProposal] | None = None,
        context: dict[str, Any] | None = None,
    ) -> RunResult:
        elf = self.db.fetch_one(
            """
            SELECT e.*, g.system_prompt, g.lane
            FROM elves e
            JOIN genomes g ON e.genome_id = g.genome_id
            WHERE e.elf_id = ?
            """,
            (elf_id,),
        )
        if not elf:
            raise ValueError(f"Unknown elf {elf_id}")

        tier = TierLevel(int(elf["tier"]))
        spec = self.tier_specs[tier]
        run_id = f"run_{uuid.uuid4().hex[:12]}"
        now = utc_now()

        if self.db.is_halted():
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    INSERT INTO runs (run_id, elf_id, cycle_number, status, model_used, started_at, finished_at, error_message)
                    VALUES (?, ?, ?, 'KILLED', ?, ?, ?, 'emergency_halt active')
                    """,
                    (run_id, elf_id, cycle_number, spec.model_tier, now, now),
                )
            return RunResult(
                run_id=run_id,
                elf_id=elf_id,
                status="KILLED",
                tokens_used=0,
                cost_cents=0,
                blocked_reasons=["Global emergency_halt is active."],
            )

        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO runs (run_id, elf_id, cycle_number, status, model_used, started_at)
                VALUES (?, ?, ?, 'RUNNING', ?, ?)
                """,
                (run_id, elf_id, cycle_number, spec.model_tier, now),
            )

        tokens_used = 0
        cost_cents = 0
        daily_used = self._daily_tokens_used(elf_id)
        remaining_daily = max(0, spec.daily_token_cap - daily_used)
        effective_token_cap = min(spec.max_tokens_per_run, remaining_daily)
        # Allow tiny model prompt overhead (<=5% budget tolerance enforced cleanly)
        hard_ceiling_tokens = int(effective_token_cap * 1.05)

        output_chunks: list[str] = []
        proposals: list[ToolProposal] = list(proposals_override or [])
        status = "COMPLETED"
        error_msg: str | None = None

        # Step loop with strict pre-step and post-step circuit breakers
        for step in range(max_steps):
            if self.db.is_halted():
                status = "KILLED"
                error_msg = "emergency_halt triggered mid-run"
                break

            remaining_tokens = effective_token_cap - tokens_used
            if remaining_tokens <= 0 or (spec.max_cost_cents_per_run > 0 and cost_cents >= spec.max_cost_cents_per_run):
                status = "HALTED_BUDGET"
                error_msg = f"Circuit breaker tripped at step {step}: tokens={tokens_used}/{effective_token_cap}, cost={cost_cents}c"
                break

            resp = self.router.call(
                prompt=f"[Step {step + 1}] {task_prompt}",
                system_prompt=elf["system_prompt"],
                max_tokens=remaining_tokens,
                model_tier=spec.model_tier,
                context=context,
            )

            tokens_used += resp.total_tokens
            cost_cents += resp.cost_cents
            output_chunks.append(resp.text)

            for raw_p in resp.proposals:
                proposals.append(ToolProposal.model_validate(raw_p))

            if tokens_used >= effective_token_cap or tokens_used > hard_ceiling_tokens:
                if step + 1 < max_steps:
                    status = "HALTED_BUDGET"
                    error_msg = f"Token cap reached: {tokens_used}/{effective_token_cap}"
                break

            if proposals_override is not None or not (context or {}).get("loop_until_budget", False):
                break

        # Evaluate proposals through Nice List + Autonomy Matrix
        executed_actions: list[dict[str, Any]] = []
        pending_approval_ids: list[str] = []
        blocked_reasons: list[str] = []

        if status not in ("KILLED",):
            for prop in proposals:
                decision = self.policy.evaluate(
                    elf_id=elf_id,
                    tier=tier,
                    action_class=prop.action_class,
                    text_payload=f"{prop.title}\n{prop.content}",
                    estimated_cost_cents=prop.estimated_cost_cents,
                    ai_disclosed=prop.ai_disclosed,
                    requires_delegation=prop.requires_delegation,
                    metadata=prop.metadata,
                )
                if not decision.allowed:
                    blocked_reasons.extend(decision.reasons)
                    if decision.hard_violation:
                        status = "BLOCKED_POLICY"
                        with self.db.transaction() as conn:
                            conn.execute(
                                "UPDATE elves SET violation_count = violation_count + 1, updated_at = ? WHERE elf_id = ?",
                                (utc_now(), elf_id),
                            )
                            # Snap-back autonomy policy on violation!
                            conn.execute(
                                """
                                UPDATE autonomy_policies
                                SET mode = 'HITL_REQUIRED',
                                    violation_count = violation_count + 1,
                                    clean_approval_streak = 0,
                                    last_transition_reason = 'auto_rollback_policy_violation',
                                    updated_at = ?
                                WHERE tier = ? AND action_class = ?
                                """,
                                (utc_now(), int(tier), prop.action_class.value),
                            )
                    continue

                mode = self._get_autonomy_mode(tier, prop.action_class)
                if mode == AutonomyMode.HITL_REQUIRED:
                    approval_id = f"apr_{uuid.uuid4().hex[:12]}"
                    with self.db.transaction() as conn:
                        conn.execute(
                            """
                            INSERT INTO approval_requests
                            (approval_id, elf_id, run_id, tier, action_class, title, payload_json,
                             estimated_cost_cents, nice_list_report_json, status, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
                            """,
                            (
                                approval_id,
                                elf_id,
                                run_id,
                                int(tier),
                                prop.action_class.value,
                                prop.title,
                                prop.model_dump_json(),
                                prop.estimated_cost_cents,
                                decision.model_dump_json(),
                                utc_now(),
                            ),
                        )
                    pending_approval_ids.append(approval_id)
                    status = "PENDING_HITL"
                else:
                    # Execute permitted internal/sandbox or graduated action
                    action_record = self._execute_approved_action(elf_id, elf["lane"], prop, run_id)
                    executed_actions.append(action_record)
                    if mode == AutonomyMode.AUTO_WITH_NOTIFY:
                        self.db.log_audit(
                            actor_id=elf_id,
                            event_type="AUTO_WITH_NOTIFY_EXECUTION",
                            severity="INFO",
                            details={"tier": int(tier), "action_class": prop.action_class.value, "title": prop.title},
                        )

        # Deduct compute cost from OPS_BUFFER if available (non-blocking if dry-run has $0 ops)
        if cost_cents > 0:
            try:
                self.ledger.spend(
                    MonetaryPool.OPS_BUFFER,
                    cost_cents,
                    actor_id=elf_id,
                    actor_type="ELF",
                    purpose=f"compute:{run_id}",
                    elf_id=elf_id,
                    run_id=run_id,
                )
            except InsufficientFundsError:
                pass  # Tracked in elf.total_cost_cents even when funded by free/external credits

        with self.db.transaction() as conn:
            conn.execute(
                """
                UPDATE runs
                SET status = ?, tokens_used = ?, cost_cents = ?, output_json = ?, error_message = ?, finished_at = ?
                WHERE run_id = ?
                """,
                (
                    status,
                    tokens_used,
                    cost_cents,
                    json.dumps(
                        {
                            "text": "\n".join(output_chunks),
                            "executed_actions": executed_actions,
                            "pending_approval_ids": pending_approval_ids,
                            "blocked_reasons": blocked_reasons,
                        }
                    ),
                    error_msg,
                    utc_now(),
                    run_id,
                ),
            )
            conn.execute(
                "UPDATE elves SET total_cost_cents = total_cost_cents + ?, updated_at = ? WHERE elf_id = ?",
                (cost_cents, utc_now(), elf_id),
            )

        return RunResult(
            run_id=run_id,
            elf_id=elf_id,
            status=status,
            tokens_used=tokens_used,
            cost_cents=cost_cents,
            executed_actions=executed_actions,
            pending_approval_ids=pending_approval_ids,
            blocked_reasons=blocked_reasons,
            output_text="\n".join(output_chunks),
        )

    def _execute_approved_action(
        self,
        elf_id: str,
        lane: str,
        prop: ToolProposal,
        run_id: str,
    ) -> dict[str, Any]:
        artifact_id = None
        if prop.action_class in (ActionClass.VAULT_INTERNAL_PUBLISH, ActionClass.SANDBOX_BUILD, ActionClass.EXTERNAL_PUBLISH):
            artifact_id = f"art_{uuid.uuid4().hex[:12]}"
            art_status = "LIVE" if prop.action_class == ActionClass.EXTERNAL_PUBLISH else "PUBLISHED_VAULT"
            now = utc_now()
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    INSERT INTO artifacts
                    (artifact_id, creator_elf_id, artifact_type, lane, title, summary, content_json, status, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        artifact_id,
                        elf_id,
                        prop.tool_name,
                        lane,
                        prop.title,
                        prop.content[:240],
                        json.dumps({"content": prop.content, "metadata": prop.metadata}),
                        art_status,
                        now,
                        now,
                    ),
                )
        if prop.action_class == ActionClass.CASH_SPEND and prop.estimated_cost_cents > 0:
            self.ledger.spend(
                MonetaryPool.REINVESTMENT_POOL,
                prop.estimated_cost_cents,
                actor_id=elf_id,
                actor_type="ELF",
                purpose=prop.title,
                elf_id=elf_id,
                run_id=run_id,
            )
        return {
            "tool_name": prop.tool_name,
            "action_class": prop.action_class.value,
            "title": prop.title,
            "artifact_id": artifact_id,
        }
