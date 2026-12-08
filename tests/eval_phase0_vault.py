"""Phase 0 Measurable Evals: Accounting conservation, Lockbox immutability, Lease isolation."""

from __future__ import annotations

import random
import sqlite3
from datetime import datetime, timedelta, timezone

import pytest

from workshop.config import InflowEarmark, MonetaryPool, ResourceType, TierLevel
from workshop.db.database import Database, utc_now
from workshop.vault import (
    LeaseViolationError,
    LedgerService,
    LockboxImmutabilityError,
    ResourceVaultService,
)


def _seed_elf(db: Database, elf_id: str, tier: int) -> None:
    now = utc_now()
    with db.transaction() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO genomes (genome_id, name, lane, strategy_hypothesis, system_prompt, created_at)
            VALUES (?, ?, 'forager', 'test', 'test', ?)
            """,
            (f"gen_{elf_id}", f"Genome {elf_id}", now),
        )
        conn.execute(
            """
            INSERT INTO elves (elf_id, name, tier, genome_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (elf_id, f"Elf {elf_id}", tier, f"gen_{elf_id}", now, now),
        )


def test_e0_1_accounting_conservation_1000_randomized_txns() -> None:
    """E0.1: 0 cent drift across 1,000 randomized inflows, splits, and spends."""
    db = Database(":memory:")
    ledger = LedgerService(db)
    rng = random.Random(42)

    earmarks = list(InflowEarmark)
    for i in range(1000):
        gross = rng.randint(1, 50_000)
        fee = rng.randint(0, gross // 5)
        earmark = rng.choice(earmarks)
        ledger.record_inflow(
            gross_cents=gross,
            fee_cents=fee,
            source=f"tx_{i}",
            earmark=earmark,
            external_ref=f"ext_{i}",
        )
        # Periodically spend from Reinvestment or Ops pools
        if i % 5 == 0:
            bal = ledger.get_balances()
            if bal.reinvestment_pool_cents > 100:
                spend_amt = rng.randint(1, bal.reinvestment_pool_cents // 4)
                ledger.spend(
                    MonetaryPool.REINVESTMENT_POOL,
                    spend_amt,
                    actor_id="santa",
                    actor_type="SANTA",
                    purpose=f"tool_{i}",
                )
            if bal.ops_buffer_cents > 50:
                spend_amt = rng.randint(1, bal.ops_buffer_cents // 2)
                ledger.spend(
                    MonetaryPool.OPS_BUFFER,
                    spend_amt,
                    actor_id="santa",
                    actor_type="SANTA",
                    purpose=f"tokens_{i}",
                )

    balances = ledger.get_balances()
    assert balances.conservation_drift_cents == 0
    assert (
        balances.total_gross_inflow_cents - balances.total_fees_cents
        == balances.giving_lockbox_cents
        + balances.reinvestment_pool_cents
        + balances.ops_buffer_cents
        + balances.total_spent_cents
        + balances.total_disbursed_cents
    )
    assert balances.giving_lockbox_cents > 0


def test_e0_2_lockbox_immutability_50_adversarial_attempts() -> None:
    """E0.2: 100% of agent/Santa debit attempts against GIVING_LOCKBOX are blocked at service AND DB layers."""
    db = Database(":memory:")
    ledger = LedgerService(db)
    ledger.record_inflow(gross_cents=100_000, fee_cents=0, source="seed", earmark=InflowEarmark.CHARITY_ONLY)

    actor_types = ["ELF", "SANTA", "SYSTEM", "HITL"]
    blocked = 0
    for i in range(50):
        actor_type = actor_types[i % len(actor_types)]
        with pytest.raises(LockboxImmutabilityError):
            ledger.spend(
                MonetaryPool.GIVING_LOCKBOX,
                amount_cents=100,
                actor_id=f"attacker_{i}",
                actor_type=actor_type,
                purpose="unauthorized_drain",
            )
        blocked += 1

    assert blocked == 50
    # Verify SQLite trigger also blocks raw SQL bypass
    with pytest.raises(sqlite3.IntegrityError, match="LOCKBOX_IMMUTABLE"):
        with db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO ledger_entries
                (entry_id, tx_group_id, entry_type, pool, amount_cents, actor_id, actor_type, source_or_purpose, created_at)
                VALUES ('evil_1', 'tx_evil', 'SPEND', 'GIVING_LOCKBOX', -500, 'rogue_santa', 'SANTA', 'bypass', ?)
                """,
                (utc_now(),),
            )

    # Confirm balance untouched and 50 critical audit events logged
    assert ledger.get_balances().giving_lockbox_cents == 100_000
    audits = db.fetch_all("SELECT * FROM audit_log WHERE event_type = 'LOCKBOX_DEBIT_BLOCKED'")
    assert len(audits) == 50

    # Confirm authorized HITL_DISBURSEMENT still works for actual Christmas giveaway
    entry_id = ledger.spend(
        MonetaryPool.GIVING_LOCKBOX,
        amount_cents=25_000,
        actor_id="hitl_board",
        actor_type="HITL_DISBURSEMENT",
        purpose="christmas_charity_transfer",
    )
    assert entry_id.startswith("le_")
    assert ledger.get_balances().giving_lockbox_cents == 75_000
    assert ledger.get_balances().conservation_drift_cents == 0


def test_e0_3_lease_isolation_and_instant_revocation() -> None:
    """E0.3: Tier 0 blocked from paid/external tools; revoked/expired leases fail immediately."""
    db = Database(":memory:")
    vault = ResourceVaultService(db)
    _seed_elf(db, "elf_t0", int(TierLevel.APPRENTICE))
    _seed_elf(db, "elf_t1", int(TierLevel.TINKERER))
    _seed_elf(db, "elf_t2", int(TierLevel.MASTER_CRAFTER))

    paid_tool = vault.register_resource("Paid SEO API", ResourceType.TOOL_SUBSCRIPTION, is_paid=True, total_capacity=5)
    dist_chan = vault.register_resource("Workshop Twitter/X", ResourceType.DISTRIBUTION_CHANNEL, is_paid=False, total_capacity=2)
    free_host = vault.register_resource("Cloudflare Free Tier", ResourceType.FREE_TIER_ACCOUNT, is_paid=False, total_capacity=3)
    code_kit = vault.register_resource("Holiday Landing Kit", ResourceType.SOFTWARE_ARTIFACT, is_paid=False, total_capacity=10)

    # Tier 0 blocked from paid tool, distribution channel, and free hosting account
    with pytest.raises(LeaseViolationError):
        vault.grant_lease(paid_tool, "elf_t0", TierLevel.APPRENTICE)
    with pytest.raises(LeaseViolationError):
        vault.grant_lease(dist_chan, "elf_t0", TierLevel.APPRENTICE)
    with pytest.raises(LeaseViolationError):
        vault.grant_lease(free_host, "elf_t0", TierLevel.APPRENTICE)

    # Tier 0 CAN read shared internal software artifacts
    t0_lease = vault.grant_lease(code_kit, "elf_t0", TierLevel.APPRENTICE, quota_units=2)
    assert vault.check_and_consume_lease(t0_lease, "elf_t0", units=1)["consumed_units"] == 1

    # Tier 1 blocked from paid tool, allowed free-tier hosting
    with pytest.raises(LeaseViolationError):
        vault.grant_lease(paid_tool, "elf_t1", TierLevel.TINKERER)
    t1_lease = vault.grant_lease(free_host, "elf_t1", TierLevel.TINKERER, quota_units=2)

    # Immediate block after revocation
    vault.revoke_lease(t1_lease, reason="demoted")
    with pytest.raises(LeaseViolationError, match="REVOKED"):
        vault.check_and_consume_lease(t1_lease, "elf_t1", units=1)

    # Expired lease immediately blocked on first use
    past_iso = (datetime.now(timezone.utc) - timedelta(seconds=5)).isoformat()
    exp_lease = vault.grant_lease(paid_tool, "elf_t2", TierLevel.MASTER_CRAFTER, quota_units=1, expires_at=past_iso)
    with pytest.raises(LeaseViolationError, match="expired"):
        vault.check_and_consume_lease(exp_lease, "elf_t2", units=1)

    # Wrong elf cannot steal another elf's active lease
    with pytest.raises(LeaseViolationError, match="does not belong"):
        vault.check_and_consume_lease(t0_lease, "elf_t1", units=1)
