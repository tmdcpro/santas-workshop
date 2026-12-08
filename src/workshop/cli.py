"""CLI entrypoint for launching the Santa's Workshop HITL Control Tower."""

from __future__ import annotations

import argparse
import os
import uvicorn

from workshop.api import WorkshopApp, create_app
from workshop.config import WorkshopConfig
from workshop.runtime import OpenAICompatibleAdapter


def main() -> None:
    parser = argparse.ArgumentParser(description="Santa's Workshop Control Tower CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    serve = sub.add_parser("serve", help="Run the FastAPI HITL Control Tower server")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8000)
    serve.add_argument("--db", default="workshop.db")
    serve.add_argument(
        "--single-openai-provider",
        action="store_true",
        help="Override the Free-LLM Multi-Provider Router with a single WORKSHOP_LLM_* endpoint",
    )

    args = parser.parse_args()
    if args.command == "serve":
        ws = WorkshopApp(WorkshopConfig(db_path=args.db))
        if args.single_openai_provider or (
            os.getenv("WORKSHOP_LLM_API_KEY") and ws.free_router.get_status()["configured_providers"] == 0
        ):
            ws.router.adapter = OpenAICompatibleAdapter()
        app = create_app(ws)
        uvicorn.run(app, host=args.host, port=args.port)


if __name__ == "__main__":
    main()
