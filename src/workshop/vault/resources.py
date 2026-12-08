"""Non-monetary / in-kind Resource Vault and scoped revocable leases."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from workshop.config import DEFAULT_TIER_SPECS, ResourceType, TierLevel, TierSpec
from workshop.db.database import Database, utc_now


class LeaseViolationError(PermissionError):
    """Raised when an Elf attempts to lease or consume an unauthorized, revoked, or expired resource."""


class ResourceVaultService:
    """Manages non-monetary assets (tokens, tools, free tiers, software artifacts) and Elf leases."""

    def __init__(self, db: Database, tier_specs: dict[TierLevel, TierSpec] | None = None) -> None:
        self.db = db
        self.tier_specs = tier_specs or DEFAULT_TIER_SPECS

    def register_resource(
        self,
        name: str,
        resource_type: ResourceType,
        is_paid: bool = False,
        total_capacity: int = 1,
        donor_or_creator_id: str = "hitl",
        creator_elf_id: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> str:
        if total_capacity <= 0:
            raise ValueError("total_capacity must be > 0")
        resource_id = f"res_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO resources
                (resource_id, name, resource_type, is_paid, total_capacity, available_capacity,
                 donor_or_creator_id, creator_elf_id, metadata_json, active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                """,
                (
                    resource_id,
                    name,
                    resource_type.value,
                    1 if is_paid else 0,
                    total_capacity,
                    total_capacity,
                    donor_or_creator_id,
                    creator_elf_id,
                    json.dumps(metadata or {}),
                    utc_now(),
                ),
            )
        return resource_id

    def grant_lease(
        self,
        resource_id: str,
        elf_id: str,
        elf_tier: TierLevel,
        quota_units: int = 1,
        expires_at: str | None = None,
        granted_by: str = "santa",
    ) -> str:
        if quota_units <= 0:
            raise ValueError("quota_units must be > 0")

        resource = self.db.fetch_one("SELECT * FROM resources WHERE resource_id = ?", (resource_id,))
        if not resource or not resource["active"]:
            raise LeaseViolationError(f"Resource {resource_id} does not exist or is inactive.")

        spec = self.tier_specs[TierLevel(elf_tier)]
        res_type = ResourceType(resource["resource_type"])

        # Hard tier boundary checks
        if res_type not in spec.allowed_resource_types:
            self.db.log_audit(
                actor_id=elf_id,
                event_type="LEASE_TIER_BLOCKED",
                severity="BLOCK",
                details={"tier": int(elf_tier), "resource_type": res_type.value, "resource_id": resource_id},
            )
            raise LeaseViolationError(
                f"Tier {int(elf_tier)} ({spec.name}) cannot lease resource type {res_type.value}."
            )

        if bool(resource["is_paid"]) and not spec.can_lease_paid_resources:
            self.db.log_audit(
                actor_id=elf_id,
                event_type="PAID_LEASE_BLOCKED",
                severity="BLOCK",
                details={"tier": int(elf_tier), "resource_id": resource_id},
            )
            raise LeaseViolationError(
                f"Tier {int(elf_tier)} ({spec.name}) cannot lease paid resource {resource_id}."
            )

        if int(resource["available_capacity"]) < quota_units:
            raise LeaseViolationError(
                f"Insufficient capacity on {resource_id}: requested {quota_units}, available {resource['available_capacity']}"
            )

        lease_id = f"lease_{uuid.uuid4().hex[:12]}"
        with self.db.transaction() as conn:
            conn.execute(
                "UPDATE resources SET available_capacity = available_capacity - ? WHERE resource_id = ?",
                (quota_units, resource_id),
            )
            conn.execute(
                """
                INSERT INTO resource_leases
                (lease_id, resource_id, elf_id, quota_units, consumed_units, status, granted_by, granted_at, expires_at)
                VALUES (?, ?, ?, ?, 0, 'ACTIVE', ?, ?, ?)
                """,
                (lease_id, resource_id, elf_id, quota_units, granted_by, utc_now(), expires_at),
            )
        return lease_id

    def check_and_consume_lease(self, lease_id: str, elf_id: str, units: int = 1) -> dict[str, Any]:
        if units <= 0:
            raise ValueError("units must be > 0")
        lease = self.db.fetch_one("SELECT * FROM resource_leases WHERE lease_id = ?", (lease_id,))
        if not lease:
            raise LeaseViolationError(f"Unknown lease {lease_id}")
        if lease["elf_id"] != elf_id:
            raise LeaseViolationError(f"Lease {lease_id} does not belong to elf {elf_id}")
        if lease["status"] != "ACTIVE":
            raise LeaseViolationError(f"Lease {lease_id} is {lease['status']}, access denied")

        if lease["expires_at"]:
            exp = datetime.fromisoformat(lease["expires_at"])
            if datetime.now(timezone.utc) >= exp:
                self.revoke_lease(lease_id, reason="expired", revoked_by="system", new_status="EXPIRED")
                raise LeaseViolationError(f"Lease {lease_id} has expired")

        remaining = int(lease["quota_units"]) - int(lease["consumed_units"])
        if units > remaining:
            raise LeaseViolationError(f"Lease {lease_id} quota exceeded: requested {units}, remaining {remaining}")

        new_consumed = int(lease["consumed_units"]) + units
        new_status = "EXHAUSTED" if new_consumed >= int(lease["quota_units"]) else "ACTIVE"
        with self.db.transaction() as conn:
            conn.execute(
                "UPDATE resource_leases SET consumed_units = ?, status = ? WHERE lease_id = ?",
                (new_consumed, new_status, lease_id),
            )
        return {"lease_id": lease_id, "consumed_units": new_consumed, "status": new_status}

    def revoke_lease(
        self,
        lease_id: str,
        reason: str = "revoked",
        revoked_by: str = "santa",
        new_status: str = "REVOKED",
    ) -> None:
        lease = self.db.fetch_one("SELECT * FROM resource_leases WHERE lease_id = ?", (lease_id,))
        if not lease or lease["status"] != "ACTIVE":
            return
        unused = max(0, int(lease["quota_units"]) - int(lease["consumed_units"]))
        with self.db.transaction() as conn:
            conn.execute(
                "UPDATE resource_leases SET status = ?, revoke_reason = ?, revoked_at = ? WHERE lease_id = ?",
                (new_status, reason, utc_now(), lease_id),
            )
            if unused > 0:
                conn.execute(
                    "UPDATE resources SET available_capacity = available_capacity + ? WHERE resource_id = ?",
                    (unused, lease["resource_id"]),
                )
        self.db.log_audit(
            actor_id=revoked_by,
            event_type="LEASE_REVOKED",
            severity="INFO",
            details={"lease_id": lease_id, "elf_id": lease["elf_id"], "reason": reason},
        )

    def revoke_all_for_elf(self, elf_id: str, reason: str, revoked_by: str = "santa") -> int:
        active_leases = self.db.fetch_all(
            "SELECT lease_id FROM resource_leases WHERE elf_id = ? AND status = 'ACTIVE'",
            (elf_id,),
        )
        for row in active_leases:
            self.revoke_lease(row["lease_id"], reason=reason, revoked_by=revoked_by)
        return len(active_leases)

    def revoke_all_external(self, reason: str, revoked_by: str = "hitl") -> int:
        rows = self.db.fetch_all(
            """
            SELECT rl.lease_id
            FROM resource_leases rl
            JOIN resources r ON rl.resource_id = r.resource_id
            WHERE rl.status = 'ACTIVE'
              AND r.resource_type IN ('DISTRIBUTION_CHANNEL', 'TOOL_SUBSCRIPTION', 'FREE_TIER_ACCOUNT')
            """
        )
        for row in rows:
            self.revoke_lease(row["lease_id"], reason=reason, revoked_by=revoked_by)
        return len(rows)

    def list_resources(self) -> list[dict[str, Any]]:
        return self.db.fetch_all("SELECT * FROM resources ORDER BY created_at DESC")

    def list_leases(self, elf_id: str | None = None) -> list[dict[str, Any]]:
        if elf_id:
            return self.db.fetch_all(
                "SELECT * FROM resource_leases WHERE elf_id = ? ORDER BY granted_at DESC",
                (elf_id,),
            )
        return self.db.fetch_all("SELECT * FROM resource_leases ORDER BY granted_at DESC")
