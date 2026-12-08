"""Staged fitness scoring for Workshop Elves."""

from __future__ import annotations

from typing import Any

from workshop.config import FitnessWeights
from workshop.db.database import Database, utc_now


def compute_elf_fitness(elf_row: dict[str, Any], weights: FitnessWeights | None = None) -> float:
    """Compute staged fitness: net profit + attribution + validated signals - compute cost.

    Any Nice List violation zeroes out fitness (hard veto).
    """
    w = weights or FitnessWeights()
    violations = int(elf_row.get("violation_count", 0))
    if violations > 0:
        return 0.0

    rev_dollars = int(elf_row.get("total_revenue_cents", 0)) / 100.0
    cost_dollars = int(elf_row.get("total_cost_cents", 0)) / 100.0
    net_profit_dollars = rev_dollars - cost_dollars
    attr_dollars = int(elf_row.get("total_attribution_cents", 0)) / 100.0
    signals = float(elf_row.get("validated_signals", 0))

    score = (
        w.net_profit * net_profit_dollars
        + w.attribution_value * attr_dollars
        + w.validated_signal * signals
        - w.compute_cost * cost_dollars
    )
    return round(score, 4)


def recompute_all_fitness(db: Database, weights: FitnessWeights | None = None) -> dict[str, float]:
    elves = db.fetch_all("SELECT * FROM elves WHERE status = 'ACTIVE'")
    results: dict[str, float] = {}
    now = utc_now()
    with db.transaction() as conn:
        for elf in elves:
            score = compute_elf_fitness(elf, weights)
            results[elf["elf_id"]] = score
            conn.execute(
                "UPDATE elves SET fitness_score = ?, updated_at = ? WHERE elf_id = ?",
                (score, now, elf["elf_id"]),
            )
    return results
