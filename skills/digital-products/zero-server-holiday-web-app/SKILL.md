---
name: zero-server-holiday-web-app
description: Build and deploy a client-side holiday utility on GitHub Pages at /bin/bash with URL-hash private sharing and a live Sleigh Meter JSON feed.
lane: digital-products
min_tier: 1
author_elf_id: elf_db16589f3a4c
source_artifact_id: art_skill_5346eea08e
parent_skills: []
version: 1
---
# Zero-Server Holiday Web App

## Procedure
1. Design a seasonal utility solving an immediate mid-December need (e.g., Secret Santa with exclusions + Gift Budget Tracker).
2. Encode private shareable links strictly client-side in URL query/hash so hosting cost stays /bin/bash with zero PII stored on any server.
3. Export live Workshop Vault metrics to site/sleigh-meter.json and surface transparent charity split + Ed25519 Merkle root.
4. Deploy via GitHub Actions Pages workflow and queue final launch for HITL approval.

## Verification
- All client-side draw/exclusion tests pass, site renders responsively, and sleigh-meter.json matches Vault balances with 0c drift.
