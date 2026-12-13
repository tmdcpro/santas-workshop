"""AgentMail (agentmail.to) Pod Inbox adapter — isolated two-way inboxes per Pod with Nice List & volume caps."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any, Callable

import httpx

from workshop.config import ActionClass, TierLevel
from workshop.db.database import Database
from workshop.policy.nice_list import NiceListPolicyEngine


class AgentMailPolicyError(PermissionError):
    """Raised when an AgentMail send violates Tier boundaries, Nice List rules, volume caps, or halt state."""


class AgentMailPodClient:
    """Manages isolated AgentMail inboxes for Santa Claws Pods (3 free inboxes on standing free tier)."""

    DEFAULT_BASE_URL = "https://api.agentmail.to/v0"

    def __init__(
        self,
        db: Database,
        policy: NiceListPolicyEngine,
        api_key: str | None = None,
        base_url: str | None = None,
        daily_send_cap_per_inbox: int = 25,
        http_caller: Callable[[str, str, dict[str, str], dict[str, Any] | None], tuple[int, dict[str, Any]]] | None = None,
    ) -> None:
        self.db = db
        self.policy = policy
        self.api_key = api_key if api_key is not None else os.getenv("AGENTMAIL_API_KEY", "").strip()
        self.base_url = (base_url or os.getenv("AGENTMAIL_BASE_URL", self.DEFAULT_BASE_URL)).rstrip("/")
        self.daily_send_cap_per_inbox = daily_send_cap_per_inbox
        self.http_caller = http_caller or self._default_http_call
        self._daily_sent_counts: dict[tuple[str, str], int] = {}

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _headers(self) -> dict[str, str]:
        if not self.api_key:
            raise AgentMailPolicyError("AGENTMAIL_API_KEY is not configured.")
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    def _default_http_call(
        self,
        method: str,
        url: str,
        headers: dict[str, str],
        json_body: dict[str, Any] | None,
    ) -> tuple[int, dict[str, Any]]:
        with httpx.Client(timeout=20.0) as client:
            resp = client.request(method, url, headers=headers, json=json_body)
            try:
                body = resp.json()
            except Exception:
                body = {"raw_text": resp.text[:500]}
            return resp.status_code, body

    def provision_pod_inbox(
        self,
        pod_id: str,
        username: str | None = None,
        domain: str | None = None,
        display_name: str | None = None,
    ) -> dict[str, Any]:
        """Provision a dedicated two-way email inbox for a Pod via AgentMail API."""
        payload: dict[str, Any] = {
            "username": username or f"santaclaws-{pod_id}",
            "display_name": display_name or f"Santa Claws ({pod_id})",
        }
        if domain:
            payload["domain"] = domain
        status, data = self.http_caller("POST", f"{self.base_url}/inboxes", self._headers(), payload)
        if status >= 300:
            raise RuntimeError(f"AgentMail inbox provisioning failed (HTTP {status}): {data}")
        self.db.log_audit(
            actor_id="hitl",
            event_type="AGENTMAIL_INBOX_PROVISIONED",
            severity="INFO",
            details={"pod_id": pod_id, "inbox_id": data.get("inbox_id"), "address": data.get("address")},
        )
        return data

    def list_messages(self, inbox_id: str, limit: int = 20) -> list[dict[str, Any]]:
        status, data = self.http_caller(
            "GET",
            f"{self.base_url}/inboxes/{inbox_id}/messages?limit={limit}",
            self._headers(),
            None,
        )
        if status >= 300:
            raise RuntimeError(f"AgentMail list_messages failed (HTTP {status}): {data}")
        return list(data.get("messages", []))

    def send_message(
        self,
        pod_id: str,
        tier: TierLevel,
        inbox_id: str,
        to_address: str,
        subject: str,
        body_text: str,
        ai_disclosed: bool = True,
        thread_id: str | None = None,
    ) -> dict[str, Any]:
        """Send an outbound email strictly guarded by halt check, Tier >= 1, Nice List, and daily volume cap."""
        if self.db.is_halted():
            raise AgentMailPolicyError("Workshop emergency_halt is active; outbound AgentMail sending is blocked.")
        if tier == TierLevel.APPRENTICE:
            raise AgentMailPolicyError("Tier 0 (Apprentice) is not permitted to send outbound email.")

        # Enforce strict daily send cap per inbox (anti-spam & deliverability protection)
        day_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        sent_today = self._daily_sent_counts.get((inbox_id, day_key), 0)
        if sent_today >= self.daily_send_cap_per_inbox:
            raise AgentMailPolicyError(
                f"Daily send cap ({self.daily_send_cap_per_inbox}) reached for inbox '{inbox_id}'."
            )

        dec = self.policy.evaluate(
            elf_id=pod_id,
            tier=tier,
            action_class=ActionClass.EXTERNAL_PUBLISH,
            text_payload=f"To: {to_address}\nSubject: {subject}\n{body_text}",
            estimated_cost_cents=0,
            ai_disclosed=ai_disclosed,
        )
        if not dec.allowed:
            raise AgentMailPolicyError(f"Nice List blocked outbound email: {dec.reasons}")

        payload: dict[str, Any] = {
            "to": [to_address],
            "subject": subject,
            "text": body_text,
        }
        if thread_id:
            payload["thread_id"] = thread_id

        status, data = self.http_caller(
            "POST",
            f"{self.base_url}/inboxes/{inbox_id}/messages/send",
            self._headers(),
            payload,
        )
        if status >= 300:
            raise RuntimeError(f"AgentMail send failed (HTTP {status}): {data}")

        self._daily_sent_counts[(inbox_id, day_key)] = sent_today + 1
        self.db.log_audit(
            actor_id=pod_id,
            event_type="AGENTMAIL_SENT",
            severity="INFO",
            details={"inbox_id": inbox_id, "to": to_address, "subject": subject[:120]},
        )
        return data

    @staticmethod
    def parse_inbound_webhook(payload: dict[str, Any]) -> dict[str, Any]:
        """Normalize an AgentMail `message.received` webhook event for Control Tower routing."""
        msg = payload.get("message") if isinstance(payload.get("message"), dict) else payload
        return {
            "event_type": str(payload.get("event_type") or "message.received"),
            "inbox_id": str(msg.get("inbox_id") or ""),
            "thread_id": str(msg.get("thread_id") or ""),
            "message_id": str(msg.get("message_id") or ""),
            "sender": str(msg.get("from") or msg.get("sender") or ""),
            "subject": str(msg.get("subject") or ""),
            "text_preview": str(msg.get("text") or "")[:400],
        }

    def status(self) -> dict[str, Any]:
        return {
            "configured": self.is_configured(),
            "base_url": self.base_url,
            "free_tier_summary": "3 inboxes, 3,000 emails/mo, MCP included ($0 no-card)",
            "daily_send_cap_per_inbox": self.daily_send_cap_per_inbox,
            "env_vars": ["AGENTMAIL_API_KEY"],
        }
