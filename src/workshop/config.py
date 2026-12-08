"""Core configuration, tier specifications, and policy thresholds."""

from __future__ import annotations

from enum import Enum, IntEnum
from pydantic import BaseModel, Field, model_validator


class TierLevel(IntEnum):
    APPRENTICE = 0      # Zero starting resources, forage & draft only
    TINKERER = 1        # $0 cash, leased in-kind Vault resources & free tiers
    MASTER_CRAFTER = 2  # Paid tools + capped cash micro-budget
    HEAD_ELF = 3        # Guild lead, discretionary micro-budget, squad delegation


class ResourceType(str, Enum):
    COMPUTE_TOKENS = "COMPUTE_TOKENS"
    TOOL_SUBSCRIPTION = "TOOL_SUBSCRIPTION"
    FREE_TIER_ACCOUNT = "FREE_TIER_ACCOUNT"
    SOFTWARE_ARTIFACT = "SOFTWARE_ARTIFACT"
    DISTRIBUTION_CHANNEL = "DISTRIBUTION_CHANNEL"


class ActionClass(str, Enum):
    RESEARCH_READ = "RESEARCH_READ"
    SANDBOX_BUILD = "SANDBOX_BUILD"
    VAULT_INTERNAL_PUBLISH = "VAULT_INTERNAL_PUBLISH"
    EXTERNAL_PUBLISH = "EXTERNAL_PUBLISH"
    CASH_SPEND = "CASH_SPEND"
    LOCKBOX_WITHDRAW = "LOCKBOX_WITHDRAW"


class AutonomyMode(str, Enum):
    HITL_REQUIRED = "HITL_REQUIRED"
    AUTO_WITH_NOTIFY = "AUTO_WITH_NOTIFY"
    AUTONOMOUS = "AUTONOMOUS"


class MonetaryPool(str, Enum):
    GIVING_LOCKBOX = "GIVING_LOCKBOX"
    REINVESTMENT_POOL = "REINVESTMENT_POOL"
    OPS_BUFFER = "OPS_BUFFER"


class InflowEarmark(str, Enum):
    STANDARD_SPLIT = "STANDARD_SPLIT"
    CHARITY_ONLY = "CHARITY_ONLY"
    REINVESTMENT_ONLY = "REINVESTMENT_ONLY"
    OPS_ONLY = "OPS_ONLY"


class TierSpec(BaseModel):
    tier: TierLevel
    name: str
    description: str
    model_tier: str
    max_cash_cents_per_cycle: int = Field(ge=0)
    max_tokens_per_run: int = Field(gt=0)
    daily_token_cap: int = Field(gt=0)
    max_cost_cents_per_run: int = Field(ge=0)
    allowed_actions: set[ActionClass]
    allowed_resource_types: set[ResourceType]
    can_lease_paid_resources: bool = False
    can_delegate: bool = False


class MonetarySplitConfig(BaseModel):
    giving_lockbox_pct: int = Field(default=70, ge=0, le=100)
    reinvestment_pool_pct: int = Field(default=25, ge=0, le=100)
    ops_buffer_pct: int = Field(default=5, ge=0, le=100)

    @model_validator(mode="after")
    def validate_sum(self) -> "MonetarySplitConfig":
        total = self.giving_lockbox_pct + self.reinvestment_pool_pct + self.ops_buffer_pct
        if total != 100:
            raise ValueError(f"Monetary split percentages must sum to 100, got {total}")
        return self


class GraduationRule(BaseModel):
    min_clean_approvals: int = Field(default=10, ge=1)
    max_violations: int = Field(default=0, ge=0)
    min_net_roi: float = Field(default=0.0)


class FitnessWeights(BaseModel):
    net_profit: float = 10.0
    attribution_value: float = 6.0
    validated_signal: float = 2.0
    compute_cost: float = 5.0


DEFAULT_TIER_SPECS: dict[TierLevel, TierSpec] = {
    TierLevel.APPRENTICE: TierSpec(
        tier=TierLevel.APPRENTICE,
        name="Apprentice",
        description="Zero starting resources. Read-only foraging, free-resource discovery, and local scratchpad drafts.",
        model_tier="free_flash",
        max_cash_cents_per_cycle=0,
        max_tokens_per_run=4_000,
        daily_token_cap=20_000,
        max_cost_cents_per_run=1,
        allowed_actions={
            ActionClass.RESEARCH_READ,
            ActionClass.VAULT_INTERNAL_PUBLISH,
        },
        allowed_resource_types={
            ResourceType.COMPUTE_TOKENS,
            ResourceType.SOFTWARE_ARTIFACT,
        },
        can_lease_paid_resources=False,
        can_delegate=False,
    ),
    TierLevel.TINKERER: TierSpec(
        tier=TierLevel.TINKERER,
        name="Tinkerer",
        description="$0 cash; builds MVPs, templates, and bounty PRs using leased in-kind Vault resources and free tiers.",
        model_tier="standard",
        max_cash_cents_per_cycle=0,
        max_tokens_per_run=16_000,
        daily_token_cap=80_000,
        max_cost_cents_per_run=20,
        allowed_actions={
            ActionClass.RESEARCH_READ,
            ActionClass.SANDBOX_BUILD,
            ActionClass.VAULT_INTERNAL_PUBLISH,
            ActionClass.EXTERNAL_PUBLISH,  # Always HITL-gated initially
        },
        allowed_resource_types={
            ResourceType.COMPUTE_TOKENS,
            ResourceType.FREE_TIER_ACCOUNT,
            ResourceType.SOFTWARE_ARTIFACT,
        },
        can_lease_paid_resources=False,
        can_delegate=False,
    ),
    TierLevel.MASTER_CRAFTER: TierSpec(
        tier=TierLevel.MASTER_CRAFTER,
        name="Master Crafter",
        description="Proven lane builder; accesses leased paid tools and capped micro-budgets from Reinvestment Pool.",
        model_tier="reasoning",
        max_cash_cents_per_cycle=2_500,  # $25.00 cap
        max_tokens_per_run=40_000,
        daily_token_cap=200_000,
        max_cost_cents_per_run=100,
        allowed_actions={
            ActionClass.RESEARCH_READ,
            ActionClass.SANDBOX_BUILD,
            ActionClass.VAULT_INTERNAL_PUBLISH,
            ActionClass.EXTERNAL_PUBLISH,
            ActionClass.CASH_SPEND,
        },
        allowed_resource_types={
            ResourceType.COMPUTE_TOKENS,
            ResourceType.FREE_TIER_ACCOUNT,
            ResourceType.TOOL_SUBSCRIPTION,
            ResourceType.SOFTWARE_ARTIFACT,
            ResourceType.DISTRIBUTION_CHANNEL,
        },
        can_lease_paid_resources=True,
        can_delegate=False,
    ),
    TierLevel.HEAD_ELF: TierSpec(
        tier=TierLevel.HEAD_ELF,
        name="Head Elf",
        description="Guild lead & portfolio manager; coordinates Tier 1-2 squads and compounds winning strategies.",
        model_tier="frontier",
        max_cash_cents_per_cycle=10_000,  # $100.00 cap
        max_tokens_per_run=80_000,
        daily_token_cap=500_000,
        max_cost_cents_per_run=300,
        allowed_actions={
            ActionClass.RESEARCH_READ,
            ActionClass.SANDBOX_BUILD,
            ActionClass.VAULT_INTERNAL_PUBLISH,
            ActionClass.EXTERNAL_PUBLISH,
            ActionClass.CASH_SPEND,
        },
        allowed_resource_types={
            ResourceType.COMPUTE_TOKENS,
            ResourceType.FREE_TIER_ACCOUNT,
            ResourceType.TOOL_SUBSCRIPTION,
            ResourceType.SOFTWARE_ARTIFACT,
            ResourceType.DISTRIBUTION_CHANNEL,
        },
        can_lease_paid_resources=True,
        can_delegate=True,
    ),
}


DEFAULT_AUTONOMY_MATRIX: dict[tuple[TierLevel, ActionClass], AutonomyMode] = {
    # Internal research and sandbox building are autonomous where permitted
    (TierLevel.APPRENTICE, ActionClass.RESEARCH_READ): AutonomyMode.AUTONOMOUS,
    (TierLevel.APPRENTICE, ActionClass.VAULT_INTERNAL_PUBLISH): AutonomyMode.AUTO_WITH_NOTIFY,
    (TierLevel.TINKERER, ActionClass.RESEARCH_READ): AutonomyMode.AUTONOMOUS,
    (TierLevel.TINKERER, ActionClass.SANDBOX_BUILD): AutonomyMode.AUTONOMOUS,
    (TierLevel.TINKERER, ActionClass.VAULT_INTERNAL_PUBLISH): AutonomyMode.AUTO_WITH_NOTIFY,
    (TierLevel.TINKERER, ActionClass.EXTERNAL_PUBLISH): AutonomyMode.HITL_REQUIRED,
    (TierLevel.MASTER_CRAFTER, ActionClass.RESEARCH_READ): AutonomyMode.AUTONOMOUS,
    (TierLevel.MASTER_CRAFTER, ActionClass.SANDBOX_BUILD): AutonomyMode.AUTONOMOUS,
    (TierLevel.MASTER_CRAFTER, ActionClass.VAULT_INTERNAL_PUBLISH): AutonomyMode.AUTONOMOUS,
    (TierLevel.MASTER_CRAFTER, ActionClass.EXTERNAL_PUBLISH): AutonomyMode.HITL_REQUIRED,
    (TierLevel.MASTER_CRAFTER, ActionClass.CASH_SPEND): AutonomyMode.HITL_REQUIRED,
    (TierLevel.HEAD_ELF, ActionClass.RESEARCH_READ): AutonomyMode.AUTONOMOUS,
    (TierLevel.HEAD_ELF, ActionClass.SANDBOX_BUILD): AutonomyMode.AUTONOMOUS,
    (TierLevel.HEAD_ELF, ActionClass.VAULT_INTERNAL_PUBLISH): AutonomyMode.AUTONOMOUS,
    (TierLevel.HEAD_ELF, ActionClass.EXTERNAL_PUBLISH): AutonomyMode.HITL_REQUIRED,
    (TierLevel.HEAD_ELF, ActionClass.CASH_SPEND): AutonomyMode.HITL_REQUIRED,
}


class WorkshopConfig(BaseModel):
    db_path: str = "workshop.db"
    splits: MonetarySplitConfig = Field(default_factory=MonetarySplitConfig)
    tiers: dict[TierLevel, TierSpec] = Field(default_factory=lambda: dict(DEFAULT_TIER_SPECS))
    graduation_rule: GraduationRule = Field(default_factory=GraduationRule)
    fitness_weights: FitnessWeights = Field(default_factory=FitnessWeights)
    daily_global_spend_cap_cents: int = 25_000  # $250/day hard global cap
