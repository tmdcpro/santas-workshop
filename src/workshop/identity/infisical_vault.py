"""Infisical (MIT self-hosted / Cloud) Machine Identity & Network-Boundary Secret Injection adapter."""

from __future__ import annotations

import os
import time
from typing import Any, Callable

import httpx


class InfisicalAuthError(PermissionError):
    """Raised when Infisical Machine Identity authentication or secret retrieval fails."""


class InfisicalVaultClient:
    """Authenticates via Infisical Universal Auth and injects secrets at the network boundary (zero LLM exposure)."""

    def __init__(
        self,
        base_url: str | None = None,
        client_id: str | None = None,
        client_secret: str | None = None,
        project_id: str | None = None,
        environment: str | None = None,
        http_caller: Callable[[str, str, dict[str, str], dict[str, Any] | None], tuple[int, dict[str, Any]]] | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.base_url = (base_url if base_url is not None else os.getenv("INFISICAL_BASE_URL", "http://127.0.0.1:8080")).rstrip("/")
        self.client_id = client_id if client_id is not None else os.getenv("INFISICAL_CLIENT_ID", "").strip()
        self.client_secret = client_secret if client_secret is not None else os.getenv("INFISICAL_CLIENT_SECRET", "").strip()
        self.project_id = project_id if project_id is not None else os.getenv("INFISICAL_PROJECT_ID", "").strip()
        self.environment = environment if environment is not None else os.getenv("INFISICAL_ENV", "prod").strip()
        self.http_caller = http_caller or self._default_http_call
        self.clock = clock or time.time

        self._access_token: str | None = None
        self._token_expires_at: float = 0.0
        self._secret_cache: dict[tuple[str, str], str] = {}

    def is_configured(self) -> bool:
        return bool(self.base_url and self.client_id and self.client_secret and self.project_id)

    def _default_http_call(
        self,
        method: str,
        url: str,
        headers: dict[str, str],
        json_body: dict[str, Any] | None,
    ) -> tuple[int, dict[str, Any]]:
        with httpx.Client(timeout=20.0) as client:
            resp = client.request(method, url, headers=headers, json=json_body)
            return resp.status_code, resp.json()

    def _ensure_token(self) -> str:
        if not self.is_configured():
            raise InfisicalAuthError("Infisical Machine Identity env vars are not fully configured.")
        now = self.clock()
        if self._access_token and now < (self._token_expires_at - 30):
            return self._access_token

        url = f"{self.base_url}/api/v1/auth/universal-auth/login"
        status, data = self.http_caller(
            "POST",
            url,
            {"Content-Type": "application/json"},
            {"clientId": self.client_id, "clientSecret": self.client_secret},
        )
        if status >= 300 or "accessToken" not in data:
            raise InfisicalAuthError(f"Infisical universal-auth login failed (HTTP {status})")

        self._access_token = str(data["accessToken"])
        ttl = float(data.get("expiresIn", 3600))
        self._token_expires_at = now + ttl
        return self._access_token

    def get_secret(self, secret_name: str, secret_path: str = "/", use_cache: bool = True) -> str:
        """Fetch a scoped secret into process memory only (never persist to disk or return to LLM)."""
        cache_key = (secret_path, secret_name)
        if use_cache and cache_key in self._secret_cache:
            return self._secret_cache[cache_key]

        token = self._ensure_token()
        url = (
            f"{self.base_url}/api/v3/secrets/raw/{secret_name}"
            f"?workspaceId={self.project_id}&environment={self.environment}&secretPath={secret_path}"
        )
        status, data = self.http_caller("GET", url, {"Authorization": f"Bearer {token}"}, None)
        if status >= 300 or "secret" not in data:
            raise InfisicalAuthError(f"Infisical secret fetch failed for '{secret_name}' (HTTP {status})")

        value = str(data["secret"]["secretValue"])
        self._secret_cache[cache_key] = value
        return value

    def inject_and_call(
        self,
        secret_name: str,
        target_url: str,
        method: str = "GET",
        header_name: str = "Authorization",
        header_prefix: str = "Bearer ",
        secret_path: str = "/",
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Agent-Vault pattern: resolve secret and attach header at the network boundary without returning secret."""
        secret_val = self.get_secret(secret_name, secret_path=secret_path)
        headers = {
            "Content-Type": "application/json",
            header_name: f"{header_prefix}{secret_val}",
        }
        status, body = self.http_caller(method.upper(), target_url, headers, json_body)
        return {"ok": 200 <= status < 300, "status_code": status, "data": body}

    def clear_cache(self) -> None:
        self._access_token = None
        self._token_expires_at = 0.0
        self._secret_cache.clear()

    def status(self) -> dict[str, Any]:
        """Safe status snapshot — NEVER includes tokens or cached secret values."""
        return {
            "configured": self.is_configured(),
            "base_url": self.base_url,
            "environment": self.environment,
            "cached_secret_count": len(self._secret_cache),
            "env_vars": [
                "INFISICAL_BASE_URL",
                "INFISICAL_CLIENT_ID",
                "INFISICAL_CLIENT_SECRET",
                "INFISICAL_PROJECT_ID",
                "INFISICAL_ENV",
            ],
        }
