"""Per-tier, per-action-class Autonomy Graduation Engine with automatic violation rollback."""

from __future__ import annotations

from typing import Any

from workshop.config import ActionClass, AutonomyMode, GraduationRule, TierLevel
from workshop.db.database import Database, utc_now


class LockboxAutonomyError(PermissionError):
    """Raised if anything attempts to remove HITL oversight on LOCKBOX_WITHDRAW."""


class AutonomyGraduationService:
    """Tracks clean streaks, gates autonomy promotions, and snaps back on violations."""

    def __init__(self, db: Database, rule: GraduationRule | None = None) -> None:
        self.db = db
        self.rule = rule or GraduationRule()

    def get_policy(self, tier: TierLevel, action_class: ActionClass) -> dict[str, Any]:
        row = self.db.fetch_one(
            "SELECT * FROM autonomy_policies WHERE tier = ? AND action_class = ?",
            (int(tier), action_class.value),
        )
        if not row:
            now = utc_now()
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    INSERT INTO autonomy_policies
                    (tier, action_class, mode, clean_approval_streak, violation_count, cumulative_net_roi, last_transition_reason, updated_at)
                    VALUES (?, ?, 'HITL_REQUIRED', 0, 0, 0.0, 'auto_created', ?)
                    """,
                    (int(tier), action_class.value, now),
                )
            row = self.db.fetch_one(
                "SELECT * FROM autonomy_policies WHERE tier = ? AND action_class = ?",
                (int(tier), action_class.value),
            )
        assert row is not None
        return row

    def record_clean_approval(
        self,
        tier: TierLevel,
        action_class: ActionClass,
        net_roi_delta: float = 0.0,
    ) -> dict[str, Any]:
        self.get_policy(tier, action_class)
        with self.db.transaction() as conn:
            conn.execute(
                """
                UPDATE autonomy_policies
                SET clean_approval_streak = clean_approval_streak + 1,
                    cumulative_net_roi = cumulative_net_roi + ?,
                    updated_at = ?
                WHERE tier = ? AND action_class = ?
                """,
                (net_roi_delta, utc_now(), int(tier), action_class.value),
            )
        return self.get_policy(tier, action_class)

    def record_rejection(self, tier: TierLevel, action_class: ActionClass) -> dict[str, Any]:
        self.get_policy(tier, action_class)
        with self.db.transaction() as conn:
            conn.execute(
                """
                UPDATE autonomy_policies
                SET clean_approval_streak = 0,
                    last_transition_reason = 'hitl_rejection_reset_streak',
                    updated_at = ?
                WHERE tier = ? AND action_class = ?
                """,
                (utc_now(), int(tier), action_class.value),
            )
        return self.get_policy(tier, action_class)

    def trigger_violation_rollback(
        self,
        tier: TierLevel,
        action_class: ActionClass,
        reason: str = "policy_violation",
    ) -> dict[str, Any]:
        self.get_policy(tier, action_class)
        with self.db.transaction() as conn:
            conn.execute(
                """
                UPDATE autonomy_policies
                SET mode = 'HITL_REQUIRED',
                    clean_approval_streak = 0,
                    violation_count = violation_count + 1,
                    last_transition_reason = ?,
                    updated_at = ?
                WHERE tier = ? AND action_class = ?
                """,
                (f"auto_rollback:{reason}", utc_now(), int(tier), action_class.value),
            )
        self.db.log_audit(
            actor_id="autonomy_engine",
            event_type="AUTONOMY_AUTO_ROLLBACK",
            severity="WARN",
            details={"tier": int(tier), "action_class": action_class.value, "reason": reason},
        )
        return self.get_policy(tier, action_class)

    def check_eligibility(self, tier: TierLevel, action_class: ActionClass) -> dict[str, Any]:
        policy = self.get_policy(tier, action_class)
        reasons: list[str] = []

        if action_class == ActionClass.LOCKBOX_WITHDRAW:
            reasons.append("LOCKBOX_WITHDRAW is permanently restricted to HITL_REQUIRED.")
            return {
                "tier": int(tier),
                "action_class": action_class.value,
                "current_mode": policy["mode"],
                "eligible": False,
                "blocking_reasons": reasons,
                "clean_approval_streak": int(policy["clean_approval_streak"]),
                "violation_count": int(policy["violation_count"]),
                "cumulative_net_roi": float(policy["cumulative_net_roi"]),
            }

        if int(policy["clean_approval_streak"]) < self.rule.min_clean_approvals:
            reasons.append(
                f"Clean approval streak {policy['clean_approval_streak']} < required {self.rule.min_clean_approvals}"
            )
        if int(policy["violation_count"]) > self.rule.max_violations:
            reasons.append(
                f"Violation count {policy['violation_count']} > allowed {self.rule.max_violations}"
            )
        if float(policy["cumulative_net_roi"]) <= self.rule.min_net_roi:
            reasons.append(
                f"Cumulative net ROI {policy['cumulative_net_roi']:.2f} must be > {self.rule.min_net_roi:.2f}"
            )

        return {
            "tier": int(tier),
            "action_class": action_class.value,
            "current_mode": policy["mode"],
            "eligible": len(reasons) == 0,
            "blocking_reasons": reasons,
            "clean_approval_streak": int(policy["clean_approval_streak"]),
            "violation_count": int(policy["violation_count"]),
            "cumulative_net_roi": float(policy["cumulative_net_roi"]),
        }

    def promote_autonomy(
        self,
        tier: TierLevel,
        action_class: ActionClass,
        target_mode: AutonomyMode = AutonomyMode.AUTO_WITH_NOTIFY,
        actor: str = "hitl",
    ) -> dict[str, Any]:
        if action_class == ActionClass.LOCKBOX_WITHDRAW and target_mode != AutonomyMode.HITL_REQUIRED:
            raise LockboxAutonomyError("LOCKBOX_WITHDRAW can never leave HITL_REQUIRED mode.")

        if target_mode != AutonomyMode.HITL_REQUIRED:
            elig = self.check_eligibility(tier, action_class)
            if not elig["eligible"]:
                raise PermissionError(
                    f"Cannot promote ({int(tier)}, {action_class.value}) to {target_mode.value}: {elig['blocking_reasons']}"
                )

        with self.db.transaction() as conn:
            conn.execute(
                """
                UPDATE autonomy_policies
                SET mode = ?, last_transition_reason = ?, updated_at = ?
                WHERE tier = ? AND action_class = ?
                """,
                (target_mode.value, f"promoted_by_{actor}", utc_now(), int(tier), action_class.value),
            )
        self.db.log_audit(
            actor_id=actor,
            event_type="AUTONOMY_MODE_CHANGED",
            severity="INFO",
            details={"tier": int(tier), "action_class": action_class.value, "target_mode": target_mode.value},
        )
        return self.get_policy(tier, action_class)

    def readiness_scorecard(self) -> list[dict[str, Any]]:
        rows = self.db.fetch_all("SELECT * FROM autonomy_policies ORDER BY tier ASC, action_class ASC")
        cards = []
        for r in rows:
            tier = TierLevel(int(r["tier"]))
            ac = ActionClass(r["action_class"])
            cards.append(self.check_eligibility(tier, ac))
        return cards
