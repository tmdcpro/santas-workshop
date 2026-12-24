/* Santa Claws — Interactive 3rd-Person Micro-Voxel Street Vista Engine
   Powers the live 3D North Pole Steampunk Factory Avenue matching Concept #3 (pixel-textured
   micro-voxels, Hero Explorer Elf with glowing lantern, Mine Tunnel & curved railway, Copper
   Boiler Foundry, Overhead Gift Skybridge, Gabled Workshop, Gift-Cart Elves, Alpine Peaks & Aurora)
   while keeping 100% of Santa Claws' interactive systems wired:
   - Playable 3rd-Person WASD Explorer Elf (takes direct control of the Hero Lantern Elf!)
   - Orbit Diorama Cameras (Street Vista, Skybridge, Mine & Foundry, Craft Shop, Village Canyon, Aerial)
   - SimCity Build Mode (click snowy ground to construct & persist structures)
   - Illustrated Master Site Plan Scroll modal
   - Live AI Elf Roster & Inspector synced from /api/workshop/scene or workshop-snapshot.json
   - Option B2 .GLB / .VOX live hero slot importer
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { OrbitControls } from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/OutputPass.js";
import { buildSteampunkStreetVista } from "./street-vista.js?v=13";
import { buildPaintedSkyDome, buildSnowLightPools } from "./atmosphere-kit.js";
import { buildPlaceableStructure } from "./village-builders.js";
import { loadHeroAssetFromFile } from "./hero-asset-loader.js";
import { MasterSitePlanScroll } from "./site-plan-scroll.js";

const CAMERA_PRESETS = {
  village: { pos: [-1.35, 4.55, 27.0], target: [0.3, 5.2, -10.0] }, // Spacious 16:9 High-Res Micro-Voxel Hero Vista!
  all: { pos: [-0.2, 9.8, 17.5], target: [0.0, 6.8, -5.0] },        // Elevated Skybridge & Grand Halls
  mine: { pos: [-3.0, 4.0, 20.5], target: [-12.0, 2.2, 11.0] },     // Carved Basalt Mine & Copper Furnace
  sawmill: { pos: [2.2, 5.0, 20.5], target: [9.2, 4.2, 8.6] },      // Grand Front-Right Gabled Craft Workshop
  plaza: { pos: [0.5, 3.2, 5.5], target: [0.5, 3.0, -28.0] },       // Under Skybridge -> Spacious Village Canyon
  express: { pos: [-3.8, 3.0, 16.0], target: [-1.0, 1.6, -8.0] },   // Curved Minecart Rail Level
  foundry: { pos: [-2.4, 5.4, 14.5], target: [-8.2, 5.6, -1.5] },   // Boiler & Gears Close-Up
  hangar: { pos: [0.0, 22.0, 36.0], target: [0.0, 4.5, -2.0] },     // Aerial Street Overview
};

const LOCAL_BUILDS_KEY = "santa_claws_street_builds_v1";
const BUILD_CATALOG = {
  elf_cottage: { label: "Elf Pod Cottage", role: "Tier 2 · Product & Craft Pod", note: "Houses a new Elf craft team", footprint: [5.6, 5.0] },
  boiler_annex: { label: "Steampunk Boiler Annex", role: "Compute & LLM Router Annex", note: "Expands steam power & routing", footprint: [4.2, 4.2] },
  sawmill_cabin: { label: "Timber Sawmill Cabin", role: "Vault Skills & Timber", note: "Processes forest logs & skills", footprint: [5.0, 4.4] },
  mine_outpost: { label: "Coal & Crystal Minehead", role: "Tier 0 Forager Mine", note: "Extracts free-tier resources", footprint: [3.8, 3.8] },
  pine_grove: { label: "Snowy Alpine Pine Grove", role: "Forest Expansion", note: "Adds snow-dusted evergreens", footprint: [3.5, 3.5] },
  lamp_post: { label: "Festive Double Lantern", role: "Avenue Lighting", note: "Illuminates snowy avenues", footprint: [1.5, 1.5] },
};

const DEFAULT_AGENTS = [
  { id: "santa-director", name: "Santa Director", role: "Capital Allocator & Nice List Judge", tier: 3, floor: 3, room: "Grand Factory Skybridge HQ", thought: "Guarding 70% Christmas Lockbox & Nice/Naughty Scroll", status: "ORCHESTRATING", revenue_cents: 0, fitness_score: 100 },
  { id: "elf-holly", name: "Holly-Crafter", role: "Tier 2 · Master Crafter (Products)", tier: 2, floor: 2, room: "Front-Right Elves' Craft & Toy Workshop", thought: "Polishing Secret Santa Studio & packing conveyor gifts", status: "BUILDING", revenue_cents: 0, fitness_score: 18.4 },
  { id: "elf-tinsel", name: "Tinsel-Tinkerer", role: "Tier 1 · Bounty Engineer", tier: 1, floor: 1, room: "Right Factory & Bounty Guildhall", thought: "Scanning 0-PR Algora bounties & running sandbox evals", status: "BUILDING", revenue_cents: 0, fitness_score: 11.2 },
  { id: "elf-pip", name: "Pip-Apprentice", role: "Tier 0 · Free-Resource Scout", tier: 0, floor: 1, room: "West Cliffside Coal & Resource Mine", thought: "Foraging $0 free-tier APIs & hauling ore carts", status: "SCOUTING", revenue_cents: 0, fitness_score: 8.5 },
];

function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildArcticTwilightSky() {
  const cvs = document.createElement("canvas");
  cvs.width = 64;
  cvs.height = 512;
  const ctx = cvs.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#12233d");
  g.addColorStop(0.28, "#1e3a5f");
  g.addColorStop(0.46, "#315780");
  g.addColorStop(0.56, "#4d7499");
  g.addColorStop(0.72, "#2a4768");
  g.addColorStop(1.0, "#182c46");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(165, 28, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
}

function buildLuminousFullMoon() {
  const grp = new THREE.Group();
  const mCvs = document.createElement("canvas");
  mCvs.width = 128;
  mCvs.height = 128;
  const mCtx = mCvs.getContext("2d");
  const mg = mCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  mg.addColorStop(0, "#ffffff");
  mg.addColorStop(0.78, "#edf4fb");
  mg.addColorStop(0.95, "#cfe0f2");
  mg.addColorStop(1, "rgba(207,224,242,0)");
  mCtx.fillStyle = mg;
  mCtx.beginPath();
  mCtx.arc(64, 64, 60, 0, Math.PI * 2);
  mCtx.fill();
  mCtx.fillStyle = "rgba(155, 178, 205, 0.28)";
  for (const [cx, cy, cr] of [[48, 52, 14], [74, 42, 10], [68, 76, 12], [44, 78, 8], [84, 64, 9]]) {
    mCtx.beginPath();
    mCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    mCtx.fill();
  }
  const mTex = new THREE.CanvasTexture(mCvs);
  mTex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: mTex, transparent: true, fog: false, depthWrite: false, toneMapped: false })
  );
  const hCvs = document.createElement("canvas");
  hCvs.width = 128;
  hCvs.height = 128;
  const hCtx = hCvs.getContext("2d");
  const hg = hCtx.createRadialGradient(64, 64, 10, 64, 64, 64);
  hg.addColorStop(0, "rgba(232, 245, 255, 0.55)");
  hg.addColorStop(0.45, "rgba(180, 215, 248, 0.22)");
  hg.addColorStop(1, "rgba(180, 215, 248, 0)");
  hCtx.fillStyle = hg;
  hCtx.fillRect(0, 0, 128, 128);
  const hTex = new THREE.CanvasTexture(hCvs);
  hTex.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(15.5, 15.5),
    new THREE.MeshBasicMaterial({ map: hTex, transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
  );
  halo.position.z = -0.1;
  grp.add(halo, disc);
  return grp;
}

function buildFeatheredAuroraCurtain() {
  const cvs = document.createElement("canvas");
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");
  const waves = [
    { yBase: 148, amp: 34, freq: 1.4, botCol: "rgba(68, 245, 172, 0.65)", topCol: "rgba(92, 165, 255, 0.14)", hUp: 92, hDn: 22 },
    { yBase: 118, amp: 26, freq: 1.9, botCol: "rgba(110, 250, 204, 0.42)", topCol: "rgba(176, 120, 255, 0.28)", hUp: 78, hDn: 18 },
    { yBase: 95, amp: 22, freq: 1.2, botCol: "rgba(162, 114, 255, 0.36)", topCol: "rgba(128, 86, 232, 0.04)", hUp: 62, hDn: 20 },
  ];
  for (const w of waves) {
    for (let x = 32; x < 480; x += 2) {
      const u = (x - 32) / 448;
      const edgeFade = Math.pow(Math.sin(u * Math.PI), 1.4);
      const shimmer = 0.68 + 0.32 * Math.sin(x * 0.24 + w.yBase);
      const cy = w.yBase + Math.sin(u * Math.PI * 2 * w.freq + 0.65) * w.amp;
      const g = ctx.createLinearGradient(x, cy - w.hUp, x, cy + w.hDn);
      g.addColorStop(0.0, "rgba(0,0,0,0)");
      g.addColorStop(0.35, w.topCol);
      g.addColorStop(0.78, w.botCol);
      g.addColorStop(1.0, "rgba(0,0,0,0)");
      ctx.globalAlpha = edgeFade * shimmer;
      ctx.fillStyle = g;
      ctx.fillRect(x, cy - w.hUp, 3, w.hUp + w.hDn);
    }
  }
  ctx.globalAlpha = 1.0;
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(98, 38),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  mesh.position.set(5.5, 33.5, -62);
  return mesh;
}

export async function initWorkshop3D() {
  const canvas = document.getElementById("workshopCanvas");
  const detailEl = document.getElementById("agentInspectorDetail");
  const rosterEl = document.getElementById("workshopRoster");
  const buildingsEl = document.getElementById("villageBuildingsList");
  const overlayEl = document.getElementById("viewportOverlayHint");
  const interactEl = document.getElementById("interactPrompt");
  const dpadEl = document.getElementById("thirdPersonDpad");
  const toggleBtn = document.getElementById("toggleThirdPersonBtn");
  const statsEl = document.getElementById("voxelStatsBadge");
  if (!canvas) return;
  if (overlayEl) {
    overlayEl.textContent = "Drag to orbit · Scroll to zoom · Click buildings · 3rd-Person WASD";
  }

  // 1. Fetch live scene data (graceful fallback to static snapshot on GitHub Pages)
  let sceneData = { agents: DEFAULT_AGENTS, giving_lockbox_cents: 0, nice_count: 0, naughty_count: 0, placements: [] };
  try {
    const liveRes = await fetch("/api/workshop/scene");
    if (liveRes.ok) sceneData = await liveRes.json();
    else throw new Error("static");
  } catch (_) {
    try {
      const snapRes = await fetch("./workshop-snapshot.json", { cache: "no-store" });
      if (snapRes.ok) sceneData = await snapRes.json();
    } catch (_) {}
  }
  const agents = sceneData.agents && sceneData.agents.length ? sceneData.agents : DEFAULT_AGENTS;

  // 2. Renderer, Twilight Atmospheric Sky Dome & Selective HDR Bloom
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  let isSoftwareRenderer = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      const rStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "").toLowerCase();
      isSoftwareRenderer = rStr.includes("swiftshader") || rStr.includes("llvmpipe") || rStr.includes("software");
    }
  } catch (_) {}

  renderer.setPixelRatio(isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = !isSoftwareRenderer;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x213d60);
  scene.fog = new THREE.FogExp2(0x294a70, 0.0058);

  const camera = new THREE.PerspectiveCamera(50, (canvas.clientWidth || 1120) / (canvas.clientHeight || 630), 0.1, 280);
  camera.position.set(...CAMERA_PRESETS.village.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(...CAMERA_PRESETS.village.target);
  controls.minDistance = 3.0;
  controls.maxDistance = 78.0;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  // Lazy HDR UnrealBloomPass
  let bloomEnabled = !isSoftwareRenderer;
  let composer = null;
  let bloomPass = null;
  function ensureComposer() {
    if (composer) return true;
    try {
      const w = Math.max(320, canvas.clientWidth || 1120);
      const h = Math.max(360, canvas.clientHeight || 630);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.floor(w / 2), Math.floor(h / 2)), 0.42, 0.55, 0.90);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      composer.setSize(w, h);
      return true;
    } catch (_) {
      bloomEnabled = false;
      return false;
    }
  }
  if (bloomEnabled) ensureComposer();

  const initBloomBtn = document.getElementById("toggleBloomBtn");
  if (initBloomBtn) {
    initBloomBtn.textContent = bloomEnabled ? "Bloom: On" : "Bloom: Off";
    initBloomBtn.addEventListener("click", () => {
      if (!bloomEnabled && !ensureComposer()) return;
      bloomEnabled = !bloomEnabled;
      initBloomBtn.textContent = bloomEnabled ? "Bloom: On" : "Bloom: Off";
    });
  }

  // 3. Cinema Twilight Arctic Moonlight + Warm Ground Bounce + Luminous Twilight Sky Dome + Full Moon + Aurora!
  scene.add(new THREE.HemisphereLight(0xb2dafc, 0x734e30, 1.12));

  const moonDir = new THREE.DirectionalLight(0xdcedff, 1.48);
  moonDir.position.set(-22, 36, 26);
  moonDir.castShadow = !isSoftwareRenderer;
  moonDir.shadow.mapSize.set(1024, 1024);
  moonDir.shadow.camera.left = -32;
  moonDir.shadow.camera.right = 32;
  moonDir.shadow.camera.top = 32;
  moonDir.shadow.camera.bottom = -28;
  moonDir.shadow.bias = -0.0005;
  scene.add(moonDir);

  const streetFill = new THREE.DirectionalLight(0xffbd6b, 0.48);
  streetFill.position.set(14, 10, 18);
  scene.add(streetFill);

  scene.add(buildArcticTwilightSky());

  // Feathered Vertical-Curtain Emerald & Violet Aurora Borealis sweeping gracefully over the center peaks!
  scene.add(buildFeatheredAuroraCurtain());

  // Luminous Cratered Full Moon + Soft Halo floating cleanly between Left Peak & Left Brick Chimney!
  const fullMoon = buildLuminousFullMoon();
  fullMoon.position.set(-9.2, 35.0, -64);
  scene.add(fullMoon);

  // Crisp Arctic Starfield
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 68 + Math.random() * 44;
    starPos[i * 3] = Math.cos(theta) * rad;
    starPos[i * 3 + 1] = 20 + Math.random() * 48;
    starPos[i * 3 + 2] = Math.sin(theta) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeef6ff, size: 0.32, fog: false })));

  // 4. MOUNT THE HIGH-RESOLUTION FINE MICRO-VOXEL STEAMPUNK STREET VISTA!
  const vista = buildSteampunkStreetVista();
  scene.add(vista.group);

  // Warm Golden Snow Light-Spill Pools under the Hero Lantern, Furnace, Mine Portal, Front-Right Porch & Canyon!
  scene.add(
    buildSnowLightPools([
      { x: -2.35, y: 0.90, z: 15.6, radius: 3.8, color: 0xffc04d, opacity: 0.72 }, // Hero Explorer Lantern golden pool!
      { x: -8.2, y: 0.06, z: 4.6, radius: 5.8, color: 0xff842b, opacity: 0.62 },   // Roaring Left Copper Furnace spill!
      { x: -12.1, y: 0.06, z: 11.8, radius: 4.5, color: 0xffb246, opacity: 0.56 }, // Left Mine Tunnel warm lantern spill!
      { x: 7.8, y: 0.06, z: 13.8, radius: 6.0, color: 0xffbd52, opacity: 0.56 },   // Front-Right Workshop Porch golden glow!
      { x: 5.0, y: 0.06, z: 8.2, radius: 5.0, color: 0xffba4e, opacity: 0.42 },    // Front-Right street windows spill!
      { x: 0.0, y: 0.06, z: -5.5, radius: 6.5, color: 0xffb852, opacity: 0.36 },   // Under Gift Skybridge glow!
      { x: 0.0, y: 0.06, z: -20.0, radius: 10.0, color: 0xffb858, opacity: 0.44 }, // Distant spacious village avenue glow!
    ])
  );

  // Rising Translucent Multi-Puff Micro-Voxel Chimney & Copper Pipe Steam Plumes!
  const smokePuffs = [];
  const smokeGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  vista.chimneyOrigins.forEach((orig, cIdx) => {
    for (let i = 0; i < 12; i++) {
      const puff = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({ color: 0xe2ecf7, transparent: true, opacity: 0.44 })
      );
      puff.userData = {
        origin: orig,
        phase: i / 12 + cIdx * 0.19,
        jitterX: ((i * 17) % 5 - 2) * 0.14,
        jitterZ: ((i * 29) % 5 - 2) * 0.12,
      };
      scene.add(puff);
      smokePuffs.push(puff);
    }
  });

  // Gentle Falling Micro-Voxel Snowflakes
  const snowCount = 260;
  const snowInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.08, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xf4f9ff }),
    snowCount
  );
  const snowData = [];
  for (let i = 0; i < snowCount; i++) {
    snowData.push({
      x: (Math.random() - 0.5) * 34,
      y: Math.random() * 16 + 0.4,
      z: (Math.random() - 0.5) * 44 - 4,
      spd: 0.018 + Math.random() * 0.022,
      drift: Math.random() * Math.PI * 2,
    });
  }
  scene.add(snowInst);

  if (statsEl) {
    statsEl.textContent = "Micro-Voxel Pixel Street Vista · Interactive 3rd-Person RPG";
  }

  // 5. INSPECTOR, ROSTER & INTERACTIVE STATIONS
  const interactiveStations = vista.interactiveObjects.map((o) => o.station);
  const clickableRoots = vista.interactiveObjects.map((o) => {
    o.root.userData.station = o.station;
    return o.root;
  });
  const villageColliders = [...vista.colliders];

  let camLerpTargetPos = null;
  let camLerpTargetLook = null;

  function flyToPreset(key) {
    const p = CAMERA_PRESETS[key] || CAMERA_PRESETS.village;
    camLerpTargetPos = new THREE.Vector3(...p.pos);
    camLerpTargetLook = new THREE.Vector3(...p.target);
    document.querySelectorAll(".floor-btn").forEach((btn) => {
      const active = btn.dataset.floor === key;
      btn.classList.toggle("btn-primary", active);
      btn.classList.toggle("btn-ghost", !active);
    });
  }

  function selectAgent(ag) {
    if (!detailEl) return;
    detailEl.innerHTML = `
      <div class="selected-agent-card">
        <div class="agent-badge-row">
          <span class="pill">Tier ${escHtml(ag.tier)}</span>
          <span class="pill pill-green">${escHtml(ag.status || "ACTIVE")}</span>
        </div>
        <h3 style="margin:6px 0 4px">${escHtml(ag.name)}</h3>
        <div class="muted" style="font-size:0.84rem;margin-bottom:8px">${escHtml(ag.role)} · ${escHtml(ag.room || "")}</div>
        <div style="font-size:0.86rem;line-height:1.45;margin-bottom:8px">${escHtml(ag.thought || ag.strategy || "")}</div>
        <div class="muted" style="font-size:0.8rem">Revenue: $${((ag.revenue_cents || 0) / 100).toFixed(2)} · Fitness: ${Number(ag.fitness_score || 0).toFixed(1)}</div>
      </div>
    `;
  }

  function selectStation(st, fly = false) {
    if (!detailEl || !st) return;
    const actionBtn =
      st.action_type === "link"
        ? `<a class="btn btn-primary btn-sm" href="${escHtml(st.action_url)}">${escHtml(st.action_label)}</a>`
        : st.action_type === "demolish"
          ? `<button type="button" id="demolishStationBtn" class="btn btn-ghost btn-sm">${escHtml(st.action_label)}</button>`
          : `<button type="button" id="stationActionBtn" class="btn btn-primary btn-sm">${escHtml(st.action_label || "Inspect")}</button>`;
    detailEl.innerHTML = `
      <div class="selected-agent-card">
        <div class="agent-badge-row"><span class="pill pill-green">${escHtml(st.status || "ACTIVE")}</span></div>
        <h3 style="margin:6px 0 4px">${escHtml(st.name)}</h3>
        <div class="muted" style="font-size:0.84rem;margin-bottom:8px">${escHtml(st.tier_owner || "")}</div>
        <div style="font-size:0.86rem;line-height:1.45;margin-bottom:10px">${escHtml(st.summary || "")}</div>
        ${actionBtn}
      </div>
    `;
    const act = document.getElementById("stationActionBtn");
    if (act) {
      act.addEventListener("click", () => {
        if (st.action_type === "siteplan") sitePlanScroll.open();
        else if (st.action_type === "scroll") document.getElementById("nice-naughty-scroll")?.scrollIntoView({ behavior: "smooth" });
        else if (st.action_type === "agent") selectAgent(agents.find((a) => a.lane === st.target_lane) || agents[0]);
      });
    }
    const demo = document.getElementById("demolishStationBtn");
    if (demo && st.placement_id) demo.addEventListener("click", () => demolishCustomPlacement(st.placement_id));
    if (fly && st.worldPos) {
      camLerpTargetLook = st.worldPos.clone().add(new THREE.Vector3(0, 2.2, 0));
      camLerpTargetPos = st.worldPos.clone().add(new THREE.Vector3(st.worldPos.x < 0 ? 5.5 : -5.5, 4.2, 7.5));
    }
  }

  if (rosterEl) {
    rosterEl.innerHTML = agents
      .map(
        (ag) => `
      <li class="agent-chip" data-id="${escHtml(ag.id)}">
        <strong>${escHtml(ag.name)}</strong>
        <span>Tier ${escHtml(ag.tier)} · ${escHtml(ag.thought || ag.status)}</span>
      </li>`
      )
      .join("");
    rosterEl.querySelectorAll(".agent-chip").forEach((li) => {
      li.addEventListener("click", () => {
        const found = agents.find((a) => a.id === li.dataset.id);
        if (found) selectAgent(found);
      });
    });
  }
  selectAgent(agents[0]);

  function renderBuildingsList() {
    if (!buildingsEl) return;
    buildingsEl.innerHTML = interactiveStations
      .map(
        (st) => `
      <li class="agent-chip" data-id="${escHtml(st.id)}">
        <strong>${escHtml(st.name)}</strong>
        <span>${escHtml(st.status || "ACTIVE")} · ${escHtml(st.tier_owner || "")}</span>
      </li>`
      )
      .join("");
    buildingsEl.querySelectorAll(".agent-chip").forEach((li) => {
      li.addEventListener("click", () => {
        const found = interactiveStations.find((s) => s.id === li.dataset.id);
        if (found) selectStation(found, true);
      });
    });
  }
  renderBuildingsList();

  document.querySelectorAll(".floor-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setCameraMode("diorama");
      flyToPreset(btn.dataset.floor);
    });
  });

  // 6. OPTION B2 LIVE .GLB / .VOX HERO SLOT SWAPPER
  const heroSlotSelect = document.getElementById("heroModelSlotSelect");
  const heroFileInput = document.getElementById("heroModelFileInput");
  const heroImportStatus = document.getElementById("heroImportStatus");
  if (heroFileInput) {
    heroFileInput.addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const slotId = (heroSlotSelect && heroSlotSelect.value) || "holiday-craft-shop";
      const target = vista.heroSlotTargets[slotId] || vista.heroSlotTargets["holiday-craft-shop"];
      if (heroImportStatus) heroImportStatus.textContent = `Loading ${file.name}…`;
      try {
        const hero = await loadHeroAssetFromFile(file, slotId === "steampunk-foundry" ? 9.5 : 7.0);
        if (target) {
          target.clear();
          target.add(hero);
          if (heroImportStatus) heroImportStatus.textContent = `Mounted ${file.name} onto ${slotId}!`;
        }
      } catch (err) {
        if (heroImportStatus) heroImportStatus.textContent = `Could not load ${file.name}: ${err.message || err}`;
      }
      heroFileInput.value = "";
    });
  }

  // 7. SIMCITY BUILD MODE (PERSISTED TO /api/village/placements + localStorage)
  const buildBtn = document.getElementById("toggleBuildModeBtn");
  const buildPaletteBar = document.getElementById("buildPaletteBar");
  const buildRotateBtn = document.getElementById("buildRotateBtn");
  const buildUndoBtn = document.getElementById("buildUndoBtn");
  const buildLabelInput = document.getElementById("buildLabelInput");
  const customPlacements = [];
  let buildMode = false;
  let selectedBuildKind = "elf_cottage";
  let buildRotY = 0;

  const ghostMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 3.6, 4.2),
    new THREE.MeshBasicMaterial({ color: 0x38d39f, transparent: true, opacity: 0.42 })
  );
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  function saveLocalPlacements() {
    try {
      localStorage.setItem(
        LOCAL_BUILDS_KEY,
        JSON.stringify(customPlacements.map(({ placement_id, kind, label, x, z, rot_y }) => ({ placement_id, kind, label, x, z, rot_y })))
      );
    } catch (_) {}
  }

  function mountCustomPlacement(rec) {
    const built = buildPlaceableStructure(rec.kind);
    built.group.position.set(rec.x, 0.04, rec.z);
    built.group.rotation.y = rec.rot_y || 0;
    built.group.scale.setScalar(0.85);
    const spec = BUILD_CATALOG[rec.kind] || BUILD_CATALOG.elf_cottage;
    const station = {
      id: rec.placement_id,
      placement_id: rec.placement_id,
      name: rec.label,
      kind: rec.kind,
      status: "BUILT BY ARCHITECT",
      tier_owner: spec.role,
      summary: spec.note,
      action_label: "Demolish Structure",
      action_type: "demolish",
      worldPos: new THREE.Vector3(rec.x, 0.04, rec.z),
    };
    built.group.userData.station = station;
    scene.add(built.group);
    clickableRoots.push(built.group);
    interactiveStations.push(station);
    customPlacements.push({ ...rec, mesh: built.group, station });
    renderBuildingsList();
  }

  async function demolishCustomPlacement(pid) {
    const idx = customPlacements.findIndex((p) => p.placement_id === pid);
    if (idx < 0) return;
    const item = customPlacements[idx];
    scene.remove(item.mesh);
    customPlacements.splice(idx, 1);
    const sIdx = interactiveStations.indexOf(item.station);
    if (sIdx >= 0) interactiveStations.splice(sIdx, 1);
    saveLocalPlacements();
    renderBuildingsList();
    try {
      await fetch(`/api/village/placements/${encodeURIComponent(pid)}`, { method: "DELETE" });
    } catch (_) {}
  }

  function setBuildMode(next) {
    buildMode = Boolean(next);
    if (buildMode) setCameraMode("diorama");
    ghostMesh.visible = false;
    if (buildBtn) {
      buildBtn.textContent = buildMode ? "Exit Build Mode" : "Build Mode";
      buildBtn.className = `btn btn-sm ${buildMode ? "btn-accent" : "btn-ghost"}`;
    }
    if (buildPaletteBar) buildPaletteBar.classList.toggle("hidden", !buildMode);
  }
  if (buildBtn) buildBtn.addEventListener("click", () => setBuildMode(!buildMode));
  if (buildRotateBtn) buildRotateBtn.addEventListener("click", () => (buildRotY = (buildRotY + Math.PI / 4) % (Math.PI * 2)));
  if (buildUndoBtn) {
    buildUndoBtn.addEventListener("click", () => {
      const last = customPlacements[customPlacements.length - 1];
      if (last) demolishCustomPlacement(last.placement_id);
    });
  }
  document.querySelectorAll(".build-kind-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedBuildKind = btn.dataset.buildKind;
      document.querySelectorAll(".build-kind-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  // 8. MASTER SITE PLAN SCROLL MODAL
  const sitePlanScroll = new MasterSitePlanScroll({
    onNavigateZone: (zone) => {
      setCameraMode("diorama");
      if (typeof zone === "string") flyToPreset(CAMERA_PRESETS[zone] ? zone : "village");
    },
    onCommissionBuild: () => setBuildMode(true),
    getState: () => ({
      agents,
      placements: customPlacements,
      lockboxCents: sceneData.giving_lockbox_cents || 0,
      niceCount: sceneData.nice_count || 0,
    }),
  });

  // 9. PLAYABLE 3RD-PERSON WASD EXPLORER ELF (TAKES DIRECT CONTROL OF THE HERO LANTERN ELF!)
  const playerState = {
    mode: "diorama",
    pos: vista.heroElf.position.clone(),
    yaw: vista.heroElf.rotation.y,
    keys: {},
  };

  function setCameraMode(mode) {
    playerState.mode = mode;
    const isTP = mode === "thirdperson";
    controls.enabled = !isTP;
    if (dpadEl) dpadEl.classList.toggle("hidden", !isTP);
    if (toggleBtn) toggleBtn.textContent = isTP ? "Return to Street Vista" : "Walk as 3rd-Person Elf";
    if (overlayEl) {
      overlayEl.textContent = isTP
        ? "3rd-Person Elf Mode · W/A/S/D or Arrows to walk down the cobblestone avenue · Q/E to turn · Esc to exit"
        : "Drag to orbit · Scroll to zoom · Click buildings · 3rd-Person WASD";
    }
  }
  if (toggleBtn) toggleBtn.addEventListener("click", () => setCameraMode(playerState.mode === "thirdperson" ? "diorama" : "thirdperson"));

  const isTyping = () => ["INPUT", "TEXTAREA", "SELECT"].includes((document.activeElement?.tagName || "").toUpperCase());
  window.addEventListener("keydown", (e) => {
    if (isTyping()) return;
    const k = e.key.toLowerCase();
    playerState.keys[k] = true;
    if (k === "escape" && playerState.mode === "thirdperson") setCameraMode("diorama");
  });
  window.addEventListener("keyup", (e) => {
    playerState.keys[e.key.toLowerCase()] = false;
  });
  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    const k = btn.dataset.moveKey;
    const down = () => (playerState.keys[k] = true);
    const up = () => (playerState.keys[k] = false);
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
  });

  // Pointer click raycasting for stations & Build Mode placement
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPt = new THREE.Vector3();

  canvas.addEventListener("pointermove", (ev) => {
    if (!buildMode) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
      ghostMesh.visible = true;
      ghostMesh.position.set(Math.round(hitPt.x), 1.8, Math.round(hitPt.z));
      ghostMesh.rotation.y = buildRotY;
    }
  });

  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (buildMode && raycaster.ray.intersectPlane(groundPlane, hitPt)) {
      const spec = BUILD_CATALOG[selectedBuildKind] || BUILD_CATALOG.elf_cottage;
      const label = (buildLabelInput && buildLabelInput.value.trim()) || `${spec.label} #${customPlacements.length + 1}`;
      mountCustomPlacement({
        placement_id: "loc_" + Date.now().toString(36),
        kind: selectedBuildKind,
        label,
        x: Math.round(hitPt.x),
        z: Math.round(hitPt.z),
        rot_y: buildRotY,
      });
      saveLocalPlacements();
      if (buildLabelInput) buildLabelInput.value = "";
      return;
    }
    const hits = raycaster.intersectObjects(clickableRoots, true);
    if (hits.length) {
      let cur = hits[0].object;
      while (cur && !cur.userData?.station) cur = cur.parent;
      if (cur && cur.userData.station) selectStation(cur.userData.station, false);
    }
  });

  // Resize handling
  function handleResize() {
    const parent = canvas.parentElement;
    const w = Math.max(320, parent.clientWidth);
    const h = Math.max(360, parent.clientHeight);
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  handleResize();
  window.addEventListener("resize", handleResize);
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    new ResizeObserver(handleResize).observe(canvas.parentElement);
  }

  // 10. MAIN 60 FPS ANIMATION LOOP (polite compositor yield on headless software WebGL; uncapped 60+ FPS on desktop GPUs!)
  const clock = new THREE.Clock();
  const sDummy = new THREE.Object3D();

  function animate() {
    const t0 = performance.now();
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    // Flickering Warm Furnace & Hero Lantern Glow!
    vista.furnaceLight.intensity = 4.9 + Math.sin(t * 10.5) * 0.55 + Math.cos(t * 16.3) * 0.3;
    const rig = vista.heroElf.userData.rig;
    if (rig && rig.lanternLight) {
      rig.lanternLight.intensity = 4.0 + Math.sin(t * 7.2) * 0.35;
    }

    // Spinning Meshed Steampunk Brass Cogwheels!
    vista.spinningGears.forEach((g) => {
      if (g.axis === "z") g.mesh.rotation.z = t * g.speed;
      else g.mesh.rotation.x = t * g.speed;
    });

    // Moving Colorful Christmas Presents gliding smoothly across the Overhead Gift Skybridge!
    vista.animatedConveyorGifts.forEach((cg) => {
      const u = (cg.baseT + t * 0.055) % 1;
      cg.mesh.position.x = -4.6 + u * 9.2;
    });

    // Bustling Micro-Voxel Elves pushing wooden gift carts along the cobblestone avenue!
    vista.animatedElves.forEach((item) => {
      const cyc = (t * item.speed + item.phase) % 2;
      const forward = cyc <= 1;
      const frac = forward ? cyc : 2 - cyc;
      item.mesh.position.lerpVectors(item.a, item.b, frac);
      item.mesh.position.y = 0.04 + Math.abs(Math.sin(t * 8 + item.phase)) * 0.03;
      const tgt = forward ? item.b : item.a;
      item.mesh.lookAt(tgt.x, item.mesh.position.y, tgt.z);
    });

    // Rising Multi-Puff Micro-Voxel Chimney & Copper Boiler Steam Plumes!
    smokePuffs.forEach((p) => {
      const prog = ((t + 2.4) * 0.22 + p.userData.phase) % 1;
      p.position.set(
        p.userData.origin.x + (p.userData.jitterX || 0) * (0.5 + prog) + Math.sin(t * 0.9 + p.userData.phase * 6) * 0.35 * prog + prog * 1.35,
        p.userData.origin.y + prog * 5.2,
        p.userData.origin.z + (p.userData.jitterZ || 0) * (0.5 + prog) + Math.cos(t * 0.7 + p.userData.phase * 5) * 0.25 * prog
      );
      p.scale.setScalar(0.65 + prog * 2.4);
      p.material.opacity = Math.sin(prog * Math.PI) * 0.64;
    });

    // Falling Micro-Voxel Snowflakes
    for (let i = 0; i < snowCount; i++) {
      const s = snowData[i];
      s.y -= s.spd;
      if (s.y < 0.1) s.y = 19.5;
      sDummy.position.set(s.x + Math.sin(t * 0.8 + s.drift) * 0.35, s.y, s.z + Math.cos(t * 0.6 + s.drift) * 0.35);
      sDummy.rotation.set(t + s.drift, t * 0.6, 0);
      sDummy.updateMatrix();
      snowInst.setMatrixAt(i, sDummy.matrix);
    }
    snowInst.instanceMatrix.needsUpdate = true;

    // 3rd-Person WASD Explorer Elf movement OR Smooth Orbit Camera Glide!
    if (playerState.mode === "thirdperson") {
      const k = playerState.keys;
      const fwd = (k["w"] || k["arrowup"] ? 1 : 0) - (k["s"] || k["arrowdown"] ? 1 : 0);
      const strafe = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0);
      const turn = (k["q"] ? 1 : 0) - (k["e"] ? 1 : 0);
      playerState.yaw += turn * dt * 2.2;
      if (fwd !== 0 || strafe !== 0) {
        const speed = 4.6 * dt;
        const dx = (Math.sin(playerState.yaw) * fwd - Math.cos(playerState.yaw) * strafe) * speed;
        const dz = (Math.cos(playerState.yaw) * fwd + Math.sin(playerState.yaw) * strafe) * speed;
        const nx = Math.max(-14, Math.min(14, playerState.pos.x + dx));
        const nz = Math.max(-42, Math.min(18.5, playerState.pos.z + dz));
        const blocked = villageColliders.some((c) => nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ);
        if (!blocked) {
          playerState.pos.x = nx;
          playerState.pos.z = nz;
          playerState.pos.y = nx < -1.0 && nz > 13.0 ? 0.88 : 0.04;
        }
        if (rig) {
          const sw = Math.sin(t * 11) * 0.5;
          rig.leftLeg.rotation.x = sw;
          rig.rightLeg.rotation.x = -sw;
        }
      } else if (rig) {
        rig.leftLeg.rotation.x *= 0.85;
        rig.rightLeg.rotation.x *= 0.85;
      }
      vista.heroElf.position.copy(playerState.pos);
      vista.heroElf.rotation.y = playerState.yaw;

      const camBack = new THREE.Vector3(-Math.sin(playerState.yaw) * 4.4, 2.75, -Math.cos(playerState.yaw) * 4.4);
      camera.position.lerp(playerState.pos.clone().add(camBack), 0.14);
      camera.lookAt(playerState.pos.x + Math.sin(playerState.yaw) * 6, playerState.pos.y + 1.85, playerState.pos.z + Math.cos(playerState.yaw) * 6);
    } else {
      if (camLerpTargetPos && camLerpTargetLook) {
        camera.position.lerp(camLerpTargetPos, 0.1);
        controls.target.lerp(camLerpTargetLook, 0.1);
        if (camera.position.distanceTo(camLerpTargetPos) < 0.08) {
          camLerpTargetPos = null;
          camLerpTargetLook = null;
        }
      }
      controls.update();
    }

    if (bloomEnabled && composer) composer.render();
    else renderer.render(scene, camera);

    const renderMs = performance.now() - t0;
    window.__VISTA_STATS__ = {
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
      renderMs: Math.round(renderMs),
      isSoftwareRenderer,
      frames: (window.__VISTA_STATS__?.frames || 0) + 1,
    };

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("still") === "1" && window.__VISTA_STATS__.frames >= 3) {
      return;
    }

    if (isSoftwareRenderer) {
      setTimeout(() => requestAnimationFrame(animate), Math.max(220, renderMs * 2.5));
    } else {
      requestAnimationFrame(animate);
    }
  }
  animate();
}
