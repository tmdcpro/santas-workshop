# Santa Claws (`santas-workshop`)

A tiered, evolutionary multi-agent revenue & charity platform inspired by **OpenClaw**, **Pi (`earendil-works/pi`)**, and **Hermes Agent (`NousResearch/hermes-agent`)** — organized into a 4-tier hierarchy (**Tier 0 Apprentices → Tier 3 Head Elves**) directed by **Santa** with a unified monetary + non-monetary **Resource Vault**, **Nice List** safety guardrails, a **Free-LLM Multi-Provider Router**, and a **HITL Control Tower** with progressive autonomy graduation.

## Architecture & Reproducible SOPs
* [Santa Claws Architecture RFC](docs/architecture/SANTA_CLAWS_ARCHITECTURE.md) — OpenClaw/Pi/Hermes synthesis, independent Pod identities, and decentralized federation analysis (Git Mesh vs. Merkle DAG vs. L2 DAO/Safe Lockbox).
* [SOP-01: Independent Agent & Pod Identities & Revocable Admin Handoff](docs/sops/SOP-01-AGENT-IDENTITIES-AND-ACCOUNTS.md)
* [SOP-02: Spin Up & Customize a Reproducible Workshop Instance](docs/sops/SOP-02-SPIN-UP-WORKSHOP-INSTANCE.md)
* [SOP-03: Federated Skill Crystallization & Shared Ledger Sync](docs/sops/SOP-03-FEDERATION-AND-SKILL-CONTRIBUTION.md)

## Quickstart

### 1. Run All Measurable Eval Suites (Phases 0–5 + Free-LLM Router)
```bash
python3 -m pytest -v
```

### 2. Launch the HITL Control Tower Dashboard
```bash
PYTHONPATH=src python3 -m workshop.cli serve --host 127.0.0.1 --port 8000
```

### 3. Activate Free-Tier LLM Routing (Zero Starting Cost)
Santa's Workshop includes a built-in **Free-LLM Multi-Provider Router** (`src/workshop/runtime/free_router.py`) that routes across standing free tiers by Elf tier (`free_flash` → `standard` → `reasoning` → `frontier`), tracks per-provider RPM/RPD limits, parses both `Retry-After` and `X-RateLimit-Reset` on HTTP `429`, and fails over automatically across providers.

Set **any one or more** free-tier API keys in your environment:

| Provider | Env Var(s) | Free Tier Highlights (Verified Dec 2026) |
| :--- | :--- | :--- |
| **External Gateway** ([freellmapi](https://github.com/tashfeenahmed/freellmapi) / [freellmpool](https://github.com/0xzr/freellmpool)) | `FREELM_GATEWAY_URL`, `FREELM_GATEWAY_API_KEY` | Priority-1 upstream route aggregating 20–87 free LLM providers behind one `/v1` endpoint |
| **Google AI Studio (Gemini)** | `GEMINI_API_KEY` | Standing no-card free tier (`gemini-2.5-flash-lite`, `gemini-2.5-flash`, `gemini-2.5-pro`), 1M context |
| **Groq** | `GROQ_API_KEY` | ~30 RPM, 1,000 RPD, 200K TPD/model (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `openai/gpt-oss-120b`) |
| **OpenRouter (`:free`)** | `OPENROUTER_API_KEY` | 20 RPM, 50 RPD (1,000 RPD w/ \$10 credits); auto-fails over to another provider on shared `:free` 429 |
| **NVIDIA NIM** | `NVIDIA_API_KEY` | Free developer tier (Qwen Coder 32B, Nemotron 70B) |
| **Cloudflare Workers AI** | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | 10,000 free Neurons/day resetting at 00:00 UTC |
| **Mistral** | `MISTRAL_API_KEY` | Experiment / Codestral free access where available |
| **Cerebras** | `CEREBRAS_API_KEY` | \$5 30-day trial credits |
| **Local Ollama / vLLM** | `OLLAMA_ENABLED=true` (or `OLLAMA_BASE_URL`) | Unlimited \$0 local inference |

*(When no live keys are set, the router automatically falls back to the deterministic `MockModelAdapter` for safe dry-run testing.)*
