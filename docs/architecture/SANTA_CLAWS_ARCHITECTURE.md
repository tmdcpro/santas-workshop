# Santa Claws — Architecture RFC: OpenClaw/Pi/Hermes Synthesis, Agent Identities & Decentralized Federation

> **Project Name:** Santa Claws (`tmdcpro/santas-workshop`)  
> **Status:** Architecture RFC & Evaluation Matrix (Dec 2026)

---

## 1. Learning from OpenClaw, Pi Harness, and Hermes Agent

"Santa Claws" sits at the intersection of three major 2026 open-source agent architectures (all MIT-licensed). Rather than blindly forking one monolith, we can synthesize their strongest primitives directly into our tiered evolutionary Workshop:

| Project | Core Architectural Superpower | What Santa Claws Should Adopt | What to Avoid / Adapt |
| :--- | :--- | :--- | :--- |
| **Pi (`earendil-works/pi`)** | Minimalist 4-tool core (`read`, `write`, `edit`, `bash`), `<1,000`-token system prompt, typed extensions, progressive-disclosure `SKILL.md` packages, custom compaction, headless **RPC/JSON mode**. | **Use as the Elf Execution Harness substrate** (either invoke `pi --mode rpc` for Tier 1–3 coding Elves, or mirror Pi's 4-tool minimal core + on-demand `SKILL.md` loader in Python) so prompt caches stay hot and token burn stays tiny. | Pi intentionally skips multi-agent orchestration, budgets, and guardrails — **Santa Director, Resource Vault, and Nice List** supply that missing layer. |
| **OpenClaw (`openclaw/openclaw`)** | Local **Gateway** + pluggable agent harness (Pi) + `SOUL.md` identity/values + `SKILL.md` + MCP + multi-channel presence (Discord, Telegram, Slack, WhatsApp). | Adopt **`SOUL.md` per Pod/Tier** (explicit mission, Nice List oath, tier limits) and **multi-channel Gateway notifications** so HITL approvals & kill-switch alerts work from Discord/Telegram in addition to the Web Control Tower. | Avoid giving autonomous Elves broad personal OS/messaging access; keep all external side-effects behind Santa's capability leases and HITL queue. |
| **Hermes Agent (`NousResearch/hermes-agent`)** | **Self-improving learning loop** that reflects on completed tasks and automatically crystallizes repeatable workflows into versioned `SKILL.md` files (separating episodic memory from reusable skills). | **Upgrade `workshop_memory` into Hermes-style Skill Crystallization:** whenever a Tier 1–3 Elf ships a winning bounty PR or holiday micro-product, Santa distills the method into a git-versioned `skills/<lane>/<name>/SKILL.md` deposited in the Resource Vault — so *every* Elf and federated instance inherits it immediately. | Keep skill promotion gated by evals + Nice List checks so bad or unsafe habits never crystallize into shared skills. |

### Recommended Harness Strategy for Santa Claws
* **Option 1 (Fastest — Python Native + Pi/Hermes Primitives):** Keep our Python core (`src/workshop/`) and add: (a) `pods/<pod>/SOUL.md` identity files, (b) a progressive-disclosure `skills/*/SKILL.md` registry that Hermes-style reflection writes to, and (c) a minimal 4-tool sandbox (`read`, `write`, `edit`, `bash`) gated by tier.
* **Option 2 (Hybrid Pi RPC Worker):** Keep **Santa Director, Vault, Policy, Evolution, and Control Tower** in Python, and plug **`@mariozechner/pi-coding-agent`** in headless `--mode rpc` as the Tier 1–3 coding executor for Lane A (Open-Source Bounties) & Lane B (Web Micro-Products), inheriting Pi's battle-tested compaction and coding loop for free.
* **Recommendation:** Start with **Option 1** for `SOUL.md` + `SKILL.md` crystallization immediately, and add **Option 2 (Pi RPC adapter)** as a drop-in worker backend for Tier 1–3 coding Pods.

---

## 2. Independent Agent & Pod Identities (ToS-Compliant, Revocable Handoff)

### Why NOT Automate Personal Account Signups?
Automatically registering multiple consumer email accounts (Gmail/Outlook/Proton), multiple personal GitHub accounts, or multiple free-tier AI accounts per provider:
1. **Violates Platform ToS** (GitHub explicitly restricts humans to one personal account; AI providers ban multi-account free-tier farming; automated signups trigger CAPTCHA/phone/2FA blocks).
2. **Creates Fragile, High-Risk Ops** (mass account bans wipe out repos, reputation, and pending bounty payouts right before Christmas).
3. **Breaks Our Own Nice List Guardrail** (`NO_TOS_OR_BOT_BYPASS`).

### Recommended Architecture: Official Independent Service Identities
You can achieve **true independence, clean isolation per Pod, full initial HITL admin access, and clean privilege relinquishment later** using platform-sanctioned identity primitives:

| Identity Layer | Recommended Approach | Initial HITL Access | Clean Relinquishment / Handoff Later |
| :--- | :--- | :--- | :--- |
| **GitHub** | Dedicated **GitHub Organization** (e.g., `santa-claws-org`) + **GitHub Apps** per Pod (`santa-director[bot]`, `elf-bounties-pod[bot]`, `elf-products-pod[bot]`). | You are **Org Owner** with full admin + recovery codes; repos live under the Org, not your personal namespace. | Transfer Org ownership to a multi-maintainer council / multisig stewardship team, rotate App private keys, or downgrade your account from Owner → Collaborator / remove yourself. |
| **Email** | Single custom domain (e.g., `santaclaws.org`) using **Cloudflare Email Routing** (free) + transactional sender (**Resend / Postmark / Fastmail / AgentMail**). Each Pod gets its own address (`santa@`, `bounties@`, `products@`, `treasury@`). | You own the domain registrar + DNS + catch-all admin inbox; every Pod inbox can be monitored or muted. | Transfer domain registrar / DNS org control to governance stewards; revoke or rotate any Pod's SMTP/API token independently. |
| **AI Providers & Routers** | Single legitimate account per free-tier provider (Google AI Studio, Groq, OpenRouter, NVIDIA NIM, Cloudflare, Mistral) behind a **Central Gateway** (`FreeLLMMultiProviderAdapter` or `freellmapi` / LiteLLM) issuing **virtual scoped keys per Pod** with hard RPM/token caps. | You hold master provider keys in a Secret Vault (1Password / Bitwarden / Infisical). | Rotate master keys into shared org vault or community-sponsored gateway pool; Pods only ever hold revocable virtual tokens. |
| **Secrets & 2FA** | Dedicated **Secret Manager** (Bitwarden Organizations / 1Password Teams / self-hosted Infisical + `SOPS` + `age` for encrypted git configs). TOTP 2FA seeds stored inside the shared admin vault — never plaintext in git or chat. | Full break-glass admin access to vault + 2FA recovery kit. | Transfer vault admin role to successors/stewards, rotate all master credentials & TOTP seeds, and archive your personal break-glass access. |

See [SOP-01-AGENT-IDENTITIES-AND-ACCOUNTS.md](../sops/SOP-01-AGENT-IDENTITIES-AND-ACCOUNTS.md) for the exact step-by-step reproducible runbook.

---

## 3. Distributed & Decentralized Federation: Comparative Analysis

To let anyone spin up a customizable **Santa Claws** instance while tying into a **cohesive distributed network** (shared ledger, shared skills/resources, collective Christmas giving pot), here are three concrete architectures evaluated side by side:

### Approach A: Git-Native Federation ("Workshop Mesh")
* **How it works:** A canonical upstream repo (`santa-claws-network`) holds: (1) a shared `skills/` & `genomes/` registry, (2) a signed append-only JSONL ledger of verified contributions and receipts (`ledger/events.jsonl`), and (3) a registry of active community Workshop instances (`nodes.json`). Instances sync via Git + Ed25519 cryptographic signatures + PRs/GitHub Actions validation.
* **Pros:** `$0` infrastructure & `$0` gas fees; zero securities/crypto regulatory risk; works today with GitHub/Git; trivially reproducible (`git clone` + Docker/CLI); native diff/review workflow for skills and genomes.
* **Cons:** Requires repo maintainers (or automated CI merge bots) as soft coordinators; charity lockbox immutability relies on trusted org custody + public receipt audits rather than trustless smart contracts.
* **Time to Launch:** **1–2 days** (ideal for Christmas 2026).

### Approach B: Cryptographic Merkle DAG / Verifiable Event Log (IPLD / IPFS / OrbitDB-style)
* **How it works:** Every instance appends signed events (`ARTIFACT_PUBLISHED`, `SKILL_REUSED`, `REVENUE_VERIFIED`, `LOCKBOX_ALLOCATED`) into a content-addressed **Merkle DAG** (e.g., IPLD/CAR files pinned on IPFS + synced via libp2p/Git mirrors). Every event links cryptographically to parent hashes, creating a tamper-evident global attribution & charity graph without a blockchain or native coin.
* **Pros:** True peer-to-peer decentralization; offline-first CRDT merging; cryptographic proof of Tier 0 → Tier 3 attribution across *different* people's instances; zero gas fees and zero token regulatory overhead.
* **Cons:** More distributed-systems complexity (conflict resolution, pinning/availability, Sybil resistance — fake nodes could claim fake revenue unless attested by payment webhooks/receipts).
* **Time to Launch:** **2–3 weeks**.

### Approach C: On-Chain L2 Smart-Contract Lockbox + DAO Governance (Safe + Base/Arbitrum + Non-Transferable Reputation)
* **How it works:**
  * **Immutable Charity Lockbox Contract:** On-chain smart contract on a low-fee L2 (Base / Optimism / Arbitrum) holding USDC/ETH with a **time-locked one-way Christmas Lockbox** — mathematically impossible for any agent OR single admin to divert before Dec 25, and disbursable only to DAO-voted vetted charity addresses (via **Safe multisig** + **Snapshot / Tally** governance).
  * **Contribution Accounting (Non-Transferable SBTs, NOT Speculative Coins):** Instances earn **non-transferable Soulbound Contribution Credits (SBTs)** proportional to verified charity inflows and reused skills (giving voting weight on charity selection & reinvestment grants).
* **Pros:** Strongest possible trustlessness ("don't trust, verify" immutable Lockbox); instant transparent global charity payouts; native decentralized resource pooling/grants for top-performing community nodes.
* **Cons:** Fiat on/off-ramp friction (Stripe/Gumroad/Algora pay USD, requiring conversion to USDC or dual fiat+crypto accounting); smart-contract audit risk; **important legal warning:** issuing a *transferable* speculative token tied to agent revenue risks securities classification and attracts exploiters — stick strictly to **non-transferable reputation/governance credits (SBTs)** + stablecoin charity vaults.
* **Time to Launch:** **2–4 weeks** (contract design, testnet audit, multisig setup).

---

### Side-by-Side Comparison Matrix

| Criterion | Approach A: Git-Native Mesh | Approach B: Merkle DAG (IPLD) | Approach C: L2 DAO + Smart Lockbox | Recommended Hybrid (A → C) |
| :--- | :--- | :--- | :--- | :--- |
| **Ready Before Dec 25, 2026?** | **Yes (1–2 days)** | Tight (2–3 weeks) | No (needs audit/on-ramp) | **Yes (Stage 1 now, Stage 2 Q1)** |
| **Operating Cost / Gas** | `$0` | Near `$0` | Low L2 gas + fiat ramp fees | `$0` initially |
| **Charity Lockbox Immutability** | DB trigger + public receipts | Signed DAG + public receipts | **Cryptographically enforced on-chain** | Receipts now → On-chain Safe L2 later |
| **Cross-Instance Attribution** | Signed PRs + JSONL ledger | Native content-addressed DAG | On-chain attestations (EAS) | Signed JSONL/Merkle log → EAS |
| **Regulatory / Legal Risk** | Very Low | Very Low | Medium-High if transferable token; Low if SBT + Safe | **Low** |
| **Sybil / Fake-Claim Resistance** | Webhook/receipt verification | Needs oracle/receipt proofs | Oracle/Safe signer attestation | Payment/receipt attestations |

---

## 4. Proposed Staged Roadmap (Recommended Approach)

1. **Stage 1 (Now — Dec 2026 Sprint): Git-Native Federation + OpenClaw/Pi/Hermes Core**
   * Stand up the GitHub Organization + Pod GitHub Apps + custom-domain email routing + Secret Vault ([SOP-01](../sops/SOP-01-AGENT-IDENTITIES-AND-ACCOUNTS.md)).
   * Add `SOUL.md` per Pod, Hermes-style `SKILL.md` crystallization, and optional Pi RPC worker adapter.
   * Add Ed25519-signed append-only ledger export (`ledger_events.jsonl` with hash-chaining — a lightweight **Merkle Log** already compatible with Approach B!).
   * Package one-command reproducible deployment (`Dockerfile` + `docker-compose.yml` + [SOP-02](../sops/SOP-02-SPIN-UP-WORKSHOP-INSTANCE.md)) with hard Nice List & Lockbox invariants enforced on every instance.
2. **Stage 2 (Post-Christmas / Multi-Instance Scaling): Verifiable Federation + On-Chain Safe Charity Lockbox**
   * Publish the shared `santa-claws-skills` federated catalog where external instances submit crystallized `SKILL.md` + genome packs and earn cross-instance attribution.
   * Deploy a **Safe Multisig + Time-Locked L2 Charity Lockbox (Base/Arbitrum)** + **non-transferable Contribution SBTs** for community charity voting and shared reinvestment grants — enabling clean, verifiable HITL relinquishment.
