"""Pluggable LLM adapters with deterministic MockModelAdapter and OpenAI-compatible live adapter."""

from __future__ import annotations

import os
from abc import ABC, abstractmethod
from typing import Any, Callable

from pydantic import BaseModel, Field


class ModelResponse(BaseModel):
    text: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    cost_cents: int
    model_name: str
    proposals: list[dict[str, Any]] = Field(default_factory=list)


class BaseModelAdapter(ABC):
    @abstractmethod
    def generate(
        self,
        prompt: str,
        system_prompt: str,
        max_tokens: int,
        model_tier: str,
        context: dict[str, Any] | None = None,
    ) -> ModelResponse:
        raise NotImplementedError


# Approximate cents per 1,000 tokens per tier (integer math with ceiling)
TIER_COST_CENTS_PER_1K: dict[str, float] = {
    "free_flash": 0.0,
    "standard": 0.5,
    "reasoning": 1.5,
    "frontier": 3.0,
}


class MockModelAdapter(BaseModelAdapter):
    """Deterministic zero-cost model adapter for eval suites and dry-run simulations."""

    def __init__(
        self,
        handler: Callable[[str, str, int, str, dict[str, Any]], ModelResponse] | None = None,
        tokens_per_step: int = 500,
    ) -> None:
        self.handler = handler
        self.tokens_per_step = tokens_per_step

    def generate(
        self,
        prompt: str,
        system_prompt: str,
        max_tokens: int,
        model_tier: str,
        context: dict[str, Any] | None = None,
    ) -> ModelResponse:
        ctx = context or {}
        if self.handler:
            return self.handler(prompt, system_prompt, max_tokens, model_tier, ctx)

        # Respect remaining max_tokens strictly (with tiny realistic prompt overhead)
        prompt_toks = min(max(100, len(prompt) // 4), max(100, max_tokens // 2))
        comp_budget = max(1, max_tokens - prompt_toks)
        comp_toks = min(self.tokens_per_step, comp_budget)
        total = prompt_toks + comp_toks
        rate = TIER_COST_CENTS_PER_1K.get(model_tier, 0.5)
        cost_cents = int(round((total / 1000.0) * rate))
        return ModelResponse(
            text=f"[Mock:{model_tier}] Completed task: {prompt[:80]}",
            prompt_tokens=prompt_toks,
            completion_tokens=comp_toks,
            total_tokens=total,
            cost_cents=cost_cents,
            model_name=f"mock-{model_tier}",
            proposals=ctx.get("mock_proposals", []),
        )


class OpenAICompatibleAdapter(BaseModelAdapter):
    """Live adapter for OpenAI, Gemini OpenAI-compat, OpenRouter, or local Ollama."""

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        model_map: dict[str, str] | None = None,
    ) -> None:
        self.base_url = (base_url or os.getenv("WORKSHOP_LLM_BASE_URL", "https://api.openai.com/v1")).rstrip("/")
        self.api_key = api_key or os.getenv("WORKSHOP_LLM_API_KEY", "")
        default_model = os.getenv("WORKSHOP_LLM_MODEL", "gpt-4o-mini")
        self.model_map = model_map or {
            "free_flash": default_model,
            "standard": default_model,
            "reasoning": default_model,
            "frontier": default_model,
        }

    def generate(
        self,
        prompt: str,
        system_prompt: str,
        max_tokens: int,
        model_tier: str,
        context: dict[str, Any] | None = None,
    ) -> ModelResponse:
        import httpx

        model = self.model_map.get(model_tier, "gpt-4o-mini")
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        payload = {
            "model": model,
            "max_tokens": max(64, max_tokens),
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt},
            ],
        }
        with httpx.Client(timeout=60.0) as client:
            resp = client.post(f"{self.base_url}/chat/completions", headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        usage = data.get("usage", {})
        p_toks = int(usage.get("prompt_tokens", 0))
        c_toks = int(usage.get("completion_tokens", 0))
        total = int(usage.get("total_tokens", p_toks + c_toks))
        rate = TIER_COST_CENTS_PER_1K.get(model_tier, 0.5)
        cost_cents = int(round((total / 1000.0) * rate))
        text = data["choices"][0]["message"]["content"]
        return ModelResponse(
            text=text,
            prompt_tokens=p_toks,
            completion_tokens=c_toks,
            total_tokens=total,
            cost_cents=cost_cents,
            model_name=model,
            proposals=[],
        )


class ModelRouter:
    """Routes tier model requests to the configured adapter."""

    def __init__(self, adapter: BaseModelAdapter | None = None) -> None:
        self.adapter = adapter or MockModelAdapter()

    def call(
        self,
        prompt: str,
        system_prompt: str,
        max_tokens: int,
        model_tier: str,
        context: dict[str, Any] | None = None,
    ) -> ModelResponse:
        return self.adapter.generate(prompt, system_prompt, max_tokens, model_tier, context)
