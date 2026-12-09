"""Track 3 Measurable Evals: GitHub App RS256 JWT & repo scoping, Pod Virtual Keys, and HITL Webhooks."""

from __future__ import annotations

import base64
import json
from pathlib import Path

import pytest
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import TierLevel, WorkshopConfig
from workshop.identity import (
    GitHubAppAuthClient,
    GitHubAppConfig,
    GitHubAppScopeError,
    HITLNotifier,
    VirtualKeyError,
    WebhookChannelConfig,
)


def _b64url_decode(segment: str) -> bytes:
    pad = "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(segment + pad)


def test_e9_1_github_app_rs256_jwt_and_repo_scoped_token_enforcement() -> None:
    """E9.1: Mints cryptographically valid RS256 App JWT, exchanges scoped installation token, blocks unauthorized repos."""
    rsa_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem_str = rsa_priv.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("ascii")

    cfg = GitHubAppConfig(
        pod_id="bounties-pod",
        app_id="123456",
        installation_id="987654",
        app_slug="elf-bounties-pod",
        private_key_pem=pem_str,
        allowed_repos=["santa-claws-org/santas-workshop", "acme/holiday-cli"],
        permissions={"contents": "write", "pull_requests": "write"},
    )

    seen_calls: list[dict] = []

    def fake_post(url: str, headers: dict, body: dict):
        seen_calls.append({"url": url, "headers": headers, "body": body})
        return 201, {"token": "ghs_scoped_demo_token_xyz", "expires_at": "2026-12-09T14:00:00Z"}

    client = GitHubAppAuthClient(cfg, http_poster=fake_post)

    # 1. Verify RS256 JWT cryptographic signature and claims using the RSA public key
    jwt_str = client.create_app_jwt(ttl_seconds=300)
    h_b64, p_b64, s_b64 = jwt_str.split(".")
    header = json.loads(_b64url_decode(h_b64))
    payload = json.loads(_b64url_decode(p_b64))
    assert header == {"alg": "RS256", "typ": "JWT"}
    assert payload["iss"] == "123456"
    assert payload["exp"] - payload["iat"] == 360

    rsa_priv.public_key().verify(
        _b64url_decode(s_b64),
        f"{h_b64}.{p_b64}".encode("ascii"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )

    # 2. Mint scoped installation token for allowed repo + transparent bot git identity
    tok = client.mint_installation_token(["acme/holiday-cli"])
    assert tok["token"] == "ghs_scoped_demo_token_xyz"
    assert tok["git_author_name"] == "elf-bounties-pod[bot]"
    assert tok["git_author_email"] == "123456+elf-bounties-pod[bot]@users.noreply.github.com"
    assert seen_calls[0]["body"]["repositories"] == ["holiday-cli"]

    # 3. 100% block unauthorized repository scope escape
    with pytest.raises(GitHubAppScopeError):
        client.mint_installation_token(["unrelated-org/private-secrets"])


def test_e9_2_virtual_key_hashing_quotas_rotation_and_kill_switch_revocation(tmp_path: Path) -> None:
    """E9.2: Never stores plaintext key in DB; enforces RPM/daily caps, atomic rotation, and kill-switch revocation."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )

    minted = ws.virtual_keys.mint_key("forager-pod", tier=TierLevel.APPRENTICE, rpm_limit=2, daily_token_cap=500)
    raw_token = minted["token"]
    key_id = minted["key_id"]

    # Plaintext token must NEVER exist in SQLite
    db_row = ws.db.fetch_one("SELECT * FROM pod_virtual_keys WHERE key_id = ?", (key_id,))
    assert db_row is not None
    assert raw_token not in json.dumps(db_row)

    # Authorize & meter within limits (2 calls -> 400 tokens)
    r1 = ws.virtual_keys.authorize_and_meter(raw_token, tokens_requested=200)
    assert r1["tokens_used_today"] == 200
    r2 = ws.virtual_keys.authorize_and_meter(raw_token, tokens_requested=200)
    assert r2["tokens_used_today"] == 400

    # 3rd call in same minute trips RPM limit (2/min)
    with pytest.raises(VirtualKeyError, match="RPM limit"):
        ws.virtual_keys.authorize_and_meter(raw_token, tokens_requested=10)

    # Atomic key rotation: old token immediately dead, new token works & honors daily token cap
    rotated = ws.virtual_keys.rotate_key(key_id, rotated_by="hitl")
    new_token = rotated["token"]
    assert new_token != raw_token
    with pytest.raises(VirtualKeyError, match="ROTATED"):
        ws.virtual_keys.authorize_and_meter(raw_token, tokens_requested=10)

    # Daily token cap enforced on rotated key
    with pytest.raises(VirtualKeyError, match="Daily token cap"):
        ws.virtual_keys.authorize_and_meter(new_token, tokens_requested=501)

    assert ws.virtual_keys.authorize_and_meter(new_token, tokens_requested=100)["tokens_used_today"] == 100

    # Global emergency kill switch revokes ALL active Pod virtual keys immediately!
    halt = ws.hitl.trigger_emergency_halt(reason="test_key_kill")
    assert halt["revoked_pod_keys"] >= 1
    ws.hitl.resume_operations()
    with pytest.raises(VirtualKeyError, match="REVOKED"):
        ws.virtual_keys.authorize_and_meter(new_token, tokens_requested=10)


def test_e9_3_discord_and_telegram_hitl_webhook_formatting_and_resilience() -> None:
    """E9.3: Verifies exact Discord embed & Telegram sendMessage payloads; broken webhook never crashes runtime."""
    delivered: list[tuple[str, dict]] = []

    def fake_poster(url: str, payload: dict) -> int:
        if "broken" in url:
            raise ConnectionError("network unreachable")
        delivered.append((url, payload))
        return 204

    notifier = HITLNotifier(
        channels=[
            WebhookChannelConfig(channel_type="DISCORD", target_url="https://discord.com/api/webhooks/1/abc"),
            WebhookChannelConfig(channel_type="TELEGRAM", target_url="https://api.telegram.org/botXYZ/sendMessage", chat_id="-100999"),
            WebhookChannelConfig(channel_type="DISCORD", target_url="https://broken.example.com/hook"),
        ],
        http_poster=fake_poster,
    )

    res = notifier.notify(
        "PENDING_HITL",
        "Approve Secret Santa Web Tool Launch",
        {"tier": 2, "estimated_cost_cents": 0, "approval_id": "apr_test123"},
    )
    assert len(res) == 3
    assert res[0]["ok"] is True
    assert res[1]["ok"] is True
    assert res[2]["ok"] is False  # Failed cleanly without raising!

    discord_url, discord_body = delivered[0]
    assert "discord.com" in discord_url
    assert discord_body["embeds"][0]["title"] == "[PENDING_HITL] Approve Secret Santa Web Tool Launch"
    assert len(discord_body["embeds"][0]["fields"]) == 3

    tg_url, tg_body = delivered[1]
    assert "api.telegram.org" in tg_url
    assert tg_body["chat_id"] == "-100999"
    assert "apr_test123" in tg_body["text"]


def test_e9_4_control_tower_identity_api_endpoints(tmp_path: Path) -> None:
    """E9.4: Control Tower /api/identity/* endpoints mint, rotate, revoke keys safely and never leak hashes."""
    ws = WorkshopApp(
        WorkshopConfig(db_path=":memory:"),
        identity_dir=tmp_path / "identity",
        snapshots_dir=tmp_path / "snapshots",
    )
    app = create_app(ws)
    client = TestClient(app)

    mint = client.post(
        "/api/identity/keys/mint",
        json={"pod_id": "bounties-pod", "tier": 1, "rpm_limit": 15, "daily_token_cap": 10_000},
    )
    assert mint.status_code == 200
    minted = mint.json()
    assert minted["token"].startswith("sc_pod_bounties-pod_")

    st = client.get("/api/identity/status").json()
    assert len(st["virtual_keys"]) == 1
    assert "key_hash" not in st["virtual_keys"][0]
    assert "token" not in st["virtual_keys"][0]
    assert len(st["github_apps"]) == 3

    rot = client.post(f"/api/identity/keys/{minted['key_id']}/rotate")
    assert rot.status_code == 200
    new_key_id = rot.json()["key_id"]

    rev = client.post(f"/api/identity/keys/{new_key_id}/revoke")
    assert rev.status_code == 200
    assert rev.json()["revoked"] is True
