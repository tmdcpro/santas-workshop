---
name: verified-pr-workflow
description: Reproduce, fix, unit-test, and package a transparent AI-assisted bounty PR for HITL review.
lane: bounties
min_tier: 1
author_elf_id: seed_santa
version: 1
---
# Verified Open-Source Bounty PR Workflow

## Procedure
1. Read the issue description, reproduction steps, and existing test suite using the `read` tool.
2. Write a failing regression test inside the isolated sandbox before modifying production code.
3. Implement the smallest clean fix using `edit` / `write` and run the full relevant test suite via `bash`.
4. Confirm zero untracked secrets, lint regressions, or unrelated diffs.
5. Package a concise PR summary disclosing AI assistance and Santa Claws charity pledge, then pause in `PENDING_HITL`.

## Verification
- Regression test fails before patch and passes after patch with exit code `0`.
