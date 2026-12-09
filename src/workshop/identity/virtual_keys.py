"""Per-Pod Virtual Scoped AI Key Manager with SHA-256 hashed storage, quotas, rotation, and kill-switch revocation."""

from __future__ import annotations

import hashlib
import json
import secrets
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

from workshop.config import TierLevel
from workshop.db.database import Database, utc_now


class VirtualKeyError(PermissionError):
    """Raised when a Pod virtual key is invalid, revoked, rate-limited, over token quota, or halted."""


VIRTUAL_KEYS_SCHEMA = """
CREATE TABLE IF NOT EXISTS pod_virtual_keys (
    key_id TEXT PRIMARY KEY,
    pod_id TEXT NOT NULL,
    tier INTEGER NOT NULL CHECK (tier BETWEEN 0 AND 3),
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    rpm_limit INTEGER NOT NULL DEFAULT 20,
    daily_token_cap INTEGER NOT NULL DEFAULT 20000,
    tokens_used_today INTEGER NOT NULL DEFAULT 0,
    day_key TEXT NOT NULL,
    allowed_models_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'ROTATED')),
    issued_by TEXT NOT NULL,
    revoke_reason TEXT,
    created_at TEXT NOT NULL,
    revoked_at TEXT
);
"""


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class VirtualKeyManager:
    """Issues, meters, rotates, and revokes scoped virtual API keys per Elf Pod."""

    def __init__(self, db: Database, clock: Callable[[], float] | None = None) -> None:
        self.db = db
        self.clock = clock or time.time
        self._minute_hits: dict[str, list[float]] = {}
        with self.db.transaction() as conn:
            conn.executescript(VIRTUAL_KEYS_SCHEMA)

    def mint_key(
        self,
        pod_id: str,
        tier: TierLevel = TierLevel.APPRENTICE,
        rpm_limit: int = 20,
        daily_token_cap: int = 20_000,
        allowed_models: list[str] | None = None,
        issued_by: str = "hitl",
    ) -> dict[str, Any]:
        if rpm_limit <= 0 or daily_token_cap <= 0:
            raise ValueError("rpm_limit and daily_token_cap must be > 0")

        key_id = f"vk_{uuid.uuid4().hex[:10]}"
        secret_part = secrets.token_urlsafe(24)
        prefix = f"sc_{pod_id[:8]}_{secret_part[:6]}"
        raw_token = f"sc_pod_{pod_id}_{secret_part}"
        key_hash = _hash_token(raw_token)
        day_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        with self.db.transaction() as conn:
            conn.execute(
                """
                INSERT INTO pod_virtual_keys
                (key_id, pod_id, tier, key_prefix, key_hash, rpm_limit, daily_token_cap,
                 tokens_used_today, day_key, allowed_models_json, status, issued_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'ACTIVE', ?, ?)
                """,
                (
                    key_id,
                    pod_id,
                    int(tier),
                    prefix,
                    key_hash,
                    rpm_limit,
                    daily_token_cap,
                    day_key,
                    json.dumps(allowed_models or []),
                    issued_by,
                    utc_now(),
                ),
            )
        self.db.log_audit(
            actor_id=issued_by,
            event_type="POD_VIRTUAL_KEY_MINTED",
            severity="INFO",
            details={"key_id": key_id, "pod_id": pod_id, "tier": int(tier), "key_prefix": prefix},
        )
        return {
            "key_id": key_id,
            "pod_id": pod_id,
            "tier": int(tier),
            "key_prefix": prefix,
            "token": raw_token,  # Returned ONCE at mint time; only SHA-256 hash stored in DB
            "rpm_limit": rpm_limit,
            "daily_token_cap": daily_token_cap,
        }

    def authorize_and_meter(
        self,
        raw_token: str,
        tokens_requested: int = 0,
        model_name: str | None = None,
    ) -> dict[str, Any]:
        if self.db.is_halted():
            raise VirtualKeyError("Workshop emergency_halt is active; all Pod virtual keys suspended.")

        key_hash = _hash_token(raw_token)
        row = self.db.fetch_one("SELECT * FROM pod_virtual_keys WHERE key_hash = ?", (key_hash,))
        if not row:
            raise VirtualKeyError("Invalid Pod virtual key.")
        if row["status"] != "ACTIVE":
            raise VirtualKeyError(f"Virtual key {row['key_id']} is {row['status']}.")

        allowed_models = json.loads(row["allowed_models_json"] or "[]")
        if model_name and allowed_models and model_name not in allowed_models:
            raise VirtualKeyError(f"Model '{model_name}' not permitted for key {row['key_id']}.")

        # Sliding 60-second RPM window
        now = self.clock()
        hits = [t for t in self._minute_hits.get(row["key_id"], []) if t > now - 60.0]
        if len(hits) >= int(row["rpm_limit"]):
            raise VirtualKeyError(f"RPM limit ({row['rpm_limit']}/min) exceeded for key {row['key_id']}.")

        # Daily UTC token cap
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        used_today = int(row["tokens_used_today"]) if row["day_key"] == today else 0
        if used_today + tokens_requested > int(row["daily_token_cap"]):
            raise VirtualKeyError(
                f"Daily token cap ({row['daily_token_cap']}) exceeded for key {row['key_id']} "
                f"(used={used_today}, requested={tokens_requested})."
            )

        hits.append(now)
        self._minute_hits[row["key_id"]] = hits
        new_used = used_today + tokens_requested
        with self.db.transaction() as conn:
            conn.execute(
                "UPDATE pod_virtual_keys SET tokens_used_today = ?, day_key = ? WHERE key_id = ?",
                (new_used, today, row["key_id"]),
            )
        return {
            "key_id": row["key_id"],
            "pod_id": row["pod_id"],
            "tier": int(row["tier"]),
            "tokens_used_today": new_used,
            "daily_token_cap": int(row["daily_token_cap"]),
            "rpm_used": len(hits),
            "rpm_limit": int(row["rpm_limit"]),
        }

    def revoke_key(
        self,
        key_id: str,
        reason: str = "revoked",
        revoked_by: str = "hitl",
        new_status: str = "REVOKED",
    ) -> bool:
        with self.db.transaction() as conn:
            cur = conn.execute(
                """
                UPDATE pod_virtual_keys
                SET status = ?, revoke_reason = ?, revoked_at = ?
                WHERE key_id = ? AND status = 'ACTIVE'
                """,
                (new_status, reason, utc_now(), key_id),
            )
            changed = cur.rowcount > 0
        if changed:
            self.db.log_audit(
                actor_id=revoked_by,
                event_type="POD_VIRTUAL_KEY_REVOKED",
                severity="WARN",
                details={"key_id": key_id, "reason": reason, "status": new_status},
            )
        return changed

    def rotate_key(self, key_id: str, rotated_by: str = "hitl") -> dict[str, Any]:
        """Atomically mark old key ROTATED and mint a fresh replacement with identical scope."""
        old = self.db.fetch_one("SELECT * FROM pod_virtual_keys WHERE key_id = ?", (key_id,))
        if not old:
            raise ValueError(f"Unknown key_id {key_id}")
        self.revoke_key(key_id, reason="key_rotation", revoked_by=rotated_by, new_status="ROTATED")
        return self.mint_key(
            pod_id=old["pod_id"],
            tier=TierLevel(int(old["tier"])),
            rpm_limit=int(old["rpm_limit"]),
            daily_token_cap=int(old["daily_token_cap"]),
            allowed_models=json.loads(old["allowed_models_json"] or "[]"),
            issued_by=rotated_by,
        )

    def revoke_all_active(self, reason: str = "emergency_halt", revoked_by: str = "hitl") -> int:
        with self.db.transaction() as conn:
            cur = conn.execute(
                """
                UPDATE pod_virtual_keys
                SET status = 'REVOKED', revoke_reason = ?, revoked_at = ?
                WHERE status = 'ACTIVE'
                """,
                (reason, utc_now()),
            )
            count = cur.rowcount
        if count:
            self.db.log_audit(
                actor_id=revoked_by,
                event_type="ALL_POD_KEYS_REVOKED",
                severity="CRITICAL",
                details={"count": count, "reason": reason},
            )
        return count

    def list_keys(self) -> list[dict[str, Any]]:
        """List virtual keys safely (never returns key_hash or plaintext token)."""
        return self.db.fetch_all(
            """
            SELECT key_id, pod_id, tier, key_prefix, rpm_limit, daily_token_cap,
                   tokens_used_today, day_key, status, issued_by, revoke_reason, created_at, revoked_at
            FROM pod_virtual_keys
            ORDER BY created_at DESC
            """
        )
