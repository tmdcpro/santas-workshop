/* Santa Claws — Hybrid 3D Micro-Voxel Workshop & Playable 3rd-Person Elf Game
   Powered by our zero-dependency Three.js Micro-Voxel Engine (site/voxel-engine.js):
   - Fuses Concept A (Cozy Cutaway Diorama), Concept B (Walkable 3rd-Person Elf Interior),
     and Concept C (3-Story North Pole Lodge + Snowy Sleigh Courtyard & Aurora Sky).
   - Syncs live agent state from /api/workshop/scene (or ./workshop-snapshot.json on GitHub Pages).
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { OrbitControls } from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";

const VOXEL_SIZE = 0.25;
const GRID_X = 88;
const GRID_Y = 48;
const GRID_Z = 68;

// Floor surface Y in voxel units (world Y = vy * VOXEL_SIZE)
const FLOOR1_VY = 2;
const FLOOR2_VY = 15;
const FLOOR3_VY = 28;

const CAMERA_PRESETS = {
  all: { pos: [17.5, 13.8, 19.5], target: [0.0, 4.4, 0.2] },
  3: { pos: [8.8, 12.0, 9.2], target: [0.0, 8.2, -2.5] },
  2: { pos: [11.5, 8.4, 11.0], target: [0.6, 4.9, -1.8] },
  1: { pos: [10.5, 4.8, 11.8], target: [-0.4, 1.8, -1.6] },
  courtyard: { pos: [-11.5, 6.2, 16.5], target: [-1.5, 1.4, 4.5] },
};

const DEFAULT_AGENTS = [
  {
    id: "santa-director",
    name: "Santa Director",
    role: "Capital Allocator & Nice List Judge",
    tier: 3,
    floor: 3,
    room: "Santa's Attic Observatory (Floor 3)",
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
    room: "Conveyor & Toy Studio (Floor 2)",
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

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPalette() {
  const p = new VoxelPalette();
  // Exterior snow & stone
  p.add("snow", 0xeaf2f8, { jitter: 0.025 });
  p.add("snowShadow", 0xcbdbe8, { jitter: 0.02 });
  p.add("cobble", 0x7a746c, { jitter: 0.06 });
  p.add("cobbleDark", 0x5c5750, { jitter: 0.05 });
  p.add("pineLeaf", 0x1b4d34, { jitter: 0.05 });
  p.add("pineDark", 0x133826, { jitter: 0.04 });

  // Warm timber & masonry
  p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
  p.add("timberMid", 0x73492c, { jitter: 0.045 });
  p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
  p.add("plankWarm", 0x885c37, { jitter: 0.04 });
  p.add("plaster", 0xe9dcc6, { jitter: 0.025 });
  p.add("stone", 0x87827b, { jitter: 0.06 });
  p.add("brick", 0x9e4234, { jitter: 0.055 });
  p.add("shingle", 0x4c372a, { jitter: 0.04 });

  // Holiday & workshop details
  p.add("crimson", 0xb3262a, { jitter: 0.03 });
  p.add("garland", 0x225c39, { jitter: 0.045 });
  p.add("gold", 0xe0b243, { jitter: 0.03 });
  p.add("brass", 0xc49435, { jitter: 0.04 });
  p.add("iron", 0x3b3f46, { jitter: 0.03 });
  p.add("beltRubber", 0x26292e, { jitter: 0.02 });
  p.add("parchment", 0xf2e2be, { jitter: 0.02 });
  p.add("rugRed", 0x8f2228, { jitter: 0.03 });
  p.add("rugGold", 0xd6a647, { jitter: 0.02 });
  p.add("bookBlue", 0x2e5b88, { jitter: 0.03 });
  p.add("bookTeal", 0x287368, { jitter: 0.03 });
  p.add("woodToy", 0xc9965b, { jitter: 0.03 });

  // Emissive glowing micro-voxels (fire, lanterns, frost windows, magic scroll, screens)
  p.add("frostGlow", 0x9ed4f5, { emissive: true, jitter: 0.02 });
  p.add("lanternGlow", 0xffd782, { emissive: true, jitter: 0.01 });
  p.add("fireCore", 0xffe484, { emissive: true, jitter: 0.02 });
  p.add("fireOrange", 0xff7b29, { emissive: true, jitter: 0.03 });
  p.add("bulbRed", 0xff5464, { emissive: true, jitter: 0.01 });
  p.add("bulbGold", 0xffe073, { emissive: true, jitter: 0.01 });
  p.add("screenGlow", 0x62e6b8, { emissive: true, jitter: 0.01 });
  p.add("vaultGlow", 0xffcc4d, { emissive: true, jitter: 0.02 });
  return p;
}

/**
 * Sculpts the entire 3-Story Cutaway North Pole Workshop Lodge + Snowy Courtyard
 * into our 88x48x68 micro-voxel grid (~287k cells).
 */
function buildWorkshopVoxelWorld() {
  const pal = buildPalette();
  const M = (name) => pal.id(name);
  const grid = new VoxelGrid(GRID_X, GRID_Y, GRID_Z, VOXEL_SIZE, pal);

  // 1. SNOWY COURTYARD BASE (y = 0..1)
  grid.fillBox(0, 0, 0, GRID_X - 1, 1, GRID_Z - 1, (x, y, z) => {
    if (y === 0) return M("snowShadow");
    return M("snow");
  });

  // Gentle perimeter snowbanks around the edges of the courtyard
  for (let z = 0; z < GRID_Z; z++) {
    for (let x = 0; x < GRID_X; x++) {
      const edge = Math.min(x, GRID_X - 1 - x, z, GRID_Z - 1 - z);
      if (edge < 4 && z > 44 && (x < 34 || x > 53)) {
        const h = Math.max(0, 3 - edge + Math.floor(Math.sin(x * 0.35 + z * 0.25) + 1));
        for (let dy = 0; dy < h; dy++) grid.set(x, 2 + dy, z, M("snow"));
      }
    }
  }

  // Cobblestone walkway leading from the front courtyard into the lodge
  grid.fillBox(37, 1, 44, 50, 1, 66, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));
  // Branching stone path to Sleigh Pad (left) and Reindeer Corral (right)
  grid.fillBox(19, 1, 52, 37, 1, 56, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));
  grid.fillBox(50, 1, 52, 68, 1, 56, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));

  // Sleigh Launch Pad (left courtyard: x=5..20, z=48..61)
  grid.fillBox(5, 1, 48, 20, 2, 61, (x, y, z) => (y === 2 ? (x % 3 === 0 ? M("plankWarm") : M("plankLight")) : M("timberDark")));
  // Low wooden fence around launch pad (open toward the walkway)
  for (let x = 5; x <= 20; x++) {
    grid.set(x, 3, 48, x % 3 === 0 ? M("timberDark") : M("timberMid"));
    grid.set(x, 3, 61, x % 3 === 0 ? M("timberDark") : M("timberMid"));
  }
  for (let z = 48; z <= 61; z++) {
    grid.set(5, 3, z, z % 3 === 0 ? M("timberDark") : M("timberMid"));
  }

  // Reindeer Corral (right courtyard: x=68..83, z=49..62)
  grid.fillBox(68, 1, 49, 83, 1, 62, M("plankWarm"));
  for (let x = 68; x <= 83; x++) {
    if (x % 3 === 0) {
      grid.fillBox(x, 2, 49, x, 4, 49, M("timberDark"));
      grid.fillBox(x, 2, 62, x, 4, 62, M("timberDark"));
    }
    grid.set(x, 3, 49, M("timberMid"));
    grid.set(x, 3, 62, M("timberMid"));
  }
  for (let z = 49; z <= 62; z++) {
    if (z % 3 === 0) grid.fillBox(83, 2, z, 83, 4, z, M("timberDark"));
    grid.set(83, 3, z, M("timberMid"));
  }

  // Courtyard Glowing Lampposts
  const lampSpots = [
    [35, 48],
    [52, 48],
    [21, 50],
    [66, 50],
  ];
  for (const [lx, lz] of lampSpots) {
    grid.fillBox(lx, 2, lz, lx, 8, lz, M("iron"));
    grid.set(lx, 9, lz, M("lanternGlow"));
    grid.set(lx, 10, lz, M("iron"));
  }

  // Snow-Dusted Voxel Pine Trees framing the Lodge
  const addPineTree = (tx, tz, height = 16, baseR = 5) => {
    grid.fillBox(tx, 2, tz, tx, 5, tz, M("timberDark"));
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const yStart = 5 + t * Math.floor((height - 5) / tiers);
      const h = Math.floor((height - 4) / tiers) + 3;
      const r = Math.max(2, baseR - t * 1.3);
      grid.fillCone(tx, yStart, tz, h, r, 0.5, (x, y, z, dy) => {
        if (dy >= h - 2 || (dy === 0 && (x + z) % 2 === 0)) return M("snow");
        return (x + y + z) % 3 === 0 ? M("pineDark") : M("pineLeaf");
      });
    }
  };
  addPineTree(8, 22, 18, 5);
  addPineTree(10, 38, 15, 4.5);
  addPineTree(79, 20, 19, 5.5);
  addPineTree(77, 36, 15, 4.5);
  addPineTree(12, 10, 16, 4.5);
  addPineTree(75, 10, 16, 4.5);

  // =========================================================
  // 2. MAIN 3-STORY TIMBER WORKSHOP LODGE (x=18..69, z=8..43)
  // =========================================================
  const LX0 = 18;
  const LX1 = 69;
  const LZ0 = 8;
  const LZ1 = 43;

  // Stone Foundation Perimeter
  grid.fillBox(LX0 - 1, 1, LZ0 - 1, LX1 + 1, 1, LZ1 + 1, M("stone"));

  // Floor 1 Oak Plank Floor (y=1 -> walking surface is y=2)
  grid.fillBox(LX0 + 1, 1, LZ0 + 1, LX1 - 1, 1, LZ1, (x, y, z) => {
    return (z % 2 === 0 ? (x % 7 === 0 ? M("timberMid") : M("plankLight")) : M("plankWarm"));
  });

  // Intricate Micro-Voxel Holiday Rug in center of Great Hall
  grid.fillBox(30, 1, 20, 52, 1, 34, (x, y, z) => {
    const border = x === 30 || x === 52 || z === 20 || z === 34;
    const inner = x === 32 || x === 50 || z === 22 || z === 32;
    if (border || inner) return M("rugGold");
    return (x + z) % 4 === 0 ? M("rugGold") : M("rugRed");
  });

  // Back Wall (z=8..9) & Left Wall (x=18..19) up to Floor 3 eaves (y=2..33)
  grid.fillBox(LX0, 2, LZ0, LX1, 33, LZ0 + 1, (x, y, z) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (x === LX0 || x === LX1 || x === 34 || x === 53) return M("timberDark");
    return M("plaster");
  });
  grid.fillBox(LX0, 2, LZ0, LX0 + 1, 33, LZ1, (x, y, z) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (z === LZ0 || z === LZ1 || z === 25) return M("timberDark");
    return M("plaster");
  });
  // Partial Right Wall (back half closed, front-right open cutaway so conveyor & stairs shine!)
  grid.fillBox(LX1 - 1, 2, LZ0, LX1, 33, 24, (x, y, z) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (z === LZ0 || z === 24) return M("timberDark");
    return M("plaster");
  });
  // Structural Front Corner Timber Pillars
  grid.fillBox(LX0, 2, LZ1 - 1, LX0 + 1, 33, LZ1, M("timberDark"));
  grid.fillBox(LX1 - 1, 2, LZ1 - 1, LX1, 33, LZ1, M("timberDark"));

  // Arched Snow-Frosted Windows (Cool Arctic Blue Glow contrasting warm fire!)
  // Floor 1 windows
  grid.buildArchedWindow(26, 4, LZ0 + 1, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(26, 4, LZ0, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(58, 4, LZ0 + 1, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(58, 4, LZ0, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(LX0 + 1, 4, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0, 4, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0 + 1, 4, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0, 4, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");

  // Floor 2 windows
  grid.buildArchedWindow(26, 17, LZ0 + 1, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(26, 17, LZ0, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(LX0 + 1, 17, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0, 17, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0 + 1, 17, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");
  grid.buildArchedWindow(LX0, 17, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");

  // =========================================================
  // 3. GRAND STONE HEARTH FIREPLACE & BRICK CHIMNEY
  // =========================================================
  // Stone hearth base on Floor 1 (x=37..49, z=10..14, y=2..11)
  grid.fillBox(37, 2, 10, 49, 10, 13, (x, y, z) => ((x + y + z) % 3 === 0 ? M("cobbleDark") : M("stone")));
  // Wooden mantel beam
  grid.fillBox(36, 11, 10, 50, 11, 14, M("timberDark"));
  // Carve glowing arched firebox opening
  grid.carveBox(40, 2, 11, 46, 7, 14);
  // Hearth floor & embers
  grid.fillBox(40, 2, 11, 46, 2, 12, M("fireOrange"));
  grid.fillBox(41, 3, 11, 45, 3, 12, M("fireCore"));
  // Festive holly garland & stockings along the mantel
  grid.fillBox(37, 12, 14, 49, 12, 14, (x) => (x % 3 === 0 ? M("bulbGold") : M("garland")));
  for (const sx of [38, 43, 48]) {
    grid.fillBox(sx, 9, 14, sx, 10, 14, M("crimson"));
    grid.set(sx, 11, 14, M("snow"));
  }
  // Brick Chimney rising cleanly up through Floors 2, 3, and Snow Roof!
  grid.fillBox(40, 12, 10, 46, 46, 13, (x, y, z) => ((x + y) % 2 === 0 ? M("brick") : M("stone")));
  // Wreath on chimney breast
  grid.fillBox(41, 13, 14, 45, 17, 14, (x, y) => {
    const dx = x - 43;
    const dy = y - 15;
    const d2 = dx * dx + dy * dy;
    if (d2 >= 2 && d2 <= 5) return d2 === 4 && dy === -2 ? M("crimson") : M("garland");
    return 0;
  });
  // Firewood log pile next to fireplace
  grid.fillBox(33, 2, 11, 36, 4, 13, M("timberMid"));

  // =========================================================
  // 4. FLOOR 1 FURNITURE (Foundry & Bounty Engineering Bay)
  // =========================================================
  const buildWorkbench = (x0, y0, z0, w, d, withScreen = true) => {
    // 4 legs
    grid.fillBox(x0, y0, z0, x0, y0 + 2, z0, M("timberDark"));
    grid.fillBox(x0 + w - 1, y0, z0, x0 + w - 1, y0 + 2, z0, M("timberDark"));
    grid.fillBox(x0, y0, z0 + d - 1, x0, y0 + 2, z0 + d - 1, M("timberDark"));
    grid.fillBox(x0 + w - 1, y0, z0 + d - 1, x0 + w - 1, y0 + 2, z0 + d - 1, M("timberDark"));
    // Tabletop
    grid.fillBox(x0, y0 + 3, z0, x0 + w - 1, y0 + 3, z0 + d - 1, M("plankLight"));
    // Tools, paper, tiny lamp, optional glowing monitor
    if (withScreen) {
      grid.fillBox(x0 + 2, y0 + 4, z0 + 1, x0 + 4, y0 + 6, z0 + 1, M("iron"));
      grid.fillBox(x0 + 2, y0 + 5, z0 + 2, x0 + 4, y0 + 6, z0 + 2, M("screenGlow"));
    }
    grid.set(x0 + w - 2, y0 + 4, z0 + 1, M("lanternGlow"));
    grid.set(x0 + 1, y0 + 4, z0 + d - 2, M("woodToy"));
  };

  // Pip-Apprentice Research Foundry Workbench (left-back)
  buildWorkbench(23, FLOOR1_VY, 15, 8, 5, true);
  // Tinsel-Tinkerer Bounty Engineering Workbench (left-front)
  buildWorkbench(23, FLOOR1_VY, 29, 8, 5, true);

  // Packed Toy & Book Shelves along Left Wall (Floor 1)
  grid.fillBox(20, 2, 22, 21, 11, 27, (x, y, z) => {
    if (y % 3 === 0 || z === 22 || z === 27) return M("timberDark");
    const toyColors = [M("crimson"), M("bookBlue"), M("gold"), M("bookTeal"), M("woodToy")];
    return toyColors[(y * 5 + z * 3) % toyColors.length];
  });

  // =========================================================
  // 5. FLOOR 2 MEZZANINE BALCONY & CONVEYOR DECK (y=14 slab -> surface y=15)
  // =========================================================
  // Floor 2 slab with open center-front atrium so Floor 1 fireplace is visible from above!
  // Left wing (x=20..39, z=10..38)
  grid.fillBox(20, 14, 10, 39, 14, 38, (x, y, z) => (x % 3 === 0 ? M("plankWarm") : M("plankLight")));
  // Back bridge (x=39..68, z=10..24)
  grid.fillBox(39, 14, 10, 68, 14, 24, (x, y, z) => (z % 3 === 0 ? M("plankWarm") : M("plankLight")));
  // Right conveyor gallery (x=47..68, z=24..41)
  grid.fillBox(47, 14, 24, 68, 14, 41, (x, y, z) => (x % 3 === 0 ? M("plankWarm") : M("plankLight")));

  // Wooden Balustrade Railings overlooking the Great Hall atrium
  const buildRailingX = (x0, x1, y0, z) => {
    for (let x = x0; x <= x1; x++) {
      grid.set(x, y0 + 2, z, M("timberDark"));
      if (x % 2 === 0) grid.fillBox(x, y0, z, x, y0 + 1, z, M("timberMid"));
    }
  };
  const buildRailingZ = (x, y0, z0, z1) => {
    for (let z = z0; z <= z1; z++) {
      grid.set(x, y0 + 2, z, M("timberDark"));
      if (z % 2 === 0) grid.fillBox(x, y0, z, x, y0 + 1, z, M("timberMid"));
    }
  };
  buildRailingX(20, 39, FLOOR2_VY, 38);
  buildRailingZ(39, FLOOR2_VY, 24, 38);
  buildRailingX(39, 47, FLOOR2_VY, 24);
  buildRailingZ(47, FLOOR2_VY, 24, 41);
  buildRailingX(47, 68, FLOOR2_VY, 41);

  // WALKABLE STAIRCASE #1: Floor 1 (y=2) -> Floor 2 (y=15) along Right Side (x=62..67)
  // Carve stairwell opening in Floor 2 slab first!
  grid.carveBox(62, 14, 16, 67, 14, 40);
  for (let s = 0; s < 13; s++) {
    const sy = FLOOR1_VY + s;
    const sz = 40 - s * 2;
    grid.fillBox(62, sy, sz - 1, 67, sy, sz, M("plankLight"));
    // Support beam under steps
    if (s > 0) grid.fillBox(62, sy - 1, sz - 1, 62, sy - 1, sz, M("timberDark"));
  }
  // Ensure clean landing at top of Staircase #1 (z=10..15, x=62..67)
  grid.fillBox(62, 14, 10, 67, 14, 15, M("plankLight"));

  // Floor 2 Master Crafter Workbench (Holly-Crafter)
  buildWorkbench(27, FLOOR2_VY, 14, 9, 5, true);

  // Floor 2 Conveyor Belt Base (running along x=49..60, z=29..36, y=15..16)
  grid.fillBox(49, FLOOR2_VY, 30, 60, FLOOR2_VY + 1, 35, (x, y, z) => {
    if (y === FLOOR2_VY + 1 && z >= 31 && z <= 34) return M("beltRubber");
    return (x % 3 === 0 ? M("brass") : M("iron"));
  });

  // =========================================================
  // 6. FLOOR 3 SANTA'S ATTIC OBSERVATORY & GOLDEN LOCKBOX (y=27 slab -> y=28 surface)
  // =========================================================
  grid.fillBox(20, 27, 10, 67, 27, 33, (x, y, z) => (z % 2 === 0 ? M("plankLight") : M("plankWarm")));
  buildRailingX(26, 67, FLOOR3_VY, 33);

  // WALKABLE STAIRCASE #2: Floor 2 (y=15) -> Floor 3 (y=28) along Left Side (x=20..25)
  grid.carveBox(20, 27, 13, 25, 27, 34);
  for (let s = 0; s < 13; s++) {
    const sy = FLOOR2_VY + s;
    const sz = 36 - s * 2;
    grid.fillBox(20, sy, sz - 1, 25, sy, sz, M("plankLight"));
    if (s > 0) grid.fillBox(25, sy - 1, sz - 1, 25, sy - 1, sz, M("timberDark"));
  }
  grid.fillBox(20, 27, 10, 25, 27, 12, M("plankLight"));

  // Santa Director's Desk + Illuminated Nice & Naughty Parchment Scroll draping over front!
  grid.fillBox(34, FLOOR3_VY, 19, 44, FLOOR3_VY + 3, 24, (x, y, z) => (y === FLOOR3_VY + 3 ? M("plankLight") : M("timberDark")));
  // Parchment scroll on desk cascading down front edge
  grid.fillBox(37, FLOOR3_VY + 4, 21, 41, FLOOR3_VY + 4, 24, M("parchment"));
  grid.fillBox(37, FLOOR3_VY + 1, 25, 41, FLOOR3_VY + 3, 25, M("parchment"));
  // Santa's crimson wingback chair
  grid.fillBox(38, FLOOR3_VY, 16, 40, FLOOR3_VY + 4, 17, M("crimson"));

  // Golden Christmas Giving Lockbox Vault (Floor 3 right: x=52..58, z=17..21)
  grid.fillBox(52, FLOOR3_VY, 17, 58, FLOOR3_VY + 3, 21, (x, y, z) => {
    const edge = x === 52 || x === 58 || z === 17 || z === 21 || y === FLOOR3_VY + 3;
    if (y === FLOOR3_VY + 2 && z === 21 && x === 55) return M("vaultGlow");
    return edge ? M("gold") : M("timberDark");
  });
  // Glowing Lockbox crown jewels on top
  grid.fillBox(53, FLOOR3_VY + 4, 18, 57, FLOOR3_VY + 4, 20, M("vaultGlow"));

  // Attic Circular Snowy Window (Floor 3 back gable left: cx=31, cy=33, z=8..9)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= 10) {
        const isRim = d2 >= 7 || dx === 0 || dy === 0;
        const m = isRim ? M("timberDark") : M("frostGlow");
        grid.set(31 + dx, 33 + dy, LZ0, m);
        grid.set(31 + dx, 33 + dy, LZ0 + 1, m);
      }
    }
  }

  // =========================================================
  // 7. GABLED SNOW-COVERED VOXEL ROOF & TWINKLING STRING LIGHTS
  // =========================================================
  const roofCenterX = Math.floor((LX0 + LX1) / 2);
  const roofPeakY = 44;
  for (let x = LX0 - 2; x <= LX1 + 2; x++) {
    const dist = Math.abs(x - roofCenterX);
    const roofY = Math.max(33, roofPeakY - Math.floor(dist * 0.42));
    // Back gable fill wall on Floor 3
    if (x >= LX0 && x <= LX1) {
      grid.fillBox(x, 34, LZ0, x, roofY - 1, LZ0 + 1, M("plaster"));
    }
    // Sloped roof timber underside + snow layer on top (covering back 2/3 so cutaway stays bright & readable!)
    for (let z = LZ0 - 1; z <= 35; z++) {
      grid.set(x, roofY, z, M("shingle"));
      grid.set(x, roofY + 1, z, (x + z) % 7 === 0 ? M("snowShadow") : M("snow"));
    }
  }
  // Exposed overhead timber rafters
  for (const rx of [25, 36, 48, 60]) {
    grid.fillBox(rx, 33, LZ0 + 1, rx, 33, 35, M("timberDark"));
  }

  // Festive Twinkling String Lights along mezzanine & eaves
  for (let x = 21; x <= 67; x += 3) {
    const bulb = x % 6 === 0 ? M("bulbRed") : M("bulbGold");
    grid.set(x, 13, 38, bulb);
    grid.set(x, 26, 33, bulb);
    grid.set(x, 32, 35, bulb);
  }

  // Hanging Brass Lanterns on every floor
  const hangLantern = (lx, yTop, lz) => {
    grid.fillBox(lx, yTop - 2, lz, lx, yTop, lz, M("iron"));
    grid.set(lx, yTop - 3, lz, M("lanternGlow"));
  };
  hangLantern(33, 13, 25);
  hangLantern(53, 13, 25);
  hangLantern(33, 26, 20);
  hangLantern(55, 26, 24);
  hangLantern(38, 36, 22);
  hangLantern(55, 36, 20);

  return grid;
}

/**
 * Builds an articulated micro-voxel character (Santa, AI Elf, or Playable 3rd-Person Explorer Elf!)
 * Each voxel is 0.095 world units (~13 voxels tall for Elves, ~15 for Santa).
 */
function buildVoxelCharacter(opts) {
  const {
    isSanta = false,
    isPlayer = false,
    coatHex = 0x1b6b43,
    hatHex = 0xb3262a,
    trimHex = 0xe8c36c,
    hasLantern = false,
    hasBackpack = false,
  } = opts;

  const vs = isSanta ? 0.115 : 0.098;
  const root = new THREE.Group();

  // Left & Right Legs (articulated pivots for smooth walking!)
  const makeLeg = () =>
    createVoxelModel(3, 5, 3, vs, (g, p) => {
      const boot = p.add("boot", 0x2a1c14);
      const sock = p.add("sock", isSanta ? 0xb3262a : 0xf4eee2);
      const stripe = p.add("stripe", isSanta ? 0x2a1c14 : 0xb3262a);
      g.fillBox(0, 0, 0, 2, 1, 2, boot);
      g.fillBox(0, 2, 0, 2, 4, 2, (x, y) => (y === 3 ? stripe : sock));
    });

  const leftLeg = makeLeg();
  leftLeg.position.set(-1.6 * vs, 0, 0);
  const rightLeg = makeLeg();
  rightLeg.position.set(1.6 * vs, 0, 0);
  root.add(leftLeg, rightLeg);

  // Upper Body + Head + Pointy Hat (bobbing torso group)
  const upper = new THREE.Group();
  upper.position.y = 4.6 * vs;
  const torsoMesh = createVoxelModel(9, 13, 9, vs, (g, p) => {
    const coat = p.add("coat", coatHex);
    const trim = p.add("trim", trimHex);
    const belt = p.add("belt", 0x2a1d14);
    const buckle = p.add("buckle", 0xe5b84b);
    const skin = p.add("skin", 0xf4cfb0);
    const beard = p.add("beard", 0xf8f6f2);
    const hair = p.add("hair", 0x5c3a21);
    const eye = p.add("eye", 0x1d1a18);
    const hat = p.add("hat", hatHex);
    const pack = p.add("pack", 0x7b4c28);
    const strap = p.add("strap", 0x4b2e19);

    // Coat torso
    g.fillBox(2, 0, 2, 6, 5, 6, coat);
    // Fur/gold lower trim
    g.fillBox(2, 0, 2, 6, 0, 6, trim);
    // Belt & gold buckle
    g.fillBox(2, 2, 2, 6, 2, 6, belt);
    g.set(4, 2, 6, buckle);

    // Explorer leather backpack on back (-Z is back when facing +Z)
    if (hasBackpack) {
      g.fillBox(2, 1, 0, 6, 4, 1, pack);
      g.set(4, 3, 0, buckle);
      g.fillBox(2, 1, 2, 2, 5, 2, strap);
      g.fillBox(6, 1, 2, 6, 5, 2, strap);
    }

    // Head
    g.fillBox(2, 6, 2, 6, 9, 6, skin);
    // Hair back & sides
    g.fillBox(2, 7, 2, 6, 9, 3, isSanta ? beard : hair);
    // Eyes on +Z front face
    g.set(3, 8, 6, eye);
    g.set(5, 8, 6, eye);

    // Santa's lush voxel beard
    if (isSanta) {
      g.fillBox(2, 5, 5, 6, 7, 7, beard);
      g.fillBox(3, 4, 6, 5, 5, 7, beard);
    }

    // Festive Pointy Voxel Hat
    g.fillBox(1, 10, 1, 7, 10, 7, trim);
    g.fillBox(2, 11, 2, 6, 11, 6, hat);
    g.fillBox(3, 12, 2, 5, 12, 5, hat);
    g.set(4, 12, 1, trim); // Pom-pom bobble!
  });
  upper.add(torsoMesh);

  // Arms
  const makeArm = () =>
    createVoxelModel(2, 5, 2, vs, (g, p) => {
      const coat = p.add("coat", coatHex);
      const glove = p.add("glove", isSanta ? 0x992024 : 0xf4cfb0);
      g.fillBox(0, 1, 0, 1, 4, 1, coat);
      g.fillBox(0, 0, 0, 1, 0, 1, glove);
    });

  const leftArm = makeArm();
  leftArm.position.set(-3.4 * vs, 1.0 * vs, 0);
  const rightArm = makeArm();
  rightArm.position.set(3.4 * vs, 1.0 * vs, 0);
  upper.add(leftArm, rightArm);

  // Handheld Glowing Brass Voxel Lantern for our 3rd-Person Explorer Elf!
  let lanternLight = null;
  if (hasLantern) {
    const lantern = createVoxelModel(3, 4, 3, 0.065, (g, p) => {
      const iron = p.add("iron", 0x3a322c);
      const glow = p.add("glow", 0xffd773, { emissive: true });
      g.fillBox(0, 0, 0, 2, 0, 2, iron);
      g.fillBox(0, 3, 0, 2, 3, 2, iron);
      g.fillBox(1, 1, 1, 1, 2, 1, glow);
    });
    lantern.position.set(0, -0.22, 0.16);
    rightArm.add(lantern);

    lanternLight = new THREE.PointLight(0xffcb74, 2.6, 8.5, 1.5);
    lanternLight.position.set(0, -0.1, 0.25);
    rightArm.add(lanternLight);
  }

  root.add(upper);
  root.userData.rig = { leftLeg, rightLeg, leftArm, rightArm, upper, lanternLight };
  return root;
}

/**
 * Builds Santa's Ornate Red-and-Gold Micro-Voxel Sleigh piled with Gift Sacks!
 */
function buildVoxelSleigh() {
  return createVoxelModel(22, 13, 14, 0.14, (g, p) => {
    const gold = p.add("gold", 0xe5b84b);
    const red = p.add("red", 0xb82428);
    const trim = p.add("trim", 0xf2d16b);
    const sack = p.add("sack", 0xb99467);
    const green = p.add("green", 0x1d6b41);
    const blue = p.add("blue", 0x2b6cb0);
    const lantern = p.add("lantern", 0xffe082, { emissive: true });

    // Curved Golden Runners
    for (let x = 2; x <= 19; x++) {
      g.set(x, 0, 2, gold);
      g.set(x, 0, 11, gold);
    }
    g.fillBox(19, 1, 2, 20, 2, 2, gold);
    g.fillBox(19, 1, 11, 20, 2, 11, gold);
    // Struts
    for (const sx of [5, 11, 16]) {
      g.fillBox(sx, 1, 2, sx, 2, 2, gold);
      g.fillBox(sx, 1, 11, sx, 2, 11, gold);
    }
    // Crimson Sleigh Body
    g.fillBox(3, 3, 2, 17, 6, 11, red);
    g.carveBox(5, 4, 3, 16, 6, 10);
    // High Curved Backrest
    g.fillBox(2, 6, 2, 4, 9, 11, red);
    g.fillBox(2, 9, 2, 4, 9, 11, trim);
    // Front Dashboard + Glowing Sleigh Headlamps
    g.fillBox(16, 6, 2, 17, 7, 11, trim);
    g.set(18, 6, 2, lantern);
    g.set(18, 6, 11, lantern);

    // Overflowing Burlap Gift Sacks & Colorful Voxel Presents!
    g.fillSphere(8, 7, 6.5, 3.2, sack);
    g.fillSphere(12, 6.5, 5.5, 2.6, sack);
    g.fillBox(13, 5, 7, 15, 7, 9, green);
    g.set(14, 7, 8, gold);
    g.fillBox(10, 8, 7, 12, 10, 9, blue);
    g.set(11, 10, 8, red);
  });
}

/**
 * Builds a Spinning Brass Micro-Voxel Gear for the Conveyor Wall!
 */
function buildVoxelGear(radiusVox = 7) {
  const size = radiusVox * 2 + 3;
  const c = Math.floor(size / 2);
  const mesh = createVoxelModel(size, size, 2, 0.14, (g, p) => {
    const brass = p.add("brass", 0xd4a138);
    const dark = p.add("dark", 0x8c641c);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - c;
        const dy = y - c;
        const r = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const tooth = Math.sin(angle * 8) > 0.35 && r <= radiusVox + 0.9 && r >= radiusVox - 1.2;
        const rim = r <= radiusVox - 0.8 && r >= radiusVox - 2.3;
        const hub = r <= 2.1 && r >= 0.9;
        const spoke = r < radiusVox - 1.8 && (Math.abs(dx) <= 0.6 || Math.abs(dy) <= 0.6);
        if (tooth || rim || hub || spoke) {
          g.set(x, y, 0, rim || hub ? brass : dark);
          g.set(x, y, 1, brass);
        }
      }
    }
  });
  // Re-center vertically so rotation.z spins cleanly around axle
  mesh.children.forEach((child) => child.position.set(0, -(size * 0.14) / 2, 0));
  return mesh;
}

/**
 * Builds miniature voxel gifts, trains, and teddy bears riding the Floor 2 Conveyor!
 */
function buildConveyorParcel(kind) {
  if (kind === "train") {
    return createVoxelModel(7, 5, 4, 0.08, (g, p) => {
      const red = p.add("red", 0xb82428);
      const gold = p.add("gold", 0xe5b84b);
      const dark = p.add("dark", 0x2b2928);
      const blue = p.add("blue", 0x2563eb);
      g.fillBox(0, 1, 0, 6, 2, 3, red);
      g.fillBox(0, 2, 0, 2, 4, 3, blue);
      g.fillBox(5, 3, 1, 5, 4, 2, gold);
      g.set(1, 0, 0, dark);
      g.set(5, 0, 0, dark);
      g.set(1, 0, 3, dark);
      g.set(5, 0, 3, dark);
    });
  }
  if (kind === "bear") {
    return createVoxelModel(5, 6, 5, 0.08, (g, p) => {
      const fur = p.add("fur", 0xb37846);
      const bow = p.add("bow", 0xb82428);
      const eye = p.add("eye", 0x1e1916);
      g.fillBox(1, 0, 1, 3, 2, 3, fur);
      g.fillBox(1, 3, 1, 3, 5, 3, fur);
      g.set(0, 5, 2, fur);
      g.set(4, 5, 2, fur);
      g.set(2, 2, 3, bow);
      g.set(1, 4, 3, eye);
      g.set(3, 4, 3, eye);
    });
  }
  const colors = [
    [0xb82428, 0xf2d16b],
    [0x1b6b43, 0xe8c36c],
    [0x2563eb, 0xfef3c7],
  ];
  const [boxHex, ribHex] = colors[kind % colors.length];
  return createVoxelModel(5, 5, 5, 0.085, (g, p) => {
    const box = p.add("box", boxHex);
    const rib = p.add("rib", ribHex);
    g.fillBox(0, 0, 0, 4, 4, 4, (x, y, z) => (x === 2 || z === 2 ? rib : box));
  });
}

/**
 * Builds a cute Micro-Voxel Reindeer for the Snowy Courtyard Corral!
 */
function buildVoxelReindeer() {
  return createVoxelModel(9, 9, 5, 0.095, (g, p) => {
    const brown = p.add("brown", 0x7c4e2d);
    const tan = p.add("tan", 0xb88b5e);
    const horn = p.add("horn", 0xd8c39e);
    const nose = p.add("nose", 0xe63946, { emissive: true });
    // Legs
    for (const [lx, lz] of [[1, 1], [1, 3], [6, 1], [6, 3]]) g.fillBox(lx, 0, lz, lx, 2, lz, brown);
    // Body
    g.fillBox(1, 3, 1, 6, 4, 3, brown);
    g.set(0, 4, 2, tan); // Tail
    // Neck & Head
    g.fillBox(6, 5, 1, 7, 6, 3, brown);
    g.set(8, 5, 2, nose); // Rudolph nose!
    // Antlers
    g.fillBox(6, 7, 1, 6, 8, 1, horn);
    g.fillBox(6, 7, 3, 6, 8, 3, horn);
  });
}

/**
 * Floating Crisp Canvas Sprite Badge above each AI Agent in 3D space.
 */
function createNameTag(title, subtitle) {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 68;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = "rgba(20, 26, 33, 0.84)";
  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 56, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(232, 195, 108, 0.65)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = "#f9f3e5";
  ctx.font = "700 21px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title.slice(0, 20), 128, 30);

  ctx.fillStyle = "#e8c36c";
  ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(subtitle.slice(0, 26), 128, 50);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
  );
  sprite.renderOrder = 999;
  sprite.scale.set(1.55, 0.42, 1);
  sprite.position.y = 2.08;
  return sprite;
}

export async function initWorkshop3D() {
  const canvas = document.getElementById("workshopCanvas");
  if (!canvas) return;

  // 1. Load Live Agents from FastAPI or Static Snapshot
  let sceneData = {
    halted: false,
    giving_lockbox_cents: 0,
    agents: DEFAULT_AGENTS,
    activity_feed: [],
  };
  try {
    const liveRes = await fetch("/api/workshop/scene");
    if (liveRes.ok) sceneData = await liveRes.json();
    else throw new Error("static mode");
  } catch (_) {
    try {
      const snapRes = await fetch("./workshop-snapshot.json", { cache: "no-store" });
      if (snapRes.ok) sceneData = await snapRes.json();
    } catch (_) {}
  }
  const agents = sceneData.agents && sceneData.agents.length ? sceneData.agents : DEFAULT_AGENTS;

  // 2. Renderer, Twilight Aurora Scene & Camera
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f1a28);
  scene.fog = new THREE.FogExp2(0x0f1a28, 0.014);

  const camera = new THREE.PerspectiveCamera(44, canvas.clientWidth / 560, 0.1, 140);
  camera.position.set(...CAMERA_PRESETS.all.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(...CAMERA_PRESETS.all.target);
  controls.minDistance = 4.5;
  controls.maxDistance = 36;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;

  // 3. Cinema Warm-vs-Cool Voxel Lighting (Arctic Moon + Flickering Hearth + Floor Lanterns!)
  scene.add(new THREE.HemisphereLight(0x9fc5e8, 0x3b2618, 0.72));

  const moonDir = new THREE.DirectionalLight(0xcbe4ff, 1.05);
  moonDir.position.set(-14, 24, 18);
  moonDir.castShadow = true;
  moonDir.shadow.mapSize.set(1024, 1024);
  moonDir.shadow.camera.left = -18;
  moonDir.shadow.camera.right = 18;
  moonDir.shadow.camera.top = 18;
  moonDir.shadow.camera.bottom = -16;
  moonDir.shadow.bias = -0.0005;
  scene.add(moonDir);

  // Warm interior hearth & floor glow lights
  const hearthPos = new THREE.Vector3(0, 1.6, -5.0);
  const hearthLight = new THREE.PointLight(0xff8c36, 4.2, 16, 1.5);
  hearthLight.position.copy(hearthPos);
  scene.add(hearthLight);

  const floor2Light = new THREE.PointLight(0xffd280, 2.8, 15, 1.4);
  floor2Light.position.set(1.2, 5.8, -2.5);
  scene.add(floor2Light);

  const floor3Light = new THREE.PointLight(0xffd269, 3.2, 14, 1.4);
  floor3Light.position.set(0.5, 8.8, -3.0);
  scene.add(floor3Light);

  const lockboxLight = new THREE.PointLight(0xffc940, 2.5, 8, 1.5);
  lockboxLight.position.set(2.9, 8.2, -3.5);
  scene.add(lockboxLight);

  // Subtle Emerald-and-Gold Northern Lights Ribbon in Background Sky
  const auroraGroup = new THREE.Group();
  const auroraMat = new THREE.MeshBasicMaterial({
    color: 0x38d39f,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(36, 4.5, 16, 1), auroraMat);
    ribbon.position.set(-4 + i * 6, 16 + i * 1.4, -22 - i * 3);
    ribbon.rotation.y = (i - 1) * 0.22;
    auroraGroup.add(ribbon);
  }
  scene.add(auroraGroup);

  // 4. BUILD THE MICRO-VOXEL WORKSHOP WORLD!
  const worldGrid = buildWorkshopVoxelWorld();
  const worldMesh = worldGrid.buildMesh({ ao: true, roughness: 0.87, metalness: 0.04 });
  scene.add(worldMesh);

  // Update Voxel Engine Stats Badge in HUD
  const statsEl = document.getElementById("voxelStatsBadge");
  if (statsEl && worldMesh.userData.voxelStats) {
    const { solidVoxels, exposedQuads } = worldMesh.userData.voxelStats;
    statsEl.textContent = `${solidVoxels.toLocaleString()} micro-voxels · ${exposedQuads.toLocaleString()} culled quads`;
  }

  // 5. ANIMATED VOXEL PROPS (Sleigh, Spinning Brass Gears, Fire Flames, Conveyor Parcels, Reindeer)
  const sleigh = buildVoxelSleigh();
  const sleighPos = worldGrid.voxelToWorld(12, 3, 55);
  sleigh.position.copy(sleighPos);
  sleigh.rotation.y = 0.25;
  scene.add(sleigh);

  // Reindeer in Right Courtyard Corral
  const reindeerList = [];
  for (const [rx, rz, rot] of [[73, 54, -0.5], [78, 57, -1.2]]) {
    const rMesh = buildVoxelReindeer();
    rMesh.position.copy(worldGrid.voxelToWorld(rx, 2, rz));
    rMesh.rotation.y = rot;
    scene.add(rMesh);
    reindeerList.push({ mesh: rMesh, baseY: rMesh.position.y, phase: rx });
  }

  // Spinning Brass Voxel Gears on Floor 2 Back-Right Wall
  const gear1 = buildVoxelGear(7);
  gear1.position.copy(worldGrid.voxelToWorld(54, 21, 11));
  const gear2 = buildVoxelGear(5);
  gear2.position.copy(worldGrid.voxelToWorld(61, 18, 11));
  scene.add(gear1, gear2);

  // Animated Hearth Fire Flame Cubes
  const flameCubes = [];
  const flameGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffa62b : 0xffe478 });
    const f = new THREE.Mesh(flameGeo, mat);
    const fp = worldGrid.voxelToWorld(41 + (i % 5), 3.4, 11.4 + (i % 2) * 0.4);
    f.position.copy(fp);
    f.userData.baseY = fp.y;
    f.userData.phase = i * 1.1;
    scene.add(f);
    flameCubes.push(f);
  }

  // Moving Voxel Parcels (Gifts, Wooden Trains, Teddy Bears) on Floor 2 Conveyor Belt
  const conveyorStart = worldGrid.voxelToWorld(49, FLOOR2_VY + 2, 32.5);
  const conveyorEnd = worldGrid.voxelToWorld(60, FLOOR2_VY + 2, 32.5);
  const conveyorItems = [];
  const parcelKinds = [0, "train", 1, "bear", 2];
  for (let i = 0; i < parcelKinds.length; i++) {
    const item = buildConveyorParcel(parcelKinds[i]);
    const t = i / parcelKinds.length;
    item.position.lerpVectors(conveyorStart, conveyorEnd, t);
    item.userData.t = t;
    scene.add(item);
    conveyorItems.push(item);
  }

  // Falling Micro-Voxel Cube Snowflakes!
  const snowCount = 260;
  const snowGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const snowMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  const snowData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < snowCount; i++) {
    snowData.push({
      x: (Math.random() - 0.5) * 32,
      y: Math.random() * 18,
      z: (Math.random() - 0.5) * 26,
      spd: 0.018 + Math.random() * 0.02,
      drift: Math.random() * Math.PI * 2,
    });
  }
  scene.add(snowInst);

  // 6. SPAWN ANIMATED LIVE AI AGENTS ON THEIR ASSIGNED FLOORS
  const aiCharacters = [];
  const floorSlots = {
    3: [
      { desk: worldGrid.voxelToWorld(39, FLOOR3_VY, 18), roam: worldGrid.voxelToWorld(47, FLOOR3_VY, 26) },
      { desk: worldGrid.voxelToWorld(50, FLOOR3_VY, 22), roam: worldGrid.voxelToWorld(32, FLOOR3_VY, 26) },
    ],
    2: [
      { desk: worldGrid.voxelToWorld(31, FLOOR2_VY, 21), roam: worldGrid.voxelToWorld(45, FLOOR2_VY, 20) },
      { desk: worldGrid.voxelToWorld(53, FLOOR2_VY, 26), roam: worldGrid.voxelToWorld(35, FLOOR2_VY, 32) },
    ],
    1: [
      { desk: worldGrid.voxelToWorld(27, FLOOR1_VY, 22), roam: worldGrid.voxelToWorld(37, FLOOR1_VY, 26) },
      { desk: worldGrid.voxelToWorld(27, FLOOR1_VY, 36), roam: worldGrid.voxelToWorld(45, FLOOR1_VY, 30) },
      { desk: worldGrid.voxelToWorld(52, FLOOR1_VY, 23), roam: worldGrid.voxelToWorld(42, FLOOR1_VY, 22) },
    ],
  };
  const usedFloorSlots = { 1: 0, 2: 0, 3: 0 };

  agents.forEach((ag, idx) => {
    const fl = ag.floor || 1;
    const isSanta = ag.id === "santa-director" || ag.lane === "governance";
    const list = floorSlots[fl] || floorSlots[1];
    const slot = list[usedFloorSlots[fl] % list.length];
    usedFloorSlots[fl]++;

    const coatHex = isSanta ? 0xb52227 : ag.tier === 2 ? 0x1b6b43 : ag.tier === 1 ? 0x2a7b58 : 0x3b8c6e;
    const hatHex = isSanta ? 0xb52227 : ag.tier === 2 ? 0xb52227 : 0x1b6b43;
    const trimHex = isSanta ? 0xf7f3ea : 0xe8c36c;

    const mesh = buildVoxelCharacter({ isSanta, coatHex, hatHex, trimHex });
    mesh.position.copy(slot.desk);
    mesh.userData.agent = ag;
    mesh.add(createNameTag(ag.name, `${ag.status} · Floor ${fl}`));
    scene.add(mesh);

    aiCharacters.push({
      mesh,
      agent: ag,
      isSanta,
      home: slot.desk.clone(),
      roam: slot.roam.clone(),
      phase: idx * 1.9,
    });
  });

  // 7. PLAYABLE 3RD-PERSON EXPLORER ELF AVATAR (Concept B Hero!)
  const playerMesh = buildVoxelCharacter({
    isPlayer: true,
    coatHex: 0x1e7a48,
    hatHex: 0x165e37,
    trimHex: 0xe6b84c,
    hasLantern: true,
    hasBackpack: true,
  });
  const playerSpawn = worldGrid.voxelToWorld(43, FLOOR1_VY, 48);
  playerMesh.position.copy(playerSpawn);
  playerMesh.rotation.y = Math.PI; // Facing into the glowing workshop!
  scene.add(playerMesh);

  const playerState = {
    mode: "diorama", // "diorama" | "thirdperson"
    pos: playerSpawn.clone(),
    velY: 0,
    grounded: true,
    facingYaw: Math.PI,
    camYaw: Math.PI,
    camPitch: 0.34,
    draggingLook: false,
    lastMouseX: 0,
    lastMouseY: 0,
    walkAnim: 0,
    nearestAgent: null,
  };

  // Keyboard & Pointer controls for 3rd-Person Mode
  const keys = new Set();
  const isTypingInForm = () => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  };

  window.addEventListener("keydown", (e) => {
    if (isTypingInForm()) return;
    const k = e.key.toLowerCase();
    if (playerState.mode === "thirdperson") {
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift", "q", "e"].includes(k)) {
        keys.add(k);
        if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      }
      if (k === "f" && playerState.nearestAgent) {
        selectAgent(playerState.nearestAgent, false);
      }
      if (k === "escape") setCameraMode("diorama");
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener("pointerdown", (e) => {
    if (playerState.mode === "thirdperson") {
      playerState.draggingLook = true;
      playerState.lastMouseX = e.clientX;
      playerState.lastMouseY = e.clientY;
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (playerState.mode === "thirdperson" && playerState.draggingLook) {
      const dx = e.clientX - playerState.lastMouseX;
      const dy = e.clientY - playerState.lastMouseY;
      playerState.lastMouseX = e.clientX;
      playerState.lastMouseY = e.clientY;
      playerState.camYaw -= dx * 0.007;
      playerState.camPitch = Math.max(0.12, Math.min(0.85, playerState.camPitch + dy * 0.005));
    }
  });
  window.addEventListener("pointerup", () => {
    playerState.draggingLook = false;
  });

  // 8. INSPECTOR & HYBRID MODE UI WIRING
  const rosterEl = document.getElementById("workshopRoster");
  const detailEl = document.getElementById("agentInspectorDetail");
  const overlayEl = document.getElementById("viewportOverlayHint");
  const modeBtn = document.getElementById("toggleThirdPersonBtn");
  const dpadEl = document.getElementById("thirdPersonDpad");

  // Smooth Camera Transitions (Diorama Mode)
  let camTargetPos = null;
  let camTargetLook = null;

  function focusFloor(floorKey) {
    if (playerState.mode === "thirdperson") {
      // In 3rd-person mode, floor buttons act as instant Elf Teleport Pads!
      const warps = {
        all: worldGrid.voxelToWorld(43, FLOOR1_VY, 48),
        courtyard: worldGrid.voxelToWorld(27, FLOOR1_VY, 54),
        1: worldGrid.voxelToWorld(43, FLOOR1_VY, 32),
        2: worldGrid.voxelToWorld(35, FLOOR2_VY, 26),
        3: worldGrid.voxelToWorld(43, FLOOR3_VY, 28),
      };
      const dest = warps[floorKey] || warps.all;
      playerState.pos.copy(dest);
      playerState.velY = 0;
      playerMesh.position.copy(dest);
      return;
    }
    const preset = CAMERA_PRESETS[floorKey] || CAMERA_PRESETS.all;
    camTargetPos = new THREE.Vector3(...preset.pos);
    camTargetLook = new THREE.Vector3(...preset.target);
    document.querySelectorAll(".floor-btn").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.floor === String(floorKey));
      b.classList.toggle("btn-ghost", b.dataset.floor !== String(floorKey));
    });
  }

  function setCameraMode(nextMode) {
    playerState.mode = nextMode;
    const is3p = nextMode === "thirdperson";
    controls.enabled = !is3p;
    camTargetPos = null;
    camTargetLook = null;
    keys.clear();

    if (modeBtn) {
      modeBtn.textContent = is3p ? "Exit to Diorama View" : "Walk as 3rd-Person Elf";
      modeBtn.className = `btn btn-sm ${is3p ? "btn-accent" : "btn-primary"}`;
    }
    if (overlayEl) {
      overlayEl.textContent = is3p
        ? "3rd-Person Elf Mode · WASD/Arrows to walk & climb stairs · Drag or Q/E to look · Space to jump · Click or F to inspect Elves"
        : "Micro-Voxel Diorama · Drag to orbit · Scroll to zoom · Click Santa/Elves or enter 3rd-Person Elf Mode";
    }
    if (dpadEl) {
      dpadEl.classList.toggle("hidden", !is3p);
    }
    if (!is3p) {
      focusFloor("all");
    }
  }

  if (modeBtn) {
    modeBtn.addEventListener("click", () => {
      setCameraMode(playerState.mode === "thirdperson" ? "diorama" : "thirdperson");
    });
  }

  // Optional Touch / Click Mini D-Pad buttons for 3rd-person movement
  document.querySelectorAll("[data-move-key]").forEach((btn) => {
    const mk = btn.dataset.moveKey;
    const down = (ev) => {
      ev.preventDefault();
      keys.add(mk);
    };
    const up = () => keys.delete(mk);
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
  });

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
    if (moveCamera && playerState.mode === "diorama") {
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

  document.querySelectorAll(".floor-btn").forEach((btn) => {
    btn.addEventListener("click", () => focusFloor(btn.dataset.floor));
  });
  controls.addEventListener("start", () => {
    camTargetPos = null;
    camTargetLook = null;
  });

  // Click Picking in 3D via Raycaster
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const roots = aiCharacters.map((c) => c.mesh);
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj.parent && !obj.userData.agent) obj = obj.parent;
      if (obj.userData.agent) selectAgent(obj.userData.agent, playerState.mode === "diorama");
    }
  });

  // Responsive Full-Height Resize
  function handleResize() {
    const parent = canvas.parentElement;
    const w = Math.max(320, parent.clientWidth);
    const h = Math.max(560, parent.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  handleResize();
  window.addEventListener("resize", handleResize);
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    new ResizeObserver(handleResize).observe(canvas.parentElement);
  }

  // 9. MAIN 60 FPS VOXEL GAME LOOP
  const clock = new THREE.Clock();
  const desiredCamPos = new THREE.Vector3();
  const desiredCamLook = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    // Flickering Cozy Fireplace & Pulsing Golden Lockbox
    hearthLight.intensity = 3.8 + Math.sin(t * 9.5) * 0.45 + Math.cos(t * 15.2) * 0.25;
    lockboxLight.intensity = 2.2 + Math.sin(t * 2.6) * 0.7;

    flameCubes.forEach((fc) => {
      const f = Math.sin(t * 11 + fc.userData.phase);
      fc.position.y = fc.userData.baseY + (f + 1) * 0.14;
      const sc = 0.75 + (f + 1) * 0.22;
      fc.scale.set(sc, sc * 1.25, sc);
    });

    // Spinning Brass Voxel Gears
    gear1.rotation.z = t * 0.75;
    gear2.rotation.z = -t * 1.05;

    // Subtle Aurora Wave
    auroraGroup.children.forEach((rib, idx) => {
      rib.position.y = 16 + idx * 1.4 + Math.sin(t * 0.5 + idx) * 0.55;
    });

    // Conveyor Belt Moving Voxel Gifts, Trains & Teddy Bears
    conveyorItems.forEach((item) => {
      item.userData.t = (item.userData.t + dt * 0.14) % 1;
      item.position.lerpVectors(conveyorStart, conveyorEnd, item.userData.t);
      item.rotation.y = Math.sin(t * 1.5 + item.userData.t * 6) * 0.14;
    });

    // Reindeer gentle breathing / head nod
    reindeerList.forEach((r) => {
      r.mesh.position.y = r.baseY + Math.sin(t * 2.2 + r.phase) * 0.025;
    });

    // Falling Tiny-Cube Snowflakes
    for (let i = 0; i < snowCount; i++) {
      const s = snowData[i];
      s.y -= s.spd;
      if (s.y < 0.2) s.y = 17.5;
      dummy.position.set(s.x + Math.sin(t * 0.8 + s.drift) * 0.35, s.y, s.z + Math.cos(t * 0.6 + s.drift) * 0.35);
      dummy.rotation.set(t + s.drift, t * 0.7, 0);
      dummy.updateMatrix();
      snowInst.setMatrixAt(i, dummy.matrix);
    }
    snowInst.instanceMatrix.needsUpdate = true;

    // Articulated AI Santa & Elves patrolling their floors
    aiCharacters.forEach((c) => {
      const cycle = (Math.sin(t * 0.42 + c.phase) + 1) / 2;
      const walkWeight = cycle > 0.62 ? (cycle - 0.62) / 0.38 : 0;
      c.mesh.position.lerpVectors(c.home, c.roam, walkWeight);
      const rig = c.mesh.userData.rig;
      if (walkWeight > 0.03 && walkWeight < 0.97) {
        const swing = Math.sin(t * 10 + c.phase) * 0.45;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -swing * 0.7;
        rig.rightArm.rotation.x = swing * 0.7;
        c.mesh.position.y += Math.abs(Math.sin(t * 10 + c.phase)) * 0.05;
        const target = cycle > 0.81 ? c.home : c.roam;
        c.mesh.lookAt(target.x, c.mesh.position.y, target.z);
      } else {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.leftArm.rotation.x = Math.sin(t * 4 + c.phase) * 0.12;
        rig.rightArm.rotation.x = -Math.sin(t * 4 + c.phase) * 0.12;
        c.mesh.rotation.y = Math.PI;
      }
    });

    // 3rd-Person Playable Explorer Elf Physics & Over-the-Shoulder Camera!
    const pRig = playerMesh.userData.rig;
    if (playerState.mode === "thirdperson") {
      if (keys.has("q")) playerState.camYaw += 2.0 * dt;
      if (keys.has("e")) playerState.camYaw -= 2.0 * dt;

      let moveFwd = 0;
      let moveRight = 0;
      if (keys.has("w") || keys.has("arrowup")) moveFwd += 1;
      if (keys.has("s") || keys.has("arrowdown")) moveFwd -= 1;
      if (keys.has("d") || keys.has("arrowright")) moveRight += 1;
      if (keys.has("a") || keys.has("arrowleft")) moveRight -= 1;

      const isMoving = moveFwd !== 0 || moveRight !== 0;
      const speed = keys.has("shift") ? 6.2 : 3.9;

      if (isMoving) {
        const len = Math.hypot(moveFwd, moveRight);
        const nf = moveFwd / len;
        const nr = moveRight / len;
        // Forward vector in XZ from camYaw (facing +Z when yaw=0, -Z when yaw=PI)
        const fwdX = Math.sin(playerState.camYaw);
        const fwdZ = Math.cos(playerState.camYaw);
        const rightX = -Math.cos(playerState.camYaw);
        const rightZ = Math.sin(playerState.camYaw);

        const dx = (fwdX * nf + rightX * nr) * speed * dt;
        const dz = (fwdZ * nf + rightZ * nr) * speed * dt;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - playerState.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerState.facingYaw += diff * Math.min(1, dt * 12);

        const resolved = worldGrid.resolvePlayerMove(
          playerState.pos,
          playerState.pos.x + dx,
          playerState.pos.z + dz
        );
        playerState.pos.x = resolved.x;
        playerState.pos.z = resolved.z;

        // Smooth stair-up & gravity down
        if (playerState.grounded && resolved.groundY > playerState.pos.y) {
          playerState.pos.y = resolved.groundY;
        }
        playerState.walkAnim += dt * (keys.has("shift") ? 14 : 10);
      }

      // Vertical gravity + Jump (Space)
      const groundCheck = worldGrid.resolvePlayerMove(playerState.pos, playerState.pos.x, playerState.pos.z);
      if (keys.has(" ") && playerState.grounded) {
        playerState.velY = 5.4;
        playerState.grounded = false;
      }
      playerState.velY -= 15.0 * dt;
      playerState.pos.y += playerState.velY * dt;
      if (playerState.pos.y <= groundCheck.groundY) {
        playerState.pos.y = groundCheck.groundY;
        playerState.velY = 0;
        playerState.grounded = true;
      }

      playerMesh.position.copy(playerState.pos);
      playerMesh.rotation.y = playerState.facingYaw;

      // Animate Elf limbs + lantern swing
      if (isMoving) {
        const sw = Math.sin(playerState.walkAnim) * 0.55;
        pRig.leftLeg.rotation.x = sw;
        pRig.rightLeg.rotation.x = -sw;
        pRig.leftArm.rotation.x = -sw * 0.7;
        pRig.rightArm.rotation.x = 0.25 + sw * 0.25;
      } else {
        pRig.leftLeg.rotation.x *= 0.8;
        pRig.rightLeg.rotation.x *= 0.8;
        pRig.leftArm.rotation.x *= 0.8;
        pRig.rightArm.rotation.x = 0.22 + Math.sin(t * 2.5) * 0.05;
      }

      // Over-the-Shoulder 3rd-Person Game Camera
      const camDist = 5.2;
      const horiz = Math.cos(playerState.camPitch) * camDist;
      const vert = Math.sin(playerState.camPitch) * camDist + 1.65;
      desiredCamPos.set(
        playerState.pos.x - Math.sin(playerState.camYaw) * horiz,
        playerState.pos.y + vert,
        playerState.pos.z - Math.cos(playerState.camYaw) * horiz
      );
      desiredCamLook.set(
        playerState.pos.x + Math.sin(playerState.camYaw) * 1.4,
        playerState.pos.y + 1.25,
        playerState.pos.z + Math.cos(playerState.camYaw) * 1.4
      );
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 8.5));
      camera.lookAt(desiredCamLook);

      // Proximity auto-detect nearest AI Elf for quick [F] inspection
      let closest = null;
      let closestDist = 3.2;
      for (const c of aiCharacters) {
        const d = c.mesh.position.distanceTo(playerState.pos);
        if (d < closestDist) {
          closestDist = d;
          closest = c.agent;
        }
      }
      if (closest && closest !== playerState.nearestAgent) {
        playerState.nearestAgent = closest;
        selectAgent(closest, false);
      } else if (!closest) {
        playerState.nearestAgent = null;
      }
    } else {
      // Diorama Orbit Mode: Explorer Elf idles welcomingly by the front door
      pRig.rightArm.rotation.x = 0.25 + Math.sin(t * 2.5) * 0.08;
      if (camTargetPos && camTargetLook) {
        camera.position.lerp(camTargetPos, 0.07);
        controls.target.lerp(camTargetLook, 0.07);
        if (camera.position.distanceTo(camTargetPos) < 0.08) {
          camTargetPos = null;
          camTargetLook = null;
        }
      }
      controls.update();
    }

    renderer.render(scene, camera);
  }
  animate();
}
