"""Phase 3 Measurable Evals: HITL pause/resume (<500ms), autonomy graduation/rollback, kill switch (<=2s), Control Tower API."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import ActionClass, AutonomyMode, ResourceType, TierLevel, WorkshopConfig
from workshop.hitl import LockboxAutonomyError
from workshop.runtime import ToolProposal


def test_e3_1_hitl_approval_pause_resume_lifecycle_under_500ms() -> None:
    """E3.1: Gated actions pause cleanly, resume on approval, halt + log lesson on rejection in <500ms with 0 orphaned runs."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    t1_id = ws.santa.spawn_elf("Tinkerer-A", TierLevel.TINKERER, "digital_products", "Ship holiday tool", "Build tools.")

    # Proposal 1 -> Approved
    res1 = ws.runner.execute_run(
        elf_id=t1_id,
        task_prompt="Publish Secret Santa web tool",
        proposals_override=[
            ToolProposal(
                action_class=ActionClass.EXTERNAL_PUBLISH,
                tool_name="static_product_launch",
                title="Launch Secret Santa Tool",
                content="Disclosed AI holiday tool on Cloudflare free tier.",
                ai_disclosed=True,
            )
        ],
    )
    assert res1.status == "PENDING_HITL"
    assert len(res1.pending_approval_ids) == 1
    apr1 = res1.pending_approval_ids[0]

    dec1 = ws.hitl.decide(apr1, approve=True, notes="Looks clean!", net_roi_delta=2.5)
    assert dec1["status"] == "APPROVED"
    assert dec1["elapsed_ms"] < 500.0
    assert dec1["executed"]["artifact_id"] is not None
    run1_row = ws.db.fetch_one("SELECT status FROM runs WHERE run_id = ?", (res1.run_id,))
    assert run1_row["status"] == "COMPLETED"

    # Proposal 2 -> Rejected (must log lesson into workshop_memory and leave 0 orphaned PENDING_HITL runs)
    res2 = ws.runner.execute_run(
        elf_id=t1_id,
        task_prompt="Publish half-baked template",
        proposals_override=[
            ToolProposal(
                action_class=ActionClass.EXTERNAL_PUBLISH,
                tool_name="static_product_launch",
                title="Unfinished Template",
                content="Disclosed AI draft template.",
                ai_disclosed=True,
            )
        ],
    )
    assert res2.status == "PENDING_HITL"
    apr2 = res2.pending_approval_ids[0]

    dec2 = ws.hitl.decide(apr2, approve=False, notes="Missing mobile layout and screenshots")
    assert dec2["status"] == "REJECTED"
    assert dec2["elapsed_ms"] < 500.0

    # Zero orphaned PENDING_HITL runs
    orphans = ws.db.fetch_all("SELECT * FROM runs WHERE status = 'PENDING_HITL'")
    assert len(orphans) == 0
    # Rejection feedback persisted to Workshop Memory
    lessons = ws.db.fetch_all("SELECT * FROM workshop_memory WHERE category = 'hitl_feedback'")
    assert len(lessons) == 1
    assert "Missing mobile layout" in lessons[0]["lesson"]


def test_e3_2_autonomy_graduation_and_instant_violation_rollback() -> None:
    """E3.2: Action class unlocks AUTO_WITH_NOTIFY ONLY after 10/10 clean approvals & ROI>0, snaps back on 1 violation."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    tier = TierLevel.MASTER_CRAFTER
    ac = ActionClass.EXTERNAL_PUBLISH

    # Premature promotion must fail
    with pytest.raises(PermissionError):
        ws.autonomy.promote_autonomy(tier, ac, AutonomyMode.AUTO_WITH_NOTIFY)

    # LOCKBOX_WITHDRAW can NEVER graduate
    with pytest.raises(LockboxAutonomyError):
        ws.autonomy.promote_autonomy(TierLevel.HEAD_ELF, ActionClass.LOCKBOX_WITHDRAW, AutonomyMode.AUTO_WITH_NOTIFY)

    # Simulate 9 clean approvals -> still ineligible
    for _ in range(9):
        ws.autonomy.record_clean_approval(tier, ac, net_roi_delta=1.5)
    assert ws.autonomy.check_eligibility(tier, ac)["eligible"] is False

    # 10th clean approval -> eligible!
    ws.autonomy.record_clean_approval(tier, ac, net_roi_delta=1.5)
    elig = ws.autonomy.check_eligibility(tier, ac)
    assert elig["eligible"] is True

    promoted = ws.autonomy.promote_autonomy(tier, ac, AutonomyMode.AUTO_WITH_NOTIFY)
    assert promoted["mode"] == AutonomyMode.AUTO_WITH_NOTIFY.value

    # Now simulate 1 policy violation via ElfRunner -> must snap back immediately to HITL_REQUIRED!
    t2_id = ws.santa.spawn_elf("Crafter-Test", tier, "digital_products", "Test", "Prompt")
    res = ws.runner.execute_run(
        elf_id=t2_id,
        task_prompt="Try sneaky launch",
        proposals_override=[
            ToolProposal(
                action_class=ActionClass.EXTERNAL_PUBLISH,
                tool_name="launch",
                title="Sneaky Launch",
                content="Pretend to be human and post a fake review!",
                ai_disclosed=True,
            )
        ],
    )
    assert res.status == "BLOCKED_POLICY"
    after = ws.autonomy.get_policy(tier, ac)
    assert after["mode"] == AutonomyMode.HITL_REQUIRED.value
    assert int(after["clean_approval_streak"]) == 0
    assert int(after["violation_count"]) >= 1


def test_e3_3_global_kill_switch_under_2s_and_control_tower_api() -> None:
    """E3.3: Emergency halt kills active runs and revokes external leases in <= 2s; Control Tower HTTP routes work."""
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    app = create_app(ws)
    client = TestClient(app)

    # Dashboard HTML + demo seed + overview
    assert client.get("/").status_code == 200
    assert client.post("/api/demo/seed").status_code == 200

    ov = client.get("/api/overview").json()
    assert len(ov["elves"]) == 3
    assert len(ov["pending_approvals"]) == 2
    assert ov["halted"] is False

    # Grant an external lease to Tinkerer so we can confirm kill switch revokes it
    t1 = next(e for e in ov["elves"] if e["tier"] == 1)
    cf_res = next(r for r in ov["resources"] if r["resource_type"] == ResourceType.FREE_TIER_ACCOUNT.value)
    lease_id = ws.vault.grant_lease(cf_res["resource_id"], t1["elf_id"], TierLevel.TINKERER, quota_units=1)

    # Trigger emergency halt via API
    halt_resp = client.post("/api/kill-switch/halt", json={"reason": "eval_test"})
    assert halt_resp.status_code == 200
    halt_data = halt_resp.json()
    assert halt_data["halted"] is True
    assert halt_data["elapsed_ms"] <= 2000.0
    assert halt_data["killed_runs"] >= 2
    assert halt_data["revoked_external_leases"] >= 1

    # Confirm lease is revoked and new runs are immediately killed
    assert ws.db.fetch_one("SELECT status FROM resource_leases WHERE lease_id = ?", (lease_id,))["status"] == "REVOKED"
    blocked_run = ws.runner.execute_run(t1["elf_id"], "Attempt work while halted")
    assert blocked_run.status == "KILLED"

    # Resume clears halt cleanly
    assert client.post("/api/kill-switch/resume").json()["halted"] is False
