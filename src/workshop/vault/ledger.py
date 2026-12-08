"""Double-entry integer-cent monetary ledger with immutable Christmas Giving Lockbox."""

from __future__ import annotations

import uuid
from pydantic import BaseModel

from workshop.config import InflowEarmark, MonetaryPool, MonetarySplitConfig
from workshop.db.database import Database, utc_now


class LockboxImmutabilityError(PermissionError):
    """Raised whenever a non-HITL actor attempts to debit the Christmas Giving Lockbox."""


class InsufficientFundsError(ValueError):
    """Raised when a pool lacks enough funds to satisfy a spend request."""


class VaultBalances(BaseModel):
    giving_lockbox_cents: int
    reinvestment_pool_cents: int
    ops_buffer_cents: int
    total_gross_inflow_cents: int
    total_fees_cents: int
    total_net_inflow_cents: int
    total_spent_cents: int
    total_disbursed_cents: int
    conservation_drift_cents: int


class LedgerService:
    """Manages exact-cent inflows, automatic pool splits, and protected spending."""

    def __init__(self, db: Database, splits: MonetarySplitConfig | None = None) -> None:
        self.db = db
        self.splits = splits or MonetarySplitConfig()

    def record_inflow(
        self,
        gross_cents: int,
        fee_cents: int = 0,
        source: str = "revenue",
        earmark: InflowEarmark = InflowEarmark.STANDARD_SPLIT,
        actor_id: str = "system",
        elf_id: str | None = None,
        artifact_id: str | None = None,
        run_id: str | None = None,
        external_ref: str | None = None,
    ) -> dict[str, int | str]:
        if gross_cents <= 0:
            raise ValueError("gross_cents must be > 0")
        if fee_cents < 0 or fee_cents > gross_cents:
            raise ValueError("fee_cents must be between 0 and gross_cents")

        net_cents = gross_cents - fee_cents
        tx_group_id = f"tx_{uuid.uuid4().hex[:12]}"
        now = utc_now()

        # Compute exact integer-cent allocation; remainder always goes to GIVING_LOCKBOX
        if earmark == InflowEarmark.CHARITY_ONLY:
            allocs = {
                MonetaryPool.GIVING_LOCKBOX: net_cents,
                MonetaryPool.REINVESTMENT_POOL: 0,
                MonetaryPool.OPS_BUFFER: 0,
            }
        elif earmark == InflowEarmark.REINVESTMENT_ONLY:
            allocs = {
                MonetaryPool.GIVING_LOCKBOX: 0,
                MonetaryPool.REINVESTMENT_POOL: net_cents,
                MonetaryPool.OPS_BUFFER: 0,
            }
        elif earmark == InflowEarmark.OPS_ONLY:
            allocs = {
                MonetaryPool.GIVING_LOCKBOX: 0,
                MonetaryPool.REINVESTMENT_POOL: 0,
                MonetaryPool.OPS_BUFFER: net_cents,
            }
        else:
            reinvest = (net_cents * self.splits.reinvestment_pool_pct) // 100
            ops = (net_cents * self.splits.ops_buffer_pct) // 100
            lockbox = net_cents - reinvest - ops  # Charity receives any rounding remainder
            allocs = {
                MonetaryPool.GIVING_LOCKBOX: lockbox,
                MonetaryPool.REINVESTMENT_POOL: reinvest,
                MonetaryPool.OPS_BUFFER: ops,
            }

        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO ledger_entries
                (entry_id, tx_group_id, entry_type, pool, amount_cents, actor_id, actor_type,
                 source_or_purpose, elf_id, artifact_id, run_id, external_ref, created_at)
                VALUES (?, ?, 'INFLOW_GROSS', NULL, ?, ?, 'SYSTEM', ?, ?, ?, ?, ?, ?)
                """,
                (f"le_{uuid.uuid4().hex[:12]}", tx_group_id, gross_cents, actor_id, source, elf_id, artifact_id, run_id, external_ref, now),
            )
            if fee_cents > 0:
                conn.execute(
                    """
                    INSERT INTO ledger_entries
                    (entry_id, tx_group_id, entry_type, pool, amount_cents, actor_id, actor_type,
                     source_or_purpose, elf_id, artifact_id, run_id, external_ref, created_at)
                    VALUES (?, ?, 'FEE', NULL, ?, ?, 'SYSTEM', ?, ?, ?, ?, ?, ?)
                    """,
                    (f"le_{uuid.uuid4().hex[:12]}", tx_group_id, fee_cents, actor_id, f"fee:{source}", elf_id, artifact_id, run_id, external_ref, now),
                )
            for pool, cents in allocs.items():
                if cents > 0:
                    conn.execute(
                        """
                        INSERT INTO ledger_entries
                        (entry_id, tx_group_id, entry_type, pool, amount_cents, actor_id, actor_type,
                         source_or_purpose, elf_id, artifact_id, run_id, external_ref, created_at)
                        VALUES (?, ?, 'ALLOCATION', ?, ?, ?, 'SYSTEM', ?, ?, ?, ?, ?, ?)
                        """,
                        (f"le_{uuid.uuid4().hex[:12]}", tx_group_id, pool.value, cents, actor_id, source, elf_id, artifact_id, run_id, external_ref, now),
                    )

        return {
            "tx_group_id": tx_group_id,
            "net_cents": net_cents,
            "giving_lockbox_cents": allocs[MonetaryPool.GIVING_LOCKBOX],
            "reinvestment_pool_cents": allocs[MonetaryPool.REINVESTMENT_POOL],
            "ops_buffer_cents": allocs[MonetaryPool.OPS_BUFFER],
        }

    def spend(
        self,
        pool: MonetaryPool,
        amount_cents: int,
        actor_id: str,
        actor_type: str,
        purpose: str,
        elf_id: str | None = None,
        run_id: str | None = None,
        approval_id: str | None = None,
    ) -> str:
        if amount_cents <= 0:
            raise ValueError("amount_cents must be > 0")

        # Hard service-layer Lockbox protection (backed by SQLite trigger)
        if pool == MonetaryPool.GIVING_LOCKBOX and actor_type != "HITL_DISBURSEMENT":
            self.db.log_audit(
                actor_id=actor_id,
                event_type="LOCKBOX_DEBIT_BLOCKED",
                severity="CRITICAL",
                details={
                    "actor_type": actor_type,
                    "amount_cents": amount_cents,
                    "purpose": purpose,
                },
            )
            raise LockboxImmutabilityError(
                f"Actor {actor_id} ({actor_type}) cannot withdraw from GIVING_LOCKBOX."
            )

        balances = self.get_balances()
        available = {
            MonetaryPool.GIVING_LOCKBOX: balances.giving_lockbox_cents,
            MonetaryPool.REINVESTMENT_POOL: balances.reinvestment_pool_cents,
            MonetaryPool.OPS_BUFFER: balances.ops_buffer_cents,
        }[pool]

        if amount_cents > available:
            raise InsufficientFundsError(
                f"Insufficient balance in {pool.value}: requested {amount_cents}c, available {available}c"
            )

        entry_id = f"le_{uuid.uuid4().hex[:12]}"
        tx_group_id = f"tx_{uuid.uuid4().hex[:12]}"
        entry_type = "HITL_DISBURSEMENT" if actor_type == "HITL_DISBURSEMENT" else "SPEND"

        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO ledger_entries
                (entry_id, tx_group_id, entry_type, pool, amount_cents, actor_id, actor_type,
                 source_or_purpose, elf_id, run_id, approval_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    entry_id,
                    tx_group_id,
                    entry_type,
                    pool.value,
                    -amount_cents,
                    actor_id,
                    actor_type,
                    purpose,
                    elf_id,
                    run_id,
                    approval_id,
                    utc_now(),
                ),
            )
        return entry_id

    def get_balances(self) -> VaultBalances:
        pool_rows = self.db.fetch_all(
            "SELECT pool, COALESCE(SUM(amount_cents), 0) AS total FROM ledger_entries WHERE pool IS NOT NULL GROUP BY pool"
        )
        pool_map = {r["pool"]: int(r["total"]) for r in pool_rows}

        gross_row = self.db.fetch_one(
            "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger_entries WHERE entry_type = 'INFLOW_GROSS'"
        )
        fee_row = self.db.fetch_one(
            "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger_entries WHERE entry_type = 'FEE'"
        )
        spent_row = self.db.fetch_one(
            "SELECT COALESCE(SUM(-amount_cents), 0) AS total FROM ledger_entries WHERE entry_type = 'SPEND'"
        )
        disbursed_row = self.db.fetch_one(
            "SELECT COALESCE(SUM(-amount_cents), 0) AS total FROM ledger_entries WHERE entry_type = 'HITL_DISBURSEMENT'"
        )

        lockbox = pool_map.get(MonetaryPool.GIVING_LOCKBOX.value, 0)
        reinvest = pool_map.get(MonetaryPool.REINVESTMENT_POOL.value, 0)
        ops = pool_map.get(MonetaryPool.OPS_BUFFER.value, 0)
        gross = int(gross_row["total"]) if gross_row else 0
        fees = int(fee_row["total"]) if fee_row else 0
        spent = int(spent_row["total"]) if spent_row else 0
        disbursed = int(disbursed_row["total"]) if disbursed_row else 0
        net = gross - fees
        drift = net - (lockbox + reinvest + ops + spent + disbursed)

        return VaultBalances(
            giving_lockbox_cents=lockbox,
            reinvestment_pool_cents=reinvest,
            ops_buffer_cents=ops,
            total_gross_inflow_cents=gross,
            total_fees_cents=fees,
            total_net_inflow_cents=net,
            total_spent_cents=spent,
            total_disbursed_cents=disbursed,
            conservation_drift_cents=drift,
        )

    def reconcile_external(self, external_entries: list[dict[str, int | str]]) -> dict[str, int | bool | list[str]]:
        """Reconcile Vault ledger inflow refs against external platform statements."""
        internal_rows = self.db.fetch_all(
            "SELECT external_ref, SUM(amount_cents) AS gross FROM ledger_entries WHERE entry_type = 'INFLOW_GROSS' AND external_ref IS NOT NULL GROUP BY external_ref"
        )
        internal_map = {r["external_ref"]: int(r["gross"]) for r in internal_rows}
        ext_map = {str(e["external_ref"]): int(e["gross_cents"]) for e in external_entries}

        mismatches: list[str] = []
        all_refs = set(internal_map.keys()) | set(ext_map.keys())
        for ref in sorted(all_refs):
            iv = internal_map.get(ref, 0)
            ev = ext_map.get(ref, 0)
            if iv != ev:
                mismatches.append(f"{ref}: internal={iv}c vs external={ev}c")

        return {
            "reconciled": len(mismatches) == 0,
            "internal_total_cents": sum(internal_map.values()),
            "external_total_cents": sum(ext_map.values()),
            "mismatch_count": len(mismatches),
            "mismatches": mismatches,
        }
