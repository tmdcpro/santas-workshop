"""Nango (NangoHQ/nango) Self-Hosted / Cloud OAuth Broker & API Proxy adapter for Santa Claws Pods.

Raw OAuth tokens stay inside Nango (encrypted AES-256-GCM) and are attached at Nango's proxy boundary,
never entering an Elf's LLM context window or local sandbox.
"""

from __future__ import annotations

import os
from typing import Any, Callable

import httpx
from pydantic import BaseModel, Field

from workshop.config import ActionClass, TierLevel
from workshop.db.database import Database
from workshop.policy.nice_list import NiceListPolicyEngine


class NangoAccessError(PermissionError):
    """Raised when a Pod attempts an unauthorized Nango provider, HTTP method, or call while halted."""


class PodNangoScope(BaseModel):
    pod_id: str
    allowed_providers: set[str] = Field(default_factory=set)
    allowed_methods: set[str] = Field(default_factory=lambda: {"GET"})


DEFAULT_POD_NANGO_SCOPES: dict[str, PodNangoScope] = {
    "forager-pod": PodNangoScope(
        pod_id="forager-pod",
        allowed_providers={"github", "algora", "google-read"},
        allowed_methods={"GET"},  # Tier 0 strictly read-only
    ),
    "bounties-pod": PodNangoScope(
        pod_id="bounties-pod",
        allowed_providers={"github", "algora", "linear"},
        allowed_methods={"GET", "POST", "PATCH"},
    ),
    "products-pod": PodNangoScope(
        pod_id="products-pod",
        allowed_providers={"github", "gumroad", "stripe", "cloudflare", "notion"},
        allowed_methods={"GET", "POST", "PUT", "PATCH"},
    ),
    "santa-director": PodNangoScope(
        pod_id="santa-director",
        allowed_providers={"github", "gumroad", "stripe", "cloudflare", "notion", "discord", "slack"},
        allowed_methods={"GET", "POST", "PUT", "PATCH"},
    ),
}


class NangoBrokerClient:
    """Routes Pod third-party API calls through Nango's OAuth proxy with strict per-Pod scopes."""

    def __init__(
        self,
        db: Database,
        policy: NiceListPolicyEngine,
        base_url: str | None = None,
        secret_key: str | None = None,
        pod_scopes: dict[str, PodNangoScope] | None = None,
        http_caller: Callable[[str, str, dict[str, str], dict[str, Any] | None], tuple[int, dict[str, Any]]] | None = None,
    ) -> None:
        self.db = db
        self.policy = policy
        self.base_url = (base_url if base_url is not None else os.getenv("NANGO_BASE_URL", "http://127.0.0.1:3003")).rstrip("/")
        self.secret_key = secret_key if secret_key is not None else os.getenv("NANGO_SECRET_KEY", "").strip()
        self.pod_scopes = pod_scopes if pod_scopes is not None else dict(DEFAULT_POD_NANGO_SCOPES)
        self.http_caller = http_caller or self._default_http_call

    def is_configured(self) -> bool:
        return bool(self.base_url and self.secret_key)

    def _default_http_call(
        self,
        method: str,
        url: str,
        headers: dict[str, str],
        json_body: dict[str, Any] | None,
    ) -> tuple[int, dict[str, Any]]:
        with httpx.Client(timeout=30.0) as client:
            resp = client.request(method, url, headers=headers, json=json_body)
            try:
                body = resp.json()
            except Exception:
                body = {"raw_text": resp.text[:500]}
            return resp.status_code, body

    def _auth_headers(self) -> dict[str, str]:
        if not self.secret_key:
            raise NangoAccessError("NANGO_SECRET_KEY is not configured.")
        return {
            "Authorization": f"Bearer {self.secret_key}",
            "Content-Type": "application/json",
        }

    def create_connect_session(
        self,
        end_user_id: str,
        allowed_integrations: list[str],
        organization_id: str = "santa-claws-workshop",
    ) -> dict[str, Any]:
        """Generate a short-lived Nango Connect Session token for HITL OAuth onboarding."""
        url = f"{self.base_url}/connect/sessions"
        payload = {
            "end_user": {"id": end_user_id},
            "organization": {"id": organization_id},
            "allowed_integrations": allowed_integrations,
        }
        status, data = self.http_caller("POST", url, self._auth_headers(), payload)
        if status >= 300:
            raise RuntimeError(f"Nango connect session failed (HTTP {status}): {data}")
        return data

    def proxy_request(
        self,
        pod_id: str,
        tier: TierLevel,
        provider_config_key: str,
        connection_id: str,
        method: str,
        endpoint_path: str,
        json_body: dict[str, Any] | None = None,
        ai_disclosed: bool = True,
    ) -> dict[str, Any]:
        """Execute an OAuth-authenticated API request via Nango Proxy without exposing tokens to the Elf."""
        if self.db.is_halted():
            raise NangoAccessError("Workshop emergency_halt is active; Nango proxy calls are suspended.")

        method_upper = method.upper()
        scope = self.pod_scopes.get(pod_id)
        if not scope:
            raise NangoAccessError(f"Unknown pod_id '{pod_id}' has no Nango proxy scope.")
        if provider_config_key not in scope.allowed_providers:
            self.db.log_audit(
                actor_id=pod_id,
                event_type="NANGO_PROVIDER_BLOCKED",
                severity="BLOCK",
                details={"provider": provider_config_key, "allowed": sorted(scope.allowed_providers)},
            )
            raise NangoAccessError(
                f"Pod '{pod_id}' is not allowed to access Nango provider '{provider_config_key}'."
            )
        if method_upper not in scope.allowed_methods:
            self.db.log_audit(
                actor_id=pod_id,
                event_type="NANGO_METHOD_BLOCKED",
                severity="BLOCK",
                details={"method": method_upper, "provider": provider_config_key},
            )
            raise NangoAccessError(
                f"Pod '{pod_id}' cannot issue HTTP {method_upper} via Nango (allowed: {sorted(scope.allowed_methods)})."
            )

        # Tier 0 can never perform mutating external calls regardless of scope overrides
        if tier == TierLevel.APPRENTICE and method_upper != "GET":
            raise NangoAccessError("Tier 0 (Apprentice) is strictly limited to GET requests via Nango.")

        # Nice List screening on mutating payloads
        if method_upper != "GET":
            dec = self.policy.evaluate(
                elf_id=pod_id,
                tier=tier,
                action_class=ActionClass.EXTERNAL_PUBLISH,
                text_payload=f"{provider_config_key} {endpoint_path} {json_body or ''}",
                estimated_cost_cents=0,
                ai_disclosed=ai_disclosed,
            )
            if not dec.allowed:
                raise NangoAccessError(f"Nice List blocked Nango proxy call: {dec.reasons}")

        clean_path = endpoint_path.lstrip("/")
        url = f"{self.base_url}/proxy/{clean_path}"
        headers = {
            **self._auth_headers(),
            "Connection-Id": connection_id,
            "Provider-Config-Key": provider_config_key,
        }
        status, body = self.http_caller(method_upper, url, headers, json_body)
        self.db.log_audit(
            actor_id=pod_id,
            event_type="NANGO_PROXY_CALL",
            severity="INFO" if status < 400 else "WARN",
            details={
                "provider": provider_config_key,
                "connection_id": connection_id,
                "method": method_upper,
                "endpoint": clean_path,
                "http_status": status,
            },
        )
        return {
            "ok": 200 <= status < 300,
            "status_code": status,
            "provider": provider_config_key,
            "connection_id": connection_id,
            "data": body,
        }

    def status(self) -> dict[str, Any]:
        return {
            "configured": self.is_configured(),
            "base_url": self.base_url,
            "env_vars": ["NANGO_BASE_URL", "NANGO_SECRET_KEY"],
            "pod_scopes": {
                pid: {
                    "providers": sorted(sc.allowed_providers),
                    "methods": sorted(sc.allowed_methods),
                }
                for pid, sc in self.pod_scopes.items()
            },
        }
