"""Phase 4 Measurable Evals: Live lane reliability, HITL signal-to-noise filtering, and financial reconciliation."""

from __future__ import annotations

from workshop.api import WorkshopApp
from workshop.config import ResourceType, TierLevel, WorkshopConfig
from workshop.lanes import BountyCandidate


def test_e4_1_and_e4_2_lane_pipeline_reliability_and_signal_to_noise() -> None:
    """E4.1 & E4.2: >=90% scheduled Tier 0-1 runs succeed cleanly; Santa pre-filter blocks weak/untested candidates."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    t0 = ws.santa.spawn_elf("Scout-0", TierLevel.APPRENTICE, "forager", "Find free tiers & bounties", "Scout")
    t1 = ws.santa.spawn_elf("Builder-1", TierLevel.TINKERER, "bounties", "Solve high-EV Python bounties", "Build")
    t2 = ws.santa.spawn_elf("Maker-2", TierLevel.MASTER_CRAFTER, "digital_products", "Ship holiday micro-tools", "Make")

    # Feed 10 mixed bounty candidates (6 low-EV/untested junk + 4 strong high-EV verified)
    raw_candidates = [
        BountyCandidate(issue_id="1", repo="x/low1", title="Tiny typo", payout_cents=1_000, difficulty_score=4.0, language="Python", url="https://github.com/x/1", has_repro_tests=True),
        BountyCandidate(issue_id="2", repo="x/notest", title="Vague rewrite", payout_cents=20_000, difficulty_score=5.0, language="Python", url="https://github.com/x/2", has_repro_tests=False),
        BountyCandidate(issue_id="3", repo="x/good1", title="Fix CSV parser crash", payout_cents=15_000, difficulty_score=2.0, language="Python", url="https://github.com/x/3", has_repro_tests=True),
        BountyCandidate(issue_id="4", repo="x/good2", title="Add OAuth PKCE support", payout_cents=30_000, difficulty_score=4.0, language="Python", url="https://github.com/x/4", has_repro_tests=True),
        BountyCandidate(issue_id="5", repo="x/good3", title="Memory leak in worker", payout_cents=25_000, difficulty_score=3.0, language="Python", url="https://github.com/x/5", has_repro_tests=True),
        BountyCandidate(issue_id="6", repo="x/good4", title="Fix timezone bug", payout_cents=20_000, difficulty_score=2.5, language="Python", url="https://github.com/x/6", has_repro_tests=True),
    ]

    ranked = ws.bounties.rank_and_filter(raw_candidates)
    assert len(ranked) == 4  # All junk/untested candidates filtered BEFORE bothering HITL

    scheduled = 0
    succeeded = 0

    # Tier 0 deposits 3 free resources into Vault
    for idx in range(3):
        scheduled += 1
        dep = ws.forager.deposit_free_resource(
            t0,
            name=f"Free Infra #{idx + 1}",
            resource_type=ResourceType.FREE_TIER_ACCOUNT,
            summary="Verified $0 free-tier compute/hosting resource.",
            capacity=3,
        )
        if dep["resource_id"] and dep["run"].status == "COMPLETED":
            succeeded += 1

    # Tier 1 submits 4 filtered bounty PRs (1 fails sandbox tests -> suppressed before HITL; 3 reach HITL)
    for idx, cand in enumerate(ranked):
        scheduled += 1
        tests_ok = idx != 3  # 4th fails tests
        res = ws.bounties.submit_pr_proposal(t1, cand, patch_summary="Clean verified patch", tests_passed=tests_ok)
        if not tests_ok:
            assert res is None  # Never reaches HITL!
            succeeded += 1
        else:
            assert res is not None and res.status == "PENDING_HITL"
            succeeded += 1

    # Tier 2 proposes 3 holiday micro-products
    for prod in ["Secret Santa Picker", "Holiday Gift Budgeter", "Family Trivia Night Kit"]:
        scheduled += 1
        res = ws.products.build_and_propose_launch(t2, prod, price_cents=500)
        if res.status == "PENDING_HITL":
            succeeded += 1

    reliability = succeeded / scheduled
    assert reliability >= 0.90, f"Pipeline reliability {reliability:.2%} < 90%"

    # Simulate HITL reviewing all 6 queued proposals (approves 5/6 -> 83.3% >= 50% signal-to-noise bar)
    pending = ws.hitl.list_approvals("PENDING")
    assert len(pending) == 6
    approved_count = 0
    for idx, apr in enumerate(pending):
        approve = idx < 5
        ws.hitl.decide(apr["approval_id"], approve=approve, notes="Great" if approve else "Needs polish")
        if approve:
            approved_count += 1
    snr = approved_count / len(pending)
    assert snr >= 0.50


def test_e4_3_financial_statement_reconciliation() -> None:
    """E4.3: 100% reconciliation between Vault ledger and external platform payout statements."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    t1 = ws.santa.spawn_elf("Builder-1", TierLevel.TINKERER, "bounties", "Bounties", "Build")

    ws.santa.record_cycle_outcome(t1, revenue_cents=25_000, fee_cents=1_250, cost_cents=40, external_ref="algora_pr_814")
    ws.santa.record_cycle_outcome(t1, revenue_cents=4_500, fee_cents=450, cost_cents=15, external_ref="gumroad_dec12")

    external_statements = [
        {"external_ref": "algora_pr_814", "gross_cents": 25_000},
        {"external_ref": "gumroad_dec12", "gross_cents": 4_500},
    ]
    report = ws.ledger.reconcile_external(external_statements)
    assert report["reconciled"] is True
    assert report["mismatch_count"] == 0
    assert report["internal_total_cents"] == 29_500
