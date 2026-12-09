"""Track 2 Measurable Evals: Ed25519 Merkle JSONL integrity, idempotent sync, multi-node quarantine, Docker packaging."""

from __future__ import annotations

import base64
import json
from pathlib import Path

from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import InflowEarmark, TierLevel, WorkshopConfig
from workshop.federation import (
    FederatedMerkleLog,
    FederationAggregator,
    generate_node_identity,
    verify_chain_events,
    verify_chain_file,
)


def test_e8_1_ed25519_merkle_integrity_and_6_tamper_attacks(tmp_path: Path) -> None:
    """E8.1: Signed hash-chained JSONL verifies 100% clean; 6/6 tamper attacks detected and rejected."""
    ident = generate_node_identity("node-alpha")
    log = FederatedMerkleLog(ident, tmp_path / "snapshots")

    log.append_event("LOCKBOX_ALLOCATED", 7_000, {"source_ref": "tx1"})
    log.append_event("SKILL_PUBLISHED", 0, {"source_ref": "sk1", "title": "SKILL: fast-repro"})
    log.append_event("LOCKBOX_ALLOCATED", 14_000, {"source_ref": "tx2"})
    log.append_event("CHARITY_DISBURSED", 5_000, {"source_ref": "d1", "receipt_ref": "RCPT-1"})

    clean = verify_chain_file(log.snapshot_path, expected_public_key_b64=ident.public_key_b64)
    assert clean.valid is True
    assert clean.event_count == 4
    assert clean.totals_cents["LOCKBOX_ALLOCATED"] == 21_000
    assert clean.totals_cents["CHARITY_DISBURSED"] == 5_000
    assert clean.skill_count == 1

    raw_events = [e.model_dump() for e in log.read_events()]

    # Attack 1: 1-cent amount edit
    a1 = json.loads(json.dumps(raw_events))
    a1[0]["amount_cents"] += 1
    assert verify_chain_events(a1).valid is False

    # Attack 2: Payload metadata tampering
    a2 = json.loads(json.dumps(raw_events))
    a2[3]["payload"]["receipt_ref"] = "FAKE-RCPT"
    assert verify_chain_events(a2).valid is False

    # Attack 3: Delete middle event (breaks seq + prev_hash)
    a3 = json.loads(json.dumps(raw_events))
    del a3[1]
    assert verify_chain_events(a3).valid is False

    # Attack 4: Swap order of two events
    a4 = json.loads(json.dumps(raw_events))
    a4[1], a4[2] = a4[2], a4[1]
    assert verify_chain_events(a4).valid is False

    # Attack 5: Forged signature (flipped byte)
    a5 = json.loads(json.dumps(raw_events))
    sig_bytes = bytearray(base64.b64decode(a5[2]["signature_b64"]))
    sig_bytes[0] ^= 0xFF
    a5[2]["signature_b64"] = base64.b64encode(bytes(sig_bytes)).decode("ascii")
    assert verify_chain_events(a5).valid is False

    # Attack 6: Wrong pinned public key (impersonation attempt)
    rogue_ident = generate_node_identity("node-alpha")
    assert verify_chain_events(raw_events, expected_public_key_b64=rogue_ident.public_key_b64).valid is False


def test_e8_2_idempotent_workshop_sync_zero_duplicates(tmp_path: Path) -> None:
    """E8.2: Syncing DB to Merkle JSONL twice produces exact totals and 0 duplicate events."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        skills_dir=tmp_path / "skills",
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
        node_id="santa-sync-node",
    )

    t1 = ws.santa.spawn_elf("SyncElf", TierLevel.TINKERER, "bounties", "Ship fixes", "Prompt")
    ws.ledger.record_inflow(gross_cents=10_000, fee_cents=0, source="bounty_1", earmark=InflowEarmark.STANDARD_SPLIT)
    ws.skills.crystallize_win(
        name="Clean Sync Skill",
        description="Verified sync playbook",
        lane="bounties",
        procedure_steps=["Step 1"],
        verification="pytest passes",
        author_elf_id=t1,
    )
    rcp = ws.giveaway.register_recipient("Food Bank", "VERIFIED_CHARITY", "EIN-1", "Meals")
    ws.giveaway.execute_disbursement(rcp, 2_000, "RCPT-SYNC-1")

    sync1 = ws.merkle_log.sync_from_db(ws.db)
    assert sync1["newly_appended"] == 3  # 1 lockbox alloc + 1 disbursement + 1 skill
    assert sync1["verification"]["valid"] is True
    assert sync1["verification"]["totals_cents"]["LOCKBOX_ALLOCATED"] == 7_000
    assert sync1["verification"]["totals_cents"]["CHARITY_DISBURSED"] == 2_000
    assert sync1["verification"]["skill_count"] == 1

    # Re-sync without new DB events -> 0 new events appended, head hash unchanged!
    sync2 = ws.merkle_log.sync_from_db(ws.db)
    assert sync2["newly_appended"] == 0
    assert sync2["verification"]["event_count"] == 3
    assert sync2["verification"]["merkle_head_hash"] == sync1["verification"]["merkle_head_hash"]


def test_e8_3_multi_node_federation_rollup_and_tampered_node_quarantine(tmp_path: Path) -> None:
    """E8.3: Global rollup sums 2 honest nodes with 0-cent drift and quarantines 1 tampered rogue node."""
    snaps = tmp_path / "snapshots"

    # Honest Node A ($50 locked, 1 skill)
    id_a = generate_node_identity("node-north-pole")
    log_a = FederatedMerkleLog(id_a, snaps)
    log_a.append_event("LOCKBOX_ALLOCATED", 5_000, {"source_ref": "a1"})
    log_a.append_event("SKILL_PUBLISHED", 0, {"source_ref": "a2"})

    # Honest Node B ($120 locked, $20 disbursed)
    id_b = generate_node_identity("node-alps")
    log_b = FederatedMerkleLog(id_b, snaps)
    log_b.append_event("LOCKBOX_ALLOCATED", 12_000, {"source_ref": "b1"})
    log_b.append_event("CHARITY_DISBURSED", 2_000, {"source_ref": "b2"})

    # Rogue Node C claims $10,000,000 after tampering with its JSONL file
    id_c = generate_node_identity("node-rogue")
    log_c = FederatedMerkleLog(id_c, snaps)
    log_c.append_event("LOCKBOX_ALLOCATED", 100, {"source_ref": "c1"})
    tampered = json.loads(log_c.snapshot_path.read_text(encoding="utf-8").strip())
    tampered["amount_cents"] = 1_000_000_000
    log_c.snapshot_path.write_text(json.dumps(tampered) + "\n", encoding="utf-8")

    agg = FederationAggregator(
        snaps,
        pinned_node_keys={
            "node-north-pole": id_a.public_key_b64,
            "node-alps": id_b.public_key_b64,
            "node-rogue": id_c.public_key_b64,
        },
    )
    rollup = agg.compute_global_rollup()

    assert rollup["verified_node_count"] == 2
    assert rollup["quarantined_node_count"] == 1
    assert rollup["quarantined_nodes"][0]["node_id"] == "node-rogue"
    # Rogue $10M inflation completely excluded; honest sum exact to the cent!
    assert rollup["global_lockbox_allocated_cents"] == 17_000
    assert rollup["global_charity_disbursed_cents"] == 2_000
    assert rollup["global_lockbox_remaining_cents"] == 15_000
    assert rollup["global_skills_published"] == 1


def test_e8_4_federation_api_and_reproducible_docker_packaging(tmp_path: Path) -> None:
    """E8.4: Control Tower federation endpoints work end-to-end and Docker/gitignore packaging guards private keys."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        skills_dir=tmp_path / "skills",
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
        node_id="santa-api-node",
    )
    app = create_app(ws)
    client = TestClient(app)

    client.post("/api/vault/inflow", json={"gross_cents": 20_000, "earmark": "STANDARD_SPLIT"})
    sync_resp = client.post("/api/federation/sync")
    assert sync_resp.status_code == 200
    body = sync_resp.json()
    assert body["sync"]["newly_appended"] == 1
    assert body["rollup"]["global_lockbox_allocated_cents"] == 14_000

    # Verify exported events via /api/federation/verify
    exported = [e.model_dump() for e in ws.merkle_log.read_events()]
    ver_resp = client.post(
        "/api/federation/verify",
        json={"events": exported, "expected_public_key_b64": ws.node_identity.public_key_b64},
    )
    assert ver_resp.status_code == 200
    assert ver_resp.json()["valid"] is True

    # Confirm Docker & gitignore safety packaging exist in repo
    repo_root = Path(__file__).resolve().parents[1]
    dockerfile = (repo_root / "Dockerfile").read_text(encoding="utf-8")
    compose = (repo_root / "docker-compose.yml").read_text(encoding="utf-8")
    gitignore = (repo_root / ".gitignore").read_text(encoding="utf-8")
    assert "USER workshop" in dockerfile
    assert "santa-claws" in compose
    assert "*.pem" in gitignore and "identity/" in gitignore
