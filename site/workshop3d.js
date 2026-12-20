/* Santa's 3D Animated Multi-Floor Workshop (Procedural Three.js — Zero External GLBs)
   Models our 4-Tier Hierarchy across 3 Factory Floors:
   - Floor 3: Santa's Observatory & Golden Christmas Giving Lockbox
   - Floor 2: Master Crafters Studio & Animated Gift Conveyor Belt
   - Floor 1: Tier 0 Apprentices & Tier 1 Bounty Engineering Foundry
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { OrbitControls } from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";

const FLOOR_HEIGHT = 4.2;
const FLOOR_W = 14;
const FLOOR_D = 9;

const CAMERA_PRESETS = {
  all: { pos: [15.5, 11.5, 16.5], target: [0, 5.2, 0] },
  3: { pos: [9.5, 12.2, 10.5], target: [0, 9.6, 0] },
  2: { pos: [10.5, 8.0, 11.2], target: [0, 5.4, 0] },
  1: { pos: [10.5, 3.8, 11.2], target: [0, 1.2, 0] },
};

const DEFAULT_AGENTS = [
  {
    id: "santa-director",
    name: "Santa Director",
    role: "Capital Allocator & Nice List Judge",
    tier: 3,
    floor: 3,
    room: "Santa's Observatory Deck (Floor 3)",
    lane: "governance",
    strategy: "Allocates compute & funds across tiers; guards immutable 70% Christmas Lockbox.",
    status: "ORCHESTRATING",
    revenue_cents: 0,
    fitness_score: 100,
  },
  {
    id: "elf-holly",
    name: "Holly-Crafter",
    role: "Tier 2 · Master Crafter (Products)",
    tier: 2,
    floor: 2,
    room: "Toy & Digital Craft Studio (Floor 2)",
    lane: "digital_products",
    strategy: "Ships zero-server holiday tools & loads gift parcels onto the Sleigh Conveyor.",
    status: "BUILDING",
    revenue_cents: 0,
    fitness_score: 18.4,
  },
  {
    id: "elf-tinsel",
    name: "Tinsel-Tinkerer",
    role: "Tier 1 · Bounty Engineer",
    tier: 1,
    floor: 1,
    room: "Bounty Engineering Bay (Floor 1)",
    lane: "bounties",
    strategy: "Watches for 0-PR escrow-funded Algora bounties & builds verified sandbox fixes.",
    status: "BUILDING",
    revenue_cents: 0,
    fitness_score: 11.2,
  },
  {
    id: "elf-pip",
    name: "Pip-Apprentice",
    role: "Tier 0 · Free-Resource Scout",
    tier: 0,
    floor: 1,
    room: "Apprentice Research Foundry (Floor 1)",
    lane: "forager",
    strategy: "Starts at $0; scouts free-tier APIs & crystallizes reusable Vault skills.",
    status: "SCOUTING",
    revenue_cents: 0,
    fitness_score: 8.5,
  },
];

function createCharacterMesh(agent, isSanta) {
  const group = new THREE.Group();
  const coatColor = isSanta ? 0xb52227 : agent.tier === 2 ? 0x1b6b43 : agent.tier === 1 ? 0x2a7b58 : 0x3b8c6e;
  const trimColor = isSanta ? 0xf7f3ea : 0xe8c36c;

  // Boots
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.7 });
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 10), bootMat);
  leftLeg.position.set(-0.15, 0.21, 0);
  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 10), bootMat);
  rightLeg.position.set(0.15, 0.21, 0);
  group.add(leftLeg, rightLeg);

  // Tunic / Coat body
  const radiusBottom = isSanta ? 0.48 : 0.36;
  const bodyH = isSanta ? 0.92 : 0.76;
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(radiusBottom, bodyH, 14),
    new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.65 })
  );
  body.position.y = 0.4 + bodyH / 2;
  body.castShadow = true;
  group.add(body);

  // Belt
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusBottom * 0.78, radiusBottom * 0.82, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.5 })
  );
  belt.position.y = 0.74;
  group.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe5b84b, metalness: 0.6, roughness: 0.3 })
  );
  buckle.position.set(0, 0.74, radiusBottom * 0.76);
  group.add(buckle);

  // Head
  const headY = 0.4 + bodyH + 0.22;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(isSanta ? 0.3 : 0.24, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xf6d5b8, roughness: 0.7 })
  );
  head.position.y = headY;
  head.castShadow = true;
  group.add(head);

  // Santa's Beard
  if (isSanta) {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, headY - 0.18, 0.17);
    group.add(beard);
  }

  // Hat Brim + Pointed Hat + Pom-Pom
  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(isSanta ? 0.28 : 0.23, 0.06, 8, 18),
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.8 })
  );
  brim.rotation.x = Math.PI / 2;
  brim.position.y = headY + 0.18;
  group.add(brim);

  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(isSanta ? 0.27 : 0.22, isSanta ? 0.58 : 0.52, 12),
    new THREE.MeshStandardMaterial({ color: isSanta ? 0xb52227 : coatColor, roughness: 0.7 })
  );
  hat.position.set(0, headY + 0.44, -0.02);
  hat.rotation.x = -0.15;
  group.add(hat);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  );
  pom.position.set(0, headY + 0.68, -0.08);
  group.add(pom);

  // Floating status halo ring (green = active, gold = Santa)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.54, 24),
    new THREE.MeshBasicMaterial({
      color: isSanta ? 0xf5b942 : 0x4ade80,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  group.userData = { agent, isSanta, leftLeg, rightLeg, ring };
  return group;
}

function buildDesk(x, y, z, screenColor = 0x38bdf8) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7c5132, roughness: 0.75 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.15), wood);
  top.position.y = 0.82;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.8 });
  for (const lx of [-0.95, 0.95]) {
    for (const lz of [-0.45, 0.45]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), legMat);
      leg.position.set(lx, 0.4, lz);
      g.add(leg);
    }
  }

  // Glowing monitor
  const mon = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.58, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
  );
  mon.position.set(0, 1.24, -0.22);
  g.add(mon);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.48),
    new THREE.MeshBasicMaterial({ color: screenColor })
  );
  screen.position.set(0, 1.24, -0.185);
  g.add(screen);

  g.position.set(x, y, z);
  return g;
}

function buildGiftBox(color, ribbonColor, size = 0.55) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
  );
  box.castShadow = true;
  g.add(box);
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonColor, roughness: 0.35, metalness: 0.25 });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(size + 0.03, size + 0.03, size * 0.18), ribMat);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.18, size + 0.03, size + 0.03), ribMat);
  g.add(r1, r2);
  return g;
}

export async function initWorkshop3D() {
  const canvas = document.getElementById("workshopCanvas");
  if (!canvas) return;

  let sceneData = {
    giving_lockbox_cents: 0,
    reinvestment_pool_cents: 0,
    skills_count: 4,
    agents: DEFAULT_AGENTS,
    activity_feed: [],
  };

  try {
    const liveRes = await fetch("/api/workshop/scene");
    if (liveRes.ok) {
      sceneData = await liveRes.json();
    } else {
      throw new Error("static mode");
    }
  } catch (_) {
    try {
      const snapRes = await fetch("./workshop-snapshot.json", { cache: "no-store" });
      if (snapRes.ok) sceneData = await snapRes.json();
    } catch (_) {}
  }

  const agents = sceneData.agents && sceneData.agents.length ? sceneData.agents : DEFAULT_AGENTS;

  // Renderer & Scene
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x131d29);
  scene.fog = new THREE.FogExp2(0x131d29, 0.016);

  const camera = new THREE.PerspectiveCamera(42, canvas.clientWidth / 510, 0.1, 140);
  camera.position.set(...CAMERA_PRESETS.all.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(...CAMERA_PRESETS.all.target);
  controls.minDistance = 6;
  controls.maxDistance = 32;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;

  // Warm cozy factory lighting
  scene.add(new THREE.AmbientLight(0xdbe8f4, 0.65));
  const moonDir = new THREE.DirectionalLight(0xfff4e0, 1.35);
  moonDir.position.set(14, 24, 14);
  moonDir.castShadow = true;
  moonDir.shadow.mapSize.set(1024, 1024);
  moonDir.shadow.camera.left = -16;
  moonDir.shadow.camera.right = 16;
  moonDir.shadow.camera.top = 18;
  moonDir.shadow.camera.bottom = -12;
  scene.add(moonDir);

  // Warm lantern lights on each floor
  for (let fl = 0; fl < 3; fl++) {
    const pt = new THREE.PointLight(fl === 2 ? 0xffcb77 : 0xffdfa8, 1.5, 16);
    pt.position.set(0, fl * FLOOR_HEIGHT + 3.2, 0.5);
    scene.add(pt);
  }

  // Snowy exterior ground
  const snowGround = new THREE.Mesh(
    new THREE.CircleGeometry(36, 48),
    new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.95 })
  );
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.y = -0.15;
  snowGround.receiveShadow = true;
  scene.add(snowGround);

  // Build 3 Cutaway Factory Floors (Floor 1 = y:0, Floor 2 = y:4.2, Floor 3 = y:8.4)
  const floorColors = [0x9c7b58, 0x8f6b47, 0x734a2e];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0e4d0, roughness: 0.85 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1d, roughness: 0.8 });

  for (let f = 0; f < 3; f++) {
    const y = f * FLOOR_HEIGHT;
    const w = f === 2 ? FLOOR_W - 2.4 : FLOOR_W;
    const d = f === 2 ? FLOOR_D - 1.2 : FLOOR_D;

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.28, d),
      new THREE.MeshStandardMaterial({ color: floorColors[f], roughness: 0.82 })
    );
    slab.position.set(0, y - 0.14, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    scene.add(slab);

    // Back wall + left cutaway wall (keeps front & right open for clear 3D viewing!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, FLOOR_HEIGHT, 0.22), wallMat);
    backWall.position.set(0, y + FLOOR_HEIGHT / 2, -d / 2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, FLOOR_HEIGHT, d), wallMat);
    leftWall.position.set(-w / 2, y + FLOOR_HEIGHT / 2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Corner support timber beams
    for (const bx of [-w / 2 + 0.2, w / 2 - 0.2]) {
      for (const bz of [-d / 2 + 0.2, d / 2 - 0.2]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, FLOOR_HEIGHT, 0.28), beamMat);
        col.position.set(bx, y + FLOOR_HEIGHT / 2, bz);
        scene.add(col);
      }
    }

    // Festive string lights along top front beam
    for (let lx = -w / 2 + 1; lx <= w / 2 - 1; lx += 1.4) {
      const bulbColor = Math.abs(Math.round(lx)) % 2 === 0 ? 0xffd166 : 0xef476f;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: bulbColor })
      );
      bulb.position.set(lx, y + FLOOR_HEIGHT - 0.28, d / 2 - 0.18);
      scene.add(bulb);
    }
  }

  // Pitched snowy roof above Floor 3
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(9.2, 2.8, 4),
    new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.75 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 3 * FLOOR_HEIGHT + 1.4, 0);
  scene.add(roof);

  // Floor 1 Furniture: Apprentice Research Foundry & Bounty Desks
  scene.add(buildDesk(-3.8, 0, -2.2, 0x38bdf8));
  scene.add(buildDesk(0.0, 0, -2.2, 0x4ade80));
  scene.add(buildDesk(3.8, 0, -2.2, 0xfbbf24));

  // Floor 2 Furniture: Master Crafters Desks + Animated Gift Conveyor Belt!
  const y2 = FLOOR_HEIGHT;
  scene.add(buildDesk(-3.4, y2, -2.2, 0x34d399));
  scene.add(buildDesk(2.8, y2, -2.2, 0xf59e0b));

  const beltBase = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.65, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
  );
  beltBase.position.set(0, y2 + 0.34, 1.8);
  beltBase.castShadow = true;
  scene.add(beltBase);

  const beltTop = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.06, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  beltTop.position.set(0, y2 + 0.68, 1.8);
  scene.add(beltTop);

  // Parcels riding the Floor 2 conveyor belt
  const conveyorParcels = [];
  const parcelColors = [
    [0x9b2226, 0xf5cb5c],
    [0x1b4332, 0xe9c46a],
    [0x2563eb, 0xfef3c7],
    [0xb45309, 0xecfdf5],
  ];
  for (let i = 0; i < 4; i++) {
    const [c1, c2] = parcelColors[i];
    const parcel = buildGiftBox(c1, c2, 0.56);
    parcel.position.set(-4.5 + i * 2.8, y2 + 0.99, 1.8);
    scene.add(parcel);
    conveyorParcels.push(parcel);
  }

  // Floor 3 Furniture: Santa's Observatory Desk + Glowing Golden Christmas Lockbox Vault!
  const y3 = 2 * FLOOR_HEIGHT;
  scene.add(buildDesk(-0.6, y3, -1.2, 0xfde047));

  const vaultBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 1.85, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xd4a024, metalness: 0.72, roughness: 0.25, emissive: 0x5c3c00, emissiveIntensity: 0.3 })
  );
  vaultBox.position.set(3.4, y3 + 0.92, -1.6);
  vaultBox.castShadow = true;
  scene.add(vaultBox);

  // Decorative Pine Tree outside the workshop
  const treeGroup = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.4, 10), beamMat);
  trunk.position.y = 0.7;
  treeGroup.add(trunk);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.85 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7 - i * 0.4, 2.0, 12), foliageMat);
    cone.position.y = 2.0 + i * 1.2;
    cone.castShadow = true;
    treeGroup.add(cone);
  }
  treeGroup.position.set(-9.5, 0, 4.2);
  scene.add(treeGroup);

  // Falling 3D Snowflakes
  const snowCount = 260;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 34;
    snowPositions[i * 3 + 1] = Math.random() * 18;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, transparent: true, opacity: 0.8 })
  );
  scene.add(snowPoints);

  // Spawn Animated Characters (Santa + Elves across their assigned floors!)
  const characters = [];
  const floorSlots = {
    3: [
      { desk: [-0.6, y3, 0.1], roam: [1.6, y3, 1.4] },
      { desk: [2.2, y3, 0.4], roam: [-2.4, y3, 1.2] },
    ],
    2: [
      { desk: [-3.4, y2, -0.9], roam: [-1.4, y2, 0.5] },
      { desk: [2.8, y2, -0.9], roam: [0.8, y2, 0.5] },
      { desk: [0.0, y2, 0.4], roam: [3.6, y2, 0.6] },
    ],
    1: [
      { desk: [-3.8, 0, -0.9], roam: [-2.2, 0, 1.6] },
      { desk: [0.0, 0, -0.9], roam: [1.4, 0, 1.7] },
      { desk: [3.8, 0, -0.9], roam: [2.4, 0, 1.5] },
    ],
  };
  const usedPerFloor = { 1: 0, 2: 0, 3: 0 };

  agents.forEach((ag, idx) => {
    const fl = ag.floor || 1;
    const isSanta = ag.id === "santa-director" || ag.lane === "governance";
    const slotList = floorSlots[fl] || floorSlots[1];
    const slot = slotList[usedPerFloor[fl] % slotList.length];
    usedPerFloor[fl]++;

    const mesh = createCharacterMesh(ag, isSanta);
    mesh.position.set(...slot.desk);
    scene.add(mesh);

    characters.push({
      mesh,
      agent: ag,
      isSanta,
      home: new THREE.Vector3(...slot.desk),
      roam: new THREE.Vector3(...slot.roam),
      phase: idx * 1.7,
    });
  });

  // Inspector UI Wiring
  const escHtml = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const rosterEl = document.getElementById("workshopRoster");
  const detailEl = document.getElementById("agentInspectorDetail");
  const selectAgent = (ag, moveCamera = true) => {
    document.querySelectorAll(".agent-chip").forEach((c) => c.classList.toggle("selected", c.dataset.id === ag.id));
    if (detailEl) {
      detailEl.innerHTML = `
        <div style="font-weight:700;font-size:1rem;color:var(--pine)">${escHtml(ag.name)}</div>
        <div class="muted" style="margin-bottom:6px">${escHtml(ag.room || `Floor ${ag.floor}`)} · Tier ${Number(ag.tier || 0)}</div>
        <div style="font-size:0.84rem;margin-bottom:6px">${escHtml(ag.strategy || ag.role)}</div>
        <div class="muted">Status: <strong>${escHtml(ag.status)}</strong> · Fitness: <strong>${Number(ag.fitness_score || 0).toFixed(1)}</strong></div>
      `;
    }
    if (moveCamera) {
      focusFloor(ag.floor || "all");
    }
  };

  if (rosterEl) {
    rosterEl.innerHTML = agents
      .map(
        (ag) => `
      <li class="agent-chip" data-id="${escHtml(ag.id)}">
        <strong>${escHtml(ag.name)}</strong>
        <span>Floor ${Number(ag.floor || 1)} · ${escHtml(ag.role)}</span>
      </li>`
      )
      .join("");
    rosterEl.querySelectorAll(".agent-chip").forEach((li) => {
      li.addEventListener("click", () => {
        const found = agents.find((a) => a.id === li.dataset.id);
        if (found) selectAgent(found, true);
      });
    });
    if (agents[0]) selectAgent(agents[0], false);
  }

  // Smooth Camera Transitions
  let camTargetPos = null;
  let camTargetLook = null;

  function focusFloor(floorKey) {
    const preset = CAMERA_PRESETS[floorKey] || CAMERA_PRESETS.all;
    camTargetPos = new THREE.Vector3(...preset.pos);
    camTargetLook = new THREE.Vector3(...preset.target);
    document.querySelectorAll(".floor-btn").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.floor === String(floorKey));
      b.classList.toggle("btn-ghost", b.dataset.floor !== String(floorKey));
    });
  }

  document.querySelectorAll(".floor-btn").forEach((btn) => {
    btn.addEventListener("click", () => focusFloor(btn.dataset.floor));
  });
  controls.addEventListener("start", () => {
    camTargetPos = null;
    camTargetLook = null;
  });

  // Click picking in 3D via Raycaster
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const roots = characters.map((c) => c.mesh);
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj.parent && !obj.userData.agent) obj = obj.parent;
      if (obj.userData.agent) selectAgent(obj.userData.agent);
    }
  });

  // Responsive Resize
  function handleResize() {
    const w = canvas.parentElement.clientWidth;
    const h = 510;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  handleResize();
  window.addEventListener("resize", handleResize);

  // Animation Loop (60 FPS)
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // Animate conveyor parcels smoothly left -> right
    conveyorParcels.forEach((p) => {
      p.position.x += 0.018;
      if (p.position.x > 4.8) p.position.x = -4.8;
      p.rotation.y = Math.sin(t + p.position.x) * 0.12;
    });

    // Pulse Golden Lockbox Vault gently
    vaultBox.material.emissiveIntensity = 0.25 + Math.sin(t * 2.2) * 0.12;

    // Animate Santa & Elves patrolling between desk and collaboration point
    characters.forEach((c) => {
      const cycle = (Math.sin(t * 0.45 + c.phase) + 1) / 2; // 0 = working at desk, 1 = walking to roam spot
      const walkWeight = cycle > 0.65 ? (cycle - 0.65) / 0.35 : 0;
      c.mesh.position.lerpVectors(c.home, c.roam, walkWeight);
      if (walkWeight > 0.02 && walkWeight < 0.98) {
        c.mesh.position.y += Math.abs(Math.sin(t * 10 + c.phase)) * 0.09;
        c.mesh.lookAt(cycle > 0.82 ? c.home.x : c.roam.x, c.mesh.position.y, cycle > 0.82 ? c.home.z : c.roam.z);
      } else {
        // Facing monitor / typing bob
        c.mesh.rotation.y = Math.PI;
        c.mesh.position.y = c.home.y + Math.sin(t * 5 + c.phase) * 0.025;
      }
    });

    // Gentle snowfall
    const pos = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      pos[i * 3 + 1] -= 0.024;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 17.5;
    }
    snowGeo.attributes.position.needsUpdate = true;

    // Smooth camera preset glide
    if (camTargetPos && camTargetLook) {
      camera.position.lerp(camTargetPos, 0.06);
      controls.target.lerp(camTargetLook, 0.06);
      if (camera.position.distanceTo(camTargetPos) < 0.08) {
        camTargetPos = null;
        camTargetLook = null;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}
