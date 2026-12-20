"""The Nice & Naughty List: public parchment scroll, private emails, 2-free-name cap, donor bonus slots, and 12 Days of Christmas distribution."""

from __future__ import annotations

import re
import uuid
from typing import Any

from workshop.config import InflowEarmark
from workshop.db.database import Database, utc_now
from workshop.vault.ledger import LedgerService

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
FREE_NAMES_LIMIT = 2
DONATION_CENTS_PER_BONUS_SLOT = 100  # Every $1 donated unlocks +1 extra name slot (e.g. $5 -> +5 slots)

NICE_NAUGHTY_SCHEMA = """
CREATE TABLE IF NOT EXISTS nice_naughty_entries (
    entry_id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    list_side TEXT NOT NULL CHECK (list_side IN ('NICE', 'NAUGHTY')),
    recipient_email TEXT NOT NULL,
    submitter_email TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS nice_naughty_quotas (
    submitter_email TEXT PRIMARY KEY,
    bonus_slots INTEGER NOT NULL DEFAULT 0,
    total_donated_cents INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);
"""


class ListQuotaError(PermissionError):
    """Raised when a visitor has used all free + donor bonus submission slots."""


class NiceNaughtyService:
    """Manages The Nice & Naughty List with strict email privacy and 12-Days payout planning."""

    def __init__(self, db: Database, ledger: LedgerService) -> None:
        self.db = db
        self.ledger = ledger
        with self.db.transaction() as conn:
            conn.executescript(NICE_NAUGHTY_SCHEMA)

    @staticmethod
    def _validate_email(email: str) -> str:
        cleaned = (email or "").strip().lower()
        if not EMAIL_RE.match(cleaned):
            raise ValueError(f"Invalid email address: '{email}'")
        return cleaned

    def get_submitter_quota(self, submitter_email: str) -> dict[str, int | str]:
        email = self._validate_email(submitter_email)
        q_row = self.db.fetch_one(
            "SELECT bonus_slots, total_donated_cents FROM nice_naughty_quotas WHERE submitter_email = ?",
            (email,),
        )
        used_row = self.db.fetch_one(
            "SELECT COUNT(*) AS cnt FROM nice_naughty_entries WHERE submitter_email = ?",
            (email,),
        )
        bonus = int(q_row["bonus_slots"]) if q_row else 0
        donated = int(q_row["total_donated_cents"]) if q_row else 0
        used = int(used_row["cnt"]) if used_row else 0
        total_allowed = FREE_NAMES_LIMIT + bonus
        return {
            "submitter_email": email,
            "free_limit": FREE_NAMES_LIMIT,
            "bonus_slots": bonus,
            "total_allowed": total_allowed,
            "used_slots": used,
            "remaining_slots": max(0, total_allowed - used),
            "total_donated_cents": donated,
        }

    def grant_donor_slots(
        self,
        submitter_email: str,
        donation_cents: int,
        external_ref: str | None = None,
    ) -> dict[str, Any]:
        """Record a donation to Santa Claws Lockbox and unlock bonus Nice/Naughty List slots."""
        if donation_cents < DONATION_CENTS_PER_BONUS_SLOT:
            raise ValueError(f"Minimum donation to unlock bonus slots is ${DONATION_CENTS_PER_BONUS_SLOT / 100:.2f}")
        email = self._validate_email(submitter_email)
        added_slots = donation_cents // DONATION_CENTS_PER_BONUS_SLOT

        alloc = self.ledger.record_inflow(
            gross_cents=donation_cents,
            fee_cents=0,
            source="nice_naughty_donor_bonus",
            earmark=InflowEarmark.STANDARD_SPLIT,
            actor_id="donor",
            external_ref=external_ref,
        )
        now = utc_now()
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO nice_naughty_quotas (submitter_email, bonus_slots, total_donated_cents, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(submitter_email) DO UPDATE SET
                    bonus_slots = bonus_slots + excluded.bonus_slots,
                    total_donated_cents = total_donated_cents + excluded.total_donated_cents,
                    updated_at = excluded.updated_at
                """,
                (email, added_slots, donation_cents, now),
            )
        return {
            "added_slots": added_slots,
            "allocation": alloc,
            "quota": self.get_submitter_quota(email),
        }

    def submit_name(
        self,
        display_name: str,
        list_side: str,
        recipient_email: str,
        submitter_email: str | None = None,
        note: str = "",
    ) -> dict[str, Any]:
        name_clean = (display_name or "").strip()
        if not name_clean or len(name_clean) > 64:
            raise ValueError("Display name must be between 1 and 64 characters.")
        side = (list_side or "").strip().upper()
        if side not in ("NICE", "NAUGHTY"):
            raise ValueError("list_side must be 'NICE' or 'NAUGHTY'")

        recip_clean = self._validate_email(recipient_email)
        sub_clean = self._validate_email(submitter_email or recipient_email)

        quota = self.get_submitter_quota(sub_clean)
        if int(quota["remaining_slots"]) <= 0:
            raise ListQuotaError(
                f"Free limit ({FREE_NAMES_LIMIT} names) reached for this email. Donate to Santa Claws to unlock additional name slots!"
            )

        entry_id = f"nn_{uuid.uuid4().hex[:10]}"
        now = utc_now()
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO nice_naughty_entries
                (entry_id, display_name, list_side, recipient_email, submitter_email, note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (entry_id, name_clean, side, recip_clean, sub_clean, (note or "").strip()[:140], now),
            )
        updated_quota = self.get_submitter_quota(sub_clean)
        return {
            "entry": {
                "entry_id": entry_id,
                "display_name": name_clean,
                "list_side": side,
                "note": (note or "").strip()[:140],
                "created_at": now,
            },
            "remaining_slots": updated_quota["remaining_slots"],
            "total_allowed": updated_quota["total_allowed"],
        }

    def public_scroll(self, limit: int = 200) -> dict[str, Any]:
        """Return public scroll entries ONLY — strictly omits all email addresses (zero PII leak)."""
        nice_rows = self.db.fetch_all(
            """
            SELECT entry_id, display_name, list_side, note, created_at
            FROM nice_naughty_entries
            WHERE list_side = 'NICE'
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        )
        naughty_rows = self.db.fetch_all(
            """
            SELECT entry_id, display_name, list_side, note, created_at
            FROM nice_naughty_entries
            WHERE list_side = 'NAUGHTY'
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        )
        return {
            "nice_count": len(nice_rows),
            "naughty_count": len(naughty_rows),
            "free_names_limit": FREE_NAMES_LIMIT,
            "nice": nice_rows,
            "naughty": naughty_rows,
        }

    def plan_12_days_distribution(self, total_pot_cents: int | None = None) -> dict[str, Any]:
        """Split the Christmas Giving Lockbox across all NICE list entries over the 12 Days of Christmas (Dec 25 - Jan 5)
        and generate Virtual Lump of Coal email dispatches for all NAUGHTY list entries."""
        pot = total_pot_cents if total_pot_cents is not None else self.ledger.get_balances().giving_lockbox_cents
        nice_rows = self.db.fetch_all(
            "SELECT entry_id, display_name, recipient_email, note FROM nice_naughty_entries WHERE list_side = 'NICE' ORDER BY created_at ASC"
        )
        naughty_rows = self.db.fetch_all(
            "SELECT entry_id, display_name, recipient_email, note FROM nice_naughty_entries WHERE list_side = 'NAUGHTY' ORDER BY created_at ASC"
        )

        nice_payouts: list[dict[str, Any]] = []
        if nice_rows and pot > 0:
            base_share = pot // len(nice_rows)
            rem = pot - base_share * len(nice_rows)
            for idx, r in enumerate(nice_rows):
                amt = base_share + (1 if idx < rem else 0)
                day_num = (idx % 12) + 1
                nice_payouts.append(
                    {
                        "entry_id": r["entry_id"],
                        "display_name": r["display_name"],
                        "recipient_email": r["recipient_email"],
                        "christmas_day": day_num,
                        "gift_cents": amt,
                        "email_subject": f"Day {day_num} of Christmas: A Santa Claws Gift for {r['display_name']}!",
                    }
                )
        elif nice_rows:
            for idx, r in enumerate(nice_rows):
                nice_payouts.append(
                    {
                        "entry_id": r["entry_id"],
                        "display_name": r["display_name"],
                        "recipient_email": r["recipient_email"],
                        "christmas_day": (idx % 12) + 1,
                        "gift_cents": 0,
                        "email_subject": f"You're on the Santa Claws Nice List, {r['display_name']}!",
                    }
                )

        naughty_coal_emails = [
            {
                "entry_id": r["entry_id"],
                "display_name": r["display_name"],
                "recipient_email": r["recipient_email"],
                "christmas_day": (idx % 12) + 1,
                "gift_type": "VIRTUAL_LUMP_OF_COAL",
                "email_subject": f"Special Delivery from Santa Claws: 1 Virtual Lump of Coal for {r['display_name']}",
                "email_body": (
                    f"Ho ho... uh oh, {r['display_name']}! Someone placed your name on the Santa Claws Naughty List"
                    + (f" ({r['note']})" if r["note"] else "")
                    + ". Please accept this 100% carbon-neutral, artisanal Virtual Lump of Coal — and better luck next year!"
                ),
            }
            for idx, r in enumerate(naughty_rows)
        ]

        distributed_sum = sum(p["gift_cents"] for p in nice_payouts)
        return {
            "total_pot_cents": pot,
            "distributed_cents": distributed_sum,
            "drift_cents": (pot - distributed_sum) if nice_rows else 0,
            "nice_recipient_count": len(nice_payouts),
            "naughty_coal_count": len(naughty_coal_emails),
            "nice_payouts": nice_payouts,
            "naughty_coal_emails": naughty_coal_emails,
        }
