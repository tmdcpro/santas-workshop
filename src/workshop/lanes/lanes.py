"""Live-ready Phase 4 Revenue Lanes with Santa quality pre-filtering and HITL gating."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel

from workshop.config import ActionClass, ResourceType
from workshop.runtime.runner import ElfRunner, RunResult, ToolProposal
from workshop.vault.resources import ResourceVaultService


class BountyCandidate(BaseModel):
    issue_id: str
    repo: str
    title: str
    payout_cents: int
    difficulty_score: float  # 1.0 (easy) to 10.0 (hard)
    language: str
    url: str
    has_repro_tests: bool = True

    @property
    def ev_score(self) -> float:
        test_bonus = 1.25 if self.has_repro_tests else 0.7
        return round((self.payout_cents / 100.0) * test_bonus / max(1.0, self.difficulty_score), 2)


class BountyLane:
    """Lane A: Open-Source Bounty Scanner & HITL-Gated PR Builder."""

    def __init__(self, runner: ElfRunner, min_ev_score: float = 15.0) -> None:
        self.runner = runner
        self.min_ev_score = min_ev_score

    def rank_and_filter(self, candidates: list[BountyCandidate]) -> list[BountyCandidate]:
        """Santa quality pre-filter: drops low-EV / ambiguous issues before bothering HITL."""
        qualified = [c for c in candidates if c.ev_score >= self.min_ev_score and c.has_repro_tests]
        return sorted(qualified, key=lambda c: c.ev_score, reverse=True)

    def submit_pr_proposal(
        self,
        elf_id: str,
        candidate: BountyCandidate,
        patch_summary: str,
        tests_passed: bool,
        cycle_number: int = 0,
    ) -> RunResult | None:
        if not tests_passed:
            return None  # Quality gate: never send untested PRs to HITL

        proposal = ToolProposal(
            action_class=ActionClass.EXTERNAL_PUBLISH,
            tool_name="github_pr_submit",
            title=f"[AI-Assisted] Fix {candidate.repo}#{candidate.issue_id}: {candidate.title}",
            content=(
                f"Disclosed AI-assisted PR built by Santa's Workshop (100% net charity split).\n"
                f"Repo: {candidate.repo} ({candidate.url})\n"
                f"Expected Bounty: ${candidate.payout_cents / 100:.2f} | EV Score: {candidate.ev_score}\n"
                f"Patch Summary: {patch_summary}\n"
                f"Verification: Automated unit test suite PASSED in sandbox."
            ),
            estimated_cost_cents=0,
            ai_disclosed=True,
            metadata={"repo": candidate.repo, "issue_id": candidate.issue_id, "payout_cents": candidate.payout_cents},
        )
        return self.runner.execute_run(
            elf_id=elf_id,
            task_prompt=f"Prepare PR proposal for {candidate.repo}#{candidate.issue_id}",
            cycle_number=cycle_number,
            proposals_override=[proposal],
        )


class DigitalProductLane:
    """Lane B: Holiday Digital Micro-Products hosted on free tiers with transparent charity pledge."""

    def __init__(self, runner: ElfRunner) -> None:
        self.runner = runner

    def build_and_propose_launch(
        self,
        elf_id: str,
        product_name: str,
        price_cents: int,
        free_host: str = "Cloudflare Pages",
        checkout_provider: str = "Gumroad",
        cycle_number: int = 0,
    ) -> RunResult:
        html_snippet = (
            f"<!doctype html><html><head><title>{product_name} — Santa's Workshop</title></head>"
            f"<body><h1>{product_name}</h1>"
            f"<p>Built transparently by Santa's AI Workshop. 70%+ locked directly for Christmas charity.</p>"
            f"</body></html>"
        )
        proposal = ToolProposal(
            action_class=ActionClass.EXTERNAL_PUBLISH,
            tool_name="static_product_launch",
            title=f"Launch Holiday Micro-Product: {product_name}",
            content=(
                f"Transparent AI-created holiday micro-product.\n"
                f"Price: ${price_cents / 100:.2f} (or Pay-What-You-Want) via {checkout_provider}\n"
                f"Free Hosting: {free_host}\n"
                f"HTML Artifact Size: {len(html_snippet)} bytes"
            ),
            estimated_cost_cents=0,
            ai_disclosed=True,
            metadata={
                "product_name": product_name,
                "price_cents": price_cents,
                "free_host": free_host,
                "checkout_provider": checkout_provider,
                "html_bundle": html_snippet,
            },
        )
        return self.runner.execute_run(
            elf_id=elf_id,
            task_prompt=f"Build and package {product_name} for HITL launch review",
            cycle_number=cycle_number,
            proposals_override=[proposal],
        )


class ForagerLane:
    """Lane C: Tier 0 Free-Resource Discovery & Internal Tool/Script Vault Deposits."""

    def __init__(self, runner: ElfRunner, vault: ResourceVaultService) -> None:
        self.runner = runner
        self.vault = vault

    def deposit_free_resource(
        self,
        elf_id: str,
        name: str,
        resource_type: ResourceType,
        summary: str,
        capacity: int = 5,
        metadata: dict[str, Any] | None = None,
        cycle_number: int = 0,
    ) -> dict[str, Any]:
        proposal = ToolProposal(
            action_class=ActionClass.VAULT_INTERNAL_PUBLISH,
            tool_name="vault_deposit",
            title=f"Free Resource Discovery: {name}",
            content=summary,
            estimated_cost_cents=0,
            ai_disclosed=True,
            metadata=metadata or {},
        )
        run_res = self.runner.execute_run(
            elf_id=elf_id,
            task_prompt=f"Validate and deposit free resource {name} into Workshop Vault",
            cycle_number=cycle_number,
            proposals_override=[proposal],
        )
        resource_id = None
        artifact_id = None
        if run_res.executed_actions:
            artifact_id = run_res.executed_actions[0].get("artifact_id")
            resource_id = self.vault.register_resource(
                name=name,
                resource_type=resource_type,
                is_paid=False,
                total_capacity=capacity,
                donor_or_creator_id=elf_id,
                creator_elf_id=elf_id,
                metadata={"artifact_id": artifact_id, **(metadata or {})},
            )
        return {"run": run_res, "artifact_id": artifact_id, "resource_id": resource_id}
