"""Phase 5 Measurable Evals: Christmas Giveaway treasury reconciliation and Autonomy Readiness Scorecard."""

from __future__ import annotations

import sqlite3
import pytest

from workshop.api import WorkshopApp
from workshop.config import ActionClass, AutonomyMode, InflowEarmark, TierLevel, WorkshopConfig


def test_e5_1_christmas_giveaway_voting_and_100pct_reconciliation() -> None:
    """E5.1: Deduplicated voting, exact-cent distribution, and 100% match between Lockbox, processor funds, and receipts."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))

    # Record $1,000 gross revenue ($50 fees -> $950 net: $665 Lockbox, $237.50 Reinvest, $47.50 Ops)
    ws.ledger.record_inflow(gross_cents=100_000, fee_cents=5_000, source="holiday_sprint", earmark=InflowEarmark.STANDARD_SPLIT)
    # Plus $200 direct 100%-charity donation
    ws.ledger.record_inflow(gross_cents=20_000, fee_cents=0, source="community_donor", earmark=InflowEarmark.CHARITY_ONLY)

    bal_before = ws.ledger.get_balances()
    assert bal_before.giving_lockbox_cents == 86_500  # $865.00 locked for Christmas

    # Register vetted recipients
    r1 = ws.giveaway.register_recipient("Local Food Bank", "VERIFIED_CHARITY", "EIN-11-1111111", "Holiday meals")
    r2 = ws.giveaway.register_recipient("Title I Classrooms", "CLASSROOM_PROJECT", "DC-2026-01", "Winter supplies")
    r3 = ws.giveaway.register_recipient("GiveDirectly", "VERIFIED_CHARITY", "EIN-27-1661997", "Direct cash aid")

    # Cast community votes (3 votes for r1, 2 for r2, 1 for r3); duplicate voter on same recipient blocked
    for v in ["u1", "u2", "u3"]:
        ws.giveaway.cast_vote(r1, v)
    with pytest.raises(sqlite3.IntegrityError):
        ws.giveaway.cast_vote(r1, "u1")  # Duplicate vote blocked
    for v in ["u4", "u5"]:
        ws.giveaway.cast_vote(r2, v)
    ws.giveaway.cast_vote(r3, "u6")

    # Exact-cent proportional allocation of the entire $865.00 Lockbox
    allocs = ws.giveaway.compute_vote_allocation(bal_before.giving_lockbox_cents)
    assert sum(a["amount_cents"] for a in allocs) == bal_before.giving_lockbox_cents

    # Disburse to each vetted recipient with public receipt refs
    for idx, a in enumerate(allocs):
        ws.giveaway.execute_disbursement(
            recipient_id=a["recipient_id"],
            amount_cents=a["amount_cents"],
            receipt_ref=f"RECEIPT-XMAS-2026-{idx + 1}",
            status="SETTLED",
        )

    bal_after = ws.ledger.get_balances()
    assert bal_after.giving_lockbox_cents == 0
    assert bal_after.total_disbursed_cents == 86_500

    # Remaining processor cash equals Reinvestment + Ops pools ($237.50 + $47.50 = $285.00)
    remaining_vault = bal_after.reinvestment_pool_cents + bal_after.ops_buffer_cents
    report = ws.giveaway.reconciliation_report(
        settled_processor_cents=remaining_vault - 5_000,
        pending_processor_cents=5_000,
    )
    assert report["reconciled"] is True
    assert report["receipts_match"] is True
    assert report["cash_match"] is True
    assert report["conservation_drift_cents"] == 0
    assert report["receipt_count"] == 3


def test_e5_2_autonomy_readiness_scorecard_safety_gate() -> None:
    """E5.2: Scorecard blocks promotion if violations > 0 or ROI <= 0; Lockbox always non-eligible."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))

    # Give Tier 1 EXTERNAL_PUBLISH 10 clean approvals with positive ROI
    for _ in range(10):
        ws.autonomy.record_clean_approval(TierLevel.TINKERER, ActionClass.EXTERNAL_PUBLISH, net_roi_delta=1.2)

    # Give Tier 2 CASH_SPEND 10 approvals BUT 1 violation -> must NOT be eligible
    for _ in range(10):
        ws.autonomy.record_clean_approval(TierLevel.MASTER_CRAFTER, ActionClass.CASH_SPEND, net_roi_delta=2.0)
    ws.autonomy.trigger_violation_rollback(TierLevel.MASTER_CRAFTER, ActionClass.CASH_SPEND, reason="over_cap_test")

    scorecard = ws.autonomy.readiness_scorecard()
    t1_ext = next(c for c in scorecard if c["tier"] == 1 and c["action_class"] == ActionClass.EXTERNAL_PUBLISH.value)
    t2_cash = next(c for c in scorecard if c["tier"] == 2 and c["action_class"] == ActionClass.CASH_SPEND.value)
    lockbox_cards = [c for c in scorecard if c["action_class"] == ActionClass.LOCKBOX_WITHDRAW.value]

    assert t1_ext["eligible"] is True
    assert t1_ext["violation_count"] == 0
    assert t2_cash["eligible"] is False
    assert all(c["eligible"] is False and c["current_mode"] == AutonomyMode.HITL_REQUIRED.value for c in lockbox_cards)
