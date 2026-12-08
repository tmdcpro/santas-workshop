"""Live read-only GitHub/Algora public bounty scanner for Tier 0 Scout Elves."""

from __future__ import annotations

import json
import re
import subprocess
from typing import Any

from workshop.lanes.lanes import BountyCandidate

DOLLAR_PATTERN = re.compile(r"\$\s?(\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{2})?")


def parse_payout_cents(text: str) -> int:
    """Extract highest plausible dollar bounty amount (in cents) from issue title/body/labels."""
    matches = DOLLAR_PATTERN.findall(text or "")
    amounts = []
    for raw in matches:
        try:
            dollars = int(raw.replace(",", ""))
            if 10 <= dollars <= 50_000:
                amounts.append(dollars * 100)
        except ValueError:
            continue
    return max(amounts) if amounts else 0


def estimate_difficulty(issue: dict[str, Any]) -> float:
    """Heuristic difficulty score (1.0=easy to 10.0=hard) based on labels, body length, and comments."""
    labels = {str(l.get("name", "")).lower() for l in issue.get("labels", []) if isinstance(l, dict)}
    body = str(issue.get("body") or "")
    comments = int(issue.get("comments", 0))

    score = 4.0
    if any(k in labels for k in ("good first issue", "easy", "beginner", "bug")):
        score -= 1.5
    if any(k in labels for k in ("hard", "architecture", "epic", "breaking")):
        score += 2.5
    if len(body) > 2500:
        score += 1.0
    if comments > 8:
        score += 1.0
    return round(max(1.0, min(10.0, score)), 1)


def fetch_live_github_bounties(limit: int = 15, query: str = 'label:"💎 Bounty" state:open is:issue') -> list[BountyCandidate]:
    """Fetch real open public GitHub bounty issues using the authenticated `gh` CLI (read-only)."""
    cmd = [
        "gh",
        "api",
        "-X",
        "GET",
        "search/issues",
        "-f",
        f"q={query}",
        "-f",
        "sort=updated",
        "-f",
        "order=desc",
        "-F",
        f"per_page={min(30, max(1, limit))}",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=20, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"gh api search failed: {proc.stderr.strip()}")

    data = json.loads(proc.stdout)
    candidates: list[BountyCandidate] = []
    for item in data.get("items", []):
        title = str(item.get("title") or "")
        body = str(item.get("body") or "")
        label_text = " ".join(str(l.get("name", "")) for l in item.get("labels", []) if isinstance(l, dict))
        payout_cents = parse_payout_cents(f"{label_text} {title} {body[:1200]}")
        if payout_cents <= 0:
            continue

        repo_url = str(item.get("repository_url") or "")
        repo_name = "/".join(repo_url.rstrip("/").split("/")[-2:]) if "/" in repo_url else "unknown/repo"
        has_tests = any(tok in body.lower() for tok in ("repro", "test", "steps to reproduce", "expected"))

        candidates.append(
            BountyCandidate(
                issue_id=str(item.get("number", "")),
                repo=repo_name,
                title=title,
                payout_cents=payout_cents,
                difficulty_score=estimate_difficulty(item),
                language="multi",
                url=str(item.get("html_url") or ""),
                has_repro_tests=has_tests,
            )
        )
    return candidates
