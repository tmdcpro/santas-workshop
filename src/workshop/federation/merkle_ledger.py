"""Ed25519-signed, SHA-256 hash-chained Merkle JSONL ledger for Santa Claws Federation."""

from __future__ import annotations

import base64
import hashlib
import json
import os
import uuid
from pathlib import Path
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from pydantic import BaseModel, Field

from workshop.db.database import Database, utc_now


GENESIS_HASH = "GENESIS"


class NodeIdentity:
    """Holds a Workshop node's Ed25519 signing keypair and public node identifier."""

    def __init__(self, node_id: str, private_key: Ed25519PrivateKey) -> None:
        self.node_id = node_id
        self._private_key = private_key
        pub_bytes = private_key.public_key().public_bytes(
            encoding=serialization.Encoding.Raw,
            format=serialization.PublicFormat.Raw,
        )
        self.public_key_b64 = base64.b64encode(pub_bytes).decode("ascii")

    def sign(self, message: bytes) -> str:
        sig = self._private_key.sign(message)
        return base64.b64encode(sig).decode("ascii")

    def save(self, identity_dir: str | Path) -> Path:
        root = Path(identity_dir)
        root.mkdir(parents=True, exist_ok=True)
        pem_path = root / f"{self.node_id}.private.pem"
        pem_bytes = self._private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        pem_path.write_bytes(pem_bytes)
        try:
            os.chmod(pem_path, 0o600)
        except OSError:
            pass
        pub_path = root / f"{self.node_id}.public.json"
        pub_path.write_text(
            json.dumps({"node_id": self.node_id, "public_key_b64": self.public_key_b64}, indent=2),
            encoding="utf-8",
        )
        return pem_path


def generate_node_identity(node_id: str) -> NodeIdentity:
    return NodeIdentity(node_id=node_id, private_key=Ed25519PrivateKey.generate())


def load_or_create_identity(identity_dir: str | Path, node_id: str = "santa-local") -> NodeIdentity:
    root = Path(identity_dir)
    pem_path = root / f"{node_id}.private.pem"
    if pem_path.exists():
        loaded = serialization.load_pem_private_key(pem_path.read_bytes(), password=None)
        if not isinstance(loaded, Ed25519PrivateKey):
            raise ValueError(f"Expected Ed25519 private key in {pem_path}")
        return NodeIdentity(node_id=node_id, private_key=loaded)
    ident = generate_node_identity(node_id)
    ident.save(root)
    return ident


def _canonical_event_hash(
    seq: int,
    event_id: str,
    node_id: str,
    timestamp_utc: str,
    event_type: str,
    amount_cents: int,
    payload: dict[str, Any],
    prev_hash: str,
) -> str:
    canonical = json.dumps(
        {
            "seq": seq,
            "event_id": event_id,
            "node_id": node_id,
            "timestamp_utc": timestamp_utc,
            "event_type": event_type,
            "amount_cents": amount_cents,
            "payload": payload,
            "prev_hash": prev_hash,
        },
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


class FederatedEvent(BaseModel):
    seq: int = Field(ge=1)
    event_id: str
    node_id: str
    timestamp_utc: str
    event_type: str
    amount_cents: int = 0
    payload: dict[str, Any] = Field(default_factory=dict)
    prev_hash: str
    event_hash: str
    public_key_b64: str
    signature_b64: str


class VerificationReport(BaseModel):
    valid: bool
    node_id: str | None = None
    event_count: int = 0
    merkle_head_hash: str = GENESIS_HASH
    public_key_b64: str | None = None
    errors: list[str] = Field(default_factory=list)
    totals_cents: dict[str, int] = Field(default_factory=dict)
    skill_count: int = 0


def verify_chain_events(
    events: list[FederatedEvent | dict[str, Any]],
    expected_public_key_b64: str | None = None,
) -> VerificationReport:
    """Independently verify monotonic sequence, SHA-256 hash chaining, and Ed25519 signatures."""
    if not events:
        return VerificationReport(valid=True, event_count=0, merkle_head_hash=GENESIS_HASH)

    errors: list[str] = []
    totals: dict[str, int] = {}
    skill_count = 0
    prev_hash = GENESIS_HASH
    pinned_pubkey = expected_public_key_b64
    node_id: str | None = None

    for idx, raw in enumerate(events, start=1):
        try:
            ev = raw if isinstance(raw, FederatedEvent) else FederatedEvent.model_validate(raw)
        except Exception as exc:
            errors.append(f"seq {idx}: schema error ({exc})")
            continue

        if node_id is None:
            node_id = ev.node_id
        elif ev.node_id != node_id:
            errors.append(f"seq {idx}: node_id mismatch ({ev.node_id} != {node_id})")

        if ev.seq != idx:
            errors.append(f"seq {idx}: expected seq={idx}, got {ev.seq}")

        if ev.prev_hash != prev_hash:
            errors.append(f"seq {idx}: prev_hash mismatch ({ev.prev_hash[:12]} != {prev_hash[:12]})")

        # Pin public key across the entire node chain
        if pinned_pubkey is None:
            pinned_pubkey = ev.public_key_b64
        elif ev.public_key_b64 != pinned_pubkey:
            errors.append(f"seq {idx}: public_key_b64 changed mid-chain or did not match pinned key")

        expected_hash = _canonical_event_hash(
            seq=ev.seq,
            event_id=ev.event_id,
            node_id=ev.node_id,
            timestamp_utc=ev.timestamp_utc,
            event_type=ev.event_type,
            amount_cents=ev.amount_cents,
            payload=ev.payload,
            prev_hash=ev.prev_hash,
        )
        if ev.event_hash != expected_hash:
            errors.append(f"seq {idx}: SHA-256 event_hash tamper detected")

        # Verify Ed25519 cryptographic signature
        try:
            pub = Ed25519PublicKey.from_public_bytes(base64.b64decode(ev.public_key_b64))
            sig = base64.b64decode(ev.signature_b64)
            pub.verify(sig, ev.event_hash.encode("utf-8"))
        except (InvalidSignature, ValueError) as exc:
            errors.append(f"seq {idx}: invalid Ed25519 signature ({exc})")

        prev_hash = ev.event_hash
        totals[ev.event_type] = totals.get(ev.event_type, 0) + ev.amount_cents
        if ev.event_type == "SKILL_PUBLISHED":
            skill_count += 1

    return VerificationReport(
        valid=len(errors) == 0,
        node_id=node_id,
        event_count=len(events),
        merkle_head_hash=prev_hash,
        public_key_b64=pinned_pubkey,
        errors=errors,
        totals_cents=totals,
        skill_count=skill_count,
    )


def verify_chain_file(path: str | Path, expected_public_key_b64: str | None = None) -> VerificationReport:
    p = Path(path)
    if not p.exists():
        return VerificationReport(valid=True, event_count=0, merkle_head_hash=GENESIS_HASH)
    events: list[dict[str, Any]] = []
    for line_no, line in enumerate(p.read_text(encoding="utf-8").splitlines(), start=1):
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError as exc:
            return VerificationReport(valid=False, errors=[f"line {line_no}: invalid JSON ({exc})"])
    return verify_chain_events(events, expected_public_key_b64=expected_public_key_b64)


class FederatedMerkleLog:
    """Manages one Workshop node's append-only Ed25519-signed Merkle JSONL snapshot."""

    def __init__(self, identity: NodeIdentity, snapshots_dir: str | Path) -> None:
        self.identity = identity
        self.snapshots_dir = Path(snapshots_dir)
        self.snapshots_dir.mkdir(parents=True, exist_ok=True)
        self.snapshot_path = self.snapshots_dir / f"{identity.node_id}.jsonl"

    def read_events(self) -> list[FederatedEvent]:
        if not self.snapshot_path.exists():
            return []
        events: list[FederatedEvent] = []
        for line in self.snapshot_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line:
                events.append(FederatedEvent.model_validate_json(line))
        return events

    def append_event(
        self,
        event_type: str,
        amount_cents: int = 0,
        payload: dict[str, Any] | None = None,
    ) -> FederatedEvent:
        existing = self.read_events()
        seq = len(existing) + 1
        prev_hash = existing[-1].event_hash if existing else GENESIS_HASH
        event_id = f"fev_{uuid.uuid4().hex[:12]}"
        ts = utc_now()
        clean_payload = payload or {}

        ev_hash = _canonical_event_hash(
            seq=seq,
            event_id=event_id,
            node_id=self.identity.node_id,
            timestamp_utc=ts,
            event_type=event_type,
            amount_cents=amount_cents,
            payload=clean_payload,
            prev_hash=prev_hash,
        )
        sig_b64 = self.identity.sign(ev_hash.encode("utf-8"))
        event = FederatedEvent(
            seq=seq,
            event_id=event_id,
            node_id=self.identity.node_id,
            timestamp_utc=ts,
            event_type=event_type,
            amount_cents=amount_cents,
            payload=clean_payload,
            prev_hash=prev_hash,
            event_hash=ev_hash,
            public_key_b64=self.identity.public_key_b64,
            signature_b64=sig_b64,
        )
        with self.snapshot_path.open("a", encoding="utf-8") as fh:
            fh.write(event.model_dump_json() + "\n")
        return event

    def sync_from_db(self, db: Database) -> dict[str, Any]:
        """Idempotently export verified Lockbox allocations, charity disbursements, and crystallized skills."""
        existing = self.read_events()
        exported_refs = {str(e.payload.get("source_ref")) for e in existing if "source_ref" in e.payload}
        appended = 0

        # 1. Verified GIVING_LOCKBOX allocations
        alloc_rows = db.fetch_all(
            """
            SELECT entry_id, amount_cents, source_or_purpose, elf_id, external_ref
            FROM ledger_entries
            WHERE entry_type = 'ALLOCATION' AND pool = 'GIVING_LOCKBOX'
            ORDER BY created_at ASC, entry_id ASC
            """
        )
        for r in alloc_rows:
            ref = f"ledger:{r['entry_id']}"
            if ref in exported_refs:
                continue
            self.append_event(
                event_type="LOCKBOX_ALLOCATED",
                amount_cents=int(r["amount_cents"]),
                payload={
                    "source_ref": ref,
                    "source": r["source_or_purpose"],
                    "elf_id": r["elf_id"],
                    "external_ref": r["external_ref"],
                },
            )
            exported_refs.add(ref)
            appended += 1

        # 2. Verified HITL charity disbursements with receipts
        disb_rows = db.fetch_all(
            """
            SELECT disbursement_id, recipient_id, amount_cents, status, receipt_ref
            FROM giveaway_disbursements
            ORDER BY created_at ASC, disbursement_id ASC
            """
        )
        for r in disb_rows:
            ref = f"disb:{r['disbursement_id']}"
            if ref in exported_refs:
                continue
            self.append_event(
                event_type="CHARITY_DISBURSED",
                amount_cents=int(r["amount_cents"]),
                payload={
                    "source_ref": ref,
                    "recipient_id": r["recipient_id"],
                    "receipt_ref": r["receipt_ref"],
                    "status": r["status"],
                },
            )
            exported_refs.add(ref)
            appended += 1

        # 3. Crystallized Hermes SKILL.md artifacts published to Vault
        skill_rows = db.fetch_all(
            """
            SELECT artifact_id, creator_elf_id, lane, title, summary
            FROM artifacts
            WHERE artifact_type = 'crystallized_skill' AND status = 'PUBLISHED_VAULT'
            ORDER BY created_at ASC, artifact_id ASC
            """
        )
        for r in skill_rows:
            ref = f"skill:{r['artifact_id']}"
            if ref in exported_refs:
                continue
            self.append_event(
                event_type="SKILL_PUBLISHED",
                amount_cents=0,
                payload={
                    "source_ref": ref,
                    "creator_elf_id": r["creator_elf_id"],
                    "lane": r["lane"],
                    "title": r["title"],
                },
            )
            exported_refs.add(ref)
            appended += 1

        report = verify_chain_file(self.snapshot_path, expected_public_key_b64=self.identity.public_key_b64)
        return {
            "node_id": self.identity.node_id,
            "newly_appended": appended,
            "snapshot_path": str(self.snapshot_path),
            "verification": report.model_dump(),
        }


class FederationAggregator:
    """Verifies snapshots across independent Santa Claws nodes and builds a tamper-resistant global rollup."""

    def __init__(
        self,
        snapshots_dir: str | Path,
        pinned_node_keys: dict[str, str] | None = None,
    ) -> None:
        self.snapshots_dir = Path(snapshots_dir)
        self.pinned_node_keys = pinned_node_keys or {}

    def compute_global_rollup(self) -> dict[str, Any]:
        verified_nodes: list[dict[str, Any]] = []
        quarantined_nodes: list[dict[str, Any]] = []
        global_lockbox_allocated_cents = 0
        global_disbursed_cents = 0
        global_skills_published = 0

        if self.snapshots_dir.exists():
            for snap in sorted(self.snapshots_dir.glob("*.jsonl")):
                node_name = snap.stem
                expected_key = self.pinned_node_keys.get(node_name)
                report = verify_chain_file(snap, expected_public_key_b64=expected_key)

                if report.valid:
                    alloc = report.totals_cents.get("LOCKBOX_ALLOCATED", 0)
                    disb = report.totals_cents.get("CHARITY_DISBURSED", 0)
                    global_lockbox_allocated_cents += alloc
                    global_disbursed_cents += disb
                    global_skills_published += report.skill_count
                    verified_nodes.append(
                        {
                            "node_id": report.node_id or node_name,
                            "event_count": report.event_count,
                            "merkle_head_hash": report.merkle_head_hash,
                            "public_key_b64": report.public_key_b64,
                            "lockbox_allocated_cents": alloc,
                            "charity_disbursed_cents": disb,
                            "skills_published": report.skill_count,
                        }
                    )
                else:
                    quarantined_nodes.append(
                        {
                            "node_id": report.node_id or node_name,
                            "snapshot": snap.name,
                            "errors": report.errors,
                        }
                    )

        return {
            "verified_node_count": len(verified_nodes),
            "quarantined_node_count": len(quarantined_nodes),
            "global_lockbox_allocated_cents": global_lockbox_allocated_cents,
            "global_charity_disbursed_cents": global_disbursed_cents,
            "global_lockbox_remaining_cents": max(0, global_lockbox_allocated_cents - global_disbursed_cents),
            "global_skills_published": global_skills_published,
            "verified_nodes": verified_nodes,
            "quarantined_nodes": quarantined_nodes,
        }
