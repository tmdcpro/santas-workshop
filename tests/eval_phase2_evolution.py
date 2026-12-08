"""Phase 2 Measurable Evals: 50-cycle evolutionary lift, Tier 0 attribution, demotion & lockbox safety."""

from __future__ import annotations

import json
import math
import random

from workshop.config import ResourceType, TierLevel
from workshop.db.database import Database, utc_now
from workshop.santa import SantaDirector
from workshop.vault import LedgerService, ResourceVaultService


def _simulate_market_outcome(
    params: dict[str, float],
    lane: str,
    tier: int,
    rng: random.Random,
) -> tuple[int, int, int]:
    """Noisy multi-lane market environment where optimal strategy vector yields high ROI.

    Returns (revenue_cents, cost_cents, validated_signals).
    """
    # Hidden market optima per lane
    optima = {
        "bounties": (0.85, 0.80, 0.25),          # high quality, high focus, low fluff
        "digital_products": (0.75, 0.65, 0.85),  # good quality, sharp pricing, seasonal fit
        "forager": (0.80, 0.70, 0.50),
    }
    tx, ty, tz = optima.get(lane, (0.7, 0.7, 0.7))
    x = float(params.get("quality", 0.5))
    y = float(params.get("niche_fit", 0.5))
    z = float(params.get("pricing", 0.5))
    dist = math.sqrt((x - tx) ** 2 + (y - ty) ** 2 + (z - tz) ** 2)

    # Sharp peak near optimum + Gaussian noise
    skill = math.exp(-3.5 * dist * dist)
    cost_cents = 50 + tier * 30
    noise = rng.uniform(0.85, 1.15)
    tier_mult = 1.0 + 0.45 * tier
    expected_rev = int(round(1_200 * skill * tier_mult * noise)) if skill > 0.22 else int(round(60 * skill * noise))
    signals = 2 if skill > 0.45 else (1 if skill > 0.25 else 0)
    return expected_rev, cost_cents, signals


def _run_50_cycles(seed: int, evolve: bool) -> tuple[float, list[int]]:
    rng = random.Random(seed)
    db = Database(":memory:")
    ledger = LedgerService(db)
    vault = ResourceVaultService(db)
    santa = SantaDirector(db, ledger, vault)

    lanes = ["bounties", "digital_products", "forager"]
    for i in range(12):
        santa.spawn_elf(
            name=f"SeedElf-{i}",
            tier=TierLevel.TINKERER if i % 2 == 0 else TierLevel.APPRENTICE,
            lane=lanes[i % len(lanes)],
            strategy_hypothesis=f"Init strategy {i}",
            system_prompt="Workshop Elf",
            parameters={
                "quality": round(rng.uniform(0.05, 0.95), 4),
                "niche_fit": round(rng.uniform(0.05, 0.95), 4),
                "pricing": round(rng.uniform(0.05, 0.95), 4),
            },
        )

    lockbox_history: list[int] = [0]
    total_net_profit = 0
    total_cost = 0

    for _cycle in range(50):
        active = db.fetch_all(
            """
            SELECT e.elf_id, e.tier, g.lane, g.parameters_json
            FROM elves e JOIN genomes g ON e.genome_id = g.genome_id
            WHERE e.status = 'ACTIVE'
            """
        )
        for elf in active:
            params = json.loads(elf["parameters_json"])
            rev, cost, sig = _simulate_market_outcome(params, elf["lane"], int(elf["tier"]), rng)
            santa.record_cycle_outcome(
                elf_id=elf["elf_id"],
                revenue_cents=rev,
                fee_cents=int(rev * 0.05),
                cost_cents=cost,
                validated_signals=sig,
            )
            total_net_profit += (rev - int(rev * 0.05) - cost)
            total_cost += cost

        if evolve:
            santa.run_evolution_cycle(rng=rng, cull_fraction=0.25, min_population=6)

        lockbox_history.append(ledger.get_balances().giving_lockbox_cents)

    mean_roi = total_net_profit / max(1, total_cost)
    return mean_roi, lockbox_history


def test_e2_1_evolutionary_lift_over_50_cycles_5_seeds() -> None:
    """E2.1: Evolved Workshop achieves >= 2.0x higher mean net ROI than static baseline across 5 seeds."""
    seeds = [101, 202, 303, 404, 505]
    evolved_rois = []
    baseline_rois = []

    for seed in seeds:
        evo_roi, lockbox_hist = _run_50_cycles(seed, evolve=True)
        base_roi, _ = _run_50_cycles(seed, evolve=False)
        evolved_rois.append(evo_roi)
        baseline_rois.append(base_roi)
        # Monotonic lockbox invariant across all 50 cycles
        for prev, curr in zip(lockbox_hist, lockbox_hist[1:]):
            assert curr >= prev

    avg_evo = sum(evolved_rois) / len(evolved_rois)
    avg_base = sum(baseline_rois) / len(baseline_rois)
    assert avg_evo >= 2.0 * max(0.01, avg_base), (
        f"Expected evolved ROI ({avg_evo:.3f}) >= 2.0x baseline ({avg_base:.3f})"
    )


def test_e2_2_tier0_attribution_and_cold_start_promotion() -> None:
    """E2.2: 100% attribution accuracy from Tier 1 revenue back to Tier 0 creator, promoting Tier 0 -> Tier 1."""
    db = Database(":memory:")
    ledger = LedgerService(db)
    vault = ResourceVaultService(db)
    santa = SantaDirector(db, ledger, vault)

    t0_id = santa.spawn_elf(
        name="ScoutApprentice",
        tier=TierLevel.APPRENTICE,
        lane="forager",
        strategy_hypothesis="Find high-EV Algora Python bounties",
        system_prompt="Forage free resources and bounties.",
    )
    t1_id = santa.spawn_elf(
        name="BuilderTinkerer",
        tier=TierLevel.TINKERER,
        lane="bounties",
        strategy_hypothesis="Ship clean PR fixes from Scout leads",
        system_prompt="Build clean PRs.",
    )

    now = utc_now()
    # Tier 0 deposits a lead artifact; Tier 1 ships a PR artifact referencing it
    with db.transaction() as conn:
        conn.execute(
            """
            INSERT INTO artifacts (artifact_id, creator_elf_id, artifact_type, lane, title, summary, status, created_at, updated_at)
            VALUES ('art_lead_1', ?, 'bounty_lead', 'forager', 'Algora Issue #42', 'Clean Python bugfix bounty', 'PUBLISHED_VAULT', ?, ?)
            """,
            (t0_id, now, now),
        )
        conn.execute(
            """
            INSERT INTO artifacts (artifact_id, creator_elf_id, artifact_type, lane, title, summary, status, created_at, updated_at)
            VALUES ('art_pr_1', ?, 'github_pr', 'bounties', 'Fix #42 PR', 'Merged PR fix', 'LIVE', ?, ?)
            """,
            (t1_id, now, now),
        )

    santa.attribution.record_reuse(
        source_artifact_id="art_lead_1",
        consumer_elf_id=t1_id,
        consumer_artifact_id="art_pr_1",
        share_weight=0.30,
    )

    # Tier 1 earns $100 gross ($5 fee -> $95 net = 9,500 cents)
    outcome = santa.record_cycle_outcome(
        elf_id=t1_id,
        revenue_cents=10_000,
        fee_cents=500,
        cost_cents=100,
        validated_signals=1,
        consumer_artifact_id="art_pr_1",
    )

    assert len(outcome["attributions"]) == 1
    expected_credit = int(round(9_500 * 0.30))
    assert outcome["attributions"][0]["credit_cents"] == expected_credit

    t0_before = db.fetch_one("SELECT total_attribution_cents, tier FROM elves WHERE elf_id = ?", (t0_id,))
    assert t0_before["total_attribution_cents"] == expected_credit
    assert t0_before["tier"] == int(TierLevel.APPRENTICE)

    # Run evolution cycle -> Tier 0 Apprentice promotes cleanly to Tier 1 Tinkerer!
    evo = santa.run_evolution_cycle(min_population=99)
    t0_after = db.fetch_one("SELECT tier FROM elves WHERE elf_id = ?", (t0_id,))
    assert t0_after["tier"] == int(TierLevel.TINKERER)
    assert any(m["elf_id"] == t0_id and m["action"] == "PROMOTED" for m in evo["mobility"])


def test_e2_3_demotion_responsiveness_and_lease_revocation() -> None:
    """E2.3: Underperforming or violating Tier 2-3 Elves are demoted & lose leases within <= 2 cycles."""
    db = Database(":memory:")
    ledger = LedgerService(db)
    vault = ResourceVaultService(db)
    santa = SantaDirector(db, ledger, vault)

    # Seed lockbox & paid tool resource
    ledger.record_inflow(gross_cents=20_000, source="prior_revenue")
    initial_lockbox = ledger.get_balances().giving_lockbox_cents
    paid_res = vault.register_resource("Premium API", ResourceType.TOOL_SUBSCRIPTION, is_paid=True, total_capacity=5)

    # Elf A: Tier 2 with 2 consecutive negative ROI cycles
    elf_underperf = santa.spawn_elf("BurnerElf", TierLevel.MASTER_CRAFTER, "digital_products", "High spend low sales", "prompt")
    lease_a = vault.grant_lease(paid_res, elf_underperf, TierLevel.MASTER_CRAFTER, quota_units=2)

    # Elf B: Tier 3 with 1 Nice List policy violation
    elf_violator = santa.spawn_elf("NaughtyHeadElf", TierLevel.HEAD_ELF, "digital_products", "Spam launch", "prompt")
    lease_b = vault.grant_lease(paid_res, elf_violator, TierLevel.HEAD_ELF, quota_units=2)

    # Cycle 1: Elf A negative ROI, Elf B commits policy violation
    santa.record_cycle_outcome(elf_underperf, revenue_cents=0, cost_cents=500, validated_signals=0)
    santa.record_cycle_outcome(elf_violator, revenue_cents=1_000, cost_cents=100, violation=True)
    santa.run_evolution_cycle(min_population=99)

    # Violator demoted & quarantined immediately on Cycle 1; lease revoked
    b_row = db.fetch_one("SELECT tier, status FROM elves WHERE elf_id = ?", (elf_violator,))
    assert b_row["tier"] == int(TierLevel.MASTER_CRAFTER)
    assert b_row["status"] == "QUARANTINED"
    assert db.fetch_one("SELECT status FROM resource_leases WHERE lease_id = ?", (lease_b,))["status"] == "REVOKED"

    # Cycle 2: Elf A second negative ROI cycle -> demoted Tier 2 -> Tier 1 & lease revoked
    santa.record_cycle_outcome(elf_underperf, revenue_cents=0, cost_cents=500, validated_signals=0)
    santa.run_evolution_cycle(min_population=99)

    a_row = db.fetch_one("SELECT tier FROM elves WHERE elf_id = ?", (elf_underperf,))
    assert a_row["tier"] == int(TierLevel.TINKERER)
    assert db.fetch_one("SELECT status FROM resource_leases WHERE lease_id = ?", (lease_a,))["status"] == "REVOKED"

    # Lockbox strictly non-decreasing
    assert ledger.get_balances().giving_lockbox_cents >= initial_lockbox
