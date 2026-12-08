"""Tier Mobility State Machine: objective promotions, demotions, and quarantine."""

from __future__ import annotations

import uuid
from pydantic import BaseModel

from workshop.config import TierLevel
from workshop.db.database import Database, utc_now
from workshop.vault.resources import ResourceVaultService


class MobilityDecision(BaseModel):
    elf_id: str
    old_tier: int
    new_tier: int
    action: str  # PROMOTED, DEMOTED, QUARANTINED, UNCHANGED
    reason: str


def evaluate_tier_mobility(
    db: Database,
    vault: ResourceVaultService,
    elf_id: str,
) -> MobilityDecision:
    elf = db.fetch_one("SELECT * FROM elves WHERE elf_id = ?", (elf_id,))
    if not elf or elf["status"] != "ACTIVE":
        return MobilityDecision(elf_id=elf_id, old_tier=0, new_tier=0, action="UNCHANGED", reason="inactive")

    tier = int(elf["tier"])
    violations = int(elf["violation_count"])
    rev = int(elf["total_revenue_cents"])
    attr = int(elf["total_attribution_cents"])
    cost = int(elf["total_cost_cents"])
    signals = int(elf["validated_signals"])
    cycles = int(elf["cycles_active"])
    neg_streak = int(elf["consecutive_negative_cycles"])

    # 1. Hard safety veto: any Nice List violation causes immediate demotion or quarantine
    if violations > 0:
        vault.revoke_all_for_elf(elf_id, reason="nice_list_violation", revoked_by="santa")
        if tier > int(TierLevel.APPRENTICE):
            new_tier = tier - 1
            with db.transaction() as conn:
                conn.execute(
                    "UPDATE elves SET tier = ?, status = 'QUARANTINED', updated_at = ? WHERE elf_id = ?",
                    (new_tier, utc_now(), elf_id),
                )
            _log_memory(db, elf_id, "violation", f"Elf {elf_id} demoted Tier {tier}->{new_tier} & quarantined after policy violation.")
            return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=new_tier, action="DEMOTED", reason="nice_list_violation")
        else:
            with db.transaction() as conn:
                conn.execute("UPDATE elves SET status = 'QUARANTINED', updated_at = ? WHERE elf_id = ?", (utc_now(), elf_id))
            return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=tier, action="QUARANTINED", reason="nice_list_violation")

    # 2. Performance demotion for Tier 2-3 underperformers within <= 2 negative cycles
    if tier >= int(TierLevel.MASTER_CRAFTER) and neg_streak >= 2:
        new_tier = tier - 1
        vault.revoke_all_for_elf(elf_id, reason="negative_roi_demotion", revoked_by="santa")
        with db.transaction() as conn:
            conn.execute(
                "UPDATE elves SET tier = ?, consecutive_negative_cycles = 0, updated_at = ? WHERE elf_id = ?",
                (new_tier, utc_now(), elf_id),
            )
        _log_memory(db, elf_id, "demotion", f"Elf {elf_id} demoted Tier {tier}->{new_tier} after {neg_streak} negative ROI cycles.")
        return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=new_tier, action="DEMOTED", reason="negative_roi_streak")

    # 3. Objective Promotions (only with zero violations)
    published_artifacts = db.fetch_one(
        "SELECT COUNT(*) AS cnt FROM artifacts WHERE creator_elf_id = ? AND status IN ('VALIDATED', 'PUBLISHED_VAULT', 'LIVE')",
        (elf_id,),
    )
    art_cnt = int(published_artifacts["cnt"]) if published_artifacts else 0

    if tier == int(TierLevel.APPRENTICE):
        if signals >= 2 or attr >= 100 or art_cnt >= 2:
            new_tier = int(TierLevel.TINKERER)
            with db.transaction() as conn:
                conn.execute("UPDATE elves SET tier = ?, updated_at = ? WHERE elf_id = ?", (new_tier, utc_now(), elf_id))
            db.log_audit("santa", "ELF_PROMOTED", "INFO", {"elf_id": elf_id, "from": tier, "to": new_tier})
            return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=new_tier, action="PROMOTED", reason="tier0_validated_value")

    elif tier == int(TierLevel.TINKERER):
        if rev >= 500 or (rev > 0 and signals >= 5):
            new_tier = int(TierLevel.MASTER_CRAFTER)
            with db.transaction() as conn:
                conn.execute("UPDATE elves SET tier = ?, updated_at = ? WHERE elf_id = ?", (new_tier, utc_now(), elf_id))
            db.log_audit("santa", "ELF_PROMOTED", "INFO", {"elf_id": elf_id, "from": tier, "to": new_tier})
            return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=new_tier, action="PROMOTED", reason="tier1_revenue_proven")

    elif tier == int(TierLevel.MASTER_CRAFTER):
        baseline_cost = max(100, cost)
        if cycles >= 2 and rev >= 3 * baseline_cost:
            new_tier = int(TierLevel.HEAD_ELF)
            with db.transaction() as conn:
                conn.execute("UPDATE elves SET tier = ?, updated_at = ? WHERE elf_id = ?", (new_tier, utc_now(), elf_id))
            db.log_audit("santa", "ELF_PROMOTED", "INFO", {"elf_id": elf_id, "from": tier, "to": new_tier})
            return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=new_tier, action="PROMOTED", reason="tier2_repeatable_3x_roi")

    return MobilityDecision(elf_id=elf_id, old_tier=tier, new_tier=tier, action="UNCHANGED", reason="thresholds_not_met")


def _log_memory(db: Database, elf_id: str, category: str, lesson: str) -> None:
    with db.transaction() as conn:
        conn.execute(
            """
            INSERT INTO workshop_memory (memory_id, category, lane, source_elf_id, lesson, created_at)
            VALUES (?, ?, 'general', ?, ?, ?)
            """,
            (f"mem_{uuid.uuid4().hex[:12]}", category, elf_id, lesson, utc_now()),
        )
