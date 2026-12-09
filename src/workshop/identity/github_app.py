"""Official GitHub App (Bot Identity) RS256 JWT & repo-scoped installation token helper (SOP-01)."""

from __future__ import annotations

import base64
import json
import os
import time
from pathlib import Path
from typing import Any, Callable

import httpx
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from pydantic import BaseModel, Field


class GitHubAppScopeError(PermissionError):
    """Raised when a Pod requests a GitHub installation token for a repository outside its allowed scope."""


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


class GitHubAppConfig(BaseModel):
    pod_id: str
    app_id: str
    installation_id: str
    app_slug: str
    private_key_path: str | None = None
    private_key_pem: str | None = None
    allowed_repos: list[str] = Field(default_factory=list)
    permissions: dict[str, str] = Field(default_factory=lambda: {"contents": "read", "pull_requests": "write"})

    @property
    def git_author_name(self) -> str:
        return f"{self.app_slug}[bot]"

    @property
    def git_author_email(self) -> str:
        return f"{self.app_id}+{self.app_slug}[bot]@users.noreply.github.com"


class GitHubAppAuthClient:
    """Mints RS256 App JWTs and short-lived repo-scoped GitHub installation tokens per Pod."""

    def __init__(
        self,
        config: GitHubAppConfig,
        http_poster: Callable[[str, dict[str, str], dict[str, Any]], tuple[int, dict[str, Any]]] | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.config = config
        self.http_poster = http_poster or self._default_post
        self.clock = clock or time.time
        self._cached_token: str | None = None
        self._cached_expires_at: float = 0.0

    def _load_private_key(self) -> rsa.RSAPrivateKey:
        pem_bytes: bytes
        if self.config.private_key_pem:
            pem_bytes = self.config.private_key_pem.encode("utf-8")
        elif self.config.private_key_path:
            pem_bytes = Path(self.config.private_key_path).read_bytes()
        else:
            raise ValueError(f"GitHub App config for {self.config.pod_id} has no private key configured")
        key = serialization.load_pem_private_key(pem_bytes, password=None)
        if not isinstance(key, rsa.RSAPrivateKey):
            raise ValueError("GitHub App private key must be an RSA private key")
        return key

    def create_app_jwt(self, ttl_seconds: int = 540) -> str:
        """Create a standards-compliant RS256 GitHub App JWT (max 10 min lifetime)."""
        if ttl_seconds <= 0 or ttl_seconds > 600:
            raise ValueError("GitHub App JWT ttl_seconds must be in (0, 600]")
        now = int(self.clock())
        header = {"alg": "RS256", "typ": "JWT"}
        payload = {
            "iat": now - 60,  # 60s clock-drift grace per GitHub docs
            "exp": now + ttl_seconds,
            "iss": self.config.app_id,
        }
        signing_input = f"{_b64url(json.dumps(header, separators=(',', ':')).encode('utf-8'))}.{_b64url(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
        private_key = self._load_private_key()
        signature = private_key.sign(
            signing_input.encode("ascii"),
            padding.PKCS1v15(),
            hashes.SHA256(),
        )
        return f"{signing_input}.{_b64url(signature)}"

    def _default_post(self, url: str, headers: dict[str, str], body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(url, headers=headers, json=body)
            return resp.status_code, resp.json()

    def mint_installation_token(self, repositories: list[str] | None = None) -> dict[str, Any]:
        """Exchange App JWT for a short-lived installation token strictly scoped to allowed_repos."""
        requested = repositories if repositories is not None else list(self.config.allowed_repos)
        if self.config.allowed_repos:
            disallowed = [r for r in requested if r not in self.config.allowed_repos]
            if disallowed:
                raise GitHubAppScopeError(
                    f"Pod '{self.config.pod_id}' cannot request GitHub token for unauthorized repos: {disallowed}"
                )

        now = self.clock()
        if self._cached_token and now < (self._cached_expires_at - 60) and repositories is None:
            return {
                "token": self._cached_token,
                "cached": True,
                "git_author_name": self.config.git_author_name,
                "git_author_email": self.config.git_author_email,
            }

        jwt_token = self.create_app_jwt()
        url = f"https://api.github.com/app/installations/{self.config.installation_id}/access_tokens"
        headers = {
            "Authorization": f"Bearer {jwt_token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        body: dict[str, Any] = {"permissions": self.config.permissions}
        if requested:
            # GitHub expects short repository names (without owner prefix) when scoping installation tokens
            body["repositories"] = [r.split("/")[-1] for r in requested]

        status, data = self.http_poster(url, headers, body)
        if status >= 300 or "token" not in data:
            raise RuntimeError(f"GitHub App token exchange failed (HTTP {status}): {data}")

        self._cached_token = str(data["token"])
        self._cached_expires_at = now + 3500.0
        return {
            "token": self._cached_token,
            "cached": False,
            "expires_at": data.get("expires_at"),
            "repositories": requested,
            "git_author_name": self.config.git_author_name,
            "git_author_email": self.config.git_author_email,
        }

    def revoke_cached_token(self) -> None:
        self._cached_token = None
        self._cached_expires_at = 0.0

    @classmethod
    def discover_from_env(cls) -> list[dict[str, Any]]:
        """Inspect standard POD_GITHUB_APP_* environment variables without exposing secrets."""
        pods = ("SANTA_DIRECTOR", "BOUNTIES_POD", "PRODUCTS_POD")
        discovered: list[dict[str, Any]] = []
        for tag in pods:
            app_id = os.getenv(f"GITHUB_APP_{tag}_ID", "").strip()
            inst_id = os.getenv(f"GITHUB_APP_{tag}_INSTALLATION_ID", "").strip()
            key_path = os.getenv(f"GITHUB_APP_{tag}_KEY_PATH", "").strip()
            configured = bool(app_id and inst_id and key_path)
            discovered.append(
                {
                    "pod_id": tag.lower().replace("_", "-"),
                    "configured": configured,
                    "app_id": app_id or None,
                    "env_prefix": f"GITHUB_APP_{tag}_*",
                }
            )
        return discovered
