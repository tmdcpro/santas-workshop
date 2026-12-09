"""OpenClaw-style multi-channel HITL notifications (Discord embeds + Telegram Bot API)."""

from __future__ import annotations

import os
from typing import Any, Callable

import httpx
from pydantic import BaseModel


class WebhookChannelConfig(BaseModel):
    channel_type: str  # "DISCORD" | "TELEGRAM"
    target_url: str
    chat_id: str | None = None
    enabled: bool = True


class HITLNotifier:
    """Dispatches non-blocking HITL approval alerts, kill-switch notices, and Lockbox milestones."""

    def __init__(
        self,
        channels: list[WebhookChannelConfig] | None = None,
        http_poster: Callable[[str, dict[str, Any]], int] | None = None,
    ) -> None:
        self.channels = channels if channels is not None else self._discover_from_env()
        self.http_poster = http_poster or self._default_post

    @staticmethod
    def _discover_from_env() -> list[WebhookChannelConfig]:
        found: list[WebhookChannelConfig] = []
        discord_url = os.getenv("DISCORD_HITL_WEBHOOK_URL", "").strip()
        if discord_url:
            found.append(WebhookChannelConfig(channel_type="DISCORD", target_url=discord_url))

        tg_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
        tg_chat = os.getenv("TELEGRAM_CHAT_ID", "").strip()
        if tg_token and tg_chat:
            found.append(
                WebhookChannelConfig(
                    channel_type="TELEGRAM",
                    target_url=f"https://api.telegram.org/bot{tg_token}/sendMessage",
                    chat_id=tg_chat,
                )
            )
        return found

    def _default_post(self, url: str, payload: dict[str, Any]) -> int:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, json=payload)
            return resp.status_code

    def build_discord_payload(self, event_type: str, title: str, details: dict[str, Any]) -> dict[str, Any]:
        color_map = {
            "PENDING_HITL": 0xF59E0B,         # Gold
            "EMERGENCY_HALT": 0xEF4444,       # Red
            "AUTONOMY_ROLLBACK": 0xEF4444,    # Red
            "CHRISTMAS_MILESTONE": 0x22C55E,  # Green
            "TEST": 0x38BDF8,                 # Blue
        }
        fields = [
            {"name": str(k), "value": str(v)[:1000], "inline": True}
            for k, v in list(details.items())[:8]
        ]
        return {
            "username": "Santa Claws Control Tower",
            "embeds": [
                {
                    "title": f"[{event_type}] {title}",
                    "color": color_map.get(event_type, 0x38BDF8),
                    "fields": fields,
                }
            ],
        }

    def build_telegram_payload(self, chat_id: str, event_type: str, title: str, details: dict[str, Any]) -> dict[str, Any]:
        lines = [f"[{event_type}] {title}"]
        for k, v in list(details.items())[:8]:
            lines.append(f"- {k}: {v}")
        return {
            "chat_id": chat_id,
            "text": "\n".join(lines),
            "disable_web_page_preview": True,
        }

    def notify(self, event_type: str, title: str, details: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        """Best-effort dispatch to all configured HITL channels; never raises to break runtime execution."""
        info = details or {}
        results: list[dict[str, Any]] = []
        for ch in self.channels:
            if not ch.enabled:
                continue
            try:
                if ch.channel_type == "DISCORD":
                    payload = self.build_discord_payload(event_type, title, info)
                elif ch.channel_type == "TELEGRAM":
                    payload = self.build_telegram_payload(ch.chat_id or "", event_type, title, info)
                else:
                    payload = {"event_type": event_type, "title": title, "details": info}
                status_code = self.http_poster(ch.target_url, payload)
                results.append({"channel": ch.channel_type, "ok": 200 <= status_code < 300, "status_code": status_code})
            except Exception as exc:
                results.append({"channel": ch.channel_type, "ok": False, "error": str(exc)})
        return results

    def status(self) -> dict[str, Any]:
        return {
            "configured_channels": [
                {"channel_type": ch.channel_type, "enabled": ch.enabled}
                for ch in self.channels
            ],
            "discord_env": "DISCORD_HITL_WEBHOOK_URL",
            "telegram_env": "TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID",
        }
