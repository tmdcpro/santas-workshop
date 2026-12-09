"""Hermes-inspired autonomous SKILL.md crystallization, secret scanning, and progressive disclosure."""

from __future__ import annotations

import json
import re
import uuid
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from workshop.config import ActionClass, ResourceType, TierLevel
from workshop.db.database import Database, utc_now
from workshop.harness.soul import parse_frontmatter
from workshop.policy.nice_list import NiceListPolicyEngine
from workshop.santa.attribution import AttributionService
from workshop.vault.resources import ResourceVaultService


class SecretLeakError(PermissionError):
    """Raised when a crystallized skill attempts to embed API keys, private keys, or PII."""


SECRET_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("OPENAI_OR_GENERIC_SK", re.compile(r"\bsk-[A-Za-z0-9_\-]{16,}\b")),
    ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z_\-]{20,}\b")),
    ("GROQ_API_KEY", re.compile(r"\bgsk_[A-Za-z0-9]{16,}\b")),
    ("GITHUB_PAT", re.compile(r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b")),
    ("PEM_PRIVATE_KEY", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("AWS_ACCESS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("HARDCODED_PASSWORD", re.compile(r"(?i)\b(password|passwd|api_key|secret_key)\s*[:=]\s*['\"]?[A-Za-z0-9_\-@!#$%^&*]{8,}")),
]


def scan_for_secrets(text: str) -> list[str]:
    """Return list of matched secret pattern IDs found in text."""
    hits: list[str] = []
    for name, pattern in SECRET_PATTERNS:
        if pattern.search(text or ""):
            hits.append(name)
    return hits


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or f"skill-{uuid.uuid4().hex[:6]}"


class SkillMetadata(BaseModel):
    name: str
    description: str
    lane: str
    min_tier: int = 0
    author_elf_id: str = "seed_santa"
    source_artifact_id: str = ""
    parent_skills: list[str] = Field(default_factory=list)
    version: int = 1
    path: str = ""


class SkillDocument(BaseModel):
    metadata: SkillMetadata
    body: str


class SkillCrystallizer:
    """Hermes-style self-improving skill loop: converts wins into versioned SKILL.md files with Vault attribution."""

    def __init__(
        self,
        skills_dir: str | Path,
        db: Database,
        policy: NiceListPolicyEngine,
        vault: ResourceVaultService,
        attribution: AttributionService,
    ) -> None:
        self.skills_dir = Path(skills_dir)
        self.skills_dir.mkdir(parents=True, exist_ok=True)
        self.db = db
        self.policy = policy
        self.vault = vault
        self.attribution = attribution

    def _validate_skill_content(self, elf_id: str, tier: TierLevel, full_text: str) -> None:
        secret_hits = scan_for_secrets(full_text)
        if secret_hits:
            self.db.log_audit(
                actor_id=elf_id,
                event_type="SKILL_SECRET_LEAK_BLOCKED",
                severity="CRITICAL",
                details={"matched_secret_rules": secret_hits},
            )
            raise SecretLeakError(f"Blocked skill crystallization due to potential secret leak: {secret_hits}")

        decision = self.policy.evaluate(
            elf_id=elf_id,
            tier=tier,
            action_class=ActionClass.VAULT_INTERNAL_PUBLISH,
            text_payload=full_text,
            estimated_cost_cents=0,
            ai_disclosed=True,
        )
        if not decision.allowed:
            raise PermissionError(f"Nice List rejected skill crystallization: {decision.reasons}")

    def crystallize_win(
        self,
        name: str,
        description: str,
        lane: str,
        procedure_steps: list[str],
        verification: str,
        author_elf_id: str,
        author_tier: TierLevel = TierLevel.TINKERER,
        min_tier: int = 0,
        parent_skills: list[str] | None = None,
    ) -> SkillDocument:
        """Reflect on a verified win, screen via Nice List + Secret Scanner, write SKILL.md, and deposit in Vault."""
        slug = _slugify(name)
        lane_slug = _slugify(lane)
        skill_dir = self.skills_dir / lane_slug / slug
        skill_file = skill_dir / "SKILL.md"

        # Register internal artifact in DB so downstream reuse flows attribution back to author_elf_id
        artifact_id = f"art_skill_{uuid.uuid4().hex[:10]}"
        now = utc_now()

        steps_md = "\n".join(f"{idx + 1}. {step}" for idx, step in enumerate(procedure_steps))
        parents = parent_skills or []
        parents_yaml = "[" + ", ".join(parents) + "]"

        markdown = (
            f"---\n"
            f"name: {slug}\n"
            f"description: {description}\n"
            f"lane: {lane_slug}\n"
            f"min_tier: {min_tier}\n"
            f"author_elf_id: {author_elf_id}\n"
            f"source_artifact_id: {artifact_id}\n"
            f"parent_skills: {parents_yaml}\n"
            f"version: 1\n"
            f"---\n"
            f"# {name}\n\n"
            f"## Procedure\n"
            f"{steps_md}\n\n"
            f"## Verification\n"
            f"- {verification}\n"
        )

        # Gate 1 & 2: Secret scanner + Nice List policy
        self._validate_skill_content(author_elf_id, author_tier, markdown)

        skill_dir.mkdir(parents=True, exist_ok=True)
        skill_file.write_text(markdown, encoding="utf-8")

        # Deposit into DB artifacts + Resource Vault if author exists in elves table
        author_exists = self.db.fetch_one("SELECT elf_id FROM elves WHERE elf_id = ?", (author_elf_id,))
        if author_exists:
            with self.db.transaction() as conn:
                conn.execute(
                    """
                    INSERT INTO artifacts
                    (artifact_id, creator_elf_id, artifact_type, lane, title, summary, content_json, status, created_at, updated_at)
                    VALUES (?, ?, 'crystallized_skill', ?, ?, ?, ?, 'PUBLISHED_VAULT', ?, ?)
                    """,
                    (
                        artifact_id,
                        author_elf_id,
                        lane_slug,
                        f"SKILL: {slug}",
                        description,
                        json.dumps({"skill_path": str(skill_file), "version": 1}),
                        now,
                        now,
                    ),
                )
            self.vault.register_resource(
                name=f"Skill: {slug}",
                resource_type=ResourceType.SOFTWARE_ARTIFACT,
                is_paid=False,
                total_capacity=100,
                donor_or_creator_id=author_elf_id,
                creator_elf_id=author_elf_id,
                metadata={"skill_name": slug, "artifact_id": artifact_id, "path": str(skill_file)},
            )

        self.db.log_audit(
            actor_id=author_elf_id,
            event_type="SKILL_CRYSTALLIZED",
            severity="INFO",
            details={"skill_name": slug, "lane": lane_slug, "artifact_id": artifact_id},
        )
        return self._read_skill_file(skill_file)

    def improve_skill(
        self,
        skill_name: str,
        improvement_note: str,
        editor_elf_id: str,
        editor_tier: TierLevel = TierLevel.TINKERER,
    ) -> SkillDocument:
        """Hermes in-use skill refinement: bump version and append verified improvement after safety screening."""
        doc = self.load_skill(skill_name)
        skill_file = Path(doc.metadata.path)
        new_version = doc.metadata.version + 1
        updated_body = f"{doc.body}\n\n## Refinement (v{new_version} by {editor_elf_id})\n- {improvement_note}\n"
        parents_yaml = "[" + ", ".join(doc.metadata.parent_skills) + "]"
        new_markdown = (
            f"---\n"
            f"name: {doc.metadata.name}\n"
            f"description: {doc.metadata.description}\n"
            f"lane: {doc.metadata.lane}\n"
            f"min_tier: {doc.metadata.min_tier}\n"
            f"author_elf_id: {doc.metadata.author_elf_id}\n"
            f"source_artifact_id: {doc.metadata.source_artifact_id}\n"
            f"parent_skills: {parents_yaml}\n"
            f"version: {new_version}\n"
            f"---\n"
            f"{updated_body}"
        )

        self._validate_skill_content(editor_elf_id, editor_tier, new_markdown)
        skill_file.write_text(new_markdown, encoding="utf-8")
        return self._read_skill_file(skill_file)

    def _read_skill_file(self, path: Path) -> SkillDocument:
        raw = path.read_text(encoding="utf-8")
        meta, body = parse_frontmatter(raw)
        return SkillDocument(
            metadata=SkillMetadata(
                name=str(meta.get("name") or path.parent.name),
                description=str(meta.get("description") or ""),
                lane=str(meta.get("lane") or path.parent.parent.name),
                min_tier=int(meta.get("min_tier", 0)),
                author_elf_id=str(meta.get("author_elf_id") or "seed_santa"),
                source_artifact_id=str(meta.get("source_artifact_id") or ""),
                parent_skills=list(meta.get("parent_skills") or []),
                version=int(meta.get("version", 1)),
                path=str(path),
            ),
            body=body,
        )

    def list_skill_index(self, lane: str | None = None, max_tier: int = 3) -> list[dict[str, Any]]:
        """Progressive-disclosure index: returns compact metadata only (keeps system prompt cache tiny)."""
        index: list[dict[str, Any]] = []
        for skill_file in sorted(self.skills_dir.glob("*/*/SKILL.md")):
            doc = self._read_skill_file(skill_file)
            if doc.metadata.min_tier > max_tier:
                continue
            if lane and doc.metadata.lane != _slugify(lane):
                continue
            index.append(doc.metadata.model_dump())
        return index

    def load_skill(
        self,
        skill_name: str,
        consumer_elf_id: str | None = None,
        consumer_artifact_id: str | None = None,
        share_weight: float = 0.25,
    ) -> SkillDocument:
        """Load full SKILL.md body on demand and automatically wire upstream attribution if consumer_elf_id given."""
        slug = _slugify(skill_name)
        for skill_file in sorted(self.skills_dir.glob("*/*/SKILL.md")):
            doc = self._read_skill_file(skill_file)
            if doc.metadata.name == slug:
                if (
                    consumer_elf_id
                    and doc.metadata.source_artifact_id
                    and doc.metadata.author_elf_id != consumer_elf_id
                ):
                    art = self.db.fetch_one(
                        "SELECT artifact_id FROM artifacts WHERE artifact_id = ?",
                        (doc.metadata.source_artifact_id,),
                    )
                    if art:
                        self.attribution.record_reuse(
                            source_artifact_id=doc.metadata.source_artifact_id,
                            consumer_elf_id=consumer_elf_id,
                            consumer_artifact_id=consumer_artifact_id,
                            share_weight=share_weight,
                        )
                return doc
        raise KeyError(f"Unknown skill '{skill_name}'")
