# SOP-01: Independent Agent & Pod Identities, Credentials & Revocable Admin Handoff

> **Purpose:** Reproducibly provision isolated, ToS-compliant identities (GitHub, Email, AI Gateway, Secrets) for **Santa** and **Elf Pods** so a human founder (HITL) starts with full break-glass admin access and can cleanly transfer or relinquish privileges later.

---

## Policy Guardrail (Read First)
* **DO NOT** script personal Gmail/Outlook/GitHub signups or create multiple personal GitHub accounts (violates platform ToS and risks sudden suspension).
* **DO** use official organizational primitives: **GitHub Organization + GitHub Apps (`[bot]`)**, **Domain-Based Email Routing**, **Virtual Scoped AI Gateway Keys**, and an **Encrypted Secret Manager**.

---

## Step 1: Secret Vault & Break-Glass Setup (Admin Root)
1. Create a dedicated organization vault in a password/secrets manager (**Bitwarden Organizations**, **1Password Teams**, or self-hosted **Infisical**).
2. Create three separated collections inside the vault:
   * `00-BreakGlass-Admin` (Registrar, DNS, GitHub Org Owner recovery codes, Stripe/Charity treasury, TOTP 2FA seeds — **HITL only**).
   * `01-Santa-Director` (GitHub App private key for `santa-director[bot]`, master AI gateway admin key, signing key for hash-chained ledger).
   * `02-Elf-Pods` (Per-pod scoped virtual API keys, per-pod GitHub App keys, per-pod inbound email webhooks).
3. Store encrypted repo-level non-secret templates using `SOPS` + `age` (never commit plaintext `.env` files).

---

## Step 2: GitHub Organization & Per-Pod GitHub Apps (Independent Bot Identities)
1. **Create a GitHub Organization** (e.g., `santa-claws-workshop`) under your existing GitHub account (you start as sole **Org Owner** with full admin control).
2. **Transfer or create the Workshop repository** inside the Org (`santa-claws-workshop/santas-workshop`) and enable branch protection on `main` (require PR + passing CI evals).
3. **Create Independent GitHub Apps** (Org Settings → Developer Settings → GitHub Apps → New GitHub App) for each Pod:
   * **`santa-director`**
     * Permissions: `Contents: Read`, `Issues: Read/Write`, `Pull Requests: Read`, `Metadata: Read`.
     * Purpose: Audits PRs, updates ledger snapshots, manages skill registry metadata.
   * **`elf-bounties-pod`**
     * Permissions: `Contents: Read/Write` (feature branches only), `Pull Requests: Read/Write`, `Checks: Read`.
     * Purpose: Opens transparent, AI-disclosed draft PRs for HITL review.
   * **`elf-products-pod`**
     * Permissions: `Contents: Read/Write` (product repos only), `Pages: Write` (after HITL approval).
     * Purpose: Builds & stages seasonal micro-products.
4. **Install each App** only on the exact repositories its Tier/Pod is permitted to touch.
5. Save each App's `APP_ID`, `INSTALLATION_ID`, and `.pem` private key into the corresponding Secret Vault collection (`01-Santa-Director` or `02-Elf-Pods`).
6. Configure each Pod's `git` identity to its own GitHub App bot identity (`<app-slug>[bot]@users.noreply.github.com`) so every commit and PR is transparently attributed to that Pod.

---

## Step 3: Domain-Based Pod Email Identities
1. Register a single dedicated project domain (e.g., `santaclaws.org`) under your admin account (or dedicated org account).
2. Enable **Cloudflare Email Routing** (free) with SPF, DKIM, and DMARC records.
3. Provision independent per-Pod addresses:
   * `santa@santaclaws.org` — Director & governance notifications
   * `bounties-pod@santaclaws.org` — Bounty/GitHub notifications
   * `products-pod@santaclaws.org` — Storefront/support notifications
   * `treasury@santaclaws.org` — Payment processor & charity receipts (routed strictly to HITL)
4. Route inbound Pod mail to either a webhook worker (e.g., Cloudflare Email Worker → Control Tower inbox) or dedicated IMAP mailbox; route outbound transactional mail (if ever approved by HITL) through a scoped **Resend / Postmark** API key with strict daily rate caps (never mass cold outreach).

---

## Step 4: AI Provider & Free-LLM Gateway Virtual Keys
1. Register **one legitimate account per standing free-tier provider** (Google AI Studio, Groq, OpenRouter, NVIDIA NIM, Cloudflare Workers AI, Mistral) under `santa@santaclaws.org` or your admin email; store credentials & 2FA recovery codes in `00-BreakGlass-Admin`.
2. Deploy either:
   * Built-in `FreeLLMMultiProviderAdapter` inside Santa's Workshop, **or**
   * Self-hosted **`tashfeenahmed/freellmapi`** / **`0xzr/freellmpool`** / **LiteLLM** behind `FREELM_GATEWAY_URL`.
3. Issue **separate virtual/scoped API tokens per Pod** with hard RPM/RPD caps so a misbehaving Tier 0–1 Pod can be revoked in 1 click without touching any other Pod.

---

## Step 5: HITL Privilege Relinquishment / Governance Handoff Checklist
When you are ready to transition from solo HITL founder to autonomous / multi-steward operation:

- [ ] Verify all Phase 0–5 + Free-LLM Router evals pass (`python3 -m pytest -v`) and Autonomy Readiness Scorecard shows `0` Nice List violations.
- [ ] Onboard successor stewards or a multisig governance council as co-owners of the GitHub Org, Secret Vault, and Domain Registrar.
- [ ] Rotate all GitHub App `.pem` private keys, AI provider master keys, and Email/API tokens inside the shared Org Vault.
- [ ] Rotate 2FA TOTP seeds and generate fresh recovery codes stored under multisig/steward custody.
- [ ] Confirm `GIVING_LOCKBOX` immutability (either on-chain Safe time-lock contract or dual-signatory charity bank/processor account).
- [ ] Downgrade your personal account from Org Owner → Member/Collaborator (or remove completely) and delete local break-glass copies.
- [ ] Log the handoff ceremony hash and date in `audit_log` and the public `CHANGELOG.md`.
