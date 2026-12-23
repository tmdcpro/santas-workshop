/* Santa Claws — Expanded 3D Micro-Voxel North Pole Village & Playable 3rd-Person Elf World
   Upgrades v2:
   #1 Higher-Fidelity Lighting & Post-Processing:
      - Selective HDR UnrealBloomPass (golden glow on moon, tree star, hearth, lanterns, cottage windows)
      - Full Arctic Moon, twinkling starfield, Northern Lights aurora, volumetric window light shafts, chimney smoke
   #2 Expanded North Pole Village & Finer Micro-Voxel Detail:
      - Sweeping snow-capped Voxel Alpine Mountain Ring & pine groves
      - Towering Giant Town Square Christmas Tree + data-driven Elf Pod Cottages & Expansion Plots
      - Rich Workshop interior: 3 meshed Create-Mod brass gears, Nutcrackers, Gift Cart, chugging Floor 1 Toy Train
      - One-click Minecraft .mcfunction blueprint export
   #3 Interactive Gameplay & Live AI Activity:
      - Live floating AI thought/activity bubbles synced from /api/workshop/scene
      - Walk-up [F] / click-to-interact world stations (Craft Shop, Bounty Forge, Post Office, Golden Lockbox, Plots)
      - Full-village walkable 3rd-Person Explorer Elf mode with handheld glowing lantern + Diorama Orbit views
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { OrbitControls } from "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "https://esm.sh/three@0.170.0/examples/jsm/postprocessing/OutputPass.js";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";
import {
  buildVillageValleyFloor,
  buildGiantVillageTree,
  buildVillageBuilding,
  buildAlpineMountainRing,
  buildNutcracker,
  buildGiftCart,
  buildMiniatureToyTrain,
  buildMoonlightShafts,
  buildWaterwheelSawmill,
  buildSleighHangar,
  buildSantaClawsExpressSystem,
  buildPlaceableStructure,
} from "./village-builders.js";
import {
  buildRearClocktowerHall,
  buildSteampunkPipeFacade,
  buildElevatedSkybridge,
  buildTriadFoundryWing,
  buildCliffsideWaterfalls,
  buildDoubleTrestleMine,
  buildSleighRunwayAndFence,
  buildReindeerSleighTeam,
} from "./complex-factory.js";
import {
  buildPaintedSkyDome,
  buildSnowLightPools,
  buildHolidayMarketStall,
  buildStreetClutterCluster,
} from "./atmosphere-kit.js";
import { hydrateManifestHeroModels, loadHeroAssetFromFile } from "./hero-asset-loader.js";
import { MasterSitePlanScroll } from "./site-plan-scroll.js";

const VOXEL_SIZE = 0.25;
const GRID_X = 88;
const GRID_Y = 48;
const GRID_Z = 68;

const FLOOR1_VY = 2;
const FLOOR2_VY = 15;
const FLOOR3_VY = 28;

const CAMERA_PRESETS = {
  village: { pos: [-2.0, 21.0, 56.5], target: [1.5, 9.2, 2.0] },
  all: { pos: [16.5, 13.0, 18.8], target: [0.0, 4.4, -0.5] },
  3: { pos: [8.4, 11.8, 8.8], target: [0.0, 8.2, -2.5] },
  2: { pos: [11.2, 8.2, 10.6], target: [0.6, 4.9, -1.8] },
  1: { pos: [10.2, 4.8, 11.4], target: [-0.4, 1.8, -1.6] },
  plaza: { pos: [-6.5, 10.5, 31.5], target: [6.0, 3.6, 17.5] },
  express: { pos: [19.0, 12.5, 49.0], target: [6.0, 2.5, 34.0] },
  mine: { pos: [14.0, 13.0, 20.5], target: [24.5, 4.5, 2.5] },
  foundry: { pos: [20.5, 13.5, 19.0], target: [14.5, 5.5, -1.0] },
  sawmill: { pos: [-32.5, 12.0, 15.0], target: [-21.0, 3.2, 1.2] },
  hangar: { pos: [-22.5, 11.5, 31.5], target: [-14.5, 3.2, 16.5] },
};

const BUILDING_PLACEMENT = {
  "holiday-craft-shop": { x: -2.2, z: 13.8, rotY: 0.52 },
  "bounty-guildhall": { x: 14.5, z: 13.2, rotY: -0.58 },
  "post-office": { x: 20.8, z: 20.5, rotY: -0.82 },
  "expansion-plot-east": { x: 24.5, z: 28.5, rotY: -0.65 },
  "expansion-plot-west": { x: -26.5, z: 26.5, rotY: 0.65 },
};

const LOCAL_BUILDS_KEY = "santa_claws_village_builds_v1";
const BUILD_CATALOG = {
  elf_cottage: {
    label: "Elf Pod Cottage",
    role: "Tier 2 · Product & Craft Pod",
    note: "Houses a new Elf craft team shipping real-world tools",
    footprint: [6.2, 5.4],
  },
  boiler_annex: {
    label: "Steampunk Boiler Annex",
    role: "Compute & LLM Router Annex",
    note: "Expands steam power & free-tier LLM compute routing",
    footprint: [4.5, 4.5],
  },
  sawmill_cabin: {
    label: "Timber Sawmill Cabin",
    role: "Vault Skills & Open-Source Timber",
    note: "Processes raw forest timber & reusable Elf skills",
    footprint: [5.5, 4.8],
  },
  mine_outpost: {
    label: "Coal & Crystal Minehead",
    role: "Tier 0 Forager & Naughty Coal Mine",
    note: "Extracts free-tier resources & Virtual Coal supply",
    footprint: [4.0, 4.0],
  },
  pine_grove: {
    label: "Snowy Alpine Pine Grove",
    role: "North Pole Forest Expansion",
    note: "Adds snow-dusted evergreens to the complex valley",
    footprint: [3.8, 3.8],
  },
  lamp_post: {
    label: "Festive Double Lantern",
    role: "Village Plaza Lighting",
    note: "Illuminates snowy avenues with warm holiday bloom",
    footprint: [1.6, 1.6],
  },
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
    thought: "Guarding 70% Christmas Lockbox & Nice/Naughty Scroll",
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
    thought: "Polishing Secret Santa Studio & loading gifts onto conveyor",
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
    thought: "Scanning 0-PR Algora bounties & running sandbox evals",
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
    thought: "Foraging $0 free-tier APIs & crystallizing Vault skills",
    status: "SCOUTING",
    revenue_cents: 0,
    fitness_score: 8.5,
  },
];

const DEFAULT_BUILDINGS = [
  {
    id: "grand-workshop",
    name: "Grand Santa's Workshop Hall",
    kind: "workshop_hall",
    status: "ACTIVE",
    tier_owner: "All Tiers (0–3)",
    summary: "3-story cutaway hub: Floor 1 Hearth & Train, Floor 2 Conveyor & Gears, Floor 3 Santa's Observatory & Lockbox.",
    action_label: "Inspect 12 Days Lockbox",
    action_type: "lockbox",
  },
  {
    id: "holiday-craft-shop",
    name: "Elves' Craft & Tools Shop",
    kind: "craft_shop",
    status: "ACTIVE",
    tier_owner: "Tier 2 · Holly-Crafter",
    summary: "Shipped Product #1: Free zero-server Secret Santa Draw & Holiday Gift Budget Planner.",
    action_label: "Open Secret Santa Studio",
    action_type: "link",
    action_url: "./studio-tools.html",
  },
  {
    id: "bounty-guildhall",
    name: "Bounty Forge & Code Guildhall",
    kind: "bounty_forge",
    status: "ACTIVE",
    tier_owner: "Tier 1 · Tinsel-Tinkerer",
    summary: "Escrow-verified Algora & GitHub bounty hunter lodge running isolated Pi sandbox builds.",
    action_label: "Inspect Bounty Engineer",
    action_type: "agent",
    target_lane: "bounties",
  },
  {
    id: "post-office",
    name: "North Pole Scroll & Post Office",
    kind: "post_office",
    status: "ACTIVE",
    tier_owner: "Santa Director · Giving Engine",
    summary: "Collects Nice & Naughty inscriptions and dispatches 12 Days gifts & Virtual Coal.",
    action_label: "Sign Nice & Naughty Scroll",
    action_type: "scroll",
  },
  {
    id: "expansion-plot-east",
    name: "East Village Expansion Plot",
    kind: "growth_plot",
    status: "CONSTRUCTION",
    tier_owner: "Unlocks at 5 Active Elves / Pod #2",
    summary: "Cleared cobblestone foundation ready to materialize the next Elf Pod cottage as the Workshop scales.",
    action_label: "View Growth Roadmap",
    action_type: "growth",
  },
  {
    id: "expansion-plot-west",
    name: "West Federated Node Cabin Plot",
    kind: "growth_plot",
    status: "PLANNED",
    tier_owner: "Unlocks at 6 Vault Skills",
    summary: "Reserved North Pole plot for a community-hosted federated Santa Claws workshop node.",
    action_label: "View Growth Roadmap",
    action_type: "growth",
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
  p.add("snow", 0xeaf2f8, { jitter: 0.025 });
  p.add("snowShadow", 0xcbdbe8, { jitter: 0.02 });
  p.add("cobble", 0x7a746c, { jitter: 0.06 });
  p.add("cobbleDark", 0x5c5750, { jitter: 0.05 });
  p.add("pineLeaf", 0x1b4d34, { jitter: 0.05 });
  p.add("pineDark", 0x133826, { jitter: 0.04 });

  p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
  p.add("timberMid", 0x73492c, { jitter: 0.045 });
  p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
  p.add("plankWarm", 0x885c37, { jitter: 0.04 });
  p.add("plaster", 0xe9dcc6, { jitter: 0.025 });
  p.add("stone", 0x87827b, { jitter: 0.06 });
  p.add("brick", 0x9e4234, { jitter: 0.055 });
  p.add("shingle", 0x4c372a, { jitter: 0.04 });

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

  // HDR emissive voxels (bloom > 1.0 triggers selective UnrealBloomPass halo!)
  p.add("frostGlow", 0x92cdf5, { emissive: true, bloom: 1.35, jitter: 0.02 });
  p.add("lanternGlow", 0xffd782, { emissive: true, bloom: 1.85, jitter: 0.01 });
  p.add("fireCore", 0xffe484, { emissive: true, bloom: 2.0, jitter: 0.02 });
  p.add("fireOrange", 0xff7b29, { emissive: true, bloom: 1.75, jitter: 0.03 });
  p.add("bulbRed", 0xff5464, { emissive: true, bloom: 1.7, jitter: 0.01 });
  p.add("bulbGold", 0xffe073, { emissive: true, bloom: 1.8, jitter: 0.01 });
  p.add("screenGlow", 0x62e6b8, { emissive: true, bloom: 1.5, jitter: 0.01 });
  p.add("vaultGlow", 0xffcc4d, { emissive: true, bloom: 2.0, jitter: 0.02 });
  return p;
}

/**
 * Sculpts the centerpiece 3-Story Cutaway Santa's Workshop Hall + immediate courtyard pads.
 */
function buildWorkshopVoxelWorld() {
  const pal = buildPalette();
  const M = (name) => pal.id(name);
  const grid = new VoxelGrid(GRID_X, GRID_Y, GRID_Z, VOXEL_SIZE, pal);

  // Ground snow slab (y=0..1 -> top surface world Y = 0.5)
  grid.fillBox(0, 0, 0, GRID_X - 1, 1, GRID_Z - 1, (x, y) => (y === 0 ? M("snowShadow") : M("snow")));

  // Main cobblestone walkway connecting Workshop front to the Town Square
  grid.fillBox(37, 1, 44, 50, 1, 67, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));
  grid.fillBox(19, 1, 52, 37, 1, 56, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));
  grid.fillBox(50, 1, 52, 68, 1, 56, (x, y, z) => ((x + z) % 3 === 0 ? M("cobbleDark") : M("cobble")));

  // Sleigh Launch Pad (left front courtyard)
  grid.fillBox(5, 1, 48, 20, 2, 61, (x, y) => (y === 2 ? (x % 3 === 0 ? M("plankWarm") : M("plankLight")) : M("timberDark")));
  for (let x = 5; x <= 20; x++) {
    grid.set(x, 3, 48, x % 3 === 0 ? M("timberDark") : M("timberMid"));
    grid.set(x, 3, 61, x % 3 === 0 ? M("timberDark") : M("timberMid"));
  }
  for (let z = 48; z <= 61; z++) {
    grid.set(5, 3, z, z % 3 === 0 ? M("timberDark") : M("timberMid"));
  }

  // Reindeer Corral (right front courtyard)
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

  // Courtyard Entrance Lampposts
  for (const [lx, lz] of [[35, 48], [52, 48], [21, 50], [66, 50]]) {
    grid.fillBox(lx, 2, lz, lx, 8, lz, M("iron"));
    grid.set(lx, 9, lz, M("lanternGlow"));
    grid.set(lx, 10, lz, M("iron"));
  }

  // Framing Snow-Dusted Pine Trees flanking the main Lodge
  const addPineTree = (tx, tz, height = 16, baseR = 5) => {
    grid.fillBox(tx, 2, tz, tx, 5, tz, M("timberDark"));
    for (let t = 0; t < 3; t++) {
      const yStart = 5 + t * Math.floor((height - 5) / 3);
      const h = Math.floor((height - 4) / 3) + 3;
      const r = Math.max(2, baseR - t * 1.3);
      grid.fillCone(tx, yStart, tz, h, r, 0.5, (x, y, z, dy) => {
        if (dy >= h - 2 || (dy === 0 && (x + z) % 2 === 0)) return M("snow");
        return (x + y + z) % 3 === 0 ? M("pineDark") : M("pineLeaf");
      });
    }
  };
  addPineTree(8, 20, 18, 5);
  addPineTree(10, 36, 15, 4.5);
  addPineTree(79, 20, 19, 5.5);
  addPineTree(77, 36, 15, 4.5);

  // MAIN 3-STORY TIMBER WORKSHOP LODGE (x=18..69, z=8..43)
  const LX0 = 18;
  const LX1 = 69;
  const LZ0 = 8;
  const LZ1 = 43;

  grid.fillBox(LX0 - 1, 1, LZ0 - 1, LX1 + 1, 1, LZ1 + 1, M("stone"));
  grid.fillBox(LX0 + 1, 1, LZ0 + 1, LX1 - 1, 1, LZ1, (x, y, z) =>
    z % 2 === 0 ? (x % 7 === 0 ? M("timberMid") : M("plankLight")) : M("plankWarm")
  );

  // Micro-Voxel Holiday Persian Rug
  grid.fillBox(30, 1, 20, 52, 1, 34, (x, y, z) => {
    const border = x === 30 || x === 52 || z === 20 || z === 34;
    const inner = x === 32 || x === 50 || z === 22 || z === 32;
    if (border || inner) return M("rugGold");
    return (x + z) % 4 === 0 ? M("rugGold") : M("rugRed");
  });

  // Timber-Framed Walls
  grid.fillBox(LX0, 2, LZ0, LX1, 33, LZ0 + 1, (x, y) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (x === LX0 || x === LX1 || x === 34 || x === 53) return M("timberDark");
    return M("plaster");
  });
  grid.fillBox(LX0, 2, LZ0, LX0 + 1, 33, LZ1, (x, y, z) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (z === LZ0 || z === LZ1 || z === 25) return M("timberDark");
    return M("plaster");
  });
  grid.fillBox(LX1 - 1, 2, LZ0, LX1, 33, 24, (x, y, z) => {
    if (y === 2 || y === 14 || y === 27 || y === 33) return M("timberDark");
    if (z === LZ0 || z === 24) return M("timberDark");
    return M("plaster");
  });
  grid.fillBox(LX0, 2, LZ1 - 1, LX0 + 1, 33, LZ1, M("timberDark"));
  grid.fillBox(LX1 - 1, 2, LZ1 - 1, LX1, 33, LZ1, M("timberDark"));

  // Arched Snow-Frosted Windows
  for (const wy of [4, 17]) {
    grid.buildArchedWindow(26, wy, LZ0 + 1, 7, 8, M("timberDark"), M("frostGlow"), "z");
    grid.buildArchedWindow(26, wy, LZ0, 7, 8, M("timberDark"), M("frostGlow"), "z");
    grid.buildArchedWindow(LX0 + 1, wy, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
    grid.buildArchedWindow(LX0, wy, 17, 7, 8, M("timberDark"), M("frostGlow"), "x");
    grid.buildArchedWindow(LX0 + 1, wy, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");
    grid.buildArchedWindow(LX0, wy, 34, 7, 8, M("timberDark"), M("frostGlow"), "x");
  }
  grid.buildArchedWindow(58, 4, LZ0 + 1, 7, 8, M("timberDark"), M("frostGlow"), "z");
  grid.buildArchedWindow(58, 4, LZ0, 7, 8, M("timberDark"), M("frostGlow"), "z");

  // GRAND STONE HEARTH FIREPLACE & BRICK CHIMNEY
  grid.fillBox(37, 2, 10, 49, 10, 13, (x, y, z) => ((x + y + z) % 3 === 0 ? M("cobbleDark") : M("stone")));
  grid.fillBox(36, 11, 10, 50, 11, 14, M("timberDark"));
  grid.carveBox(40, 2, 11, 46, 7, 14);
  grid.fillBox(40, 2, 11, 46, 2, 12, M("fireOrange"));
  grid.fillBox(41, 3, 11, 45, 3, 12, M("fireCore"));
  grid.fillBox(37, 12, 14, 49, 12, 14, (x) => (x % 3 === 0 ? M("bulbGold") : M("garland")));
  for (const sx of [38, 43, 48]) {
    grid.fillBox(sx, 9, 14, sx, 10, 14, M("crimson"));
    grid.set(sx, 11, 14, M("snow"));
  }
  grid.fillBox(40, 12, 10, 46, 46, 13, (x, y) => ((x + y) % 2 === 0 ? M("brick") : M("stone")));
  grid.fillBox(41, 13, 14, 45, 17, 14, (x, y) => {
    const d2 = (x - 43) ** 2 + (y - 15) ** 2;
    if (d2 >= 2 && d2 <= 5) return d2 === 4 && y === 13 ? M("crimson") : M("garland");
    return 0;
  });
  grid.fillBox(33, 2, 11, 36, 4, 13, M("timberMid"));

  // Workbenches & Packed Toy Shelves
  const buildWorkbench = (x0, y0, z0, w, d) => {
    for (const [lx, lz] of [[x0, z0], [x0 + w - 1, z0], [x0, z0 + d - 1], [x0 + w - 1, z0 + d - 1]]) {
      grid.fillBox(lx, y0, lz, lx, y0 + 2, lz, M("timberDark"));
    }
    grid.fillBox(x0, y0 + 3, z0, x0 + w - 1, y0 + 3, z0 + d - 1, M("plankLight"));
    grid.fillBox(x0 + 2, y0 + 4, z0 + 1, x0 + 4, y0 + 6, z0 + 1, M("iron"));
    grid.fillBox(x0 + 2, y0 + 5, z0 + 2, x0 + 4, y0 + 6, z0 + 2, M("screenGlow"));
    grid.set(x0 + w - 2, y0 + 4, z0 + 1, M("lanternGlow"));
    grid.set(x0 + 1, y0 + 4, z0 + d - 2, M("woodToy"));
    grid.set(x0 + w - 3, y0 + 4, z0 + d - 2, M("crimson"));
  };
  buildWorkbench(23, FLOOR1_VY, 15, 8, 5);
  buildWorkbench(23, FLOOR1_VY, 29, 8, 5);

  grid.fillBox(20, 2, 22, 21, 11, 27, (x, y, z) => {
    if (y % 3 === 0 || z === 22 || z === 27) return M("timberDark");
    const toys = [M("crimson"), M("bookBlue"), M("gold"), M("bookTeal"), M("woodToy")];
    return toys[(y * 5 + z * 3) % toys.length];
  });

  // FLOOR 2 MEZZANINE BALCONY & CONVEYOR GALLERY
  grid.fillBox(20, 14, 10, 39, 14, 38, (x) => (x % 3 === 0 ? M("plankWarm") : M("plankLight")));
  grid.fillBox(39, 14, 10, 68, 14, 24, (x, y, z) => (z % 3 === 0 ? M("plankWarm") : M("plankLight")));
  grid.fillBox(47, 14, 24, 68, 14, 41, (x) => (x % 3 === 0 ? M("plankWarm") : M("plankLight")));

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

  // Walkable Staircase #1 (Floor 1 -> Floor 2)
  grid.carveBox(62, 14, 16, 67, 14, 40);
  for (let s = 0; s < 13; s++) {
    const sy = FLOOR1_VY + s;
    const sz = 40 - s * 2;
    grid.fillBox(62, sy, sz - 1, 67, sy, sz, M("plankLight"));
    if (s > 0) grid.fillBox(62, sy - 1, sz - 1, 62, sy - 1, sz, M("timberDark"));
  }
  grid.fillBox(62, 14, 10, 67, 14, 15, M("plankLight"));

  buildWorkbench(27, FLOOR2_VY, 14, 9, 5);
  grid.fillBox(49, FLOOR2_VY, 30, 60, FLOOR2_VY + 1, 35, (x, y, z) =>
    y === FLOOR2_VY + 1 && z >= 31 && z <= 34 ? M("beltRubber") : x % 3 === 0 ? M("brass") : M("iron")
  );

  // FLOOR 3 SANTA'S ATTIC OBSERVATORY & GOLDEN LOCKBOX
  grid.fillBox(20, 27, 10, 67, 27, 33, (x, y, z) => (z % 2 === 0 ? M("plankLight") : M("plankWarm")));
  buildRailingX(26, 67, FLOOR3_VY, 33);

  // Walkable Staircase #2 (Floor 2 -> Floor 3)
  grid.carveBox(20, 27, 13, 25, 27, 34);
  for (let s = 0; s < 13; s++) {
    const sy = FLOOR2_VY + s;
    const sz = 36 - s * 2;
    grid.fillBox(20, sy, sz - 1, 25, sy, sz, M("plankLight"));
    if (s > 0) grid.fillBox(25, sy - 1, sz - 1, 25, sy - 1, sz, M("timberDark"));
  }
  grid.fillBox(20, 27, 10, 25, 27, 12, M("plankLight"));

  // Santa's Desk + Cascading Nice & Naughty Scroll
  grid.fillBox(34, FLOOR3_VY, 19, 44, FLOOR3_VY + 3, 24, (x, y) => (y === FLOOR3_VY + 3 ? M("plankLight") : M("timberDark")));
  grid.fillBox(37, FLOOR3_VY + 4, 21, 41, FLOOR3_VY + 4, 24, M("parchment"));
  grid.fillBox(37, FLOOR3_VY + 1, 25, 41, FLOOR3_VY + 3, 25, M("parchment"));
  grid.fillBox(38, FLOOR3_VY, 16, 40, FLOOR3_VY + 4, 17, M("crimson"));

  // Golden Christmas Giving Lockbox Vault
  grid.fillBox(52, FLOOR3_VY, 17, 58, FLOOR3_VY + 3, 21, (x, y, z) => {
    const edge = x === 52 || x === 58 || z === 17 || z === 21 || y === FLOOR3_VY + 3;
    if (y === FLOOR3_VY + 2 && z === 21 && x === 55) return M("vaultGlow");
    return edge ? M("gold") : M("timberDark");
  });
  grid.fillBox(53, FLOOR3_VY + 4, 18, 57, FLOOR3_VY + 4, 20, M("vaultGlow"));

  // Circular Frosted Attic Window
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= 10) {
        const m = d2 >= 7 || dx === 0 || dy === 0 ? M("timberDark") : M("frostGlow");
        grid.set(31 + dx, 33 + dy, LZ0, m);
        grid.set(31 + dx, 33 + dy, LZ0 + 1, m);
      }
    }
  }

  // Snow-Covered Gabled Roof + String Lights + Hanging Lanterns
  const roofCenterX = Math.floor((LX0 + LX1) / 2);
  for (let x = LX0 - 2; x <= LX1 + 2; x++) {
    const roofY = Math.max(33, 44 - Math.floor(Math.abs(x - roofCenterX) * 0.42));
    if (x >= LX0 && x <= LX1) grid.fillBox(x, 34, LZ0, x, roofY - 1, LZ0 + 1, M("plaster"));
    for (let z = LZ0 - 1; z <= 35; z++) {
      grid.set(x, roofY, z, M("shingle"));
      grid.set(x, roofY + 1, z, (x + z) % 7 === 0 ? M("snowShadow") : M("snow"));
    }
  }
  for (const rx of [25, 36, 48, 60]) grid.fillBox(rx, 33, LZ0 + 1, rx, 33, 35, M("timberDark"));
  for (let x = 21; x <= 67; x += 3) {
    const bulb = x % 6 === 0 ? M("bulbRed") : M("bulbGold");
    grid.set(x, 13, 38, bulb);
    grid.set(x, 26, 33, bulb);
    grid.set(x, 32, 35, bulb);
  }
  for (const [lx, yTop, lz] of [[33, 13, 25], [53, 13, 25], [33, 26, 20], [55, 26, 24], [38, 36, 22], [55, 36, 20]]) {
    grid.fillBox(lx, yTop - 2, lz, lx, yTop, lz, M("iron"));
    grid.set(lx, yTop - 3, lz, M("lanternGlow"));
  }

  return grid;
}

function buildVoxelCharacter(opts) {
  const {
    isSanta = false,
    coatHex = 0x1b6b43,
    hatHex = 0xb3262a,
    trimHex = 0xe8c36c,
    hasLantern = false,
    hasBackpack = false,
  } = opts;

  const vs = isSanta ? 0.115 : 0.098;
  const root = new THREE.Group();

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

    g.fillBox(2, 0, 2, 6, 5, 6, coat);
    g.fillBox(2, 0, 2, 6, 0, 6, trim);
    g.fillBox(2, 2, 2, 6, 2, 6, belt);
    g.set(4, 2, 6, buckle);

    if (hasBackpack) {
      g.fillBox(2, 1, 0, 6, 4, 1, pack);
      g.set(4, 3, 0, buckle);
      g.fillBox(2, 1, 2, 2, 5, 2, strap);
      g.fillBox(6, 1, 2, 6, 5, 2, strap);
    }

    g.fillBox(2, 6, 2, 6, 9, 6, skin);
    g.fillBox(2, 7, 2, 6, 9, 3, isSanta ? beard : hair);
    g.set(3, 8, 6, eye);
    g.set(5, 8, 6, eye);
    if (isSanta) {
      g.fillBox(2, 5, 5, 6, 7, 7, beard);
      g.fillBox(3, 4, 6, 5, 5, 7, beard);
    }
    g.fillBox(1, 10, 1, 7, 10, 7, trim);
    g.fillBox(2, 11, 2, 6, 11, 6, hat);
    g.fillBox(3, 12, 2, 5, 12, 5, hat);
    g.set(4, 12, 1, trim);
  });
  upper.add(torsoMesh);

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

  let lanternLight = null;
  if (hasLantern) {
    const lantern = createVoxelModel(3, 4, 3, 0.065, (g, p) => {
      const iron = p.add("iron", 0x3a322c);
      const glow = p.add("glow", 0xffd773, { emissive: true, bloom: 2.0 });
      g.fillBox(0, 0, 0, 2, 0, 2, iron);
      g.fillBox(0, 3, 0, 2, 3, 2, iron);
      g.fillBox(1, 1, 1, 1, 2, 1, glow);
    });
    lantern.position.set(0, -0.22, 0.16);
    rightArm.add(lantern);

    lanternLight = new THREE.PointLight(0xffcb74, 3.0, 9.5, 1.45);
    lanternLight.position.set(0, -0.1, 0.25);
    rightArm.add(lanternLight);
  }

  root.add(upper);
  root.userData.rig = { leftLeg, rightLeg, leftArm, rightArm, upper, lanternLight };
  return root;
}

function buildVoxelSleigh() {
  return createVoxelModel(22, 13, 14, 0.14, (g, p) => {
    const gold = p.add("gold", 0xe5b84b);
    const red = p.add("red", 0xb82428);
    const trim = p.add("trim", 0xf2d16b);
    const sack = p.add("sack", 0xb99467);
    const green = p.add("green", 0x1d6b41);
    const blue = p.add("blue", 0x2b6cb0);
    const lantern = p.add("lantern", 0xffe082, { emissive: true, bloom: 1.9 });

    for (let x = 2; x <= 19; x++) {
      g.set(x, 0, 2, gold);
      g.set(x, 0, 11, gold);
    }
    g.fillBox(19, 1, 2, 20, 2, 2, gold);
    g.fillBox(19, 1, 11, 20, 2, 11, gold);
    for (const sx of [5, 11, 16]) {
      g.fillBox(sx, 1, 2, sx, 2, 2, gold);
      g.fillBox(sx, 1, 11, sx, 2, 11, gold);
    }
    g.fillBox(3, 3, 2, 17, 6, 11, red);
    g.carveBox(5, 4, 3, 16, 6, 10);
    g.fillBox(2, 6, 2, 4, 9, 11, red);
    g.fillBox(2, 9, 2, 4, 9, 11, trim);
    g.fillBox(16, 6, 2, 17, 7, 11, trim);
    g.set(18, 6, 2, lantern);
    g.set(18, 6, 11, lantern);

    g.fillSphere(8, 7, 6.5, 3.2, sack);
    g.fillSphere(12, 6.5, 5.5, 2.6, sack);
    g.fillBox(13, 5, 7, 15, 7, 9, green);
    g.set(14, 7, 8, gold);
    g.fillBox(10, 8, 7, 12, 10, 9, blue);
    g.set(11, 10, 8, red);
  });
}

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
        const r = Math.hypot(dx, dy);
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
  mesh.children.forEach((child) => child.position.set(0, -(size * 0.14) / 2, 0));
  return mesh;
}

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
  const colors = [[0xb82428, 0xf2d16b], [0x1b6b43, 0xe8c36c], [0x2563eb, 0xfef3c7]];
  const [boxHex, ribHex] = colors[kind % colors.length];
  return createVoxelModel(5, 5, 5, 0.085, (g, p) => {
    const box = p.add("box", boxHex);
    const rib = p.add("rib", ribHex);
    g.fillBox(0, 0, 0, 4, 4, 4, (x, y, z) => (x === 2 || z === 2 ? rib : box));
  });
}

function buildVoxelReindeer() {
  return createVoxelModel(9, 9, 5, 0.095, (g, p) => {
    const brown = p.add("brown", 0x7c4e2d);
    const tan = p.add("tan", 0xb88b5e);
    const horn = p.add("horn", 0xd8c39e);
    const nose = p.add("nose", 0xff4757, { emissive: true, bloom: 2.0 });
    for (const [lx, lz] of [[1, 1], [1, 3], [6, 1], [6, 3]]) g.fillBox(lx, 0, lz, lx, 2, lz, brown);
    g.fillBox(1, 3, 1, 6, 4, 3, brown);
    g.set(0, 4, 2, tan);
    g.fillBox(6, 5, 1, 7, 6, 3, brown);
    g.set(8, 5, 2, nose);
    g.fillBox(6, 7, 1, 6, 8, 1, horn);
    g.fillBox(6, 7, 3, 6, 8, 3, horn);
  });
}

/**
 * Floating Crisp Canvas Thought & Activity Bubble above each AI Agent or Village Landmark.
 */
function createActivityBadge(title, subtitle, accentColor = "#e8c36c", isBuilding = false) {
  const cvs = document.createElement("canvas");
  cvs.width = 340;
  cvs.height = 88;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = isBuilding ? "rgba(18, 34, 28, 0.88)" : "rgba(18, 25, 34, 0.88)";
  ctx.beginPath();
  ctx.roundRect(6, 6, 328, 76, 16);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = "#f9f3e5";
  ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title.slice(0, 26), 170, 34);

  ctx.fillStyle = accentColor;
  ctx.font = "600 15px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(subtitle.slice(0, 36), 170, 62);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
  );
  sprite.renderOrder = 999;
  sprite.scale.set(isBuilding ? 3.2 : 2.15, isBuilding ? 0.82 : 0.56, 1);
  sprite.position.y = isBuilding ? 7.8 : 2.25;
  return sprite;
}

export async function initWorkshop3D() {
  const canvas = document.getElementById("workshopCanvas");
  if (!canvas) return;

  // 1. Fetch Live Agents & Village Buildings from FastAPI or Static Snapshot
  let sceneData = {
    halted: false,
    giving_lockbox_cents: 0,
    nice_count: 3,
    naughty_count: 2,
    skills_count: 2,
    agents: DEFAULT_AGENTS,
    village_buildings: DEFAULT_BUILDINGS,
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
  const buildings =
    sceneData.village_buildings && sceneData.village_buildings.length
      ? sceneData.village_buildings
      : DEFAULT_BUILDINGS;

  // 2. Renderer, Twilight Starry Sky & Selective HDR Bloom Composer (#1)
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
  renderer.shadowMap.autoUpdate = false; // Bake crisp static moonlight shadows once -> 0ms/frame shadow cost!
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1b2e);
  scene.fog = new THREE.FogExp2(0x102036, 0.0046);

  const camera = new THREE.PerspectiveCamera(44, canvas.clientWidth / 610, 0.1, 250);
  camera.position.set(...CAMERA_PRESETS.village.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(...CAMERA_PRESETS.village.target);
  controls.minDistance = 4.5;
  controls.maxDistance = 84;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;

  // Lazy-initialized Selective HDR UnrealBloomPass (ON by default on hardware GPUs, click Bloom to toggle anytime)
  let bloomEnabled = !isSoftwareRenderer;
  let composer = null;
  let bloomPass = null;
  function ensureComposer() {
    if (composer) return true;
    try {
      const w = Math.max(320, canvas.clientWidth || 760);
      const h = Math.max(540, canvas.clientHeight || 610);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.floor(w / 2), Math.floor(h / 2)), 0.44, 0.52, 0.92);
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
  }

  // 3. Cinema Arctic Moonlight (Front-Left Key Light so log cabins & brick glow warmly!) + Full Moon + Aurora
  scene.add(new THREE.HemisphereLight(0xb5daf8, 0x6b4b30, 1.05));

  const moonDir = new THREE.DirectionalLight(0xdceeff, 1.48);
  moonDir.position.set(-26, 36, 26);
  moonDir.castShadow = !isSoftwareRenderer;
  moonDir.shadow.mapSize.set(1024, 1024);
  moonDir.shadow.camera.left = -44;
  moonDir.shadow.camera.right = 44;
  moonDir.shadow.camera.top = 42;
  moonDir.shadow.camera.bottom = -38;
  moonDir.shadow.bias = -0.0004;
  scene.add(moonDir);

  // Painted 360° Twilight North Pole Aurora, Full Moon & Alpine Horizon Sky Dome!
  const skyDome = buildPaintedSkyDome("./assets/north-pole-sky.webp");
  scene.add(skyDome);

  // Luminous Full Moon sitting upper-left-center right above the Alpine saddle (exact Concept #1 placement!)
  const fullMoon = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 20, 14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.52, 1.38), toneMapped: false })
  );
  fullMoon.position.set(-18, 29, -54);
  scene.add(fullMoon);

  // Starry Arctic Sky Points
  const starCount = 360;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 54 + Math.random() * 48;
    starPos[i * 3] = Math.cos(theta) * rad;
    starPos[i * 3 + 1] = 17 + Math.random() * 42;
    starPos[i * 3 + 2] = Math.sin(theta) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeaf4ff, size: 0.34 })));

  // Let the high-resolution painted north-pole-sky.webp Aurora Borealis & starfield shine seamlessly without hard-edged plane strips!
  const auroraGroup = new THREE.Group();
  scene.add(auroraGroup);

  // Warm Interior Hearth & Attic Observatory Lights (fast Lambertian 4-light budget!)
  const hearthLight = new THREE.PointLight(0xff9640, 4.8, 22, 1.35);
  hearthLight.position.set(0, 2.2, -4.5);
  scene.add(hearthLight);

  const floor3Light = new THREE.PointLight(0xffd269, 3.8, 18, 1.35);
  floor3Light.position.set(1.2, 8.6, -3.2);
  scene.add(floor3Light);

  // Volumetric Arctic Moonlight Shafts streaming through Floor 1 & Floor 2 arched windows!
  scene.add(
    buildMoonlightShafts([
      [-4.2, 2.2, -5.2],
      [3.5, 2.2, -5.2],
      [-4.2, 5.5, -5.2],
    ])
  );

  // 4. BUILD THE CENTERPIECE MICRO-VOXEL WORKSHOP + EXPANDED NORTH POLE VILLAGE (#2)
  let totalVoxels = 0;
  let totalQuads = 0;
  const addStats = (st) => {
    if (!st) return;
    totalVoxels += st.solidVoxels || 0;
    totalQuads += st.exposedQuads || 0;
  };

  const worldGrid = buildWorkshopVoxelWorld();
  const worldMesh = worldGrid.buildMesh({ ao: true, roughness: 0.87, metalness: 0.04 });
  scene.add(worldMesh);
  addStats(worldMesh.userData.voxelStats);

  // Extended Snowy Valley Floor, Town Square Plaza & Mountain Horizon
  const valley = buildVillageValleyFloor();
  scene.add(valley.group);
  addStats(valley.stats);

  const mountains = buildAlpineMountainRing();
  scene.add(mountains.group);
  addStats(mountains.stats);

  // Twin Basalt Cliffside Waterfalls & Shimmering Arctic Lagoon Pools (Left behind Sawmill + Right behind Mine!)
  const waterfalls = buildCliffsideWaterfalls();
  scene.add(waterfalls.group);
  addStats(waterfalls.stats);

  // Giant Illuminated Town Square Christmas Tree at (6.0, 0.5, 17.5) — exact Concept #1 front-center-right!
  const giantTree = buildGiantVillageTree();
  giantTree.group.position.set(6.0, 0.5, 17.5);
  scene.add(giantTree.group);
  addStats(giantTree.stats);

  // Village Colliders & Interactive Stations Registry (#3)
  const villageColliders = [{ minX: 3.4, maxX: 8.6, minZ: 14.9, maxZ: 20.1 }];
  const interactiveStations = [];
  const clickableRoots = [];
  const chimneyOrigins = [worldGrid.voxelToWorld(43, 46.5, 11.5)];
  const factoryRoofGears = [];

  // Register Giant Tree as Interactive Village Monument
  const treeStation = {
    id: "town-tree",
    name: "North Pole Village Tree",
    kind: "monument",
    status: "ACTIVE",
    tier_owner: "Community Giving Hub",
    summary: `Locked Pot: $${((sceneData.giving_lockbox_cents || 0) / 100).toFixed(2)} · ${sceneData.nice_count || 0} Nice & ${sceneData.naughty_count || 0} Naughty inscribed. Wrapped gifts grow under the tree as the Lockbox fills!`,
    action_label: "Sign Nice & Naughty Scroll",
    action_type: "scroll",
    worldPos: new THREE.Vector3(6.0, 0.5, 17.5),
    interactRadius: 6.8,
  };
  giantTree.group.userData.station = treeStation;
  clickableRoots.push(giantTree.group);
  interactiveStations.push(treeStation);

  // Register Santa's Golden Lockbox on Floor 3 as Interactive Station
  const lockboxStation = {
    id: "golden-lockbox",
    name: "Golden Christmas Giving Lockbox",
    kind: "lockbox",
    status: "ACTIVE",
    tier_owner: "Immutable 70%+ Vault (Floor 3)",
    summary: `Current Balance: $${((sceneData.giving_lockbox_cents || 0) / 100).toFixed(2)} · Split evenly across Dec 25–Jan 5 to all ${sceneData.nice_count || 0} Nice List recipients (0¢ drift).`,
    action_label: "Inspect 12 Days Distribution",
    action_type: "lockbox",
    worldPos: worldGrid.voxelToWorld(55, FLOOR3_VY, 19),
    interactRadius: 3.4,
  };
  interactiveStations.push(lockboxStation);

  // Mount Data-Driven Modular Village Buildings & Expansion Plots framing the Town Square!
  buildings.forEach((b) => {
    const place = BUILDING_PLACEMENT[b.id];
    if (!place) {
      interactiveStations.push({
        ...b,
        worldPos: new THREE.Vector3(0, 0.5, 3.5),
        interactRadius: 0,
      });
      return;
    }
    const built = buildVillageBuilding(b);
    built.group.position.set(place.x, 0.5, place.z);
    built.group.rotation.y = place.rotY;

    const badgeColor =
      b.status === "ACTIVE" ? "#7be3a8" : b.status === "CONSTRUCTION" ? "#f5c451" : "#9dc6e8";
    const statusLabel =
      b.status === "ACTIVE"
        ? b.tier_owner || "ACTIVE"
        : b.status === "CONSTRUCTION"
          ? "IN CONSTRUCTION · Next Pod"
          : "EXPANSION PLOT";
    built.group.add(createActivityBadge(b.name, statusLabel, badgeColor, true));

    const station = {
      ...b,
      worldPos: new THREE.Vector3(place.x, 0.5, place.z),
      frontPos: new THREE.Vector3(
        place.x + Math.sin(place.rotY) * 4.8,
        0.5,
        place.z + Math.cos(place.rotY) * 4.8
      ),
      interactRadius: 5.5,
    };
    built.group.userData.station = station;
    scene.add(built.group);
    clickableRoots.push(built.group);
    interactiveStations.push(station);
    addStats(built.stats);

    villageColliders.push({
      minX: place.x - built.colliderHalf.x,
      maxX: place.x + built.colliderHalf.x,
      minZ: place.z - built.colliderHalf.z,
      maxZ: place.z + built.colliderHalf.z,
    });

    if (built.chimneyLocal) {
      const worldChimney = built.chimneyLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), place.rotY);
      worldChimney.add(built.group.position);
      chimneyOrigins.push(worldChimney);
    }
  });

  // Front-Right Corner Gift & Wrapping Cottage + Rear Woodcutter's Cabin (completing Concept #1's exact village!)
  const cornerGiftShop = buildVillageBuilding({ id: "corner-gift-shop", kind: "gift_cottage", status: "ACTIVE" });
  cornerGiftShop.group.position.set(13.8, 0.5, 25.4);
  cornerGiftShop.group.rotation.y = -0.45;
  scene.add(cornerGiftShop.group);
  villageColliders.push({ minX: 10.7, maxX: 16.9, minZ: 22.7, maxZ: 28.1 });
  chimneyOrigins.push(
    cornerGiftShop.chimneyLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.45).add(cornerGiftShop.group.position)
  );
  addStats(cornerGiftShop.stats);

  const woodcutterCabin = buildVillageBuilding({ id: "woodcutter-cabin", kind: "craft_shop", status: "ACTIVE" });
  woodcutterCabin.group.scale.setScalar(0.76);
  woodcutterCabin.group.position.set(-20.2, 0.5, -11.4);
  woodcutterCabin.group.rotation.y = 0.35;
  scene.add(woodcutterCabin.group);
  villageColliders.push({ minX: -22.8, maxX: -17.6, minZ: -13.6, maxZ: -9.2 });
  addStats(woodcutterCabin.stats);

  // 4B. MOUNT MONUMENTAL 3-WING STEAMPUNK GRAND FACTORY TRIAD & DISTRICTS (CONCEPT #1!)
  // Wing A — Rear Central Grand Clocktower Hall (tallest, giant spinning ridge gear, twin smokestacks!)
  const clocktowerHall = buildRearClocktowerHall();
  clocktowerHall.group.position.set(3.0, 0.5, -15.5);
  scene.add(clocktowerHall.group);
  villageColliders.push({ minX: -2.0, maxX: 8.0, minZ: -19.0, maxZ: -12.0 });
  clocktowerHall.chimneyLocals.forEach((c) => chimneyOrigins.push(c.clone().add(clocktowerHall.group.position)));
  factoryRoofGears.push(...clocktowerHall.gears);
  addStats(clocktowerHall.stats);

  // Wing B Attachment — Steampunk Boiler Pipe Facade, Left Corner Brick Smokestack & Roof Cupola!
  const pipeFacade = buildSteampunkPipeFacade();
  pipeFacade.group.position.set(-10.8, 0.5, -1.2);
  scene.add(pipeFacade.group);
  chimneyOrigins.push(pipeFacade.chimneyLocal.clone().add(pipeFacade.group.position));
  addStats(pipeFacade.stats);

  // Skybridge #1 (Wing A Rear Clocktower <-> Wing B Grand Workshop) + Skybridge #3 (Wing A <-> Wing C Foundry!)
  const bridgeAB = buildElevatedSkybridge(32, 0.25);
  bridgeAB.position.set(-1.5, 5.2, -9.8);
  bridgeAB.rotation.y = Math.PI * 0.44;
  scene.add(bridgeAB);

  const bridgeAC = buildElevatedSkybridge(34, 0.25);
  bridgeAC.position.set(10.2, 5.1, -9.2);
  bridgeAC.rotation.y = -Math.PI * 0.36;
  scene.add(bridgeAC);

  // Wing C — Front-Right Steampunk Foundry Wing (3 GIANT roof cogwheels, roaring furnace & Skybridge #2!)
  const foundryWing = buildTriadFoundryWing();
  foundryWing.group.position.set(14.8, 0.5, -1.0);
  const foundryStation = {
    id: "steampunk-foundry",
    name: "Steampunk Foundry & Skybridge Triad",
    kind: "foundry",
    status: "ACTIVE",
    tier_owner: "Compute Boiler & Smelting Wing",
    summary: "3 giant interlocking roof cogwheels, twin brick smokestacks, roaring smelting hearth, and enclosed timber skybridges uniting the 3-wing factory triad.",
    action_label: "Open Master Site Plan",
    action_type: "siteplan",
    worldPos: new THREE.Vector3(14.8, 0.5, -1.0),
    frontPos: new THREE.Vector3(14.8, 0.5, 4.8),
    interactRadius: 5.8,
  };
  foundryWing.group.userData.station = foundryStation;
  foundryWing.group.add(createActivityBadge("Steampunk Foundry Triad", "3 Roof Gears & Skybridges", "#f5a962", true));
  scene.add(foundryWing.group);
  clickableRoots.push(foundryWing.group);
  interactiveStations.push(foundryStation);
  villageColliders.push({ minX: 11.0, maxX: 18.8, minZ: -4.6, maxZ: 2.6 });
  foundryWing.chimneyLocals.forEach((c) => chimneyOrigins.push(c.clone().add(foundryWing.group.position)));
  factoryRoofGears.push(...foundryWing.gears);
  addStats(foundryWing.stats);

  // 2) East Cliffside Coal & Crystal Mine + Sweeping Curved Double Timber Trestle Railway!
  const coalMine = buildDoubleTrestleMine();
  coalMine.group.position.set(25.0, 0.5, 2.5);
  const mineStation = {
    id: "coal-crystal-mine",
    name: "North Pole Coal & Crystal Mine",
    kind: "mine",
    status: "ACTIVE",
    tier_owner: "Tier 0 Forager & Naughty Coal Supply",
    summary: "Pine-topped rocky cliff mine with glowing cyan & violet crystals and curved elevated wooden trestles hauling ore straight into the Foundry furnace.",
    action_label: "Sign Nice & Naughty Scroll",
    action_type: "scroll",
    worldPos: new THREE.Vector3(25.0, 0.5, 2.5),
    frontPos: new THREE.Vector3(20.0, 0.5, 5.8),
    interactRadius: 6.5,
  };
  coalMine.group.userData.station = mineStation;
  coalMine.group.add(createActivityBadge("Coal & Crystal Mine", "Curved Trestle & Giant Crystals", "#7be3ff", true));
  scene.add(coalMine.group);
  clickableRoots.push(coalMine.group);
  interactiveStations.push(mineStation);
  villageColliders.push({ minX: 21.0, maxX: 30.0, minZ: -2.0, maxZ: 7.0 });
  addStats(coalMine.stats);

  // 3) West Evergreen Logging Forest & Waterwheel Sawmill (angled toward valley road just like Concept #1!)
  const sawmill = buildWaterwheelSawmill();
  sawmill.group.position.set(-21.2, 0.5, 1.2);
  sawmill.group.rotation.y = 0.42;
  const sawmillStation = {
    id: "timber-sawmill",
    name: "Evergreen Timber & Waterwheel Sawmill",
    kind: "sawmill",
    status: "ACTIVE",
    tier_owner: "Hermes Skill & Open-Source Mill",
    summary: "Waterwheel-powered timber mill fed by the West Cliff Waterfall, turning snow-dusted evergreen logs into Workshop skills, tooling, and wooden toys.",
    action_label: "Hire Builder Elf (Build Mode)",
    action_type: "buildmode",
    worldPos: new THREE.Vector3(-21.2, 0.5, 1.2),
    frontPos: new THREE.Vector3(-18.2, 0.5, 6.2),
    interactRadius: 5.8,
  };
  sawmill.group.userData.station = sawmillStation;
  sawmill.group.add(createActivityBadge("Waterwheel Sawmill", "Timber & Vault Skills", "#7be3a8", true));
  scene.add(sawmill.group);
  clickableRoots.push(sawmill.group);
  interactiveStations.push(sawmillStation);
  villageColliders.push({ minX: -24.8, maxX: -17.6, minZ: -1.8, maxZ: 4.2 });
  if (sawmill.chimneyLocal) {
    chimneyOrigins.push(sawmill.chimneyLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.42).add(sawmill.group.position));
  }
  addStats(sawmill.stats);

  // 4) Front-Left Arched-Roof Sleigh Hangar & Striped Snow Launch Runway!
  const sleighHangar = buildSleighHangar();
  sleighHangar.group.position.set(-15.5, 0.5, 16.5);
  sleighHangar.group.rotation.y = 0.52;
  const hangarStation = {
    id: "sleigh-hangar",
    name: "Sleigh Hangar & Launch Runway",
    kind: "hangar",
    status: "ACTIVE",
    tier_owner: "12 Days Christmas Logistics",
    summary: "Arched timber Sleigh Barn & dashed snow launch runway preparing Dec 25–Jan 5 gift deliveries for everyone on the Nice List.",
    action_label: "Inspect 12 Days Lockbox",
    action_type: "lockbox",
    worldPos: new THREE.Vector3(-15.5, 0.5, 16.5),
    frontPos: new THREE.Vector3(-12.0, 0.5, 22.0),
    interactRadius: 6.0,
  };
  sleighHangar.group.userData.station = hangarStation;
  sleighHangar.group.add(createActivityBadge("Sleigh Hangar & Runway", "12 Days Launchpad", "#f5c451", true));
  scene.add(sleighHangar.group);
  clickableRoots.push(sleighHangar.group);
  interactiveStations.push(hangarStation);
  villageColliders.push({ minX: -19.5, maxX: -11.5, minZ: 12.8, maxZ: 20.2 });
  addStats(sleighHangar.stats);

  // Sleigh Launch Runway (white dashes + lampposts) & Rustic Town Square Lantern Picket Fence!
  const runwayAndFence = buildSleighRunwayAndFence();
  scene.add(runwayAndFence.group);

  // 5) "Santa Claws Express" Perimeter Railway Loop, Station Depot & 3-Unit Steam Locomotive!
  const expressSystem = buildSantaClawsExpressSystem();
  const expressStation = {
    id: "express-depot",
    name: "Santa Claws Express Depot",
    kind: "railway",
    status: "ACTIVE",
    tier_owner: "North Pole Rail Logistics",
    summary: "Articulated steam locomotive hauling coal, crystals, Elf teams, and wrapped Christmas gifts around the entire Workshop Complex.",
    action_label: "Open Master Site Plan",
    action_type: "siteplan",
    worldPos: expressSystem.depotPos.clone(),
    frontPos: new THREE.Vector3(6.0, 0.5, 31.5),
    interactRadius: 5.8,
  };
  expressSystem.group.userData.station = expressStation;
  scene.add(expressSystem.group);
  interactiveStations.push(expressStation);

  // Update Voxel Engine Stats Badge
  const statsEl = document.getElementById("voxelStatsBadge");
  function refreshVoxelStatsBadge() {
    if (statsEl) {
      statsEl.textContent = `${totalVoxels.toLocaleString()} micro-voxels · ${totalQuads.toLocaleString()} greedy quads`;
    }
  }
  refreshVoxelStatsBadge();

  // 5. RICH ATMOSPHERE: WARM SNOW LIGHT-SPILL POOLS, HOLIDAY MARKET STALLS, STREET CLUTTER & WORKER ELVES!
  scene.add(
    buildSnowLightPools([
      { x: 6.0, z: 17.5, radius: 9.0, color: 0xffb84d, opacity: 0.44 },      // Town Square Giant Tree golden spill
      { x: 0.0, z: 6.5, radius: 7.0, color: 0xffa842, opacity: 0.40 },       // Wing B Grand Workshop front spill
      { x: 3.0, z: -10.0, radius: 6.5, color: 0xffb347, opacity: 0.36 },     // Wing A Rear Clocktower courtyard glow
      { x: 15.8, z: 2.8, radius: 6.8, color: 0xff842b, opacity: 0.48 },      // Wing C Foundry roaring furnace spill
      { x: 21.8, z: 2.8, radius: 5.8, color: 0x3ce0ff, opacity: 0.42 },      // Coal & Crystal Mine cyan crystal spill
      { x: 22.8, z: 5.8, radius: 4.0, color: 0xc26eff, opacity: 0.34 },      // Violet crystal glow at mine forecourt
      { x: -2.2, z: 16.0, radius: 4.8, color: 0xffba4d, opacity: 0.38 },     // Craft Shop window spill
      { x: 14.5, z: 15.8, radius: 5.6, color: 0xffb446, opacity: 0.40 },     // 2-Story Guildhall warm window spill
      { x: 20.5, z: 22.8, radius: 4.8, color: 0xffba4d, opacity: 0.38 },     // Post Office cottage spill
      { x: 13.8, z: 27.6, radius: 4.6, color: 0xffb84c, opacity: 0.38 },     // Corner Gift Cottage spill
      { x: -20.2, z: 4.2, radius: 5.4, color: 0xffb044, opacity: 0.42 },     // Sawmill glowing bay spill
      { x: -13.6, z: 19.2, radius: 6.4, color: 0xffb646, opacity: 0.48 },    // Sleigh Hangar open-door golden spill!
      { x: -8.8, z: 26.8, radius: 4.8, color: 0xffc45a, opacity: 0.32 },     // Sleigh Runway lampposts glow
      { x: 6.0, z: 34.0, radius: 5.2, color: 0xffb84d, opacity: 0.34 },      // Express Depot lanterns
    ])
  );

  // Festive Red & White Striped Holiday Market Stalls right around the Town Square Christmas Tree!
  const marketPlacements = [
    { x: 1.5, z: 14.5, rotY: 0.58, v: 0 },
    { x: -1.4, z: 21.8, rotY: 0.92, v: 1 },
    { x: 2.4, z: 25.2, rotY: 0.48, v: 0 },
  ];
  for (const mp of marketPlacements) {
    const stall = buildHolidayMarketStall(mp.v);
    stall.position.set(mp.x, 0.5, mp.z);
    stall.rotation.y = mp.rotY;
    scene.add(stall);
    villageColliders.push({ minX: mp.x - 1.5, maxX: mp.x + 1.5, minZ: mp.z - 1.2, maxZ: mp.z + 1.2 });
  }

  // Lived-In Micro-Voxel Street Clutter (Barrels, Gift Crates, Firewood) around industrial lanes!
  for (const [cx, cz, rot] of [
    [-7.5, 9.8, 0.4],
    [8.2, 8.8, -0.3],
    [11.8, 3.8, 0.2],
    [-16.2, 8.5, 0.8],
    [20.2, 11.2, -0.6],
    [17.5, 25.8, 0.5],
  ]) {
    const clut = buildStreetClutterCluster();
    clut.position.set(cx, 0.5, cz);
    clut.rotation.y = rot;
    scene.add(clut);
  }

  // Bustling Street Worker Elves & Miner Elves patrolling the Town Square, Courtyard & Mine Forecourt!
  const streetWorkers = [];
  const workerRoutes = [
    { a: [1.5, 17.8], b: [10.8, 17.8], coat: 0x1b6b43, hat: 0xb3262a, cart: true },
    { a: [6.0, 11.2], b: [6.0, 23.8], coat: 0x225c39, hat: 0x1b6b43, cart: false },
    { a: [2.5, 22.0], b: [10.5, 21.5], coat: 0xb3262a, hat: 0x1b6b43, cart: false },
    { a: [10.0, 14.5], b: [16.5, 18.5], coat: 0x2a7b58, hat: 0xb3262a, cart: false },
    { a: [-1.5, 10.5], b: [11.5, 7.2], coat: 0x1e6045, hat: 0xe0b243, cart: true },
    { a: [19.0, 4.5], b: [22.4, 2.5], coat: 0x3b6e8c, hat: 0xe5b84b, cart: true },  // Miner Elf pushing coal cart!
    { a: [20.0, 6.8], b: [22.8, 5.2], coat: 0x2b5d82, hat: 0xe5b84b, cart: false }, // Crystal Mine scout!
    { a: [-18.5, 4.8], b: [-12.5, 8.2], coat: 0x1b6b43, hat: 0xb3262a, cart: false },
  ];
  workerRoutes.forEach((wr, idx) => {
    const elf = buildVoxelCharacter({ coatHex: wr.coat, hatHex: wr.hat, trimHex: 0xe8c36c });
    elf.scale.setScalar(0.86);
    if (wr.cart) {
      const miniCart = buildGiftCart();
      miniCart.scale.setScalar(0.65);
      miniCart.position.set(0, 0, 0.95);
      miniCart.rotation.y = Math.PI / 2;
      elf.add(miniCart);
    }
    const pA = new THREE.Vector3(wr.a[0], 0.5, wr.a[1]);
    const pB = new THREE.Vector3(wr.b[0], 0.5, wr.b[1]);
    elf.position.copy(pA);
    scene.add(elf);
    streetWorkers.push({ mesh: elf, a: pA, b: pB, phase: idx * 1.15, speed: 0.13 + (idx % 3) * 0.03 });
  });

  // Two Animated Reindeer-Drawn Delivery Sleigh Teams gliding along the curved West Logging Road (Concept #1!)
  const westRoadCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-18.5, 0.54, -9.5),
      new THREE.Vector3(-19.5, 0.54, -1.5),
      new THREE.Vector3(-23.2, 0.54, 7.5),
      new THREE.Vector3(-23.5, 0.54, 17.0),
      new THREE.Vector3(-19.8, 0.54, 25.5),
      new THREE.Vector3(-14.5, 0.54, 31.5),
    ],
    false
  );
  const reindeerSleighs = [0.22, 0.74].map((phase) => {
    const team = buildReindeerSleighTeam();
    scene.add(team);
    return { mesh: team, phase };
  });

  // 5B. RICH INTERIOR & HANGAR PROPS — Santa's Ornate Red-and-Gold Sleigh parked right in the open Sleigh Hangar doorway!
  const sleigh = buildVoxelSleigh();
  sleigh.position.set(-14.0, 0.55, 18.2);
  sleigh.rotation.y = 0.52;
  scene.add(sleigh);

  // Option B2: Hero Asset Slot Registry (allows manifest.json OR live user .GLB/.VOX upload to replace any hero structure!)
  const heroSlotRegistry = new Map();
  const registerHeroSlot = (slotId, targetGroup) => {
    if (!targetGroup) return;
    heroSlotRegistry.set(slotId, {
      swapMesh: (heroMesh) => {
        // Keep floating activity badge sprites, swap out procedural voxel geometry children
        const toRemove = targetGroup.children.filter((ch) => !ch.isSprite && !ch.isLight);
        toRemove.forEach((ch) => targetGroup.remove(ch));
        targetGroup.add(heroMesh);
        if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
      },
    });
  };
  registerHeroSlot("steampunk-foundry", foundryWing.group);
  registerHeroSlot("coal-crystal-mine", coalMine.group);
  registerHeroSlot("timber-sawmill", sawmill.group);
  registerHeroSlot("sleigh-hangar", sleighHangar.group);
  registerHeroSlot("santa-sleigh", sleigh);
  clickableRoots.forEach((root) => {
    const st = root.userData && root.userData.station;
    if (st && ["holiday-craft-shop", "bounty-guildhall", "post-office"].includes(st.id)) {
      registerHeroSlot(st.id, root);
    }
  });
  hydrateManifestHeroModels(heroSlotRegistry);

  // Wire Live In-Browser .GLB / .VOX Hero Model Importer (Option B2 Instant Test!)
  const heroSlotSelect = document.getElementById("heroModelSlotSelect");
  const heroFileInput = document.getElementById("heroModelFileInput");
  const heroImportStatus = document.getElementById("heroImportStatus");
  if (heroFileInput) {
    heroFileInput.addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const slotId = (heroSlotSelect && heroSlotSelect.value) || "holiday-craft-shop";
      const heights = {
        "holiday-craft-shop": 7.5,
        "bounty-guildhall": 7.5,
        "post-office": 7.2,
        "steampunk-foundry": 9.8,
        "coal-crystal-mine": 6.6,
        "timber-sawmill": 5.0,
        "sleigh-hangar": 5.2,
        "santa-sleigh": 2.4,
      };
      if (heroImportStatus) heroImportStatus.textContent = `Loading ${file.name}…`;
      try {
        const hero = await loadHeroAssetFromFile(file, heights[slotId] || 6.5);
        const slot = heroSlotRegistry.get(slotId);
        if (slot) {
          slot.swapMesh(hero);
          if (heroImportStatus) heroImportStatus.textContent = `Mounted ${file.name} onto ${slotId}!`;
        }
      } catch (err) {
        if (heroImportStatus) heroImportStatus.textContent = `Could not load ${file.name}: ${err.message || err}`;
      }
      heroFileInput.value = "";
    });
  }

  // Ceremonial Nutcracker Toy Soldiers flanking the Workshop Entrance!
  const nutLeft = buildNutcracker(false);
  nutLeft.position.copy(worldGrid.voxelToWorld(34, FLOOR1_VY, 41));
  const nutRight = buildNutcracker(true);
  nutRight.position.copy(worldGrid.voxelToWorld(53, FLOOR1_VY, 41));
  scene.add(nutLeft, nutRight);

  // Wooden-Wheeled Gift Cart on Floor 1
  const giftCart = buildGiftCart();
  giftCart.position.copy(worldGrid.voxelToWorld(52, FLOOR1_VY, 31));
  giftCart.rotation.y = -0.5;
  scene.add(giftCart);

  // Miniature Chugging Wooden Toy Train Loop on Floor 1!
  const toyTrain = buildMiniatureToyTrain();
  toyTrain.group.position.copy(worldGrid.voxelToWorld(54, FLOOR1_VY, 19));
  scene.add(toyTrain.group);

  // Reindeer in Right Courtyard Corral
  const reindeerList = [];
  for (const [rx, rz, rot] of [[73, 54, -0.5], [78, 57, -1.2]]) {
    const rMesh = buildVoxelReindeer();
    rMesh.position.copy(worldGrid.voxelToWorld(rx, 2, rz));
    rMesh.rotation.y = rot;
    scene.add(rMesh);
    reindeerList.push({ mesh: rMesh, baseY: rMesh.position.y, phase: rx });
  }

  // 3 Meshed Create-Mod-Style Spinning Brass Gears on Floor 2 Back-Right Wall!
  const gear1 = buildVoxelGear(7);
  gear1.position.copy(worldGrid.voxelToWorld(53, 21, 11));
  const gear2 = buildVoxelGear(5);
  gear2.position.copy(worldGrid.voxelToWorld(60, 18, 11));
  const gear3 = buildVoxelGear(4);
  gear3.position.copy(worldGrid.voxelToWorld(60, 24, 11));
  scene.add(gear1, gear2, gear3);

  // Hearth Fire Flame Cubes (HDR Bloom!)
  const flameCubes = [];
  const flameGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? new THREE.Color(1.8, 1.05, 0.25) : new THREE.Color(2.0, 1.75, 0.8),
      toneMapped: false,
    });
    const f = new THREE.Mesh(flameGeo, mat);
    const fp = worldGrid.voxelToWorld(41 + (i % 5), 3.4, 11.4 + (i % 2) * 0.4);
    f.position.copy(fp);
    f.userData.baseY = fp.y;
    f.userData.phase = i * 1.1;
    scene.add(f);
    flameCubes.push(f);
  }

  // Moving Voxel Parcels on Floor 2 Conveyor Belt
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

  // Rising Voxel Chimney Smoke Puffs (Workshop + Active Village Cottages!)
  const smokePuffs = [];
  const smokeGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
  chimneyOrigins.forEach((orig, cIdx) => {
    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({ color: 0xdce7f2, transparent: true, opacity: 0.45 })
      );
      puff.userData = { origin: orig.clone(), phase: i * 0.2 + cIdx * 0.13 };
      scene.add(puff);
      smokePuffs.push(puff);
    }
  });

  // Falling Micro-Voxel Cube Snowflakes across the entire North Pole Valley!
  const snowCount = 420;
  const snowGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  const snowMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  const snowData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < snowCount; i++) {
    snowData.push({
      x: (Math.random() - 0.5) * 62,
      y: Math.random() * 24,
      z: (Math.random() - 0.3) * 56,
      spd: 0.018 + Math.random() * 0.022,
      drift: Math.random() * Math.PI * 2,
    });
  }
  scene.add(snowInst);

  // 6. SPAWN ANIMATED LIVE AI AGENTS WITH FLOATING THOUGHT BUBBLES (#3)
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
    const thoughtLine = ag.thought || `${ag.status} · Floor ${fl}`;
    mesh.add(createActivityBadge(ag.name, thoughtLine, isSanta ? "#f5c451" : "#7be3a8", false));
    scene.add(mesh);
    clickableRoots.push(mesh);

    aiCharacters.push({
      mesh,
      agent: ag,
      isSanta,
      home: slot.desk.clone(),
      roam: slot.roam.clone(),
      phase: idx * 1.9,
    });
  });

  // 7. PLAYABLE 3RD-PERSON EXPLORER ELF AVATAR (Walkable Across Entire North Pole Village!)
  const playerMesh = buildVoxelCharacter({
    coatHex: 0x1e7a48,
    hatHex: 0x165e37,
    trimHex: 0xe6b84c,
    hasLantern: true,
    hasBackpack: true,
  });
  const playerSpawn = new THREE.Vector3(0, 0.5, 9.2); // Standing between Town Square & Workshop Door!
  playerMesh.position.copy(playerSpawn);
  playerMesh.rotation.y = Math.PI;
  scene.add(playerMesh);

  const playerState = {
    mode: "diorama",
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
    nearbyTarget: null, // { type: "agent"|"station", obj }
  };

  // Keyboard & Pointer controls
  const keys = new Set();
  const isTyping = () => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  };

  window.addEventListener("keydown", (e) => {
    if (isTyping()) return;
    const k = e.key.toLowerCase();
    if (playerState.mode === "thirdperson") {
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift", "q", "e"].includes(k)) {
        keys.add(k);
        if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      }
      if (k === "f" && playerState.nearbyTarget) {
        triggerInteraction(playerState.nearbyTarget);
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

  // 8. INSPECTOR, INTERACTIVE STATIONS, VILLAGE DIRECTORY & HUD WIRING
  const rosterEl = document.getElementById("workshopRoster");
  const buildingsEl = document.getElementById("villageBuildingsList");
  const detailEl = document.getElementById("agentInspectorDetail");
  const overlayEl = document.getElementById("viewportOverlayHint");
  const modeBtn = document.getElementById("toggleThirdPersonBtn");
  const bloomBtn = document.getElementById("toggleBloomBtn");
  const dpadEl = document.getElementById("thirdPersonDpad");
  const interactPromptEl = document.getElementById("interactPrompt");
  const exportMcBtn = document.getElementById("exportMcBtn");

  let camTargetPos = null;
  let camTargetLook = null;

  function focusFloor(floorKey) {
    if (playerState.mode === "thirdperson") {
      if (floorKey === "village") {
        setCameraMode("diorama");
        return;
      }
      const warps = {
        all: new THREE.Vector3(0, 0.5, 9.2),
        plaza: new THREE.Vector3(0, 0.5, 22.0),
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
    const preset = CAMERA_PRESETS[floorKey] || CAMERA_PRESETS.village;
    camTargetPos = new THREE.Vector3(...preset.pos);
    camTargetLook = new THREE.Vector3(...preset.target);
    document.querySelectorAll(".floor-btn").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.floor === String(floorKey));
      b.classList.toggle("btn-ghost", b.dataset.floor !== String(floorKey));
    });
  }

  function runStationAction(st) {
    if (!st) return;
    if (st.action_type === "scroll") {
      const sec = document.getElementById("the-scroll");
      if (sec) sec.scrollIntoView({ behavior: "smooth" });
      const inp = document.getElementById("scrollDisplayName");
      if (inp) setTimeout(() => inp.focus(), 450);
    } else if (st.action_type === "siteplan") {
      sitePlanScroll.open();
    } else if (st.action_type === "buildmode") {
      setBuildMode(true);
    } else if (st.action_type === "demolish" && st.placement_id) {
      demolishCustomPlacement(st.placement_id);
    } else if (st.action_type === "link" && st.action_url) {
      window.location.href = st.action_url;
    } else if (st.action_type === "agent" && st.target_lane) {
      const ag = agents.find((a) => a.lane === st.target_lane) || agents[0];
      if (ag) selectAgent(ag, true);
    } else {
      selectStation(st, false);
    }
  }

  function triggerInteraction(target) {
    if (!target) return;
    if (target.type === "agent") {
      selectAgent(target.obj, false);
    } else {
      selectStation(target.obj, false);
      runStationAction(target.obj);
    }
  }

  if (interactPromptEl) {
    interactPromptEl.addEventListener("click", () => {
      if (playerState.nearbyTarget) triggerInteraction(playerState.nearbyTarget);
    });
  }

  function selectStation(st, moveCamera = true) {
    document.querySelectorAll(".agent-chip").forEach((c) => c.classList.toggle("selected", c.dataset.id === st.id));
    if (detailEl) {
      const actionBtnHtml = st.action_label
        ? `<div style="margin-top:10px"><button type="button" id="inspectorActionBtn" class="btn ${st.action_type === "demolish" ? "btn-accent" : "btn-primary"} btn-sm btn-block">${escHtml(st.action_label)} →</button></div>`
        : "";
      detailEl.innerHTML = `
        <div style="font-weight:700;font-size:1rem;color:var(--pine)">${escHtml(st.name)}</div>
        <div class="muted" style="margin-bottom:6px">${escHtml(st.tier_owner || "North Pole Village")} · <strong>${escHtml(st.status || "ACTIVE")}</strong></div>
        <div style="font-size:0.84rem;line-height:1.45">${escHtml(st.summary)}</div>
        ${actionBtnHtml}
      `;
      const btn = document.getElementById("inspectorActionBtn");
      if (btn) btn.addEventListener("click", () => runStationAction(st));
    }
    if (moveCamera && st.worldPos) {
      if (playerState.mode === "thirdperson" && st.frontPos) {
        playerState.pos.copy(st.frontPos);
        playerMesh.position.copy(st.frontPos);
      } else if (playerState.mode === "diorama") {
        camTargetPos = st.worldPos.clone().add(new THREE.Vector3(11.5, 9.0, 12.5));
        camTargetLook = st.worldPos.clone().add(new THREE.Vector3(0, 2.2, 0));
      }
    }
  }

  function selectAgent(ag, moveCamera = true) {
    document.querySelectorAll(".agent-chip").forEach((c) => c.classList.toggle("selected", c.dataset.id === ag.id));
    if (detailEl) {
      detailEl.innerHTML = `
        <div style="font-weight:700;font-size:1rem;color:var(--pine)">${escHtml(ag.name)}</div>
        <div class="muted" style="margin-bottom:6px">${escHtml(ag.room || `Floor ${ag.floor}`)} · Tier ${Number(ag.tier || 0)}</div>
        <div style="font-size:0.83rem;background:var(--pine-tint);color:var(--pine);padding:6px 9px;border-radius:8px;margin-bottom:8px">
          <strong>Live Activity:</strong> ${escHtml(ag.thought || ag.status)}
        </div>
        <div style="font-size:0.83rem;margin-bottom:6px">${escHtml(ag.strategy || ag.role)}</div>
        <div class="muted">Status: <strong>${escHtml(ag.status)}</strong> · Fitness: <strong>${Number(ag.fitness_score || 0).toFixed(1)}</strong></div>
      `;
    }
    if (moveCamera && playerState.mode === "diorama") {
      focusFloor(ag.floor || "all");
    }
  }

  // =========================================================
  // 8B. SIMCITY-STYLE CITY-BUILDER MODE & ARCHITECT BLUEPRINTS
  // =========================================================
  const buildBtn = document.getElementById("toggleBuildModeBtn");
  const buildPaletteBar = document.getElementById("buildPaletteBar");
  const buildRotateBtn = document.getElementById("buildRotateBtn");
  const buildUndoBtn = document.getElementById("buildUndoBtn");
  const buildLabelInput = document.getElementById("buildLabelInput");

  const customPlacements = []; // { placement_id, kind, label, x, z, rot_y, mesh, station, collider }
  const popInQueue = []; // { mesh, progress }
  let buildMode = false;
  let selectedBuildKind = "elf_cottage";
  let buildRotY = 0;
  let apiBackendAvailable = false;

  // Translucent Grid-Snapped Build Ghost Box
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x38d39f,
    transparent: true,
    opacity: 0.42,
    wireframe: false,
  });
  const ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 5.0), ghostMat);
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  function updateGhostDimensions() {
    const spec = BUILD_CATALOG[selectedBuildKind] || BUILD_CATALOG.elf_cottage;
    ghostMesh.scale.set(spec.footprint[0] / 5.6, selectedBuildKind === "lamp_post" ? 0.65 : 1.0, spec.footprint[1] / 5.0);
    ghostMesh.rotation.y = buildRotY;
  }

  function isPlacementValid(wx, wz, kind) {
    if (wx < -34 || wx > 34 || wz < -18 || wz > 36) return false;
    // Don't drop buildings directly inside the main 3-floor Workshop Cutaway interior
    if (wx > -11.5 && wx < 11.5 && wz > -9.0 && wz < 9.0) return false;
    const spec = BUILD_CATALOG[kind] || BUILD_CATALOG.elf_cottage;
    const hx = spec.footprint[0] * 0.45;
    const hz = spec.footprint[1] * 0.45;
    for (const c of villageColliders) {
      if (wx + hx > c.minX && wx - hx < c.maxX && wz + hz > c.minZ && wz - hz < c.maxZ) {
        return false;
      }
    }
    return true;
  }

  function saveLocalPlacements() {
    try {
      const stripped = customPlacements.map((p) => ({
        placement_id: p.placement_id,
        kind: p.kind,
        label: p.label,
        x: p.x,
        z: p.z,
        rot_y: p.rot_y,
        assigned_role: p.assigned_role,
        blueprint_note: p.blueprint_note,
      }));
      localStorage.setItem(LOCAL_BUILDS_KEY, JSON.stringify(stripped));
    } catch (_) {}
  }

  function renderBuildingsList() {
    if (!buildingsEl) return;
    const visibleStations = interactiveStations.filter((s) => s.id !== "grand-workshop");
    buildingsEl.innerHTML = visibleStations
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
        const found = visibleStations.find((s) => s.id === li.dataset.id);
        if (found) selectStation(found, true);
      });
    });
  }

  function mountCustomPlacement(rec, animatePop = false) {
    const built = buildPlaceableStructure(rec.kind);
    built.group.position.set(rec.x, 0.5, rec.z);
    built.group.rotation.y = rec.rot_y || 0;
    const spec = BUILD_CATALOG[rec.kind] || BUILD_CATALOG.elf_cottage;

    if (rec.kind !== "pine_grove" && rec.kind !== "lamp_post") {
      built.group.add(createActivityBadge(rec.label, rec.assigned_role || spec.role, "#7be3a8", true));
    }
    const station = {
      id: rec.placement_id,
      placement_id: rec.placement_id,
      name: rec.label,
      kind: rec.kind,
      status: "BUILT BY ARCHITECT",
      tier_owner: rec.assigned_role || spec.role,
      summary: rec.blueprint_note || spec.note,
      action_label: "Demolish Structure",
      action_type: "demolish",
      worldPos: new THREE.Vector3(rec.x, 0.5, rec.z),
      frontPos: new THREE.Vector3(rec.x, 0.5, rec.z + 4.5),
      interactRadius: 4.5,
    };
    built.group.userData.station = station;
    if (animatePop) {
      built.group.scale.set(0.1, 0.1, 0.1);
      popInQueue.push({ mesh: built.group, progress: 0 });
    }
    scene.add(built.group);
    clickableRoots.push(built.group);
    interactiveStations.push(station);
    const collider = {
      minX: rec.x - (built.colliderHalf?.x || 2.0),
      maxX: rec.x + (built.colliderHalf?.x || 2.0),
      minZ: rec.z - (built.colliderHalf?.z || 2.0),
      maxZ: rec.z + (built.colliderHalf?.z || 2.0),
    };
    villageColliders.push(collider);
    if (built.stats) {
      addStats(built.stats);
      refreshVoxelStatsBadge();
    }

    customPlacements.push({ ...rec, mesh: built.group, station, collider });
    renderBuildingsList();
  }

  async function placeStructureAt(wx, wz) {
    const spec = BUILD_CATALOG[selectedBuildKind] || BUILD_CATALOG.elf_cottage;
    const label = (buildLabelInput && buildLabelInput.value.trim()) || `${spec.label} #${customPlacements.length + 1}`;
    let rec = {
      placement_id: "loc_" + Date.now().toString(36),
      kind: selectedBuildKind,
      label,
      x: Math.round(wx * 2) / 2,
      z: Math.round(wz * 2) / 2,
      rot_y: buildRotY,
      assigned_role: spec.role,
      blueprint_note: spec.note,
    };
    try {
      const res = await fetch("/api/village/placements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rec),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.placement) rec = d.placement;
        apiBackendAvailable = true;
      }
    } catch (_) {}
    mountCustomPlacement(rec, true);
    saveLocalPlacements();
    if (buildLabelInput) buildLabelInput.value = "";
    selectStation(customPlacements[customPlacements.length - 1].station, false);
  }

  async function demolishCustomPlacement(pid) {
    const idx = customPlacements.findIndex((p) => p.placement_id === pid);
    if (idx < 0) return;
    const item = customPlacements[idx];
    scene.remove(item.mesh);
    const cIdx = clickableRoots.indexOf(item.mesh);
    if (cIdx >= 0) clickableRoots.splice(cIdx, 1);
    const sIdx = interactiveStations.indexOf(item.station);
    if (sIdx >= 0) interactiveStations.splice(sIdx, 1);
    const colIdx = villageColliders.indexOf(item.collider);
    if (colIdx >= 0) villageColliders.splice(colIdx, 1);
    customPlacements.splice(idx, 1);
    saveLocalPlacements();
    renderBuildingsList();
    if (detailEl) detailEl.innerHTML = `<div class="muted">Demolished "${escHtml(item.label)}". Plot cleared for new Architect blueprints.</div>`;
    try {
      await fetch(`/api/village/placements/${encodeURIComponent(pid)}`, { method: "DELETE" });
    } catch (_) {}
  }

  // Hydrate initial persisted placements (from FastAPI sceneData or localStorage on GitHub Pages)
  const initialPlacements =
    Array.isArray(sceneData.placements) && sceneData.placements.length
      ? sceneData.placements
      : (() => {
          try {
            return JSON.parse(localStorage.getItem(LOCAL_BUILDS_KEY) || "[]");
          } catch (_) {
            return [];
          }
        })();
  initialPlacements.forEach((p) => mountCustomPlacement(p, false));

  function setBuildMode(next) {
    buildMode = Boolean(next);
    if (buildMode && playerState.mode === "thirdperson") {
      setCameraMode("diorama");
    }
    ghostMesh.visible = false;
    if (buildBtn) {
      buildBtn.textContent = buildMode ? "Exit Build Mode" : "Build Mode";
      buildBtn.className = `btn btn-sm ${buildMode ? "btn-accent" : "btn-ghost"}`;
    }
    if (buildPaletteBar) buildPaletteBar.classList.toggle("hidden", !buildMode);
    if (overlayEl) {
      overlayEl.textContent = buildMode
        ? "City-Builder Mode · Hover snowy village ground & Click to construct · Press [R] to rotate · Click any custom building to demolish"
        : "North Pole Micro-Voxel Complex · Drag to orbit · Scroll to zoom · Click Cottages, Train, Mine, or Elves · Or enter 3rd-Person / Build Mode";
    }
    updateGhostDimensions();
  }

  if (buildBtn) buildBtn.addEventListener("click", () => setBuildMode(!buildMode));
  if (buildRotateBtn) {
    buildRotateBtn.addEventListener("click", () => {
      buildRotY = (buildRotY + Math.PI / 4) % (Math.PI * 2);
      updateGhostDimensions();
    });
  }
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
      updateGhostDimensions();
    });
  });
  window.addEventListener("keydown", (e) => {
    if (isTyping()) return;
    if (buildMode && e.key.toLowerCase() === "r") {
      buildRotY = (buildRotY + Math.PI / 4) % (Math.PI * 2);
      updateGhostDimensions();
    }
    if (buildMode && e.key === "Escape") setBuildMode(false);
  });

  // =========================================================
  // 8C. VINTAGE PARCHMENT MASTER SITE PLAN SCROLL (CONCEPT #4)
  // =========================================================
  const sitePlanScroll = new MasterSitePlanScroll({
    getState: () => ({
      agents,
      placements: customPlacements,
      expressCurve: expressSystem.curve,
      lockboxCents: sceneData.giving_lockbox_cents || 0,
      niceCount: sceneData.nice_count || 0,
    }),
    onNavigateZone: (zone) => {
      if (typeof zone === "string") {
        focusFloor(zone);
      } else if (zone && typeof zone.x === "number") {
        camTargetPos = new THREE.Vector3(zone.x + 12, 9.5, zone.z + 13);
        camTargetLook = new THREE.Vector3(zone.x, 1.8, zone.z);
      }
    },
    onCommissionBuild: () => setBuildMode(true),
  });

  function setCameraMode(nextMode) {
    playerState.mode = nextMode;
    const is3p = nextMode === "thirdperson";
    if (is3p && buildMode) setBuildMode(false);
    controls.enabled = !is3p;
    camTargetPos = null;
    camTargetLook = null;
    keys.clear();

    if (modeBtn) {
      modeBtn.textContent = is3p ? "Exit to Complex Vista" : "Walk as 3rd-Person Elf";
      modeBtn.className = `btn btn-sm ${is3p ? "btn-accent" : "btn-primary"}`;
    }
    if (overlayEl) {
      overlayEl.textContent = is3p
        ? "3rd-Person Complex Mode · WASD/Arrows to explore Village, Mine, Sawmill & climb Workshop stairs · Drag or Q/E to look · [F] to interact"
        : "North Pole Micro-Voxel Complex · Drag to orbit · Scroll to zoom · Click Cottages, Train, Mine, or Elves · Or enter 3rd-Person / Build Mode";
    }
    if (dpadEl) dpadEl.classList.toggle("hidden", !is3p);
    if (interactPromptEl && !is3p) interactPromptEl.classList.add("hidden");
    if (!is3p) focusFloor("village");
  }

  if (modeBtn) {
    modeBtn.addEventListener("click", () => {
      setCameraMode(playerState.mode === "thirdperson" ? "diorama" : "thirdperson");
    });
  }

  if (bloomBtn) {
    bloomBtn.addEventListener("click", () => {
      if (!bloomEnabled) {
        bloomEnabled = ensureComposer();
      } else {
        bloomEnabled = false;
      }
      bloomBtn.textContent = bloomEnabled ? "Bloom: On" : "Bloom: Off";
      bloomBtn.classList.toggle("btn-ghost", !bloomEnabled);
    });
  }

  if (exportMcBtn) {
    exportMcBtn.addEventListener("click", () => {
      const mcText = worldGrid.exportToMinecraftFunction(14000);
      const blob = new Blob([mcText], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "santa-claws-workshop.mcfunction";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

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

  // Render Agents Roster + Modular Village Buildings Directory
  if (rosterEl) {
    rosterEl.innerHTML = agents
      .map(
        (ag) => `
      <li class="agent-chip" data-id="${escHtml(ag.id)}">
        <strong>${escHtml(ag.name)}</strong>
        <span>Floor ${Number(ag.floor || 1)} · ${escHtml(ag.thought || ag.role)}</span>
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
  renderBuildingsList();

  document.querySelectorAll(".floor-btn").forEach((btn) => {
    btn.addEventListener("click", () => focusFloor(btn.dataset.floor));
  });
  controls.addEventListener("start", () => {
    camTargetPos = null;
    camTargetLook = null;
  });

  // Raycaster for Both: (A) City-Builder Ground Hover/Placement & (B) 3D Landmark/Agent Picking
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  const groundHit = new THREE.Vector3();

  canvas.addEventListener("pointermove", (ev) => {
    if (!buildMode) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(groundPlane, groundHit)) {
      const gx = Math.round(groundHit.x / 2) * 2;
      const gz = Math.round(groundHit.z / 2) * 2;
      ghostMesh.position.set(gx, 2.5, gz);
      const valid = isPlacementValid(gx, gz, selectedBuildKind);
      ghostMat.color.setHex(valid ? 0x38d39f : 0xef4444);
      ghostMesh.visible = true;
    }
  });

  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (buildMode) {
      if (raycaster.ray.intersectPlane(groundPlane, groundHit)) {
        const gx = Math.round(groundHit.x / 2) * 2;
        const gz = Math.round(groundHit.z / 2) * 2;
        if (isPlacementValid(gx, gz, selectedBuildKind)) {
          placeStructureAt(gx, gz);
        }
      }
      return;
    }

    const hits = raycaster.intersectObjects(clickableRoots, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj.parent && !obj.userData.agent && !obj.userData.station) obj = obj.parent;
      if (obj.userData.agent) selectAgent(obj.userData.agent, playerState.mode === "diorama");
      else if (obj.userData.station) selectStation(obj.userData.station, playerState.mode === "diorama");
    }
  });

  // Bake crisp static Arctic moonlight shadows once across the village (0ms/frame overhead!)
  renderer.shadowMap.needsUpdate = true;

  // Full-Height Responsive Resize (keeps renderer razor sharp & Bloom pass fast at half-res!)
  function handleResize() {
    const parent = canvas.parentElement;
    const w = Math.max(320, parent.clientWidth);
    const h = Math.max(580, parent.clientHeight);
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

  // 9. MAIN 60 FPS NORTH POLE VILLAGE LOOP
  const clock = new THREE.Clock();
  const desiredCamPos = new THREE.Vector3();
  const desiredCamLook = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    // Flickering Cozy Hearth & Pulsing Observatory Vault Glow
    hearthLight.intensity = 4.4 + Math.sin(t * 9.5) * 0.45 + Math.cos(t * 15.2) * 0.25;
    floor3Light.intensity = 3.5 + Math.sin(t * 2.6) * 0.55;

    flameCubes.forEach((fc) => {
      const f = Math.sin(t * 11 + fc.userData.phase);
      fc.position.y = fc.userData.baseY + (f + 1) * 0.14;
      const sc = 0.75 + (f + 1) * 0.22;
      fc.scale.set(sc, sc * 1.25, sc);
    });

    // 3 Meshed Create-Mod Interior Gears + 4 GIANT Steampunk Factory Roof Cogwheels!
    gear1.rotation.z = t * 0.75;
    gear2.rotation.z = -t * 1.05;
    gear3.rotation.z = t * 1.3;
    factoryRoofGears.forEach((gObj) => {
      gObj.mesh.rotation.z = t * gObj.speed;
    });

    // West Sawmill Spinning Waterwheel + East Coal Mine Curved Trestle Minecarts!
    sawmill.wheel.rotation.x = t * 0.85;
    if (coalMine.trestleCurve && coalMine.carts) {
      coalMine.carts.forEach((cObj, idx) => {
        const cyc = (t * 0.14 + cObj.offset) % 2;
        const u = cyc <= 1 ? cyc : 2 - cyc;
        const pt = coalMine.trestleCurve.getPointAt(u);
        const tan = coalMine.trestleCurve.getTangentAt(u).normalize();
        cObj.mesh.position.set(pt.x, pt.y + 0.16, pt.z);
        cObj.mesh.rotation.y = Math.atan2(tan.x, tan.z) + (cyc <= 1 ? 0 : Math.PI);
        if (idx === 1) cObj.mesh.position.y += Math.sin(t * 14) * 0.015;
      });
    }

    // Two Animated Reindeer-Drawn Delivery Sleigh Teams gliding along the snowy West Logging Road!
    reindeerSleighs.forEach((rs) => {
      const cyc = (t * 0.045 + rs.phase) % 2;
      const forward = cyc <= 1;
      const u = forward ? cyc : 2 - cyc;
      const pt = westRoadCurve.getPointAt(u);
      const tan = westRoadCurve.getTangentAt(u).normalize();
      rs.mesh.position.set(pt.x, pt.y + Math.abs(Math.sin(t * 7 + rs.phase * 10)) * 0.05, pt.z);
      rs.mesh.rotation.y = Math.atan2(forward ? tan.x : -tan.x, forward ? tan.z : -tan.z);
    });

    // Cascading Shimmering Foam Cubes on Twin Basalt Cliffside Waterfalls!
    waterfalls.foamDrops.forEach((drop) => {
      const prog = (t * 0.85 + drop.userData.phase) % 1;
      const o = drop.userData.orig;
      drop.position.set(o.x + drop.userData.jitterX, o.yTop * (1 - prog) + 0.6, o.z + prog * 0.7);
      drop.scale.setScalar(0.75 + prog * 0.65);
    });

    // "Santa Claws Express" Articulated 3-Unit Steam Train gliding around the North Pole Loop!
    const expressBaseU = (t * 0.022) % 1;
    let locoWorldPos = null;
    expressSystem.cars.forEach((car, idx) => {
      const u = (expressBaseU - car.offset + 1) % 1;
      const pt = expressSystem.curve.getPointAt(u);
      const tan = expressSystem.curve.getTangentAt(u).normalize();
      car.mesh.position.set(pt.x, 0.66, pt.z);
      car.mesh.rotation.y = Math.atan2(tan.x, tan.z);
      if (idx === 0) locoWorldPos = pt;
    });
    if (locoWorldPos) {
      const tan0 = expressSystem.curve.getTangentAt(expressBaseU).normalize();
      expressSystem.steamPuffs.forEach((puff) => {
        const prog = (t * 0.7 + puff.userData.phase) % 1;
        puff.position.set(
          locoWorldPos.x + tan0.x * (0.7 - prog * 2.2),
          2.6 + prog * 2.5,
          locoWorldPos.z + tan0.z * (0.7 - prog * 2.2)
        );
        puff.scale.setScalar(0.45 + prog * 1.3);
        puff.material.opacity = (1 - prog) * 0.52;
      });
      sitePlanScroll.updateLiveTrain(expressBaseU);
    }

    // Bustling Street Worker Elves patrolling plazas & lanes (pushing miniature gift carts!)
    streetWorkers.forEach((w) => {
      const cyc = (t * w.speed + w.phase) % 2;
      const forward = cyc <= 1;
      const frac = forward ? cyc : 2 - cyc;
      w.mesh.position.lerpVectors(w.a, w.b, frac);
      const tgt = forward ? w.b : w.a;
      w.mesh.lookAt(tgt.x, w.mesh.position.y, tgt.z);
      const rig = w.mesh.userData.rig;
      const sw = Math.sin(t * 9 + w.phase) * 0.45;
      rig.leftLeg.rotation.x = sw;
      rig.rightLeg.rotation.x = -sw;
      rig.leftArm.rotation.x = -sw * 0.5;
      rig.rightArm.rotation.x = sw * 0.5;
    });

    // Springy Builder Elf Construction Pop-In Animation for Player-Placed Structures!
    for (let i = popInQueue.length - 1; i >= 0; i--) {
      const item = popInQueue[i];
      item.progress = Math.min(1, item.progress + dt * 2.8);
      const ease = 1 - Math.pow(1 - item.progress, 3);
      item.mesh.scale.setScalar(0.1 + 0.9 * ease);
      if (item.progress >= 1) {
        item.mesh.scale.setScalar(1);
        popInQueue.splice(i, 1);
      }
    }

    // Miniature Floor 1 Toy Train Chugging around Wooden Loop!
    const trainAngle = t * 0.95;
    toyTrain.engine.position.set(
      Math.cos(trainAngle) * toyTrain.radius,
      0.1,
      Math.sin(trainAngle) * toyTrain.radius
    );
    toyTrain.engine.rotation.y = -trainAngle + Math.PI / 2;

    // Rising Translucent Voxel Chimney Smoke Puffs
    smokePuffs.forEach((p) => {
      const prog = (t * 0.22 + p.userData.phase) % 1;
      p.position.set(
        p.userData.origin.x + Math.sin(t * 0.9 + p.userData.phase * 6) * 0.45 * prog + prog * 0.8,
        p.userData.origin.y + prog * 3.8,
        p.userData.origin.z + Math.cos(t * 0.7 + p.userData.phase * 5) * 0.35 * prog
      );
      const sc = 0.45 + prog * 1.2;
      p.scale.setScalar(sc);
      p.material.opacity = (1 - prog) * 0.42;
    });

    // Subtle Aurora Wave
    auroraGroup.children.forEach((rib, idx) => {
      rib.position.y = 25 + idx * 2.0 + Math.sin(t * 0.5 + idx) * 0.7;
    });

    // Moving Voxel Parcels on Floor 2 Conveyor Belt
    conveyorItems.forEach((item) => {
      item.userData.t = (item.userData.t + dt * 0.14) % 1;
      item.position.lerpVectors(conveyorStart, conveyorEnd, item.userData.t);
      item.rotation.y = Math.sin(t * 1.5 + item.userData.t * 6) * 0.14;
    });

    reindeerList.forEach((r) => {
      r.mesh.position.y = r.baseY + Math.sin(t * 2.2 + r.phase) * 0.025;
    });

    // Falling Tiny-Cube Snowflakes across Village
    for (let i = 0; i < snowCount; i++) {
      const s = snowData[i];
      s.y -= s.spd;
      if (s.y < 0.3) s.y = 23.5;
      dummy.position.set(s.x + Math.sin(t * 0.8 + s.drift) * 0.4, s.y, s.z + Math.cos(t * 0.6 + s.drift) * 0.4);
      dummy.rotation.set(t + s.drift, t * 0.7, 0);
      dummy.updateMatrix();
      snowInst.setMatrixAt(i, dummy.matrix);
    }
    snowInst.instanceMatrix.needsUpdate = true;

    // Articulated Live AI Santa & Elves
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

    // 3rd-Person Playable Explorer Elf Physics & Proximity Interaction System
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
      const speed = keys.has("shift") ? 7.2 : 4.5;

      if (isMoving) {
        const len = Math.hypot(moveFwd, moveRight);
        const nf = moveFwd / len;
        const nr = moveRight / len;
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

        const resolved = worldGrid.resolveWorldMove(
          playerState.pos,
          playerState.pos.x + dx,
          playerState.pos.z + dz,
          villageColliders
        );
        playerState.pos.x = resolved.x;
        playerState.pos.z = resolved.z;

        if (playerState.grounded && resolved.groundY > playerState.pos.y) {
          playerState.pos.y = resolved.groundY;
        }
        playerState.walkAnim += dt * (keys.has("shift") ? 14 : 10);
      }

      const groundCheck = worldGrid.resolveWorldMove(
        playerState.pos,
        playerState.pos.x,
        playerState.pos.z,
        villageColliders
      );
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

      const camDist = 5.4;
      const horiz = Math.cos(playerState.camPitch) * camDist;
      const vert = Math.sin(playerState.camPitch) * camDist + 1.65;
      desiredCamPos.set(
        playerState.pos.x - Math.sin(playerState.camYaw) * horiz,
        playerState.pos.y + vert,
        playerState.pos.z - Math.cos(playerState.camYaw) * horiz
      );
      desiredCamLook.set(
        playerState.pos.x + Math.sin(playerState.camYaw) * 1.5,
        playerState.pos.y + 1.25,
        playerState.pos.z + Math.cos(playerState.camYaw) * 1.5
      );
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 8.5));
      camera.lookAt(desiredCamLook);

      // Proximity Detector for Nearest Agent OR Village Station -> Shows crisp [F] Prompt!
      let nearest = null;
      let bestDist = Infinity;
      for (const c of aiCharacters) {
        const d = c.mesh.position.distanceTo(playerState.pos);
        if (d < 3.4 && d < bestDist) {
          bestDist = d;
          nearest = { type: "agent", obj: c.agent, prompt: `[F] Inspect ${c.agent.name} (${c.agent.status})` };
        }
      }
      for (const st of interactiveStations) {
        if (!st.interactRadius || !st.worldPos) continue;
        const d = st.worldPos.distanceTo(playerState.pos);
        if (d < st.interactRadius && d < bestDist) {
          bestDist = d;
          nearest = {
            type: "station",
            obj: st,
            prompt: `[F] ${st.name} — ${st.action_label || "Inspect"}`,
          };
        }
      }
      playerState.nearbyTarget = nearest;
      if (interactPromptEl) {
        if (nearest) {
          interactPromptEl.textContent = nearest.prompt;
          interactPromptEl.classList.remove("hidden");
        } else {
          interactPromptEl.classList.add("hidden");
        }
      }
    } else {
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

    if (bloomEnabled && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }
  animate();
}
