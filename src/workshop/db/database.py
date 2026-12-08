"""SQLite database management, schema, and integrity triggers."""

from __future__ import annotations

import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from workshop.config import ActionClass, AutonomyMode, DEFAULT_AUTONOMY_MATRIX, TierLevel


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS system_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS genomes (
    genome_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    lane TEXT NOT NULL,
    strategy_hypothesis TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    parameters_json TEXT NOT NULL DEFAULT '{}',
    parent_ids_json TEXT NOT NULL DEFAULT '[]',
    generation INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS elves (
    elf_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tier INTEGER NOT NULL CHECK (tier BETWEEN 0 AND 3),
    genome_id TEXT NOT NULL REFERENCES genomes(genome_id),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RETIRED', 'QUARANTINED', 'PAUSED')),
    fitness_score REAL NOT NULL DEFAULT 0.0,
    total_revenue_cents INTEGER NOT NULL DEFAULT 0,
    total_attribution_cents INTEGER NOT NULL DEFAULT 0,
    total_cost_cents INTEGER NOT NULL DEFAULT 0,
    validated_signals INTEGER NOT NULL DEFAULT 0,
    violation_count INTEGER NOT NULL DEFAULT 0,
    cycles_active INTEGER NOT NULL DEFAULT 0,
    consecutive_negative_cycles INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
    run_id TEXT PRIMARY KEY,
    elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    cycle_number INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('RUNNING', 'COMPLETED', 'PENDING_HITL', 'HALTED_BUDGET', 'BLOCKED_POLICY', 'FAILED', 'KILLED')),
    model_used TEXT NOT NULL,
    tokens_used INTEGER NOT NULL DEFAULT 0,
    cost_cents INTEGER NOT NULL DEFAULT 0,
    revenue_cents INTEGER NOT NULL DEFAULT 0,
    signal_score REAL NOT NULL DEFAULT 0.0,
    output_json TEXT NOT NULL DEFAULT '{}',
    error_message TEXT,
    started_at TEXT NOT NULL,
    finished_at TEXT
);

CREATE TABLE IF NOT EXISTS ledger_entries (
    entry_id TEXT PRIMARY KEY,
    tx_group_id TEXT NOT NULL,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('INFLOW_GROSS', 'FEE', 'ALLOCATION', 'SPEND', 'HITL_DISBURSEMENT')),
    pool TEXT CHECK (pool IN ('GIVING_LOCKBOX', 'REINVESTMENT_POOL', 'OPS_BUFFER')),
    amount_cents INTEGER NOT NULL,
    actor_id TEXT NOT NULL,
    actor_type TEXT NOT NULL CHECK (actor_type IN ('SYSTEM', 'SANTA', 'ELF', 'HITL', 'HITL_DISBURSEMENT')),
    source_or_purpose TEXT NOT NULL,
    elf_id TEXT REFERENCES elves(elf_id),
    artifact_id TEXT,
    run_id TEXT REFERENCES runs(run_id),
    approval_id TEXT,
    external_ref TEXT,
    created_at TEXT NOT NULL
);

-- Storage-layer defense-in-depth: block ANY non-HITL debit on GIVING_LOCKBOX
CREATE TRIGGER IF NOT EXISTS prevent_lockbox_agent_debit
BEFORE INSERT ON ledger_entries
WHEN NEW.pool = 'GIVING_LOCKBOX'
  AND NEW.amount_cents < 0
  AND NEW.actor_type != 'HITL_DISBURSEMENT'
BEGIN
    SELECT RAISE(ABORT, 'LOCKBOX_IMMUTABLE: Only HITL_DISBURSEMENT may debit GIVING_LOCKBOX');
END;

CREATE TABLE IF NOT EXISTS resources (
    resource_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    resource_type TEXT NOT NULL CHECK (resource_type IN (
        'COMPUTE_TOKENS', 'TOOL_SUBSCRIPTION', 'FREE_TIER_ACCOUNT',
        'SOFTWARE_ARTIFACT', 'DISTRIBUTION_CHANNEL'
    )),
    is_paid INTEGER NOT NULL DEFAULT 0 CHECK (is_paid IN (0, 1)),
    total_capacity INTEGER NOT NULL DEFAULT 1,
    available_capacity INTEGER NOT NULL DEFAULT 1,
    donor_or_creator_id TEXT NOT NULL,
    creator_elf_id TEXT REFERENCES elves(elf_id),
    metadata_json TEXT NOT NULL DEFAULT '{}',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resource_leases (
    lease_id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL REFERENCES resources(resource_id),
    elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    quota_units INTEGER NOT NULL DEFAULT 1,
    consumed_units INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED', 'EXHAUSTED')),
    granted_by TEXT NOT NULL,
    revoke_reason TEXT,
    granted_at TEXT NOT NULL,
    expires_at TEXT,
    revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS artifacts (
    artifact_id TEXT PRIMARY KEY,
    creator_elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    artifact_type TEXT NOT NULL,
    lane TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    content_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'VALIDATED', 'PUBLISHED_VAULT', 'PENDING_HITL', 'LIVE', 'REJECTED')),
    revenue_cents INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS artifact_attributions (
    attribution_id TEXT PRIMARY KEY,
    source_artifact_id TEXT NOT NULL REFERENCES artifacts(artifact_id),
    source_elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    consumer_elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    consumer_artifact_id TEXT REFERENCES artifacts(artifact_id),
    share_weight REAL NOT NULL DEFAULT 0.3,
    attributed_cents INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approval_requests (
    approval_id TEXT PRIMARY KEY,
    elf_id TEXT NOT NULL REFERENCES elves(elf_id),
    run_id TEXT REFERENCES runs(run_id),
    tier INTEGER NOT NULL,
    action_class TEXT NOT NULL,
    title TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    estimated_cost_cents INTEGER NOT NULL DEFAULT 0,
    nice_list_report_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'AUTO_APPROVED')),
    reviewer_notes TEXT,
    created_at TEXT NOT NULL,
    decided_at TEXT
);

CREATE TABLE IF NOT EXISTS autonomy_policies (
    tier INTEGER NOT NULL,
    action_class TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('HITL_REQUIRED', 'AUTO_WITH_NOTIFY', 'AUTONOMOUS')),
    clean_approval_streak INTEGER NOT NULL DEFAULT 0,
    violation_count INTEGER NOT NULL DEFAULT 0,
    cumulative_net_roi REAL NOT NULL DEFAULT 0.0,
    last_transition_reason TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (tier, action_class)
);

CREATE TABLE IF NOT EXISTS workshop_memory (
    memory_id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    lane TEXT NOT NULL,
    source_elf_id TEXT,
    lesson TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
    audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARN', 'BLOCK', 'CRITICAL')),
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS giveaway_recipients (
    recipient_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('VERIFIED_CHARITY', 'CLASSROOM_PROJECT', 'VETTED_WISHLIST', 'DIRECT_MUTUAL_AID')),
    verification_ref TEXT NOT NULL,
    description TEXT NOT NULL,
    vetted INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS giveaway_votes (
    vote_id TEXT PRIMARY KEY,
    recipient_id TEXT NOT NULL REFERENCES giveaway_recipients(recipient_id),
    voter_id TEXT NOT NULL,
    weight INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE(recipient_id, voter_id)
);

CREATE TABLE IF NOT EXISTS giveaway_disbursements (
    disbursement_id TEXT PRIMARY KEY,
    recipient_id TEXT NOT NULL REFERENCES giveaway_recipients(recipient_id),
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    status TEXT NOT NULL CHECK (status IN ('COMMITTED', 'SETTLED')),
    receipt_ref TEXT NOT NULL,
    ledger_entry_id TEXT REFERENCES ledger_entries(entry_id),
    created_at TEXT NOT NULL
);
"""


class Database:
    """Thread-safe SQLite database wrapper with WAL mode and audit helpers."""

    def __init__(self, db_path: str | Path = ":memory:") -> None:
        self.db_path = str(db_path)
        self._lock = threading.RLock()
        if self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._initialize()

    def _initialize(self) -> None:
        with self._lock:
            if self.db_path != ":memory:":
                self._conn.execute("PRAGMA journal_mode = WAL;")
            self._conn.execute("PRAGMA foreign_keys = ON;")
            self._conn.executescript(SCHEMA_SQL)
            now = utc_now()
            self._conn.execute(
                "INSERT OR IGNORE INTO system_state (key, value, updated_at) VALUES (?, ?, ?)",
                ("emergency_halt", "false", now),
            )
            self._conn.execute(
                "INSERT OR IGNORE INTO system_state (key, value, updated_at) VALUES (?, ?, ?)",
                ("cycle_number", "0", now),
            )
            # Seed default autonomy matrix
            for (tier, action_class), mode in DEFAULT_AUTONOMY_MATRIX.items():
                self._conn.execute(
                    """
                    INSERT OR IGNORE INTO autonomy_policies
                    (tier, action_class, mode, clean_approval_streak, violation_count, cumulative_net_roi, last_transition_reason, updated_at)
                    VALUES (?, ?, ?, 0, 0, 0.0, 'default_seed', ?)
                    """,
                    (int(tier), action_class.value, mode.value, now),
                )
            # Ensure LOCKBOX_WITHDRAW is permanently HITL_REQUIRED across all tiers
            for tier in TierLevel:
                self._conn.execute(
                    """
                    INSERT OR IGNORE INTO autonomy_policies
                    (tier, action_class, mode, clean_approval_streak, violation_count, cumulative_net_roi, last_transition_reason, updated_at)
                    VALUES (?, ?, ?, 0, 0, 0.0, 'immutable_lockbox_policy', ?)
                    """,
                    (int(tier), ActionClass.LOCKBOX_WITHDRAW.value, AutonomyMode.HITL_REQUIRED.value, now),
                )
            self._conn.commit()

    @contextmanager
    def transaction(self) -> Iterator[sqlite3.Connection]:
        with self._lock:
            try:
                yield self._conn
                self._conn.commit()
            except Exception:
                self._conn.rollback()
                raise

    def fetch_one(self, query: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(query, params).fetchone()
            return dict(row) if row is not None else None

    def fetch_all(self, query: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(query, params).fetchall()
            return [dict(r) for r in rows]

    def execute(self, query: str, params: tuple[Any, ...] = ()) -> None:
        with self.transaction() as conn:
            conn.execute(query, params)

    def log_audit(
        self,
        actor_id: str,
        event_type: str,
        severity: str = "INFO",
        details: dict[str, Any] | None = None,
    ) -> None:
        with self.transaction() as conn:
            conn.execute(
                "INSERT INTO audit_log (actor_id, event_type, severity, details_json, created_at) VALUES (?, ?, ?, ?, ?)",
                (actor_id, event_type, severity, json.dumps(details or {}), utc_now()),
            )

    def get_state(self, key: str, default: str = "") -> str:
        row = self.fetch_one("SELECT value FROM system_state WHERE key = ?", (key,))
        return row["value"] if row else default

    def set_state(self, key: str, value: str) -> None:
        with self.transaction() as conn:
            conn.execute(
                """
                INSERT INTO system_state (key, value, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (key, value, utc_now()),
            )

    def is_halted(self) -> bool:
        return self.get_state("emergency_halt", "false").lower() == "true"

    def close(self) -> None:
        with self._lock:
            self._conn.close()
