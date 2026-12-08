"""Christmas Giveaway: vetted recipients, deduplicated voting, exact-cent split & receipts."""

from __future__ import annotations

import uuid
from typing import Any

from workshop.config import MonetaryPool
from workshop.db.database import Database, utc_now
from workshop.vault.ledger import LedgerService


class GiveawayService:
    """Manages vetted recipients, voting, disbursements from GIVING_LOCKBOX, and reconciliation."""

    def __init__(self, db: Database, ledger: LedgerService) -> None:
        self.db = db
        self.ledger = ledger

    def register_recipient(
        self,
        name: str,
        category: str,
        verification_ref: str,
        description: str,
        vetted: bool = True,
    ) -> str:
        recipient_id = f"rcp_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO giveaway_recipients
                (recipient_id, name, category, verification_ref, description, vetted, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (recipient_id, name, category, verification_ref, description, 1 if vetted else 0, utc_now()),
            )
        return recipient_id

    def cast_vote(self, recipient_id: str, voter_id: str, weight: int = 1) -> str:
        if weight <= 0:
            raise ValueError("weight must be > 0")
        rcp = self.db.fetch_one("SELECT vetted FROM giveaway_recipients WHERE recipient_id = ?", (recipient_id,))
        if not rcp or not rcp["vetted"]:
            raise ValueError(f"Recipient {recipient_id} does not exist or is not vetted")
        vote_id = f"vot_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO giveaway_votes (vote_id, recipient_id, voter_id, weight, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (vote_id, recipient_id, voter_id, weight, utc_now()),
            )
        return vote_id

    def compute_vote_allocation(self, distributable_cents: int) -> list[dict[str, Any]]:
        if distributable_cents < 0:
            raise ValueError("distributable_cents must be >= 0")
        rows = self.db.fetch_all(
            """
            SELECT r.recipient_id, r.name, r.category, COALESCE(SUM(v.weight), 0) AS votes
            FROM giveaway_recipients r
            LEFT JOIN giveaway_votes v ON r.recipient_id = v.recipient_id
            WHERE r.vetted = 1
            GROUP BY r.recipient_id
            ORDER BY votes DESC, r.recipient_id ASC
            """
        )
        if not rows:
            return []

        total_votes = sum(int(r["votes"]) for r in rows)
        allocations: list[dict[str, Any]] = []
        allocated_sum = 0

        for idx, r in enumerate(rows):
            votes = int(r["votes"])
            if total_votes == 0:
                share_cents = distributable_cents // len(rows)
            else:
                share_cents = (distributable_cents * votes) // total_votes
            allocations.append(
                {
                    "recipient_id": r["recipient_id"],
                    "name": r["name"],
                    "category": r["category"],
                    "votes": votes,
                    "amount_cents": share_cents,
                }
            )
            allocated_sum += share_cents

        # Assign exact integer remainder cents to top-voted recipient (0 cent drift)
        remainder = distributable_cents - allocated_sum
        if remainder > 0 and allocations:
            allocations[0]["amount_cents"] += remainder

        return allocations

    def execute_disbursement(
        self,
        recipient_id: str,
        amount_cents: int,
        receipt_ref: str,
        status: str = "SETTLED",
        actor_id: str = "hitl_board",
    ) -> str:
        rcp = self.db.fetch_one("SELECT vetted FROM giveaway_recipients WHERE recipient_id = ?", (recipient_id,))
        if not rcp or not rcp["vetted"]:
            raise ValueError(f"Cannot disburse to unvetted/unknown recipient {recipient_id}")

        ledger_entry_id = self.ledger.spend(
            pool=MonetaryPool.GIVING_LOCKBOX,
            amount_cents=amount_cents,
            actor_id=actor_id,
            actor_type="HITL_DISBURSEMENT",
            purpose=f"christmas_giveaway:{recipient_id}:{receipt_ref}",
        )
        disb_id = f"dsb_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO giveaway_disbursements
                (disbursement_id, recipient_id, amount_cents, status, receipt_ref, ledger_entry_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (disb_id, recipient_id, amount_cents, status, receipt_ref, ledger_entry_id, utc_now()),
            )
        return disb_id

    def reconciliation_report(
        self,
        settled_processor_cents: int,
        pending_processor_cents: int = 0,
    ) -> dict[str, Any]:
        balances = self.ledger.get_balances()
        disb_rows = self.db.fetch_all("SELECT * FROM giveaway_disbursements ORDER BY created_at ASC")
        published_disb_total = sum(int(r["amount_cents"]) for r in disb_rows)

        # Total charity funds ever locked = remaining lockbox + disbursed
        total_charity_locked = balances.giving_lockbox_cents + balances.total_disbursed_cents
        # Total vault cash + disbursed should reconcile with processor settled + pending minus ops/reinvest spend
        vault_remaining_cash = (
            balances.giving_lockbox_cents + balances.reinvestment_pool_cents + balances.ops_buffer_cents
        )
        processor_total_remaining = settled_processor_cents + pending_processor_cents

        receipts_match = published_disb_total == balances.total_disbursed_cents
        cash_match = vault_remaining_cash == processor_total_remaining
        conservation_ok = balances.conservation_drift_cents == 0

        return {
            "reconciled": receipts_match and cash_match and conservation_ok,
            "giving_lockbox_remaining_cents": balances.giving_lockbox_cents,
            "total_disbursed_cents": balances.total_disbursed_cents,
            "published_receipts_total_cents": published_disb_total,
            "total_charity_locked_cents": total_charity_locked,
            "settled_processor_cents": settled_processor_cents,
            "pending_processor_cents": pending_processor_cents,
            "vault_remaining_cash_cents": vault_remaining_cash,
            "receipts_match": receipts_match,
            "cash_match": cash_match,
            "conservation_drift_cents": balances.conservation_drift_cents,
            "receipt_count": len(disb_rows),
        }
