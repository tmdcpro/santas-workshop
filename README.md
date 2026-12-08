# Santa's Workshop

A tiered, evolutionary multi-agent revenue & charity platform organized into a 4-tier hierarchy (**Tier 0 Apprentices → Tier 3 Head Elves**) directed by **Santa** with a unified monetary + non-monetary **Resource Vault**, **Nice List** safety guardrails, and a **HITL Control Tower** with progressive autonomy graduation.

## Quickstart

### Run All Measurable Eval Suites (Phases 0–5)
```bash
PYTHONPATH=src python3 -m pytest -v
```

### Launch the HITL Control Tower Dashboard
```bash
PYTHONPATH=src python3 -m workshop.cli serve --host 127.0.0.1 --port 8000
```

### Enable a Live LLM Provider (Phase 4)
Set environment variables for any OpenAI-compatible endpoint (OpenAI, Gemini OpenAI-compat, OpenRouter, or local Ollama):
```bash
export WORKSHOP_LLM_BASE_URL="https://api.openai.com/v1"
export WORKSHOP_LLM_API_KEY="your-key"
export WORKSHOP_LLM_MODEL="gpt-4o-mini"
PYTHONPATH=src python3 -m workshop.cli serve --live-llm
```
