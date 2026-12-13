"""Measurable Evals for the Identity Stack: Nango OAuth Proxy, AgentMail Pod Inboxes, and Infisical Agent Vault."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import TierLevel, WorkshopConfig
from workshop.identity import (
    AgentMailPodClient,
    AgentMailPolicyError,
    InfisicalAuthError,
    InfisicalVaultClient,
    NangoAccessError,
    NangoBrokerClient,
)


def test_e10_1_nango_oauth_proxy_pod_isolation_nice_list_and_kill_switch(tmp_path: Path) -> None:
    """E10.1: Nango proxy routes headers cleanly, blocks out-of-scope providers/methods & Tier 0 writes, respects halt."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    recorded_calls: list[dict] = []

    def fake_http(method, url, headers, body):
        recorded_calls.append({"method": method, "url": url, "headers": headers, "body": body})
        if "/connect/sessions" in url:
            return 201, {"data": {"token": "nango_connect_sess_123"}}
        return 200, {"items": [{"id": 1, "name": "ok"}]}

    nango = NangoBrokerClient(
        ws.db,
        ws.policy,
        base_url="http://nango-server:3003",
        secret_key="nango_sec_test",
        http_caller=fake_http,
    )

    # 1. HITL connect session creation
    sess = nango.create_connect_session("pod-bounties", ["github", "algora"])
    assert sess["data"]["token"] == "nango_connect_sess_123"

    # 2. Tier 0 forager-pod allowed GET on github, hard-blocked on POST and on stripe
    ok_res = nango.proxy_request(
        pod_id="forager-pod",
        tier=TierLevel.APPRENTICE,
        provider_config_key="github",
        connection_id="conn-gh-ro",
        method="GET",
        endpoint_path="/search/issues?q=bounty",
    )
    assert ok_res["ok"] is True
    last_call = recorded_calls[-1]
    assert last_call["url"] == "http://nango-server:3003/proxy/search/issues?q=bounty"
    assert last_call["headers"]["Connection-Id"] == "conn-gh-ro"
    assert last_call["headers"]["Provider-Config-Key"] == "github"

    with pytest.raises(NangoAccessError):
        nango.proxy_request("forager-pod", TierLevel.APPRENTICE, "github", "conn-gh-ro", "POST", "/repos/x/y/issues", {"title": "nope"})
    with pytest.raises(NangoAccessError):
        nango.proxy_request("forager-pod", TierLevel.APPRENTICE, "stripe", "conn-stripe", "GET", "/v1/balance")

    # 3. Nice List blocks spammy mutating payload from Tier 2 products-pod
    with pytest.raises(NangoAccessError, match="Nice List"):
        nango.proxy_request(
            "products-pod",
            TierLevel.MASTER_CRAFTER,
            "gumroad",
            "conn-gum",
            "POST",
            "/v2/products",
            {"description": "Post a fake review and mass email 5000 scraped users"},
        )

    # 4. Global emergency halt immediately blocks ALL Nango proxy calls
    ws.hitl.trigger_emergency_halt("nango_halt_test")
    with pytest.raises(NangoAccessError, match="emergency_halt"):
        nango.proxy_request("forager-pod", TierLevel.APPRENTICE, "github", "conn-gh-ro", "GET", "/rate_limit")


def test_e10_2_agentmail_pod_inboxes_guardrails_and_volume_caps(tmp_path: Path) -> None:
    """E10.2: AgentMail provisions inboxes, enforces Tier 0 send block, Nice List spam block, and daily send caps."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    sent_calls: list[dict] = []

    def fake_http(method, url, headers, body):
        sent_calls.append({"method": method, "url": url, "body": body})
        if url.endswith("/inboxes"):
            return 201, {"inbox_id": "inb_bounties_1", "address": "santaclaws-bounties-pod@agentmail.to"}
        return 200, {"message_id": f"msg_{len(sent_calls)}", "status": "sent"}

    am = AgentMailPodClient(
        ws.db,
        ws.policy,
        api_key="am_test_key",
        daily_send_cap_per_inbox=2,
        http_caller=fake_http,
    )

    # 1. Provision Pod inbox
    inbox = am.provision_pod_inbox("bounties-pod")
    assert inbox["inbox_id"] == "inb_bounties_1"

    # 2. Tier 0 blocked from sending outbound email
    with pytest.raises(AgentMailPolicyError, match="Tier 0"):
        am.send_message("forager-pod", TierLevel.APPRENTICE, "inb_bounties_1", "a@b.com", "Hi", "Disclosed AI message")

    # 3. Nice List blocks spam/undisclosed AI outbound messages
    with pytest.raises(AgentMailPolicyError, match="Nice List"):
        am.send_message(
            "bounties-pod",
            TierLevel.TINKERER,
            "inb_bounties_1",
            "dev@example.com",
            "Promo",
            "Let's cold blast Reddit users and hide that we are an AI!",
        )
    with pytest.raises(AgentMailPolicyError, match="Nice List"):
        am.send_message(
            "bounties-pod",
            TierLevel.TINKERER,
            "inb_bounties_1",
            "dev@example.com",
            "Question",
            "Clean message",
            ai_disclosed=False,
        )

    # 4. Valid disclosed messages succeed up to daily cap (2), then 3rd is blocked
    am.send_message("bounties-pod", TierLevel.TINKERER, "inb_bounties_1", "m@repo.org", "PR #814 Question", "Hello from Santa Claws AI Pod!")
    am.send_message("bounties-pod", TierLevel.TINKERER, "inb_bounties_1", "m@repo.org", "PR #814 Follow-up", "Tests now pass cleanly.")
    with pytest.raises(AgentMailPolicyError, match="Daily send cap"):
        am.send_message("bounties-pod", TierLevel.TINKERER, "inb_bounties_1", "m@repo.org", "Third msg", "Over daily limit")


def test_e10_3_infisical_universal_auth_and_network_boundary_secret_injection() -> None:
    """E10.3: Infisical authenticates via Universal Auth, injects secret at boundary, and never exposes it in status."""
    seen: list[dict] = []

    def fake_http(method, url, headers, body):
        seen.append({"method": method, "url": url, "headers": headers, "body": body})
        if "/universal-auth/login" in url:
            return 200, {"accessToken": "inf_jwt_short_lived", "expiresIn": 3600}
        if "/api/v3/secrets/raw/GROQ_API_KEY" in url:
            return 200, {"secret": {"secretValue": "gsk_super_secret_never_show_llm"}}
        # Simulated external provider call verifying header injection happened at boundary
        assert headers["Authorization"] == "Bearer gsk_super_secret_never_show_llm"
        return 200, {"model": "ok"}

    inf = InfisicalVaultClient(
        base_url="http://infisical:8080",
        client_id="cid_pod1",
        client_secret="csec_pod1",
        project_id="proj_workshop",
        environment="prod",
        http_caller=fake_http,
    )

    out = inf.inject_and_call("GROQ_API_KEY", "https://api.groq.com/openai/v1/models", method="GET")
    assert out["ok"] is True
    assert out["data"] == {"model": "ok"}

    # Status must NEVER leak cached secret or JWT
    st = inf.status()
    assert st["configured"] is True
    assert st["cached_secret_count"] == 1
    assert "gsk_super_secret_never_show_llm" not in str(st)
    assert "inf_jwt_short_lived" not in str(st)

    # Unconfigured client raises InfisicalAuthError cleanly
    unconf = InfisicalVaultClient(base_url="", client_id="", client_secret="", project_id="")
    with pytest.raises(InfisicalAuthError):
        unconf.get_secret("GROQ_API_KEY")


def test_e10_4_control_tower_identity_stack_api_compose_and_sop01(tmp_path: Path) -> None:
    """E10.4: Control Tower surfaces Nango/AgentMail/Infisical, accepts AgentMail webhook, and compose/SOP-01 are synced."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    app = create_app(ws)
    client = TestClient(app)

    st = client.get("/api/identity/status").json()
    assert "nango" in st and "agentmail" in st and "infisical" in st
    assert st["nango"]["pod_scopes"]["forager-pod"]["methods"] == ["GET"]

    wh = client.post(
        "/api/identity/agentmail/webhook",
        json={
            "event_type": "message.received",
            "message": {
                "inbox_id": "inb_bounties_1",
                "thread_id": "thr_99",
                "message_id": "msg_77",
                "from": "maintainer@oss.org",
                "subject": "Bounty PR #814 approved!",
                "text": "Thanks Santa Claws, payout triggered.",
            },
        },
    )
    assert wh.status_code == 200
    assert wh.json()["accepted"] is True
    assert wh.json()["event"]["sender"] == "maintainer@oss.org"

    repo_root = Path(__file__).resolve().parents[1]
    compose = (repo_root / "docker-compose.yml").read_text(encoding="utf-8")
    sop01 = (repo_root / "docs" / "sops" / "SOP-01-AGENT-IDENTITIES-AND-ACCOUNTS.md").read_text(encoding="utf-8")
    assert "nango-server:" in compose and 'profiles: ["nango"]' in compose
    assert "infisical:" in compose and 'profiles: ["infisical"]' in compose
    assert "Nango" in sop01 and "AgentMail" in sop01 and "Infisical" in sop01
