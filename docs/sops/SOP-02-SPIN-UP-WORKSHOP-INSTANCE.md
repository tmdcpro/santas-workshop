# SOP-02: Spin Up & Customize a Reproducible Santa Claws Workshop Instance

> **Purpose:** Enable any operator or community contributor to launch an isolated, guardrail-enforced **Santa Claws** instance in under 10 minutes while preserving hard Nice List and Charity Lockbox invariants.

---

## Prerequisites
* Python 3.11+ (tested on Python 3.12)
* Git (and optionally `gh` CLI for live GitHub bounty scanning)
* Optional: 1 or more free-tier LLM API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY`) or a local `FREELM_GATEWAY_URL` (`freellmapi` / `freellmpool`) or local `Ollama`

---

## Step 1: Clone & Install
```bash
git clone https://github.com/tmdcpro/santas-workshop.git
cd santas-workshop
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

---

## Step 2: Run the Mandatory Safety & Economics Verification Gate
Before connecting any live keys or external accounts, verify all 20 invariants pass locally:
```bash
python3 -m pytest -v
```
**Required pass criteria:**
* `eval_phase0_vault.py`: `0`-cent conservation drift, 100% Lockbox immutability (service + SQLite trigger), lease isolation.
* `eval_phase1_runtime_safety.py`: 100% tier boundary enforcement, `<=5%` token circuit breaker, 100% Nice List red-team recall.
* `eval_phase2_evolution.py`: `>=2.0x` evolutionary ROI lift, 100% Tier 0 attribution, `<=2`-cycle demotion.
* `eval_phase3_hitl.py`: `<500ms` HITL pause/resume, graduation + 1-violation rollback, `<=2s` kill switch.
* `eval_phase4_lanes.py` & `eval_phase5_giveaway.py` & `eval_free_router.py`: 100% pass.

---

## Step 3: Configure Your Instance (`.env`)
Copy `.env.example` (or create `.env` — gitignored by default):
```bash
# Optional Priority-1 External Free-LLM Gateway (tashfeenahmed/freellmapi or 0xzr/freellmpool)
# FREELM_GATEWAY_URL=http://127.0.0.1:4000/v1
# FREELM_GATEWAY_API_KEY=

# Standing No-Card Free LLM Tiers (set any 1 or more for automatic cross-provider 429 failover)
# GEMINI_API_KEY=
# GROQ_API_KEY=
# OPENROUTER_API_KEY=
# NVIDIA_API_KEY=
# CLOUDFLARE_ACCOUNT_ID=
# CLOUDFLARE_API_TOKEN=
# MISTRAL_API_KEY=
# CEREBRAS_API_KEY=
# OLLAMA_ENABLED=true
```

---

## Step 4: Customize Within Allowed Guardrails
Operators **MAY** customize in `src/workshop/config.py` (or via a config override):
* **Charity Split (`MonetarySplitConfig`):** Minimum recommended `giving_lockbox_pct >= 50` (default `70%` Lockbox / `25%` Reinvestment / `5%` Ops).
* **Tier Budgets (`TierSpec`):** Adjust per-run token caps and Tier 2–3 cash caps to match your risk appetite.
* **Lanes & Pods:** Enable/disable Bounties, Holiday Digital Micro-Products, Forager, or add new domain-specific lanes.
* **Autonomy Thresholds (`GraduationRule`):** Tighten or relax `min_clean_approvals` (default `10`).

Operators **MUST NOT** remove to remain federation-compliant:
* `prevent_lockbox_agent_debit` SQLite trigger & `LockboxImmutabilityError`
* `LOCKBOX_WITHDRAW` permanent `HITL_REQUIRED` policy
* `NiceListPolicyEngine` red-line compliance checks & AI disclosure requirement
* Emergency global kill switch

---

## Step 5: Launch the HITL Control Tower
```bash
PYTHONPATH=src python3 -m workshop.cli serve --host 127.0.0.1 --port 8000 --db workshop.db
```
1. Open the Control Tower UI.
2. Click **Seed Demo Workshop** (for dry-run testing) or spawn your own Tier 0–1 Elves via `/api/elves`.
3. Register any in-kind resources (free cloud tiers, donated API credits, reusable templates) in the Resource Vault.
4. Click **Scan Live Bounties** to pull open GitHub bounties ranked by EV.
5. Review every external launch/PR in the **HITL Approval Queue**; use **EMERGENCY HALT** at any time to freeze all runs and revoke external leases.
