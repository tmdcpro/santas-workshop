"""Artifact attribution tracker: credits Tier 0/1 creators when downstream Elves earn revenue."""

from __future__ import annotations

import uuid
from typing import Any

from workshop.db.database import Database, utc_now


class AttributionService:
    """Tracks reuse of internal Vault artifacts and propagates revenue attribution upstream."""

    def __init__(self, db: Database) -> None:
        self.db = db

    def record_reuse(
        self,
        source_artifact_id: str,
        consumer_elf_id: str,
        consumer_artifact_id: str | None = None,
        share_weight: float = 0.30,
    ) -> str:
        if not (0.0 < share_weight <= 1.0):
            raise ValueError("share_weight must be in (0.0, 1.0]")
        art = self.db.fetch_one("SELECT creator_elf_id FROM artifacts WHERE artifact_id = ?", (source_artifact_id,))
        if not art:
            raise ValueError(f"Unknown source artifact {source_artifact_id}")

        attribution_id = f"attr_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO artifact_attributions
                (attribution_id, source_artifact_id, source_elf_id, consumer_elf_id, consumer_artifact_id, share_weight, attributed_cents, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    attribution_id,
                    source_artifact_id,
                    art["creator_elf_id"],
                    consumer_elf_id,
                    consumer_artifact_id,
                    share_weight,
                    utc_now(),
                ),
            )
        return attribution_id

    def distribute_revenue(
        self,
        net_revenue_cents: int,
        consumer_elf_id: str,
        consumer_artifact_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """Propagate integer-cent attribution credit upstream to source artifact creators."""
        if net_revenue_cents <= 0:
            return []

        if consumer_artifact_id:
            links = self.db.fetch_all(
                "SELECT * FROM artifact_attributions WHERE consumer_artifact_id = ?",
                (consumer_artifact_id,),
            )
        else:
            links = self.db.fetch_all(
                "SELECT * FROM artifact_attributions WHERE consumer_elf_id = ?",
                (consumer_elf_id,),
            )

        if not links:
            return []

        total_weight = sum(float(l["share_weight"]) for l in links)
        scale = 1.0 if total_weight <= 1.0 else (1.0 / total_weight)

        credits: list[dict[str, Any]] = []
        now = utc_now()
        with self.db.transaction() as conn:
            for link in links:
                credit_cents = int(round(net_revenue_cents * float(link["share_weight"]) * scale))
                if credit_cents <= 0:
                    continue
                conn.execute(
                    "UPDATE artifact_attributions SET attributed_cents = attributed_cents + ? WHERE attribution_id = ?",
                    (credit_cents, link["attribution_id"]),
                )
                conn.execute(
                    "UPDATE elves SET total_attribution_cents = total_attribution_cents + ?, updated_at = ? WHERE elf_id = ?",
                    (credit_cents, now, link["source_elf_id"]),
                )
                credits.append(
                    {
                        "attribution_id": link["attribution_id"],
                        "source_elf_id": link["source_elf_id"],
                        "source_artifact_id": link["source_artifact_id"],
                        "credit_cents": credit_cents,
                    }
                )
        return credits
