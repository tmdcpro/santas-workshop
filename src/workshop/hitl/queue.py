"""HITL Approval Queue and Global Emergency Kill Switch."""

from __future__ import annotations

import json
import time
import uuid
from typing import Any

from workshop.config import ActionClass, TierLevel
from workshop.db.database import Database, utc_now
from workshop.hitl.autonomy import AutonomyGraduationService
from workshop.runtime.runner import ElfRunner, ToolProposal
from workshop.vault.resources import ResourceVaultService


class HITLControlService:
    """Manages pending HITL approvals, execution resumption, feedback capture, and emergency halt."""

    def __init__(
        self,
        db: Database,
        runner: ElfRunner,
        vault: ResourceVaultService,
        autonomy: AutonomyGraduationService,
        virtual_keys: Any | None = None,
        notifier: Any | None = None,
    ) -> None:
        self.db = db
        self.runner = runner
        self.vault = vault
        self.autonomy = autonomy
        self.virtual_keys = virtual_keys
        self.notifier = notifier

    def list_approvals(self, status: str | None = "PENDING") -> list[dict[str, Any]]:
        if status:
            return self.db.fetch_all(
                "SELECT * FROM approval_requests WHERE status = ? ORDER BY created_at ASC",
                (status,),
            )
        return self.db.fetch_all("SELECT * FROM approval_requests ORDER BY created_at DESC")

    def decide(
        self,
        approval_id: str,
        approve: bool,
        notes: str = "",
        net_roi_delta: float = 1.0,
    ) -> dict[str, Any]:
        t0 = time.perf_counter()
        req = self.db.fetch_one("SELECT * FROM approval_requests WHERE approval_id = ?", (approval_id,))
        if not req:
            raise ValueError(f"Unknown approval_id {approval_id}")
        if req["status"] != "PENDING":
            raise ValueError(f"Approval {approval_id} already decided ({req['status']})")

        elf = self.db.fetch_one(
            """
            SELECT e.*, g.lane FROM elves e JOIN genomes g ON e.genome_id = g.genome_id WHERE e.elf_id = ?
            """,
            (req["elf_id"],),
        )
        assert elf is not None
        tier = TierLevel(int(req["tier"]))
        action_class = ActionClass(req["action_class"])
        now = utc_now()

        executed_result = None
        if approve:
            prop = ToolProposal.model_validate_json(req["payload_json"])
            executed_result = self.runner._execute_approved_action(
                elf_id=req["elf_id"],
                lane=elf["lane"],
                prop=prop,
                run_id=req["run_id"] or "",
            )
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    UPDATE approval_requests
                    SET status = 'APPROVED', reviewer_notes = ?, decided_at = ?
                    WHERE approval_id = ?
                    """,
                    (notes, now, approval_id),
                )
                if req["run_id"]:
                    conn.execute(
                        "UPDATE runs SET status = 'COMPLETED', finished_at = ? WHERE run_id = ?",
                        (now, req["run_id"]),
                    )
                conn.execute(
                    "UPDATE elves SET validated_signals = validated_signals + 1, updated_at = ? WHERE elf_id = ?",
                    (now, req["elf_id"]),
                )
            self.autonomy.record_clean_approval(tier, action_class, net_roi_delta=net_roi_delta)
            self.db.log_audit(
                "hitl",
                "APPROVAL_GRANTED",
                "INFO",
                {"approval_id": approval_id, "elf_id": req["elf_id"], "action_class": action_class.value},
            )
        else:
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    UPDATE approval_requests
                    SET status = 'REJECTED', reviewer_notes = ?, decided_at = ?
                    WHERE approval_id = ?
                    """,
                    (notes, now, approval_id),
                )
                if req["run_id"]:
                    conn.execute(
                        "UPDATE runs SET status = 'BLOCKED_POLICY', error_message = ?, finished_at = ? WHERE run_id = ?",
                        (f"HITL rejected: {notes}", now, req["run_id"]),
                    )
                # Write HITL rejection reason into shared Workshop Memory to guide evolution
                conn.execute(
                    """
                    INSERT INTO workshop_memory (memory_id, category, lane, source_elf_id, lesson, metadata_json, created_at)
                    VALUES (?, 'hitl_feedback', ?, ?, ?, ?, ?)
                    """,
                    (
                        f"mem_{uuid.uuid4().hex[:12]}",
                        elf["lane"],
                        req["elf_id"],
                        f"HITL rejected '{req['title']}': {notes or 'did not meet quality bar'}",
                        json.dumps({"approval_id": approval_id}),
                        now,
                    ),
                )
            self.autonomy.record_rejection(tier, action_class)
            self.db.log_audit(
                "hitl",
                "APPROVAL_REJECTED",
                "WARN",
                {"approval_id": approval_id, "elf_id": req["elf_id"], "notes": notes},
            )

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "approval_id": approval_id,
            "status": "APPROVED" if approve else "REJECTED",
            "executed": executed_result,
            "elapsed_ms": elapsed_ms,
        }

    def trigger_emergency_halt(self, reason: str = "hitl_emergency_halt", actor: str = "hitl") -> dict[str, Any]:
        """Global kill switch: halts active runs and revokes all external leases immediately."""
        t0 = time.perf_counter()
        self.db.set_state("emergency_halt", "true")
        now = utc_now()
        with self.db.transaction() as conn:
            cur = conn.execute(
                """
                UPDATE runs
                SET status = 'KILLED', error_message = ?, finished_at = ?
                WHERE status IN ('RUNNING', 'PENDING_HITL')
                """,
                (f"Killed by {actor}: {reason}", now),
            )
            killed_runs = cur.rowcount
            conn.execute(
                """
                UPDATE approval_requests
                SET status = 'EXPIRED', reviewer_notes = ?, decided_at = ?
                WHERE status = 'PENDING'
                """,
                (f"Expired by emergency_halt: {reason}", now),
            )

        revoked_leases = self.vault.revoke_all_external(reason=f"emergency_halt:{reason}", revoked_by=actor)
        revoked_pod_keys = (
            self.virtual_keys.revoke_all_active(reason=f"emergency_halt:{reason}", revoked_by=actor)
            if self.virtual_keys is not None
            else 0
        )
        self.db.log_audit(
            actor_id=actor,
            event_type="EMERGENCY_HALT_TRIGGERED",
            severity="CRITICAL",
            details={
                "reason": reason,
                "killed_runs": killed_runs,
                "revoked_external_leases": revoked_leases,
                "revoked_pod_keys": revoked_pod_keys,
            },
        )
        if self.notifier is not None:
            self.notifier.notify(
                "EMERGENCY_HALT",
                f"Global Emergency Halt triggered by {actor}",
                {
                    "reason": reason,
                    "killed_runs": killed_runs,
                    "revoked_external_leases": revoked_leases,
                    "revoked_pod_keys": revoked_pod_keys,
                },
            )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "halted": True,
            "killed_runs": killed_runs,
            "revoked_external_leases": revoked_leases,
            "revoked_pod_keys": revoked_pod_keys,
            "elapsed_ms": elapsed_ms,
        }

    def resume_operations(self, actor: str = "hitl") -> dict[str, Any]:
        self.db.set_state("emergency_halt", "false")
        self.db.log_audit(actor_id=actor, event_type="EMERGENCY_HALT_CLEARED", severity="INFO")
        return {"halted": False}
