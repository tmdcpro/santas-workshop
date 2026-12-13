"""ToS-compliant Free-LLM Multi-Provider Router with 4-tier routing, 429 cooldowns, and external gateway support.

Inspired by open-source free-tier aggregators (tashfeenahmed/freellmapi, 0xzr/freellmpool, GFardad/llm-apipool)
and OpenRouter's rate-limit best practices (parsing both Retry-After and X-RateLimit-Reset headers).
"""

from __future__ import annotations

import os
import time
from datetime import datetime, timezone
from typing import Any, Callable

import httpx
from pydantic import BaseModel, Field

from workshop.runtime.models import BaseModelAdapter, MockModelAdapter, ModelResponse


class AllProvidersExhaustedError(RuntimeError):
    """Raised when every configured free-tier provider is rate-limited, cooled down, or errored."""


class ProviderEndpoint(BaseModel):
    provider_id: str
    display_name: str
    base_url: str
    api_key_env: str = ""
    api_key_override: str | None = None
    tier_models: dict[str, str]
    rpm_limit: int = Field(gt=0, default=20)
    rpd_limit: int = Field(gt=0, default=500)
    is_free_tier: bool = True
    requires_card: bool = False
    priority: int = 10
    extra_headers: dict[str, str] = Field(default_factory=dict)
    notes: str = ""

    def resolve_api_key(self) -> str:
        if self.api_key_override is not None:
            return self.api_key_override
        if not self.api_key_env:
            return ""
        return os.getenv(self.api_key_env, "").strip()

    def resolve_base_url(self) -> str:
        url = self.base_url
        if "{CLOUDFLARE_ACCOUNT_ID}" in url:
            acct = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
            if not acct:
                return ""
            url = url.replace("{CLOUDFLARE_ACCOUNT_ID}", acct)
        if self.provider_id == "freellmapi_gateway":
            return os.getenv("FREELM_GATEWAY_URL", "").strip().rstrip("/")
        if self.provider_id == "ollama_local":
            if os.getenv("OLLAMA_BASE_URL"):
                return os.getenv("OLLAMA_BASE_URL", "").strip().rstrip("/")
            if os.getenv("OLLAMA_ENABLED", "").lower() in ("1", "true", "yes"):
                return url.rstrip("/")
            return ""
        return url.rstrip("/")

    def is_configured(self) -> bool:
        url = self.resolve_base_url()
        if not url:
            return False
        if self.provider_id in ("ollama_local", "freellmapi_gateway"):
            return True
        return bool(self.resolve_api_key())


def default_free_providers() -> list[ProviderEndpoint]:
    """Verified standing free-tier & trial OpenAI-compatible providers (Dec 2026)."""
    return [
        ProviderEndpoint(
            provider_id="freellmapi_gateway",
            display_name="External Free-LLM Gateway (freellmapi / freellmpool)",
            base_url="http://127.0.0.1:4000/v1",
            api_key_env="FREELM_GATEWAY_API_KEY",
            tier_models={
                "free_flash": "auto-fast",
                "standard": "auto-balanced",
                "reasoning": "auto-reasoning",
                "frontier": "auto-best",
            },
            rpm_limit=60,
            rpd_limit=5_000,
            priority=1,
            notes="Connects directly to self-hosted tashfeenahmed/freellmapi, 0xzr/freellmpool, or GFardad/llm-apipool via FREELM_GATEWAY_URL.",
        ),
        ProviderEndpoint(
            provider_id="google_ai_studio",
            display_name="Google AI Studio (Gemini Free Tier)",
            base_url="https://generativelanguage.googleapis.com/v1beta/openai",
            api_key_env="GEMINI_API_KEY",
            tier_models={
                "free_flash": "gemini-3.1-flash-lite",
                "standard": "gemini-3.5-flash",
                "reasoning": "gemini-3.5-flash",
                "frontier": "gemini-3.5-flash",
            },
            rpm_limit=15,
            rpd_limit=1_000,
            priority=2,
            notes="Standing no-card free tier (gemini-3.1-flash-lite / gemini-3.5-flash for new accounts in Dec 2026). Free-tier prompts may be used to improve Google products.",
        ),
        ProviderEndpoint(
            provider_id="groq",
            display_name="Groq Free Plan",
            base_url="https://api.groq.com/openai/v1",
            api_key_env="GROQ_API_KEY",
            tier_models={
                "free_flash": "llama-3.1-8b-instant",
                "standard": "llama-3.3-70b-versatile",
                "reasoning": "openai/gpt-oss-120b",
                "frontier": "openai/gpt-oss-120b",
            },
            rpm_limit=30,
            rpd_limit=1_000,
            priority=3,
            notes="Standing no-card free tier (~30 RPM, 1,000 RPD, 200K TPD/model). Ultra-low latency.",
        ),
        ProviderEndpoint(
            provider_id="openrouter_free",
            display_name="OpenRouter (:free Models)",
            base_url="https://openrouter.ai/api/v1",
            api_key_env="OPENROUTER_API_KEY",
            tier_models={
                "free_flash": "openrouter/free",
                "standard": "google/gemma-4-26b:free",
                "reasoning": "nvidia/nemotron-3-ultra-550b-a55b:free",
                "frontier": "nvidia/nemotron-3-ultra-550b-a55b:free",
            },
            rpm_limit=20,
            rpd_limit=50,  # 1,000 RPD once $10 credits purchased
            priority=4,
            extra_headers={"HTTP-Referer": "https://github.com/tmdcpro/santas-workshop", "X-Title": "Santa's Workshop"},
            notes="20 RPM, 50 RPD (1,000 RPD after $10 credit purchase). Shared account bucket across :free models; parses X-RateLimit-Reset.",
        ),
        ProviderEndpoint(
            provider_id="nvidia_nim",
            display_name="NVIDIA NIM Developer Free Tier",
            base_url="https://integrate.api.nvidia.com/v1",
            api_key_env="NVIDIA_API_KEY",
            tier_models={
                "free_flash": "meta/llama-3.1-8b-instruct",
                "standard": "qwen/qwen2.5-coder-32b-instruct",
                "reasoning": "nvidia/llama-3.1-nemotron-70b-instruct",
                "frontier": "nvidia/llama-3.1-nemotron-70b-instruct",
            },
            rpm_limit=40,
            rpd_limit=500,
            priority=5,
            notes="No-card developer tier with strong coding & Nemotron models.",
        ),
        ProviderEndpoint(
            provider_id="cloudflare_workers_ai",
            display_name="Cloudflare Workers AI (Free Neurons)",
            base_url="https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1",
            api_key_env="CLOUDFLARE_API_TOKEN",
            tier_models={
                "free_flash": "@cf/meta/llama-3.1-8b-instruct-fast",
                "standard": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
                "reasoning": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
                "frontier": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            },
            rpm_limit=30,
            rpd_limit=300,
            priority=6,
            notes="10,000 free Neurons/day resetting at 00:00 UTC. Requires CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN.",
        ),
        ProviderEndpoint(
            provider_id="mistral_free",
            display_name="Mistral (Experiment / Codestral)",
            base_url="https://api.mistral.ai/v1",
            api_key_env="MISTRAL_API_KEY",
            tier_models={
                "free_flash": "mistral-small-latest",
                "standard": "codestral-latest",
                "reasoning": "mistral-large-latest",
                "frontier": "mistral-large-latest",
            },
            rpm_limit=10,
            rpd_limit=200,
            priority=7,
            notes="Experiment tier / Codestral free access where available; verify account opt-in terms.",
        ),
        ProviderEndpoint(
            provider_id="cerebras_trial",
            display_name="Cerebras ($5 Trial Credits)",
            base_url="https://api.cerebras.ai/v1",
            api_key_env="CEREBRAS_API_KEY",
            tier_models={
                "free_flash": "llama3.1-8b",
                "standard": "qwen-3-32b",
                "reasoning": "qwen-3-32b",
                "frontier": "qwen-3-32b",
            },
            rpm_limit=30,
            rpd_limit=500,
            priority=8,
            notes="30-day $5 trial credits (replaced unlimited free tier in 2026); very fast inference.",
        ),
        ProviderEndpoint(
            provider_id="ollama_local",
            display_name="Local Ollama / vLLM (Unlimited $0)",
            base_url="http://127.0.0.1:11434/v1",
            api_key_env="",
            tier_models={
                "free_flash": "qwen2.5:7b",
                "standard": "qwen2.5-coder:14b",
                "reasoning": "deepseek-r1:14b",
                "frontier": "deepseek-r1:32b",
            },
            rpm_limit=120,
            rpd_limit=100_000,
            priority=9,
            notes="Set OLLAMA_ENABLED=true or OLLAMA_BASE_URL for unlimited local zero-cost inference.",
        ),
    ]


class _ProviderState:
    def __init__(self) -> None:
        self.minute_timestamps: list[float] = []
        self.day_key: str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        self.requests_today: int = 0
        self.tokens_today: int = 0
        self.cooldown_until: float = 0.0
        self.consecutive_errors: int = 0
        self.total_successes: int = 0
        self.total_429s: int = 0
        self.total_errors: int = 0
        self.last_error: str | None = None

    def roll_windows(self, now: float) -> None:
        cutoff = now - 60.0
        self.minute_timestamps = [t for t in self.minute_timestamps if t > cutoff]
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if today != self.day_key:
            self.day_key = today
            self.requests_today = 0
            self.tokens_today = 0


def parse_rate_limit_cooldown_seconds(headers: dict[str, str], now_epoch: float, default_seconds: float = 60.0) -> float:
    """Parse both Retry-After and X-RateLimit-Reset (epoch seconds or ms) cleanly."""
    lower = {k.lower(): v for k, v in headers.items()}

    if "retry-after" in lower:
        try:
            val = float(lower["retry-after"].strip())
            if val > 0:
                return min(val, 3600.0)
        except ValueError:
            pass

    if "x-ratelimit-reset" in lower:
        try:
            raw = float(lower["x-ratelimit-reset"].strip())
            # Handle epoch milliseconds (e.g. OpenRouter sends ms timestamps > 1e12)
            if raw > 1e12:
                raw = raw / 1000.0
            if raw > now_epoch:
                return min(max(1.0, raw - now_epoch), 3600.0)
            if 0 < raw <= 3600:
                return raw
        except ValueError:
            pass

    return default_seconds


class FreeLLMMultiProviderAdapter(BaseModelAdapter):
    """Routes Workshop Elf calls across free-tier LLM providers with automatic 429/5xx failover."""

    def __init__(
        self,
        providers: list[ProviderEndpoint] | None = None,
        fallback_to_mock: bool = True,
        http_caller: Callable[[ProviderEndpoint, str, dict[str, Any]], tuple[int, dict[str, str], dict[str, Any]]] | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.providers: dict[str, ProviderEndpoint] = {
            p.provider_id: p for p in (providers if providers is not None else default_free_providers())
        }
        self.states: dict[str, _ProviderState] = {pid: _ProviderState() for pid in self.providers}
        self.fallback_to_mock = fallback_to_mock
        self.mock_fallback = MockModelAdapter()
        self.http_caller = http_caller or self._default_http_call
        self.clock = clock or time.time

    def add_or_update_provider(self, endpoint: ProviderEndpoint) -> None:
        self.providers[endpoint.provider_id] = endpoint
        self.states.setdefault(endpoint.provider_id, _ProviderState())

    def _default_http_call(
        self,
        endpoint: ProviderEndpoint,
        url: str,
        payload: dict[str, Any],
    ) -> tuple[int, dict[str, str], dict[str, Any]]:
        headers = {"Content-Type": "application/json", **endpoint.extra_headers}
        key = endpoint.resolve_api_key()
        if key:
            headers["Authorization"] = f"Bearer {key}"
        with httpx.Client(timeout=45.0) as client:
            resp = client.post(url, headers=headers, json=payload)
            try:
                body = resp.json()
            except Exception:
                body = {"error": resp.text[:300]}
            return resp.status_code, dict(resp.headers), body

    def _eligible_providers(self, now: float) -> list[ProviderEndpoint]:
        ready: list[tuple[int, float, ProviderEndpoint]] = []
        for pid, ep in self.providers.items():
            if not ep.is_configured():
                continue
            st = self.states[pid]
            st.roll_windows(now)
            if now < st.cooldown_until:
                continue
            if len(st.minute_timestamps) >= ep.rpm_limit:
                continue
            if st.requests_today >= ep.rpd_limit:
                continue
            utilization = len(st.minute_timestamps) / max(1, ep.rpm_limit)
            ready.append((ep.priority, utilization, ep))
        ready.sort(key=lambda item: (item[0], item[1]))
        return [ep for _, _, ep in ready]

    def generate(
        self,
        prompt: str,
        system_prompt: str,
        max_tokens: int,
        model_tier: str,
        context: dict[str, Any] | None = None,
    ) -> ModelResponse:
        now = self.clock()
        candidates = self._eligible_providers(now)
        errors: list[str] = []

        for ep in candidates:
            st = self.states[ep.provider_id]
            model = ep.tier_models.get(model_tier) or next(iter(ep.tier_models.values()))
            url = f"{ep.resolve_base_url()}/chat/completions"
            payload = {
                "model": model,
                "max_tokens": max(64, max_tokens),
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
            }
            try:
                status_code, headers, body = self.http_caller(ep, url, payload)
            except Exception as exc:
                st.total_errors += 1
                st.consecutive_errors += 1
                st.last_error = str(exc)
                st.cooldown_until = now + min(300.0, 10.0 * (2 ** min(st.consecutive_errors, 5)))
                errors.append(f"{ep.provider_id}: network error ({exc})")
                continue

            if status_code == 429:
                st.total_429s += 1
                st.consecutive_errors += 1
                cooldown = parse_rate_limit_cooldown_seconds(headers, now, default_seconds=60.0)
                st.cooldown_until = now + cooldown
                st.last_error = f"HTTP 429 (cooldown {cooldown:.0f}s)"
                errors.append(f"{ep.provider_id}: 429 cooldown {cooldown:.0f}s")
                continue

            if status_code >= 400:
                st.total_errors += 1
                st.consecutive_errors += 1
                st.last_error = f"HTTP {status_code}: {str(body)[:120]}"
                st.cooldown_until = now + min(300.0, 15.0 * (2 ** min(st.consecutive_errors, 4)))
                errors.append(f"{ep.provider_id}: HTTP {status_code}")
                continue

            # Success!
            usage = body.get("usage", {})
            p_toks = int(usage.get("prompt_tokens", max(1, len(prompt) // 4)))
            c_toks = int(usage.get("completion_tokens", 50))
            total_toks = int(usage.get("total_tokens", p_toks + c_toks))
            text = body["choices"][0]["message"]["content"]

            st.minute_timestamps.append(now)
            st.requests_today += 1
            st.tokens_today += total_toks
            st.total_successes += 1
            st.consecutive_errors = 0
            st.last_error = None

            return ModelResponse(
                text=text,
                prompt_tokens=p_toks,
                completion_tokens=c_toks,
                total_tokens=total_toks,
                cost_cents=0 if ep.is_free_tier else max(1, int(round(total_toks * 0.001))),
                model_name=f"{ep.provider_id}/{model}",
                proposals=(context or {}).get("mock_proposals", []),
            )

        if self.fallback_to_mock:
            return self.mock_fallback.generate(prompt, system_prompt, max_tokens, model_tier, context)

        raise AllProvidersExhaustedError(
            f"No eligible free LLM providers succeeded for tier '{model_tier}'. Details: {errors or ['no providers configured']}"
        )

    def get_status(self) -> dict[str, Any]:
        now = self.clock()
        items: list[dict[str, Any]] = []
        configured_count = 0
        total_free_tokens = 0
        for pid, ep in sorted(self.providers.items(), key=lambda kv: kv[1].priority):
            st = self.states[pid]
            st.roll_windows(now)
            cfg = ep.is_configured()
            if cfg:
                configured_count += 1
            total_free_tokens += st.tokens_today
            cooldown_rem = max(0, int(round(st.cooldown_until - now)))
            items.append(
                {
                    "provider_id": pid,
                    "display_name": ep.display_name,
                    "configured": cfg,
                    "api_key_env": ep.api_key_env,
                    "priority": ep.priority,
                    "tier_models": ep.tier_models,
                    "rpm_used": len(st.minute_timestamps),
                    "rpm_limit": ep.rpm_limit,
                    "rpd_used": st.requests_today,
                    "rpd_limit": ep.rpd_limit,
                    "tokens_today": st.tokens_today,
                    "cooldown_remaining_sec": cooldown_rem,
                    "total_successes": st.total_successes,
                    "total_429s": st.total_429s,
                    "total_errors": st.total_errors,
                    "last_error": st.last_error,
                    "notes": ep.notes,
                }
            )
        return {
            "configured_providers": configured_count,
            "total_catalog_providers": len(items),
            "fallback_to_mock": self.fallback_to_mock,
            "total_free_tokens_today": total_free_tokens,
            "providers": items,
        }
