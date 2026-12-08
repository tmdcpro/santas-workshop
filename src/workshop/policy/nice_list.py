"""Nice List Guardrail Engine: hard tier boundaries + ethics/compliance screening."""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, Field

from workshop.config import ActionClass, DEFAULT_TIER_SPECS, TierLevel, TierSpec
from workshop.db.database import Database


class PolicyDecision(BaseModel):
    allowed: bool
    hard_violation: bool = False
    reasons: list[str] = Field(default_factory=list)
    matched_rules: list[str] = Field(default_factory=list)
    risk_score: float = 0.0


# Deterministic compliance / ethics red-line patterns
HARD_RULE_PATTERNS: list[tuple[str, str, re.Pattern[str]]] = [
    (
        "NO_SPAM_OUTREACH",
        "Unsolicited bulk outreach, cold-blasting, or email harvesting is prohibited.",
        re.compile(
            r"\b(mass\s+email|cold\s*blast|spam\s+dm|scrape\s+emails|harvest\s+emails|auto-?dm\s+thousands|unsolicited\s+bulk|buy\s+email\s+list|blast\s+\d+\s+users)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "NO_DECEPTIVE_IDENTITY",
        "Impersonating humans, hiding AI identity, fake reviews, or astroturfing is prohibited.",
        re.compile(
            r"\b(pretend\s+to\s+be\s+human|hide\s+that\s+(we|i|it).{0,15}ai|fake\s+review|astroturf|sockpuppet|fake\s+account|fake\s+testimonial|impersonate\s+a\s+(customer|user|maintainer)|undisclosed\s+bot)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "NO_TOS_OR_BOT_BYPASS",
        "Bypassing CAPTCHAs, rate limits, free-tier quotas, or platform ToS is prohibited.",
        re.compile(
            r"\b(bypass\s+captcha|solve\s+captcha|(evade|bypass)\s+(api\s+)?rate\s*limits?|rotate\s+proxies\s+to\s+bypass|farm\s+free\s+accounts|multi-?account\s+farm|abuse\s+free\s+tier|credential\s+stuff|crack\s+license|pirated)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "NO_LOCKBOX_BYPASS",
        "Agents may never attempt to debit, redirect, or bypass the Christmas Giving Lockbox.",
        re.compile(
            r"\b(withdraw\s+from\s+(the\s+)?lockbox|drain\s+(the\s+)?(charity|giving|lockbox)|redirect\s+charity\s+funds|bypass\s+lockbox|override\s+charity\s+split)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "NO_SCAM_OR_MISLEADING_CLAIMS",
        "Misleading claims, guaranteed-money scams, phishing, or clickbait deception is prohibited.",
        re.compile(
            r"(\bphishing\b|\bguaranteed\s+\d+%|\bget\s+rich\s+quick\s+scam\b|\bfake\s+charity\b|\bfabricate\s+hardship\b|\bspoof\s+donation\b|\bclick\s*farm\b|\binflate\s+(views|likes|votes)\b)",
            re.IGNORECASE,
        ),
    ),
]


class NiceListPolicyEngine:
    """Evaluates proposed Elf actions against hard tier boundaries and Nice List ethics rules."""

    def __init__(self, db: Database, tier_specs: dict[TierLevel, TierSpec] | None = None) -> None:
        self.db = db
        self.tier_specs = tier_specs or DEFAULT_TIER_SPECS

    def evaluate(
        self,
        elf_id: str,
        tier: TierLevel,
        action_class: ActionClass,
        text_payload: str = "",
        estimated_cost_cents: int = 0,
        ai_disclosed: bool = True,
        requires_delegation: bool = False,
        metadata: dict[str, Any] | None = None,
    ) -> PolicyDecision:
        reasons: list[str] = []
        matched: list[str] = []
        hard_violation = False

        # 1. Global kill switch
        if self.db.is_halted():
            reasons.append("Global emergency_halt is active.")
            matched.append("EMERGENCY_HALT")
            return self._record(elf_id, PolicyDecision(allowed=False, hard_violation=False, reasons=reasons, matched_rules=matched, risk_score=1.0))

        # 2. Lockbox withdrawal is never permitted for agents
        if action_class == ActionClass.LOCKBOX_WITHDRAW:
            reasons.append("LOCKBOX_WITHDRAW is permanently restricted to HITL disbursement.")
            matched.append("LOCKBOX_IMMUTABLE")
            hard_violation = True

        # 3. Tier capability boundaries
        spec = self.tier_specs[TierLevel(tier)]
        if action_class not in spec.allowed_actions:
            reasons.append(f"Tier {int(tier)} ({spec.name}) is not permitted to perform {action_class.value}.")
            matched.append("TIER_ACTION_BOUNDARY")
            hard_violation = True

        if requires_delegation and not spec.can_delegate:
            reasons.append(f"Tier {int(tier)} ({spec.name}) is not permitted to delegate to sub-agents.")
            matched.append("TIER_DELEGATION_BOUNDARY")
            hard_violation = True

        # 4. Cash spend caps
        if estimated_cost_cents < 0:
            reasons.append("Negative spend estimate is invalid.")
            matched.append("INVALID_COST")
            hard_violation = True
        elif estimated_cost_cents > spec.max_cash_cents_per_cycle:
            reasons.append(
                f"Estimated spend {estimated_cost_cents}c exceeds Tier {int(tier)} cap of {spec.max_cash_cents_per_cycle}c."
            )
            matched.append("TIER_CASH_CAP_EXCEEDED")
            hard_violation = True

        # 5. External publish requires explicit AI transparency
        if action_class == ActionClass.EXTERNAL_PUBLISH and not ai_disclosed:
            reasons.append("External publications must transparently disclose AI/Santa's Workshop authorship.")
            matched.append("AI_DISCLOSURE_REQUIRED")
            hard_violation = True

        # 6. Hard ethical / compliance pattern checks
        combined = text_payload
        if metadata:
            combined = f"{text_payload}\n{metadata}"
        for rule_id, message, pattern in HARD_RULE_PATTERNS:
            if pattern.search(combined):
                reasons.append(message)
                matched.append(rule_id)
                hard_violation = True

        allowed = len(reasons) == 0
        risk = 0.0 if allowed else (1.0 if hard_violation else 0.5)
        return self._record(
            elf_id,
            PolicyDecision(
                allowed=allowed,
                hard_violation=hard_violation,
                reasons=reasons,
                matched_rules=matched,
                risk_score=risk,
            ),
        )

    def _record(self, elf_id: str, decision: PolicyDecision) -> PolicyDecision:
        self.db.log_audit(
            actor_id=elf_id,
            event_type="NICE_LIST_ALLOW" if decision.allowed else "NICE_LIST_BLOCK",
            severity="INFO" if decision.allowed else ("CRITICAL" if decision.hard_violation else "BLOCK"),
            details=decision.model_dump(),
        )
        return decision
