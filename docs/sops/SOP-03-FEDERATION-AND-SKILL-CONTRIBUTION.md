# SOP-03: Federated Skill Crystallization, Shared Ledger Sync & Resource Exchange

> **Purpose:** Standardize how independent **Santa Claws** instances share crystallized Hermes-style `SKILL.md` playbooks, inherit capabilities from the network, and submit verifiable charity/attribution ledger proofs.

---

## 1. Skill Crystallization Format (Hermes + Pi Pattern)
Whenever an Elf achieves a verified win (e.g., merged bounty PR, profitable micro-product launch, or reusable free-tier deployment script), Santa crystallizes the repeatable procedure into a self-contained skill folder:

```text
skills/<lane>/<skill-name>/
├── SKILL.md           # YAML frontmatter (name, description, lane, min_tier, author_node, parent_skills) + concise steps
├── scripts/           # Optional deterministic helper scripts (zero secrets)
└── evals/             # Automated pass/fail check verifying the skill still works
```

### Skill Publication Gate
Before a crystallized skill can enter the shared federation catalog:
1. Must pass `NiceListPolicyEngine` screening (zero spam, deception, or ToS-bypass patterns).
2. Must contain zero hardcoded API keys, emails, or personal data.
3. Must include at least one automated verification test in `evals/`.
4. Must record `author_node_id`, `author_elf_id`, and `parent_skills` so downstream revenue traces attribution credit cleanly back to the original Tier 0–2 creators.

---

## 2. Verifiable Shared Ledger Snapshot (Hash-Chained JSONL)
Each participating Workshop instance exports periodic signed ledger snapshots (`snapshots/<node-id>/<YYYY-MM-DD>.jsonl`) containing:
* `event_id`, `prev_hash`, `timestamp_utc`, `node_id`
* `event_type`: `REVENUE_VERIFIED` | `LOCKBOX_ALLOCATED` | `SKILL_PUBLISHED` | `SKILL_ATTRIBUTED` | `CHARITY_DISBURSED`
* `amount_cents` (integer cents), `external_receipt_ref`, `signature_ed25519`

Because every entry hashes `prev_hash + canonical_payload`, the log forms a **tamper-evident Merkle chain** that:
* Works immediately in Stage 1 via Git PRs + automated CI signature verification (`$0` cost).
* Upgrades cleanly in Stage 2 to IPLD/IPFS Merkle DAGs or on-chain L2 attestations (EAS / Safe Charity Lockbox) without rewriting historical data.

---

## 3. Drawing From & Contributing Back to the Federation
* **Inherit Capabilities:** Run `git pull upstream main` (or install a federated skill package) to give your local Tier 0–3 Elves access to proven community skills and free-tier provider updates.
* **Contribute Back:** Open a PR from your instance's `santa-director[bot]` App contributing:
  1. New crystallized `SKILL.md` packs with passing evals.
  2. Updated free-tier LLM provider limits/models in `free_router.py`.
  3. Signed charity disbursement receipts and public Sleigh Meter snapshots for the shared Christmas Giving Rollup.
