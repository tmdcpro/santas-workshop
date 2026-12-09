"""Santa Claws Harness: OpenClaw SOUL.md, Hermes SKILL.md crystallization, and Pi 4-tool / RPC worker."""

from .pi_worker import MinimalPiSandbox, PiRpcWorkerAdapter, PiWorkerResult, SandboxSecurityError
from .skills import SecretLeakError, SkillCrystallizer, SkillDocument, SkillMetadata, scan_for_secrets
from .soul import SoulDocument, SoulRegistry, estimate_token_count, parse_frontmatter

__all__ = [
    "MinimalPiSandbox",
    "PiRpcWorkerAdapter",
    "PiWorkerResult",
    "SandboxSecurityError",
    "SecretLeakError",
    "SkillCrystallizer",
    "SkillDocument",
    "SkillMetadata",
    "SoulDocument",
    "SoulRegistry",
    "estimate_token_count",
    "parse_frontmatter",
    "scan_for_secrets",
]
