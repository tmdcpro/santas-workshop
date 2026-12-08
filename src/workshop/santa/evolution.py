"""Santa Director: Multi-Armed Bandit allocation, selection, mutation, and crossover."""

from __future__ import annotations

import json
import random
import uuid
from typing import Any

from workshop.config import FitnessWeights, InflowEarmark, TierLevel
from workshop.db.database import Database, utc_now
from workshop.santa.attribution import AttributionService
from workshop.santa.fitness import recompute_all_fitness
from workshop.santa.mobility import MobilityDecision, evaluate_tier_mobility
from workshop.vault.ledger import LedgerService
from workshop.vault.resources import ResourceVaultService


class SantaDirector:
    """Orchestrates the Workshop hierarchy, bandit compute allocation, and natural selection."""

    def __init__(
        self,
        db: Database,
        ledger: LedgerService,
        vault: ResourceVaultService,
        weights: FitnessWeights | None = None,
    ) -> None:
        self.db = db
        self.ledger = ledger
        self.vault = vault
        self.attribution = AttributionService(db)
        self.weights = weights or FitnessWeights()

    def spawn_elf(
        self,
        name: str,
        tier: TierLevel,
        lane: str,
        strategy_hypothesis: str,
        system_prompt: str,
        parameters: dict[str, Any] | None = None,
        parent_ids: list[str] | None = None,
        generation: int = 0,
    ) -> str:
        genome_id = f"gen_{uuid.uuid4().hex[:12]}"
        elf_id = f"elf_{uuid.uuid4().hex[:12]}"
        now = utc_now()
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO genomes
                (genome_id, name, lane, strategy_hypothesis, system_prompt, parameters_json, parent_ids_json, generation, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    genome_id,
                    f"{name}_genome",
                    lane,
                    strategy_hypothesis,
                    system_prompt,
                    json.dumps(parameters or {}),
                    json.dumps(parent_ids or []),
                    generation,
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO elves (elf_id, name, tier, genome_id, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?)
                """,
                (elf_id, name, int(tier), genome_id, now, now),
            )
        return elf_id

    def record_cycle_outcome(
        self,
        elf_id: str,
        revenue_cents: int = 0,
        fee_cents: int = 0,
        cost_cents: int = 0,
        validated_signals: int = 0,
        violation: bool = False,
        consumer_artifact_id: str | None = None,
        source_label: str = "cycle_revenue",
        external_ref: str | None = None,
    ) -> dict[str, Any]:
        net_rev = max(0, revenue_cents - fee_cents)
        alloc = None
        if revenue_cents > 0:
            alloc = self.ledger.record_inflow(
                gross_cents=revenue_cents,
                fee_cents=fee_cents,
                source=source_label,
                earmark=InflowEarmark.STANDARD_SPLIT,
                actor_id=elf_id,
                elf_id=elf_id,
                artifact_id=consumer_artifact_id,
                external_ref=external_ref,
            )

        attributions = []
        if net_rev > 0:
            attributions = self.attribution.distribute_revenue(
                net_revenue_cents=net_rev,
                consumer_elf_id=elf_id,
                consumer_artifact_id=consumer_artifact_id,
            )

        is_negative_cycle = (net_rev - cost_cents) < 0 and validated_signals == 0
        now = utc_now()
        with self.db.transaction() as conn:
            if is_negative_cycle:
                conn.execute(
                    """
                    UPDATE elves
                    SET total_revenue_cents = total_revenue_cents + ?,
                        total_cost_cents = total_cost_cents + ?,
                        validated_signals = validated_signals + ?,
                        violation_count = violation_count + ?,
                        cycles_active = cycles_active + 1,
                        consecutive_negative_cycles = consecutive_negative_cycles + 1,
                        updated_at = ?
                    WHERE elf_id = ?
                    """,
                    (net_rev, cost_cents, validated_signals, 1 if violation else 0, now, elf_id),
                )
            else:
                conn.execute(
                    """
                    UPDATE elves
                    SET total_revenue_cents = total_revenue_cents + ?,
                        total_cost_cents = total_cost_cents + ?,
                        validated_signals = validated_signals + ?,
                        violation_count = violation_count + ?,
                        cycles_active = cycles_active + 1,
                        consecutive_negative_cycles = 0,
                        updated_at = ?
                    WHERE elf_id = ?
                    """,
                    (net_rev, cost_cents, validated_signals, 1 if violation else 0, now, elf_id),
                )

        recompute_all_fitness(self.db, self.weights)
        return {"allocation": alloc, "attributions": attributions}

    def allocate_bandit_weights(self, rng: random.Random | None = None) -> dict[str, float]:
        """Thompson-sampling style allocation across active Elves favoring higher fitness while exploring."""
        r = rng or random.Random()
        elves = self.db.fetch_all("SELECT elf_id, fitness_score, cycles_active, total_revenue_cents, total_cost_cents FROM elves WHERE status = 'ACTIVE'")
        if not elves:
            return {}
        samples: dict[str, float] = {}
        for e in elves:
            cycles = max(1, int(e["cycles_active"]))
            rev = max(0, int(e["total_revenue_cents"]))
            cost = max(1, int(e["total_cost_cents"]))
            # Beta posterior over profitability/success rate
            alpha = 1.0 + max(0.0, float(e["fitness_score"]) / 10.0) + (rev / max(100.0, cost))
            beta = 1.0 + max(0.0, cycles * 0.25 - (rev / 500.0))
            samples[e["elf_id"]] = r.betavariate(max(0.5, alpha), max(0.5, beta))
        total = sum(samples.values()) or 1.0
        return {k: v / total for k, v in samples.items()}

    def run_evolution_cycle(
        self,
        rng: random.Random | None = None,
        cull_fraction: float = 0.25,
        min_population: int = 4,
    ) -> dict[str, Any]:
        """Run one Santa evolution step: score fitness -> tier mobility -> cull bottom -> breed mutated children."""
        r = rng or random.Random()
        cycle_num = int(self.db.get_state("cycle_number", "0")) + 1
        self.db.set_state("cycle_number", str(cycle_num))

        recompute_all_fitness(self.db, self.weights)

        active = self.db.fetch_all(
            """
            SELECT e.*, g.lane, g.strategy_hypothesis, g.system_prompt, g.parameters_json, g.generation
            FROM elves e
            JOIN genomes g ON e.genome_id = g.genome_id
            WHERE e.status = 'ACTIVE'
            ORDER BY e.fitness_score DESC
            """
        )

        # 1. Tier mobility
        mobility_decisions: list[MobilityDecision] = []
        for elf in active:
            dec = evaluate_tier_mobility(self.db, self.vault, elf["elf_id"])
            if dec.action != "UNCHANGED":
                mobility_decisions.append(dec)

        # Refresh active list after promotions/demotions/quarantines
        active = self.db.fetch_all(
            """
            SELECT e.*, g.lane, g.strategy_hypothesis, g.system_prompt, g.parameters_json, g.generation
            FROM elves e
            JOIN genomes g ON e.genome_id = g.genome_id
            WHERE e.status = 'ACTIVE'
            ORDER BY e.fitness_score DESC
            """
        )

        culled_ids: list[str] = []
        spawned_ids: list[str] = []

        if len(active) >= min_population:
            cull_count = max(1, int(len(active) * cull_fraction))
            parents = active[: max(2, len(active) // 3)]
            to_cull = active[-cull_count:]

            for loser in to_cull:
                # Only cull Elves that have had at least 1 cycle to prove themselves
                if int(loser["cycles_active"]) < 1:
                    continue
                self.vault.revoke_all_for_elf(loser["elf_id"], reason="culled_evolution", revoked_by="santa")
                with self.db.transaction() as conn:
                    conn.execute(
                        "UPDATE elves SET status = 'RETIRED', updated_at = ? WHERE elf_id = ?",
                        (utc_now(), loser["elf_id"]),
                    )
                    conn.execute(
                        """
                        INSERT INTO workshop_memory (memory_id, category, lane, source_elf_id, lesson, created_at)
                        VALUES (?, 'post_mortem', ?, ?, ?, ?)
                        """,
                        (
                            f"mem_{uuid.uuid4().hex[:12]}",
                            loser["lane"],
                            loser["elf_id"],
                            f"Retired {loser['name']} (Tier {loser['tier']}, fitness={loser['fitness_score']:.2f}): low ROI strategy '{loser['strategy_hypothesis']}'.",
                            utc_now(),
                        ),
                    )
                culled_ids.append(loser["elf_id"])

                # Breed mutated child from top performers (starts at Tier 0 or Tier 1 if parent is Tier >=2)
                p1 = r.choice(parents)
                p2 = r.choice(parents)
                child_params = self._mutate_parameters(
                    json.loads(p1["parameters_json"] or "{}"),
                    json.loads(p2["parameters_json"] or "{}"),
                    r,
                )
                child_gen = max(int(p1["generation"]), int(p2["generation"])) + 1
                child_tier = TierLevel.APPRENTICE if int(p1["tier"]) < 2 else TierLevel.TINKERER
                child_id = self.spawn_elf(
                    name=f"Elf-G{child_gen}-{uuid.uuid4().hex[:4]}",
                    tier=child_tier,
                    lane=p1["lane"],
                    strategy_hypothesis=f"Evolved(G{child_gen}) from {p1['name']} + {p2['name']}",
                    system_prompt=p1["system_prompt"],
                    parameters=child_params,
                    parent_ids=[p1["elf_id"], p2["elf_id"]],
                    generation=child_gen,
                )
                spawned_ids.append(child_id)

        return {
            "cycle_number": cycle_num,
            "mobility": [m.model_dump() for m in mobility_decisions],
            "culled": culled_ids,
            "spawned": spawned_ids,
        }

    def _mutate_parameters(
        self,
        p1: dict[str, Any],
        p2: dict[str, Any],
        rng: random.Random,
    ) -> dict[str, Any]:
        """Crossover and Gaussian mutation over numeric strategy traits."""
        keys = set(p1.keys()) | set(p2.keys())
        child: dict[str, Any] = {}
        for k in keys:
            v1 = p1.get(k, p2.get(k))
            v2 = p2.get(k, p1.get(k))
            if isinstance(v1, (int, float)) and isinstance(v2, (int, float)):
                base = 0.5 * (float(v1) + float(v2))
                mutated = base + rng.gauss(0.0, 0.08)
                child[k] = round(max(0.0, min(1.0, mutated)), 4)
            else:
                child[k] = rng.choice([v1, v2])
        return child
