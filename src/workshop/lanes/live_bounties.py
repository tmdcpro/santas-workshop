"""Live read-only GitHub/Algora public bounty scanner with escrow & competing-PR filtering."""

from __future__ import annotations

import json
import re
import subprocess
from typing import Any

from workshop.lanes.lanes import BountyCandidate

DOLLAR_PATTERN = re.compile(r"\$\s?(\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{2})?")
CANCELLED_PATTERN = re.compile(r"~~.*?\$\s?\d+.*?~~", re.DOTALL)


def parse_payout_cents(text: str) -> int:
    """Extract highest plausible non-cancelled dollar bounty amount (in cents) from issue/comment text."""
    cleaned = CANCELLED_PATTERN.sub("", text or "")
    matches = DOLLAR_PATTERN.findall(cleaned)
    amounts = []
    for raw in matches:
        try:
            dollars = int(raw.replace(",", ""))
            if 5 <= dollars <= 50_000:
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
    if comments > 25:
        score += 1.5  # Heavily crowded / contested issue penalty
    return round(max(1.0, min(10.0, score)), 1)


def count_competing_open_prs(repo: str, issue_number: str) -> int:
    """Count open pull requests already referencing this issue so Elves don't submit duplicate PRs."""
    cmd = [
        "gh",
        "pr",
        "list",
        "-R",
        repo,
        "--state",
        "open",
        "--search",
        str(issue_number),
        "--limit",
        "10",
        "--json",
        "number",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=15, check=False)
    if proc.returncode != 0:
        return 0
    try:
        return len(json.loads(proc.stdout))
    except Exception:
        return 0


def fetch_live_github_bounties(
    limit: int = 12,
    query: str = "commenter:algora-pbc state:open is:issue",
    max_competing_prs: int | None = None,
) -> list[BountyCandidate]:
    """Fetch open escrow-verified GitHub bounty issues using the authenticated `gh` CLI (read-only)."""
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

        repo_url = str(item.get("repository_url") or "")
        repo_name = "/".join(repo_url.rstrip("/").split("/")[-2:]) if "/" in repo_url else "unknown/repo"
        issue_num = str(item.get("number", ""))

        # If payout wasn't in title/body (common for Algora bot comments), inspect Algora bot comment
        if payout_cents <= 0 and "algora-pbc" in query and repo_name != "unknown/repo":
            c_proc = subprocess.run(
                ["gh", "api", f"repos/{repo_name}/issues/{issue_num}/comments?per_page=10"],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if c_proc.returncode == 0:
                try:
                    for comment in json.loads(c_proc.stdout):
                        user = str((comment.get("user") or {}).get("login") or "")
                        if "algora" in user.lower():
                            payout_cents = max(payout_cents, parse_payout_cents(str(comment.get("body") or "")))
                except Exception:
                    pass

        if payout_cents <= 0:
            continue

        if max_competing_prs is not None:
            competing = count_competing_open_prs(repo_name, issue_num)
            if competing > max_competing_prs:
                continue

        has_tests = any(tok in body.lower() for tok in ("repro", "test", "steps to reproduce", "expected"))

        candidates.append(
            BountyCandidate(
                issue_id=issue_num,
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
