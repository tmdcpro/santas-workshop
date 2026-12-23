"""Measurable Evals for The Nice & Naughty List (2-free cap, donor bonus, privacy, 12-Days split) and 3D Workshop Scene."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import InflowEarmark, TierLevel, WorkshopConfig
from workshop.giveaway import ListQuotaError


def test_e11_1_two_free_names_limit_and_donor_bonus_unlock(tmp_path: Path) -> None:
    """E11.1: Visitors get exactly 2 free names (Nice/Naughty); 3rd requires donation which also funds Lockbox."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )

    r1 = ws.nice_naughty.submit_name("Aunt Clara", "NICE", "clara@example.com", submitter_email="visitor@example.com", note="Baked pies all year")
    assert r1["remaining_slots"] == 1
    r2 = ws.nice_naughty.submit_name("Cousin Kevin", "NAUGHTY", "kevin@example.com", submitter_email="visitor@example.com", note="Ate the last cookie")
    assert r2["remaining_slots"] == 0

    # 3rd submission blocked until donor unlocks bonus slots
    with pytest.raises(ListQuotaError):
        ws.nice_naughty.submit_name("Grandpa Joe", "NICE", "joe@example.com", submitter_email="visitor@example.com")

    # $5 donation unlocks +5 extra slots AND routes 70% ($3.50) straight into GIVING_LOCKBOX
    bonus = ws.nice_naughty.grant_donor_slots("visitor@example.com", donation_cents=500, external_ref="kofi_001")
    assert bonus["added_slots"] == 5
    assert ws.ledger.get_balances().giving_lockbox_cents == 350

    r3 = ws.nice_naughty.submit_name("Grandpa Joe", "NICE", "joe@example.com", submitter_email="visitor@example.com")
    assert r3["remaining_slots"] == 4


def test_e11_2_public_scroll_zero_email_pii_leak(tmp_path: Path) -> None:
    """E11.2: Public scroll API returns display names only and NEVER leaks recipient or submitter emails."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    app = create_app(ws)
    client = TestClient(app)

    res = client.post(
        "/api/list/submit",
        json={
            "display_name": "Starlight Maya",
            "list_side": "NICE",
            "recipient_email": "secret.maya.private@example.org",
            "submitter_email": "secret.sender@example.org",
            "note": "Always helps neighbors",
        },
    )
    assert res.status_code == 200

    pub = client.get("/api/list/public")
    assert pub.status_code == 200
    body_text = pub.text
    assert "Starlight Maya" in body_text
    assert "secret.maya.private@example.org" not in body_text
    assert "secret.sender@example.org" not in body_text
    assert "recipient_email" not in body_text


def test_e11_3_twelve_days_of_christmas_zero_drift_distribution_and_coal(tmp_path: Path) -> None:
    """E11.3: Lockbox proceeds divide across all NICE names with 0-cent drift over Days 1-12; NAUGHTY gets Virtual Coal."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    ws.ledger.record_inflow(gross_cents=10_000, fee_cents=0, source="elf_products", earmark=InflowEarmark.CHARITY_ONLY)

    # 3 Nice recipients ($100.00 / 3 = $33.34, $33.33, $33.33 -> 0 cent drift!) + 2 Naughty recipients
    ws.nice_naughty.submit_name("Maya", "NICE", "maya@example.com", submitter_email="u1@example.com")
    ws.nice_naughty.submit_name("Leo", "NICE", "leo@example.com", submitter_email="u1@example.com")
    ws.nice_naughty.submit_name("Sora", "NICE", "sora@example.com", submitter_email="u2@example.com")
    ws.nice_naughty.submit_name("Grinchy Bob", "NAUGHTY", "bob@example.com", submitter_email="u2@example.com", note="Spoiled movie endings")
    ws.nice_naughty.submit_name("Sneaky Sam", "NAUGHTY", "sam@example.com", submitter_email="u3@example.com")

    plan = ws.nice_naughty.plan_12_days_distribution()
    assert plan["total_pot_cents"] == 10_000
    assert plan["distributed_cents"] == 10_000
    assert plan["drift_cents"] == 0
    assert plan["nice_recipient_count"] == 3
    assert plan["naughty_coal_count"] == 2
    assert all(1 <= p["christmas_day"] <= 12 for p in plan["nice_payouts"])
    assert all(c["gift_type"] == "VIRTUAL_LUMP_OF_COAL" for c in plan["naughty_coal_emails"])


def test_e11_4_workshop_3d_scene_feed_maps_tiers_to_floors(tmp_path: Path) -> None:
    """E11.4: /api/workshop/scene maps Santa to Floor 3, Master Crafters to Floor 2, and Apprentices/Tinkerers to Floor 1."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    ws.santa.spawn_elf("Pip", TierLevel.APPRENTICE, "forager", "Scout free resources", "prompt")
    ws.santa.spawn_elf("Holly", TierLevel.MASTER_CRAFTER, "digital_products", "Build holiday apps", "prompt")

    app = create_app(ws)
    client = TestClient(app)
    scene = client.get("/api/workshop/scene")
    assert scene.status_code == 200
    data = scene.json()
    by_name = {a["name"]: a for a in data["agents"]}
    assert by_name["Santa Director"]["floor"] == 3
    assert by_name["Holly"]["floor"] == 2
    assert by_name["Pip"]["floor"] == 1


def test_e11_5_city_builder_placements_persist_and_sync_to_scene(tmp_path: Path) -> None:
    """E11.5: City-Builder placements persist in SQLite, reject unknown kinds, sync into /api/workshop/scene, and delete cleanly."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    client = TestClient(create_app(ws))

    bad = client.post("/api/village/placements", json={"kind": "nuclear_silo", "label": "Nope", "x": 5, "z": 5})
    assert bad.status_code == 400

    created = client.post(
        "/api/village/placements",
        json={
            "kind": "boiler_annex",
            "label": "Gemini Compute Boiler #2",
            "x": 18.0,
            "z": 6.0,
            "rot_y": 0.5,
            "assigned_role": "Tier 1 · Bounty Forge Pod",
            "blueprint_note": "Expands local sandbox compute capacity",
        },
    )
    assert created.status_code == 200
    pid = created.json()["placement"]["placement_id"]

    scene = client.get("/api/workshop/scene").json()
    assert any(p["placement_id"] == pid and p["label"] == "Gemini Compute Boiler #2" for p in scene["placements"])

    removed = client.delete(f"/api/village/placements/{pid}")
    assert removed.status_code == 200
    assert client.get("/api/village/placements").json()["count"] == 0

