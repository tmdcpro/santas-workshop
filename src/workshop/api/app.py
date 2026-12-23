"""FastAPI Control Tower backend wiring Vault, Policy, Runner, Santa, HITL, Lanes, and Giveaway."""

from __future__ import annotations

import os
import uuid
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from workshop.config import (
    ActionClass,
    AutonomyMode,
    InflowEarmark,
    ResourceType,
    TierLevel,
    WorkshopConfig,
)
from workshop.db.database import Database
from workshop.federation import (
    FederatedMerkleLog,
    FederationAggregator,
    load_or_create_identity,
    verify_chain_events,
)
from workshop.giveaway import GiveawayService, ListQuotaError, NiceNaughtyService
from workshop.harness import PiRpcWorkerAdapter, SecretLeakError, SkillCrystallizer, SoulRegistry
from workshop.hitl import AutonomyGraduationService, HITLControlService, LockboxAutonomyError
from workshop.identity import (
    AgentMailPodClient,
    GitHubAppAuthClient,
    HITLNotifier,
    InfisicalVaultClient,
    NangoBrokerClient,
    VirtualKeyManager,
)
from workshop.lanes import BountyCandidate, BountyLane, DigitalProductLane, ForagerLane, fetch_live_github_bounties
from workshop.policy import NiceListPolicyEngine
from workshop.runtime import ElfRunner, FreeLLMMultiProviderAdapter, ModelRouter
from workshop.santa import SantaDirector
from workshop.vault import LedgerService, ResourceVaultService


class SpawnElfRequest(BaseModel):
    name: str
    tier: int = Field(ge=0, le=3, default=0)
    lane: str = "forager"
    strategy_hypothesis: str = "Discover free-tier infra and high-EV bounties"
    system_prompt: str = "You are a diligent Santa's Workshop Elf operating transparently for charity."
    parameters: dict[str, Any] = Field(default_factory=lambda: {"quality": 0.7, "niche_fit": 0.7, "pricing": 0.6})


class InflowRequest(BaseModel):
    gross_cents: int = Field(gt=0)
    fee_cents: int = Field(ge=0, default=0)
    source: str = "manual_inflow"
    earmark: InflowEarmark = InflowEarmark.STANDARD_SPLIT
    external_ref: str | None = None


class RegisterResourceRequest(BaseModel):
    name: str
    resource_type: ResourceType
    is_paid: bool = False
    total_capacity: int = Field(gt=0, default=5)
    donor_or_creator_id: str = "hitl_donor"
    metadata: dict[str, Any] = Field(default_factory=dict)


class DecideApprovalRequest(BaseModel):
    approve: bool
    notes: str = ""
    net_roi_delta: float = 1.0


class AutonomyChangeRequest(BaseModel):
    tier: int = Field(ge=0, le=3)
    action_class: ActionClass
    target_mode: AutonomyMode = AutonomyMode.AUTO_WITH_NOTIFY
    reason: str = "hitl_action"


class KillSwitchRequest(BaseModel):
    reason: str = "hitl_emergency_halt"


class VoteRequest(BaseModel):
    recipient_id: str
    voter_id: str
    weight: int = Field(gt=0, default=1)


class DisburseRequest(BaseModel):
    recipient_id: str
    amount_cents: int = Field(gt=0)
    receipt_ref: str
    status: str = "SETTLED"


class CrystallizeSkillRequest(BaseModel):
    name: str
    description: str
    lane: str = "bounties"
    procedure_steps: list[str]
    verification: str
    author_elf_id: str = "seed_santa"
    author_tier: int = Field(ge=0, le=3, default=1)
    min_tier: int = Field(ge=0, le=3, default=0)


class VerifyChainRequest(BaseModel):
    events: list[dict[str, Any]]
    expected_public_key_b64: str | None = None


class MintPodKeyRequest(BaseModel):
    pod_id: str
    tier: int = Field(ge=0, le=3, default=0)
    rpm_limit: int = Field(gt=0, default=20)
    daily_token_cap: int = Field(gt=0, default=20_000)


class SubmitListNameRequest(BaseModel):
    display_name: str
    list_side: str  # NICE | NAUGHTY
    recipient_email: str
    submitter_email: str | None = None
    note: str = ""


class DonateSlotsRequest(BaseModel):
    submitter_email: str
    donation_cents: int = Field(ge=100)
    external_ref: str | None = None


class PlaceStructureRequest(BaseModel):
    kind: str = Field(min_length=2, max_length=40)
    label: str = Field(min_length=1, max_length=64)
    x: float = Field(ge=-42.0, le=42.0)
    z: float = Field(ge=-34.0, le=42.0)
    rot_y: float = 0.0
    assigned_role: str = Field(default="Builder Elf Pod", max_length=64)
    blueprint_note: str = Field(default="", max_length=140)


class WorkshopApp:
    """Dependency container holding all Workshop services for API or direct Python usage."""

    def __init__(
        self,
        config: WorkshopConfig | None = None,
        pods_dir: str | Path | None = None,
        skills_dir: str | Path | None = None,
        identity_dir: str | Path | None = None,
        snapshots_dir: str | Path | None = None,
        node_id: str | None = None,
    ) -> None:
        self.config = config or WorkshopConfig(db_path=":memory:")
        repo_root = Path(__file__).resolve().parents[3]
        data_root = Path(os.getenv("WORKSHOP_DATA_DIR", str(repo_root)))
        self.db = Database(self.config.db_path)
        self.db.execute(
            """
            CREATE TABLE IF NOT EXISTS village_placements (
                placement_id TEXT PRIMARY KEY,
                kind TEXT NOT NULL,
                label TEXT NOT NULL,
                x REAL NOT NULL,
                z REAL NOT NULL,
                rot_y REAL NOT NULL DEFAULT 0.0,
                assigned_role TEXT NOT NULL DEFAULT 'Builder Elf Pod',
                blueprint_note TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        self.ledger = LedgerService(self.db, self.config.splits)
        self.vault = ResourceVaultService(self.db, self.config.tiers)
        self.policy = NiceListPolicyEngine(self.db, self.config.tiers)
        self.free_router = FreeLLMMultiProviderAdapter(fallback_to_mock=True)
        self.router = ModelRouter(self.free_router)
        self.runner = ElfRunner(self.db, self.ledger, self.policy, self.router, self.config.tiers)
        self.santa = SantaDirector(self.db, self.ledger, self.vault, self.config.fitness_weights)
        self.autonomy = AutonomyGraduationService(self.db, self.config.graduation_rule)
        self.virtual_keys = VirtualKeyManager(self.db)
        self.notifier = HITLNotifier()
        self.nango = NangoBrokerClient(self.db, self.policy)
        self.agentmail = AgentMailPodClient(self.db, self.policy)
        self.infisical = InfisicalVaultClient()
        self.hitl = HITLControlService(
            self.db,
            self.runner,
            self.vault,
            self.autonomy,
            virtual_keys=self.virtual_keys,
            notifier=self.notifier,
        )
        self.bounties = BountyLane(self.runner)
        self.products = DigitalProductLane(self.runner)
        self.forager = ForagerLane(self.runner, self.vault)
        self.giveaway = GiveawayService(self.db, self.ledger)
        self.nice_naughty = NiceNaughtyService(self.db, self.ledger)
        self.souls = SoulRegistry(pods_dir or (repo_root / "pods"))
        self.skills = SkillCrystallizer(
            skills_dir or (repo_root / "skills"),
            self.db,
            self.policy,
            self.vault,
            self.santa.attribution,
        )
        self.pi_worker = PiRpcWorkerAdapter(self.policy, fallback_model=self.free_router)
        resolved_node = node_id or os.getenv("WORKSHOP_NODE_ID", "santa-node-local")
        self.node_identity = load_or_create_identity(identity_dir or (data_root / "identity"), node_id=resolved_node)
        self.merkle_log = FederatedMerkleLog(self.node_identity, snapshots_dir or (data_root / "snapshots"))
        self.federation = FederationAggregator(self.merkle_log.snapshots_dir)


def create_app(workshop: WorkshopApp | None = None) -> FastAPI:
    ws = workshop or WorkshopApp(WorkshopConfig(db_path="workshop.db"))
    app = FastAPI(title="Santa's Workshop Control Tower", version="0.1.0")
    app.state.ws = ws

    from fastapi.staticfiles import StaticFiles

    static_html_path = Path(__file__).parent / "static" / "index.html"
    site_dir = Path(__file__).resolve().parents[3] / "site"
    if site_dir.exists():
        app.mount("/studio", StaticFiles(directory=str(site_dir), html=True), name="studio")

    @app.get("/", response_class=HTMLResponse)
    def dashboard() -> str:
        return static_html_path.read_text(encoding="utf-8")

    @app.get("/api/overview")
    def overview() -> dict[str, Any]:
        balances = ws.ledger.get_balances().model_dump()
        elves = ws.db.fetch_all(
            """
            SELECT e.*, g.lane, g.strategy_hypothesis, g.generation, g.parent_ids_json
            FROM elves e JOIN genomes g ON e.genome_id = g.genome_id
            ORDER BY e.tier DESC, e.fitness_score DESC
            """
        )
        pending = ws.hitl.list_approvals("PENDING")
        resources = ws.vault.list_resources()
        autonomy = ws.autonomy.readiness_scorecard()
        memory = ws.db.fetch_all("SELECT * FROM workshop_memory ORDER BY created_at DESC LIMIT 20")
        recipients = ws.db.fetch_all(
            """
            SELECT r.*, COALESCE(SUM(v.weight), 0) AS votes
            FROM giveaway_recipients r
            LEFT JOIN giveaway_votes v ON r.recipient_id = v.recipient_id
            GROUP BY r.recipient_id
            ORDER BY votes DESC
            """
        )
        return {
            "halted": ws.db.is_halted(),
            "cycle_number": int(ws.db.get_state("cycle_number", "0")),
            "balances": balances,
            "elves": elves,
            "pending_approvals": pending,
            "resources": resources,
            "autonomy": autonomy,
            "workshop_memory": memory,
            "giveaway_recipients": recipients,
            "router_status": ws.free_router.get_status(),
            "harness_status": {
                "souls": [s.model_dump(exclude={"body"}) for s in ws.souls.load_all().values()],
                "skills": ws.skills.list_skill_index(),
                "pi_worker": ws.pi_worker.status(),
            },
            "federation_status": {
                "node_id": ws.node_identity.node_id,
                "public_key_b64": ws.node_identity.public_key_b64,
                "rollup": ws.federation.compute_global_rollup(),
            },
            "identity_status": {
                "virtual_keys": ws.virtual_keys.list_keys(),
                "github_apps": GitHubAppAuthClient.discover_from_env(),
                "webhooks": ws.notifier.status(),
                "nango": ws.nango.status(),
                "agentmail": ws.agentmail.status(),
                "infisical": ws.infisical.status(),
            },
        }

    @app.get("/api/list/public")
    def list_public_scroll() -> dict[str, Any]:
        return ws.nice_naughty.public_scroll()

    @app.post("/api/list/submit")
    def list_submit_name(req: SubmitListNameRequest) -> dict[str, Any]:
        try:
            return ws.nice_naughty.submit_name(
                display_name=req.display_name,
                list_side=req.list_side,
                recipient_email=req.recipient_email,
                submitter_email=req.submitter_email,
                note=req.note,
            )
        except ListQuotaError as exc:
            raise HTTPException(status_code=402, detail=str(exc))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/list/donate-slots")
    def list_donate_slots(req: DonateSlotsRequest) -> dict[str, Any]:
        try:
            return ws.nice_naughty.grant_donor_slots(
                submitter_email=req.submitter_email,
                donation_cents=req.donation_cents,
                external_ref=req.external_ref,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.get("/api/list/12-days-plan")
    def list_12_days_plan() -> dict[str, Any]:
        plan = ws.nice_naughty.plan_12_days_distribution()
        # Mask raw recipient emails in summary API while keeping full distribution audit stats
        return {
            "total_pot_cents": plan["total_pot_cents"],
            "distributed_cents": plan["distributed_cents"],
            "drift_cents": plan["drift_cents"],
            "nice_recipient_count": plan["nice_recipient_count"],
            "naughty_coal_count": plan["naughty_coal_count"],
            "nice_preview": [
                {"display_name": p["display_name"], "christmas_day": p["christmas_day"], "gift_cents": p["gift_cents"]}
                for p in plan["nice_payouts"]
            ],
            "naughty_preview": [
                {"display_name": c["display_name"], "christmas_day": c["christmas_day"], "gift_type": c["gift_type"]}
                for c in plan["naughty_coal_emails"]
            ],
        }

    @app.get("/api/workshop/scene")
    def workshop_3d_scene() -> dict[str, Any]:
        """Structured live state feed driving the 3D Multi-Floor Santa's Workshop visualization."""
        bal = ws.ledger.get_balances()
        elves = ws.db.fetch_all(
            """
            SELECT e.elf_id, e.name, e.tier, e.status, e.fitness_score,
                   e.total_revenue_cents, e.total_attribution_cents, e.total_cost_cents,
                   g.lane, g.strategy_hypothesis, g.generation
            FROM elves e JOIN genomes g ON e.genome_id = g.genome_id
            WHERE e.status = 'ACTIVE'
            ORDER BY e.tier DESC, e.fitness_score DESC
            """
        )
        recent_mem = ws.db.fetch_all("SELECT category, lane, lesson, created_at FROM workshop_memory ORDER BY created_at DESC LIMIT 8")
        scroll = ws.nice_naughty.public_scroll(limit=50)
        skills = ws.skills.list_skill_index()
        floor_map = {0: 1, 1: 1, 2: 2, 3: 3}
        room_map = {
            "forager": "Apprentice Research Foundry (Floor 1)",
            "bounties": "Bounty Engineering Bay (Floor 1)",
            "digital_products": "Toy & Digital Craft Studio (Floor 2)",
            "governance": "Santa's Observatory Deck (Floor 3)",
        }
        thought_by_lane: dict[str, str] = {}
        for mem in recent_mem:
            lane_key = str(mem.get("lane") or "")
            if lane_key and lane_key not in thought_by_lane:
                raw_lesson = str(mem.get("lesson") or "")
                clean = raw_lesson.replace("**", "").replace("`", "").replace("#", "").strip()
                if len(clean) > 54:
                    clean = clean[:54].rsplit(" ", 1)[0].rstrip(" ,;:-") + "…"
                thought_by_lane[lane_key] = clean

        default_thoughts = {
            "governance": f"Guarding ${bal.giving_lockbox_cents / 100:.2f} Lockbox · {scroll['nice_count']} Nice / {scroll['naughty_count']} Naughty",
            "digital_products": "Polishing Secret Santa Studio & holiday tools",
            "bounties": "Scanning 0-PR Algora bounties & sandbox tests",
            "forager": f"Foraging $0 free APIs · {len(skills)} Vault skills",
        }

        agents_3d = [
            {
                "id": "santa-director",
                "name": "Santa Director",
                "role": "Capital Allocator & Nice List Judge",
                "tier": 3,
                "floor": 3,
                "room": "Santa's Observatory Deck (Floor 3)",
                "lane": "governance",
                "strategy": "Allocates compute & funds across tiers; guards immutable 70% Christmas Lockbox.",
                "thought": default_thoughts["governance"],
                "status": "HALTED" if ws.db.is_halted() else "ORCHESTRATING",
                "revenue_cents": bal.total_net_inflow_cents,
                "fitness_score": 100.0,
            }
        ]
        active_lanes: set[str] = set()
        for e in elves:
            tier = int(e["tier"])
            lane = str(e["lane"])
            active_lanes.add(lane)
            agents_3d.append(
                {
                    "id": e["elf_id"],
                    "name": e["name"],
                    "role": f"Tier {tier} · {lane}",
                    "tier": tier,
                    "floor": floor_map.get(tier, 1),
                    "room": room_map.get(lane, f"Workshop Floor {floor_map.get(tier, 1)}"),
                    "lane": lane,
                    "strategy": e["strategy_hypothesis"],
                    "thought": thought_by_lane.get(lane) or default_thoughts.get(lane, "Working on Workshop mission"),
                    "generation": int(e["generation"]),
                    "status": "HALTED" if ws.db.is_halted() else "BUILDING",
                    "revenue_cents": int(e["total_revenue_cents"]),
                    "attribution_cents": int(e["total_attribution_cents"]),
                    "fitness_score": float(e["fitness_score"]),
                }
            )

        village_buildings = [
            {
                "id": "grand-workshop",
                "name": "Grand Santa's Workshop Hall",
                "kind": "workshop_hall",
                "status": "ACTIVE",
                "tier_owner": "All Tiers (0–3)",
                "summary": "3-story cutaway hub: Floor 1 Hearth & Foundry, Floor 2 Conveyor & Gears, Floor 3 Santa's Observatory & Golden Lockbox.",
                "action_label": "Inspect 12 Days Lockbox",
                "action_type": "lockbox",
            },
            {
                "id": "holiday-craft-shop",
                "name": "Elves' Craft & Tools Shop",
                "kind": "craft_shop",
                "status": "ACTIVE" if "digital_products" in active_lanes or len(elves) > 0 else "PLANNED",
                "tier_owner": "Tier 2 · Holly-Crafter",
                "summary": "Shipped Product #1: Free zero-server Secret Santa Draw & Holiday Gift Budget Planner.",
                "action_label": "Open Secret Santa Studio",
                "action_type": "link",
                "action_url": "./studio-tools.html",
            },
            {
                "id": "bounty-guildhall",
                "name": "Bounty Forge & Code Guildhall",
                "kind": "bounty_forge",
                "status": "ACTIVE" if "bounties" in active_lanes or len(elves) > 1 else "PLANNED",
                "tier_owner": "Tier 1 · Tinsel-Tinkerer",
                "summary": "Escrow-verified Algora & GitHub bounty hunter lodge running isolated Pi sandbox builds.",
                "action_label": "Inspect Bounty Engineer",
                "action_type": "agent",
                "target_lane": "bounties",
            },
            {
                "id": "post-office",
                "name": "North Pole Scroll & Post Office",
                "kind": "post_office",
                "status": "ACTIVE",
                "tier_owner": "Santa Director · Giving Engine",
                "summary": f"{scroll['nice_count']} Nice List & {scroll['naughty_count']} Naughty List entries queued for the 12 Days of Christmas.",
                "action_label": "Sign Nice & Naughty Scroll",
                "action_type": "scroll",
            },
            {
                "id": "expansion-plot-east",
                "name": "East Village Expansion Plot",
                "kind": "growth_plot",
                "status": "ACTIVE" if len(elves) >= 5 else "CONSTRUCTION",
                "tier_owner": "Unlocks at 5 Active Elves / Pod #2",
                "summary": "Cleared cobblestone foundation ready to materialize the next Elf Pod cottage as the Workshop scales.",
                "action_label": "View Growth Roadmap",
                "action_type": "growth",
            },
            {
                "id": "expansion-plot-west",
                "name": "West Federated Node Cabin Plot",
                "kind": "growth_plot",
                "status": "ACTIVE" if len(skills) >= 6 else "PLANNED",
                "tier_owner": f"Unlocks at 6 Vault Skills ({len(skills)}/6)",
                "summary": "Reserved North Pole plot for a community-hosted federated Santa Claws workshop node.",
                "action_label": "View Federation Status",
                "action_type": "growth",
            },
        ]

        placements = ws.db.fetch_all(
            "SELECT placement_id, kind, label, x, z, rot_y, assigned_role, blueprint_note, created_at FROM village_placements ORDER BY created_at ASC"
        )

        return {
            "halted": ws.db.is_halted(),
            "cycle_number": int(ws.db.get_state("cycle_number", "0")),
            "giving_lockbox_cents": bal.giving_lockbox_cents,
            "reinvestment_pool_cents": bal.reinvestment_pool_cents,
            "nice_count": scroll["nice_count"],
            "naughty_count": scroll["naughty_count"],
            "skills_count": len(skills),
            "agents": agents_3d,
            "village_buildings": village_buildings,
            "placements": placements,
            "activity_feed": recent_mem,
        }

    ALLOWED_PLACEMENT_KINDS = {
        "elf_cottage",
        "boiler_annex",
        "sawmill_cabin",
        "mine_outpost",
        "pine_grove",
        "lamp_post",
    }

    @app.get("/api/village/placements")
    def list_village_placements() -> dict[str, Any]:
        rows = ws.db.fetch_all(
            "SELECT placement_id, kind, label, x, z, rot_y, assigned_role, blueprint_note, created_at FROM village_placements ORDER BY created_at ASC"
        )
        return {"count": len(rows), "placements": rows}

    @app.post("/api/village/placements")
    def create_village_placement(req: PlaceStructureRequest) -> dict[str, Any]:
        if req.kind not in ALLOWED_PLACEMENT_KINDS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported structure kind '{req.kind}'. Allowed: {sorted(ALLOWED_PLACEMENT_KINDS)}",
            )
        pid = f"bld_{uuid.uuid4().hex[:10]}"
        ws.db.execute(
            """
            INSERT INTO village_placements (placement_id, kind, label, x, z, rot_y, assigned_role, blueprint_note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                pid,
                req.kind,
                req.label.strip(),
                round(float(req.x), 2),
                round(float(req.z), 2),
                round(float(req.rot_y), 3),
                req.assigned_role.strip(),
                req.blueprint_note.strip(),
            ),
        )
        ws.db.log_audit(
            actor_id="architect_elf",
            event_type="VILLAGE_STRUCTURE_BUILT",
            severity="INFO",
            details={"placement_id": pid, "kind": req.kind, "label": req.label, "x": req.x, "z": req.z},
        )
        row = ws.db.fetch_one(
            "SELECT placement_id, kind, label, x, z, rot_y, assigned_role, blueprint_note, created_at FROM village_placements WHERE placement_id = ?",
            (pid,),
        )
        return {"created": True, "placement": row}

    @app.delete("/api/village/placements/{placement_id}")
    def delete_village_placement(placement_id: str) -> dict[str, Any]:
        existing = ws.db.fetch_one(
            "SELECT placement_id FROM village_placements WHERE placement_id = ?",
            (placement_id,),
        )
        if not existing:
            raise HTTPException(status_code=404, detail=f"Placement '{placement_id}' not found")
        ws.db.execute("DELETE FROM village_placements WHERE placement_id = ?", (placement_id,))
        ws.db.log_audit(
            actor_id="architect_elf",
            event_type="VILLAGE_STRUCTURE_REMOVED",
            severity="INFO",
            details={"placement_id": placement_id},
        )
        return {"deleted": True, "placement_id": placement_id}

    @app.get("/api/identity/status")
    def identity_status() -> dict[str, Any]:
        return {
            "virtual_keys": ws.virtual_keys.list_keys(),
            "github_apps": GitHubAppAuthClient.discover_from_env(),
            "webhooks": ws.notifier.status(),
            "nango": ws.nango.status(),
            "agentmail": ws.agentmail.status(),
            "infisical": ws.infisical.status(),
        }

    @app.post("/api/identity/agentmail/webhook")
    def agentmail_inbound_webhook(payload: dict[str, Any]) -> dict[str, Any]:
        event = ws.agentmail.parse_inbound_webhook(payload)
        ws.db.log_audit(
            actor_id=event["inbox_id"] or "agentmail",
            event_type="AGENTMAIL_INBOUND_RECEIVED",
            severity="INFO",
            details=event,
        )
        return {"accepted": True, "event": event}

    @app.post("/api/identity/keys/mint")
    def mint_pod_key(req: MintPodKeyRequest) -> dict[str, Any]:
        return ws.virtual_keys.mint_key(
            pod_id=req.pod_id,
            tier=TierLevel(req.tier),
            rpm_limit=req.rpm_limit,
            daily_token_cap=req.daily_token_cap,
            issued_by="hitl",
        )

    @app.post("/api/identity/keys/{key_id}/revoke")
    def revoke_pod_key(key_id: str) -> dict[str, Any]:
        ok = ws.virtual_keys.revoke_key(key_id, reason="hitl_dashboard_revoke", revoked_by="hitl")
        if not ok:
            raise HTTPException(status_code=404, detail=f"Active key '{key_id}' not found")
        return {"revoked": True, "key_id": key_id}

    @app.post("/api/identity/keys/{key_id}/rotate")
    def rotate_pod_key(key_id: str) -> dict[str, Any]:
        try:
            return ws.virtual_keys.rotate_key(key_id, rotated_by="hitl")
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/identity/webhooks/test")
    def test_webhooks() -> dict[str, Any]:
        results = ws.notifier.notify(
            "TEST",
            "Santa Claws HITL Webhook Connectivity Check",
            {"node_id": ws.node_identity.node_id, "status": "ok"},
        )
        return {"dispatched": results}

    @app.get("/api/federation/status")
    def federation_status() -> dict[str, Any]:
        return {
            "node_id": ws.node_identity.node_id,
            "public_key_b64": ws.node_identity.public_key_b64,
            "rollup": ws.federation.compute_global_rollup(),
        }

    @app.post("/api/federation/sync")
    def federation_sync() -> dict[str, Any]:
        sync_res = ws.merkle_log.sync_from_db(ws.db)
        return {
            "sync": sync_res,
            "rollup": ws.federation.compute_global_rollup(),
        }

    @app.post("/api/federation/verify")
    def federation_verify(req: VerifyChainRequest) -> dict[str, Any]:
        report = verify_chain_events(req.events, expected_public_key_b64=req.expected_public_key_b64)
        return report.model_dump()

    @app.get("/api/harness/overview")
    def harness_overview() -> dict[str, Any]:
        return {
            "souls": [s.model_dump() for s in ws.souls.load_all().values()],
            "skills": ws.skills.list_skill_index(),
            "pi_worker": ws.pi_worker.status(),
        }

    @app.post("/api/harness/skills/crystallize")
    def crystallize_skill(req: CrystallizeSkillRequest) -> dict[str, Any]:
        try:
            doc = ws.skills.crystallize_win(
                name=req.name,
                description=req.description,
                lane=req.lane,
                procedure_steps=req.procedure_steps,
                verification=req.verification,
                author_elf_id=req.author_elf_id,
                author_tier=TierLevel(req.author_tier),
                min_tier=req.min_tier,
            )
            return doc.model_dump()
        except (SecretLeakError, PermissionError) as exc:
            raise HTTPException(status_code=403, detail=str(exc))

    @app.get("/api/harness/skills/{skill_name}")
    def load_skill(skill_name: str, consumer_elf_id: str | None = None) -> dict[str, Any]:
        try:
            doc = ws.skills.load_skill(skill_name, consumer_elf_id=consumer_elf_id)
            return doc.model_dump()
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc))

    @app.get("/api/router/status")
    def router_status() -> dict[str, Any]:
        return ws.free_router.get_status()

    @app.post("/api/bounties/scan")
    def scan_live_bounties(limit: int = 12) -> dict[str, Any]:
        try:
            raw = fetch_live_github_bounties(limit=limit)
            ranked = ws.bounties.rank_and_filter(raw)
            return {
                "scanned_count": len(raw),
                "qualified_count": len(ranked),
                "all_bounties": [b.model_dump() | {"ev_score": b.ev_score} for b in sorted(raw, key=lambda c: c.ev_score, reverse=True)],
                "qualified": [b.model_dump() | {"ev_score": b.ev_score} for b in ranked],
            }
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Live bounty scan failed: {exc}")

    @app.get("/api/sleigh-meter")
    def sleigh_meter() -> dict[str, Any]:
        bal = ws.ledger.get_balances()
        top_elves = ws.db.fetch_all(
            "SELECT name, tier, fitness_score, total_revenue_cents, total_attribution_cents FROM elves WHERE status = 'ACTIVE' ORDER BY fitness_score DESC LIMIT 5"
        )
        return {
            "giving_lockbox_cents": bal.giving_lockbox_cents,
            "total_disbursed_cents": bal.total_disbursed_cents,
            "total_net_raised_cents": bal.total_net_inflow_cents,
            "conservation_drift_cents": bal.conservation_drift_cents,
            "cycle_number": int(ws.db.get_state("cycle_number", "0")),
            "top_elves": top_elves,
        }

    @app.post("/api/elves")
    def spawn_elf(req: SpawnElfRequest) -> dict[str, Any]:
        elf_id = ws.santa.spawn_elf(
            name=req.name,
            tier=TierLevel(req.tier),
            lane=req.lane,
            strategy_hypothesis=req.strategy_hypothesis,
            system_prompt=req.system_prompt,
            parameters=req.parameters,
        )
        return {"elf_id": elf_id}

    @app.post("/api/evolution/cycle")
    def run_evolution_cycle() -> dict[str, Any]:
        if ws.db.is_halted():
            raise HTTPException(status_code=423, detail="Workshop is in emergency_halt")
        return ws.santa.run_evolution_cycle()

    @app.post("/api/vault/inflow")
    def record_inflow(req: InflowRequest) -> dict[str, Any]:
        try:
            res = ws.ledger.record_inflow(
                gross_cents=req.gross_cents,
                fee_cents=req.fee_cents,
                source=req.source,
                earmark=req.earmark,
                external_ref=req.external_ref,
            )
            return {"allocation": res, "balances": ws.ledger.get_balances().model_dump()}
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/vault/resources")
    def register_resource(req: RegisterResourceRequest) -> dict[str, Any]:
        res_id = ws.vault.register_resource(
            name=req.name,
            resource_type=req.resource_type,
            is_paid=req.is_paid,
            total_capacity=req.total_capacity,
            donor_or_creator_id=req.donor_or_creator_id,
            metadata=req.metadata,
        )
        return {"resource_id": res_id}

    @app.get("/api/approvals")
    def list_approvals(status: str | None = "PENDING") -> list[dict[str, Any]]:
        return ws.hitl.list_approvals(status)

    @app.post("/api/approvals/{approval_id}/decide")
    def decide_approval(approval_id: str, req: DecideApprovalRequest) -> dict[str, Any]:
        try:
            return ws.hitl.decide(approval_id, approve=req.approve, notes=req.notes, net_roi_delta=req.net_roi_delta)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.get("/api/autonomy")
    def get_autonomy() -> list[dict[str, Any]]:
        return ws.autonomy.readiness_scorecard()

    @app.post("/api/autonomy/promote")
    def promote_autonomy(req: AutonomyChangeRequest) -> dict[str, Any]:
        try:
            return ws.autonomy.promote_autonomy(TierLevel(req.tier), req.action_class, req.target_mode)
        except (LockboxAutonomyError, PermissionError) as exc:
            raise HTTPException(status_code=403, detail=str(exc))

    @app.post("/api/autonomy/rollback")
    def rollback_autonomy(req: AutonomyChangeRequest) -> dict[str, Any]:
        return ws.autonomy.trigger_violation_rollback(TierLevel(req.tier), req.action_class, reason=req.reason)

    @app.post("/api/kill-switch/halt")
    def emergency_halt(req: KillSwitchRequest) -> dict[str, Any]:
        return ws.hitl.trigger_emergency_halt(reason=req.reason)

    @app.post("/api/kill-switch/resume")
    def emergency_resume() -> dict[str, Any]:
        return ws.hitl.resume_operations()

    @app.post("/api/giveaway/vote")
    def vote_recipient(req: VoteRequest) -> dict[str, Any]:
        try:
            vote_id = ws.giveaway.cast_vote(req.recipient_id, req.voter_id, req.weight)
            return {"vote_id": vote_id}
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/giveaway/disburse")
    def disburse(req: DisburseRequest) -> dict[str, Any]:
        try:
            disb_id = ws.giveaway.execute_disbursement(req.recipient_id, req.amount_cents, req.receipt_ref, req.status)
            return {"disbursement_id": disb_id, "balances": ws.ledger.get_balances().model_dump()}
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/demo/seed")
    def seed_demo_workshop() -> dict[str, Any]:
        """Populates a realistic initial Workshop state for interactive HITL testing."""
        t0 = ws.santa.spawn_elf("Pip-Apprentice", TierLevel.APPRENTICE, "forager", "Scout zero-cost Cloudflare & Algora leads", "Forage free tiers.")
        t1 = ws.santa.spawn_elf("Tinsel-Tinkerer", TierLevel.TINKERER, "bounties", "Ship clean Python bounty fixes", "Write verified PRs.")
        t2 = ws.santa.spawn_elf("Holly-Crafter", TierLevel.MASTER_CRAFTER, "digital_products", "Ship holiday web micro-tools", "Build useful holiday tools.")

        # Tier 0 deposits a free-tier hosting resource into the Vault
        ws.forager.deposit_free_resource(
            t0,
            name="Cloudflare Pages Free Tier",
            resource_type=ResourceType.FREE_TIER_ACCOUNT,
            summary="Unlimited static holiday micro-tool hosting at $0/mo.",
            capacity=5,
        )
        # Tier 1 proposes a high-EV open-source bounty PR (pauses in HITL queue)
        ws.bounties.submit_pr_proposal(
            t1,
            BountyCandidate(
                issue_id="814",
                repo="acme/holiday-cli",
                title="Fix timezone offset bug in scheduler",
                payout_cents=25_000,
                difficulty_score=3.0,
                language="Python",
                url="https://github.com/acme/holiday-cli/issues/814",
                has_repro_tests=True,
            ),
            patch_summary="Normalize naive datetimes to UTC before cron evaluation; added 6 regression tests.",
            tests_passed=True,
        )
        # Tier 2 proposes a seasonal micro-product launch (pauses in HITL queue)
        ws.products.build_and_propose_launch(
            t2,
            product_name="Secret Santa & White Elephant Organizer",
            price_cents=500,
        )
        # Seed vetted Christmas Giveaway recipients
        ws.giveaway.register_recipient("Local Community Food Bank", "VERIFIED_CHARITY", "EIN-99-1234567", "Emergency holiday food boxes for families.")
        ws.giveaway.register_recipient("DonorsChoose Winter Classrooms", "CLASSROOM_PROJECT", "DC-2026-WINTER", "Warm coats & learning supplies for Title I classrooms.")
        ws.giveaway.register_recipient("GiveDirectly Holiday Relief", "VERIFIED_CHARITY", "EIN-27-1661997", "Direct cash transfers to families in extreme poverty.")
        return {"seeded": True}

    return app
