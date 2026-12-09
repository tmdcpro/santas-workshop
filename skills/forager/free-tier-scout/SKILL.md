---
name: free-tier-scout
description: Verify standing free-tier developer infra and LLM APIs without violating ToS.
lane: forager
min_tier: 0
author_elf_id: seed_santa
version: 1
---
# Free-Tier Infrastructure & API Scout

## Procedure
1. Check official provider pricing and documentation pages for standing no-card free tiers.
2. Record exact rate limits (RPM, RPD, TPM, or daily Neurons), reset schedule (e.g., 00:00 UTC), and data-usage terms.
3. Verify OpenAI-compatible `/v1/chat/completions` support or static-site deployment compatibility.
4. Deposit a structured `FREE_TIER_ACCOUNT` or `SOFTWARE_ARTIFACT` brief into the Resource Vault with zero embedded secrets.

## Verification
- Entry includes check date, official docs URL, rate-limit numbers, and ToS compliance confirmation.
