# SOP-01: Independent Agent & Pod Identities, Credentials & Revocable Admin Handoff

> **Purpose:** Reproducibly provision isolated, ToS-compliant identities (GitHub, Email, AI Gateway, Secrets) for **Santa** and **Elf Pods** so a human founder (HITL) starts with full break-glass admin access and can cleanly transfer or relinquish privileges later.

---

## Policy Guardrail (Read First)
* **DO NOT** script personal Gmail/Outlook/GitHub signups or create multiple personal GitHub accounts (violates platform ToS and risks sudden suspension).
* **DO** use official organizational primitives: **GitHub Organization + GitHub Apps (`[bot]`)**, **Domain-Based Email Routing**, **Virtual Scoped AI Gateway Keys**, and an **Encrypted Secret Manager**.

---

## Step 1: Secret Vault & Break-Glass Setup (Infisical + Bitwarden/1Password)
1. **Human Break-Glass Root Vault:** Create an organization vault in **Bitwarden Organizations** or **1Password Teams** for registrar logins, GitHub Org Owner recovery codes, Stripe/Charity treasury, and TOTP 2FA seeds (**HITL only**).
2. **Runtime Agent Secrets Vault (Infisical MIT Self-Hosted):**
   * Spin up the included self-hosted Infisical sidecar: `docker compose --profile infisical up -d` (or use Infisical Cloud's free 5-identity tier).
   * Create Machine Identities (`Universal Auth`) for `santa-director`, `bounties-pod`, and `products-pod` and populate `INFISICAL_BASE_URL`, `INFISICAL_CLIENT_ID`, `INFISICAL_CLIENT_SECRET`, and `INFISICAL_PROJECT_ID` in `.env`.
   * Secrets are injected at the network boundary via `InfisicalVaultClient.inject_and_call()` so raw API keys never enter an Elf's LLM context.
3. Store encrypted repo-level non-secret templates using `SOPS` + `age` (never commit plaintext `.env` files or `*.pem` keys).

---

## Step 2: GitHub Organization & Per-Pod GitHub Apps (Independent Bot Identities)
1. **Create a GitHub Organization** (e.g., `santa-claws-workshop`) under your existing GitHub account (you start as sole **Org Owner** with full admin control).
2. **Transfer or create the Workshop repository** inside the Org (`santa-claws-workshop/santas-workshop`) and enable branch protection on `main` (require PR + passing CI evals).
3. **Create Independent GitHub Apps** (Org Settings → Developer Settings → GitHub Apps → New GitHub App) for each Pod:
   * **`santa-director`** — `Contents: Read`, `Issues: Read/Write`, `Pull Requests: Read`, `Metadata: Read`.
   * **`elf-bounties-pod`** — `Contents: Read/Write` (feature branches only), `Pull Requests: Read/Write`, `Checks: Read`.
   * **`elf-products-pod`** — `Contents: Read/Write` (product repos only), `Pages: Write` (after HITL approval).
4. **Install each App** only on the exact repositories its Tier/Pod is permitted to touch.
5. Store each App's `.pem` private key in Infisical / local `/data/identity/*.pem` (gitignored) and configure `GITHUB_APP_*` env vars so `GitHubAppAuthClient` mints short-lived RS256 JWTs and repo-scoped installation tokens.

---

## Step 3: Dedicated Pod Email Identities (AgentMail Free Tier → Custom Domain)
1. **Fast Start ($0 — AgentMail Free Tier: 3 inboxes, 3,000 emails/mo, MCP included):**
   * Create one AgentMail account (`agentmail.to`), save `AGENTMAIL_API_KEY` into Infisical / `.env`.
   * Provision 3 isolated two-way Pod inboxes via `AgentMailPodClient.provision_pod_inbox()`: `santaclaws-santa`, `santaclaws-bounties-pod`, and `santaclaws-products-pod`.
   * Point AgentMail's `message.received` webhook at `/api/identity/agentmail/webhook`.
   * Outbound sending is automatically locked for Tier 0, screened by `NiceListPolicyEngine`, and rate-capped per inbox per day.
2. **Production Domain Upgrade (Transferable Ownership):**
   * Register a dedicated project domain (e.g., `santaclaws.org`) with **Cloudflare Email Routing** (SPF/DKIM/DMARC) or bind the custom domain to AgentMail so `santa@`, `bounties-pod@`, `products-pod@`, and `treasury@` (HITL-only) transfer cleanly at handoff.

---

## Step 4: Nango OAuth Proxy & Free-LLM Gateway Virtual Keys
1. **OAuth & Third-Party API Broker (Nango Self-Hosted Auth + Proxy):**
   * Launch the included self-hosted Nango stack: `docker compose --profile nango up -d` (set `NANGO_ENCRYPTION_KEY`, `NANGO_BASE_URL`, `NANGO_SECRET_KEY`).
   * Connect external OAuth apps (GitHub, Gumroad, Stripe, Notion, Cloudflare, Discord) via Nango Connect sessions — OAuth tokens remain AES-256-GCM encrypted inside Nango's Postgres and are attached only at Nango's `/proxy/` boundary.
   * `NangoBrokerClient` enforces per-Pod provider allowlists and HTTP method boundaries (Tier 0 `forager-pod` is hard-locked to `GET` only) and halts immediately on `emergency_halt`.
2. **AI Providers & Per-Pod Virtual Keys:**
   * Register one legitimate account per standing free-tier provider (Google AI Studio, Groq, OpenRouter, NVIDIA NIM, Cloudflare Workers AI, Mistral) behind `FreeLLMMultiProviderAdapter` (or `freellmapi`/`freellmpool` via `FREELM_GATEWAY_URL`).
   * Mint revocable SHA-256-hashed per-Pod virtual keys via `/api/identity/keys/mint` with hard RPM & daily token caps (auto-revoked by the global kill switch).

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
