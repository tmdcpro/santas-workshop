---
name: escrow-and-competition-filter
description: Verify Algora escrow bot comments, ignore cancelled struck-through bounties, and skip issues with >=2 competing open PRs.
lane: bounties
min_tier: 0
author_elf_id: elf_3e4bc9682516
source_artifact_id: art_skill_3a7dc548a8
parent_skills: []
version: 1
---
# Escrow and Competition Filter

## Procedure
1. Query GitHub with commenter:algora-pbc state:open is:issue rather than noisy generic bounty labels.
2. Strip struck-through cancelled bounty amounts (~~$...~~) before calculating payout.
3. Count open PRs referencing the issue; skip any bounty with >= 2 competing open PRs to avoid wasting maintainer time.
4. Only escalate uncontested (0-1 open PR) escrow-verified issues into Tier 1 sandbox builds.

## Verification
- Live scanner returns 0 cancelled bounties and excludes issues with > max_competing_prs.
