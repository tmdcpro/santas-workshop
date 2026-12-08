"""Measurable Evals for the Free-LLM Multi-Provider Router & Live GitHub Bounty Scanner."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from workshop.api import WorkshopApp, create_app
from workshop.config import WorkshopConfig
from workshop.lanes import estimate_difficulty, parse_payout_cents
from workshop.runtime import (
    AllProvidersExhaustedError,
    FreeLLMMultiProviderAdapter,
    ProviderEndpoint,
    parse_rate_limit_cooldown_seconds,
)


def _make_endpoint(pid: str, priority: int, rpm: int = 10, rpd: int = 100) -> ProviderEndpoint:
    return ProviderEndpoint(
        provider_id=pid,
        display_name=f"Test {pid}",
        base_url=f"https://{pid}.example.com/v1",
        api_key_override="test-key",
        tier_models={
            "free_flash": f"{pid}-flash",
            "standard": f"{pid}-std",
            "reasoning": f"{pid}-reason",
            "frontier": f"{pid}-frontier",
        },
        rpm_limit=rpm,
        rpd_limit=rpd,
        is_free_tier=True,
        priority=priority,
    )


def test_e6_1_four_tier_routing_and_zero_cost_accounting() -> None:
    """E6.1: Routes each Elf model_tier to the matching free model with cost_cents == 0."""
    seen_models: list[str] = []

    def fake_http(ep, url, payload):
        seen_models.append(payload["model"])
        return 200, {}, {
            "choices": [{"message": {"content": f"ok from {ep.provider_id}"}}],
            "usage": {"prompt_tokens": 50, "completion_tokens": 40, "total_tokens": 90},
        }

    router = FreeLLMMultiProviderAdapter(
        providers=[_make_endpoint("gemini", priority=1)],
        fallback_to_mock=False,
        http_caller=fake_http,
    )

    for tier in ("free_flash", "standard", "reasoning", "frontier"):
        resp = router.generate("hello", "sys", 500, tier)
        assert resp.cost_cents == 0
        assert resp.total_tokens == 90

    assert seen_models == ["gemini-flash", "gemini-std", "gemini-reason", "gemini-frontier"]
    status = router.get_status()
    assert status["total_free_tokens_today"] == 360
    assert status["providers"][0]["total_successes"] == 4


def test_e6_2_automatic_429_failover_parsing_retry_after_and_x_ratelimit_reset() -> None:
    """E6.2: HTTP 429 on OpenRouter (X-RateLimit-Reset ms) or Groq (Retry-After) fails over cleanly with 0 dropped requests."""
    fake_now = [1_700_000_000.0]

    # Verify both header formats parse accurately
    assert parse_rate_limit_cooldown_seconds({"Retry-After": "45"}, fake_now[0]) == 45.0
    ms_reset = str(int((fake_now[0] + 30.0) * 1000))
    assert abs(parse_rate_limit_cooldown_seconds({"X-RateLimit-Reset": ms_reset}, fake_now[0]) - 30.0) < 0.5

    calls: list[str] = []

    def fake_http(ep, url, payload):
        calls.append(ep.provider_id)
        if ep.provider_id == "openrouter" and fake_now[0] < 1_700_000_025.0:
            # Simulate OpenRouter free-bucket 429 sending X-RateLimit-Reset in epoch ms (+30s)
            return 429, {"X-RateLimit-Reset": ms_reset}, {"error": "rate_limited"}
        if ep.provider_id == "groq":
            return 429, {"Retry-After": "120"}, {"error": "rate_limited"}
        return 200, {}, {
            "choices": [{"message": {"content": f"served by {ep.provider_id}"}}],
            "usage": {"prompt_tokens": 20, "completion_tokens": 30, "total_tokens": 50},
        }

    router = FreeLLMMultiProviderAdapter(
        providers=[
            _make_endpoint("openrouter", priority=1),
            _make_endpoint("groq", priority=2),
            _make_endpoint("nvidia", priority=3),
        ],
        fallback_to_mock=False,
        http_caller=fake_http,
        clock=lambda: fake_now[0],
    )

    # First call: openrouter (429) -> groq (429) -> nvidia (200) — zero failure!
    r1 = router.generate("task 1", "sys", 256, "free_flash")
    assert r1.text == "served by nvidia"
    assert calls == ["openrouter", "groq", "nvidia"]

    # Second call while openrouter & groq are in cooldown: goes straight to nvidia without wasting calls!
    calls.clear()
    r2 = router.generate("task 2", "sys", 256, "free_flash")
    assert r2.text == "served by nvidia"
    assert calls == ["nvidia"]

    # Advance clock +35s -> openrouter cooldown expires and it resumes serving priority 1!
    fake_now[0] += 35.0
    calls.clear()
    r3 = router.generate("task 3", "sys", 256, "free_flash")
    assert r3.text == "served by openrouter"
    assert calls == ["openrouter"]


def test_e6_3_quota_enforcement_5xx_failover_and_exhaustion_modes() -> None:
    """E6.3: Enforces RPM/RPD quotas, fails over on 503/network errors, and respects fallback_to_mock toggle."""
    def failing_http(ep, url, payload):
        if ep.provider_id == "bad_503":
            return 503, {}, {"error": "unavailable"}
        raise ConnectionError("timeout")

    # Strict mode raises AllProvidersExhaustedError
    strict_router = FreeLLMMultiProviderAdapter(
        providers=[_make_endpoint("bad_503", priority=1), _make_endpoint("net_err", priority=2)],
        fallback_to_mock=False,
        http_caller=failing_http,
    )
    with pytest.raises(AllProvidersExhaustedError):
        strict_router.generate("test", "sys", 128, "standard")

    # Graceful mode falls back to MockModelAdapter cleanly
    graceful_router = FreeLLMMultiProviderAdapter(
        providers=[_make_endpoint("bad_503", priority=1)],
        fallback_to_mock=True,
        http_caller=failing_http,
    )
    resp = graceful_router.generate("test", "sys", 128, "standard")
    assert resp.model_name.startswith("mock-")

    # RPM cap switches to second provider automatically once cap hit
    hit_log: list[str] = []

    def ok_http(ep, url, payload):
        hit_log.append(ep.provider_id)
        return 200, {}, {"choices": [{"message": {"content": ep.provider_id}}], "usage": {"total_tokens": 10}}

    quota_router = FreeLLMMultiProviderAdapter(
        providers=[_make_endpoint("p1", priority=1, rpm=2), _make_endpoint("p2", priority=2, rpm=5)],
        fallback_to_mock=False,
        http_caller=ok_http,
    )
    for _ in range(4):
        quota_router.generate("q", "s", 64, "free_flash")
    assert hit_log == ["p1", "p1", "p2", "p2"]


def test_e6_4_external_gateway_priority_bounty_parser_and_router_api(monkeypatch: pytest.MonkeyPatch) -> None:
    """E6.4: FREELM_GATEWAY_URL activates priority-1 external gateway; Control Tower exposes router status; bounty parser works."""
    monkeypatch.setenv("FREELM_GATEWAY_URL", "http://127.0.0.1:4000/v1")
    ws = WorkshopApp(WorkshopConfig(db_path=":memory:"))
    app = create_app(ws)
    client = TestClient(app)

    rs = client.get("/api/router/status").json()
    assert rs["configured_providers"] >= 1
    gw = next(p for p in rs["providers"] if p["provider_id"] == "freellmapi_gateway")
    assert gw["configured"] is True
    assert gw["priority"] == 1

    # Bounty payout & difficulty parser checks
    assert parse_payout_cents("💎 Bounty $250 - Fix async race condition") == 25_000
    assert parse_payout_cents("Reward: $1,500.00 via Algora") == 150_000
    assert parse_payout_cents("No prize mentioned") == 0
    assert estimate_difficulty({"labels": [{"name": "good first issue"}], "body": "short", "comments": 1}) < 4.0
    assert estimate_difficulty({"labels": [{"name": "architecture"}], "body": "x" * 3000, "comments": 12}) > 6.0
