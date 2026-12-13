"""Pytest fixtures keeping automated eval runs deterministic and free of live API quota burn."""

from __future__ import annotations

import pytest

LIVE_PROVIDER_ENV_VARS = (
    "FREELM_GATEWAY_URL",
    "FREELM_GATEWAY_API_KEY",
    "GEMINI_API_KEY",
    "GROQ_API_KEY",
    "OPENROUTER_API_KEY",
    "NVIDIA_API_KEY",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
    "MISTRAL_API_KEY",
    "CEREBRAS_API_KEY",
    "OLLAMA_ENABLED",
    "OLLAMA_BASE_URL",
)


@pytest.fixture(autouse=True)
def _isolate_live_llm_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Prevent automated unit/eval tests from burning live user free-tier LLM quotas."""
    for var in LIVE_PROVIDER_ENV_VARS:
        monkeypatch.delenv(var, raising=False)
