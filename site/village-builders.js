/* Santa Claws — Modular North Pole Village & Rich Micro-Voxel Prop Builders
   Generates the expandable Christmas Village surroundings, Alpine voxel mountains,
   giant Town Square Christmas tree, data-driven Elf Pod cottages & growth plots,
   and rich concept-art workshop props (Nutcrackers, Toy Train Track, Gift Cart, Smoke).
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";

/**
 * Builds the extended snowy North Pole Valley floor, Town Square Plaza,
 * stepped snow terraces, cobblestone walkways, and warm streetlamp posts.
 */
export function buildVillageValleyFloor() {
  const group = new THREE.Group();
  const vs = 1.0; // 1.0m exterior terrain voxels -> fast 68m x 56m snowy valley at locked 60 FPS!
  const sx = 68;
  const sy = 7;
  const sz = 56;
  const pal = new VoxelPalette();
  const M = {
    snow: pal.add("snow", 0xe8f1f8, { jitter: 0.025 }),
    snowDeep: pal.add("snowShadow", 0xc8daea, { jitter: 0.02 }),
    cobble: pal.add("cobble", 0x7c766d, { jitter: 0.06 }),
    cobbleDark: pal.add("cobbleDark", 0x5c5750, { jitter: 0.05 }),
    plazaGold: pal.add("timberMid", 0x8e7d63, { jitter: 0.04 }),
    iron: pal.add("iron", 0x333840, { jitter: 0.02 }),
    lantern: pal.add("lanternGlow", 0xffd77a, { emissive: true, bloom: 1.75 }),
  };

  const grid = new VoxelGrid(sx, sy, sz, vs, pal);
  grid.originZ = -18.0;
  grid.originY = -0.5; // Top of y=0 sits at world Y = 0.5 matching the inner workshop ground!

  for (let z = 0; z < sz; z++) {
    const wz = grid.originZ + (z + 0.5) * vs;
    for (let x = 0; x < sx; x++) {
      const wx = grid.originX + (x + 0.5) * vs;
      if (wx >= -10.8 && wx <= 10.8 && wz >= -8.3 && wz <= 8.3) continue;

      const distTree = Math.hypot(wx, wz - 16.5);
      const onMainPath = Math.abs(wx) <= 2.3 && wz >= 8.0 && wz <= 33.0;
      const onCrossRoad = Math.abs(wz - 16.5) <= 2.0 && Math.abs(wx) <= 18.0;
      const onSouthBranch = Math.abs(wz - 25.0) <= 1.6 && Math.abs(wx) <= 15.0;
      const onWestPath = Math.abs(wz - 4.0) <= 1.5 && wx >= -23.5 && wx <= -10.5;

      if (distTree <= 6.2) {
        const ring = distTree > 5.2 || (distTree > 2.6 && distTree < 3.2);
        grid.set(x, 0, z, ring ? M.plazaGold : (x + z) % 3 === 0 ? M.cobbleDark : M.cobble);
      } else if (onMainPath || onCrossRoad || onSouthBranch || onWestPath) {
        grid.set(x, 0, z, (x + z) % 3 === 0 ? M.cobbleDark : M.cobble);
      } else {
        grid.set(x, 0, z, M.snow);
        const edgeDist = Math.max(Math.abs(wx) - 24, wz - 30, -wz - 10);
        if (edgeDist > 0) {
          const driftH = Math.min(
            3,
            Math.floor(edgeDist * 0.18 + Math.sin(wx * 0.25) * 0.6 + Math.cos(wz * 0.25) * 0.6)
          );
          for (let dy = 1; dy <= driftH; dy++) {
            grid.set(x, dy, z, dy === driftH ? M.snow : M.snowDeep);
          }
        }
      }
    }
  }

  // Village Plaza Warm Glowing Lampposts (slim voxel posts via small models)
  const lampPost = createVoxelModel(3, 12, 3, 0.22, (g, p) => {
    const iron = p.add("iron", 0x333840);
    const glow = p.add("lanternGlow", 0xffd77a, { emissive: true, bloom: 1.8 });
    g.fillBox(1, 0, 1, 1, 9, 1, iron);
    g.fillBox(0, 9, 0, 2, 10, 2, (x, y, z) => (x === 1 && z === 1 ? glow : iron));
    g.set(1, 11, 1, iron);
  });
  const plazaLamps = [
    [-5.5, 11.5],
    [5.5, 11.5],
    [-6.2, 16.5],
    [6.2, 16.5],
    [-5.5, 22.0],
    [5.5, 22.0],
    [-11.0, 18.5],
    [11.0, 18.5],
    [-8.5, 26.5],
    [8.5, 26.5],
  ];
  for (const [lx, lz] of plazaLamps) {
    const lp = lampPost.clone();
    lp.position.set(lx, 0.5, lz);
    group.add(lp);
  }

  const mesh = grid.buildMesh({ ao: true, roughness: 0.9, castShadow: false, receiveShadow: true });
  group.add(mesh);
  return { group, stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 } };
}

/**
 * Builds the towering Town Square Giant Illuminated Voxel Christmas Tree!
 */
export function buildGiantVillageTree() {
  const group = new THREE.Group();
  const vs = 0.28;
  const mesh = createVoxelModel(
    33,
    46,
    33,
    vs,
    (g, p) => {
      const trunk = p.add("timberDark", 0x4b2e1b);
      const leaf = p.add("pineLeaf", 0x185234, { jitter: 0.05 });
      const leafDark = p.add("pineDark", 0x103823, { jitter: 0.04 });
      const snow = p.add("snow", 0xedf4fa, { jitter: 0.02 });
      const star = p.add("star", 0xffe46b, { emissive: true, bloom: 2.1 });
      const bulbGold = p.add("bulbGold", 0xffdb6e, { emissive: true, bloom: 1.8 });
      const bulbRed = p.add("bulbRed", 0xff4757, { emissive: true, bloom: 1.75 });
      const bulbCyan = p.add("bulbCyan", 0x5eead4, { emissive: true, bloom: 1.65 });
      const boxRed = p.add("crimson", 0xb82428);
      const boxBlue = p.add("bookBlue", 0x2563eb);
      const boxGold = p.add("gold", 0xe5b84b);
      const cx = 16;
      const cz = 16;

      // Stone planter base
      g.fillBox(cx - 4, 0, cz - 4, cx + 4, 1, cz + 4, trunk);
      // Sturdy tree trunk
      g.fillBox(cx - 2, 1, cz - 2, cx + 2, 10, cz + 2, trunk);

      // 5 Lush Layered Evergreen Boughs tapering to the peak
      const layers = [
        { y0: 5, h: 9, rB: 13.5, rT: 7.5 },
        { y0: 12, h: 9, rB: 11.2, rT: 5.8 },
        { y0: 19, h: 8, rB: 8.8, rT: 4.2 },
        { y0: 25, h: 8, rB: 6.4, rT: 2.6 },
        { y0: 31, h: 8, rB: 4.0, rT: 0.6 },
      ];
      for (const L of layers) {
        g.fillCone(cx, L.y0, cz, L.h, L.rB, L.rT, (x, y, z, dy) => {
          const dist = Math.hypot(x - cx, z - cz);
          const ang = Math.atan2(z - cz, x - cx);
          const t = dy / Math.max(1, L.h - 1);
          const edgeR = L.rB + (L.rT - L.rB) * t;
          const onShell = dist >= edgeR - 1.15;
          if (onShell) {
            // Spiraling fairy lights & ornaments!
            const spiral = Math.abs(((ang + Math.PI) / (Math.PI * 2)) * 8 + y * 0.45) % 1;
            if (spiral < 0.14 && (x + z) % 2 === 0) return bulbGold;
            if ((x * 7 + y * 13 + z * 11) % 29 === 0) return bulbRed;
            if ((x * 5 + y * 17 + z * 7) % 37 === 0) return bulbCyan;
            if (dy >= L.h - 2 && (x + z) % 2 === 0) return snow;
          }
          return (x + y + z) % 3 === 0 ? leafDark : leaf;
        });
      }

      // Radiant Glowing Golden Star Topper!
      g.fillBox(cx, 39, cz, cx, 44, cz, star);
      g.fillBox(cx - 2, 41, cz, cx + 2, 42, cz, star);
      g.fillBox(cx, 41, cz - 2, cx, 42, cz + 2, star);

      // Wrapped Voxel Presents clustered around the tree base!
      const gifts = [
        [cx - 7, cz + 4, 3, boxRed, boxGold],
        [cx + 5, cz + 5, 3, boxBlue, boxGold],
        [cx - 6, cz - 6, 3, boxGold, boxRed],
        [cx + 6, cz - 5, 3, boxRed, snow],
        [cx + 1, cz + 7, 2, boxBlue, snow],
      ];
      for (const [gx, gz, sz, bMat, rMat] of gifts) {
        const mid = Math.floor(sz / 2);
        g.fillBox(gx, 0, gz, gx + sz - 1, sz - 1, gz + sz - 1, (x, y, z) =>
          x === gx + mid || z === gz + mid ? rMat : bMat
        );
      }
    },
    { roughness: 0.85 }
  );
  group.add(mesh);

  // Warm golden tree glow light
  const treeLight = new THREE.PointLight(0xffcf6b, 4.2, 22, 1.35);
  treeLight.position.set(0, 6.2, 0);
  group.add(treeLight);

  return { group, stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 } };
}

/**
 * Builds a modular, high-detail Alpine Voxel Cottage OR Expansion Growth Plot
 * driven directly by live `village_buildings` state!
 */
export function buildVillageBuilding(building) {
  const group = new THREE.Group();
  const isPlot = building.kind === "growth_plot" && building.status !== "ACTIVE";

  if (isPlot) {
    // Snow-cleared cobblestone expansion foundation + corner stakes + lantern + blueprint board!
    const mesh = createVoxelModel(26, 12, 24, 0.25, (g, p) => {
      const cobble = p.add("cobble", 0x7c766d, { jitter: 0.05 });
      const timber = p.add("timberDark", 0x4b2e1b);
      const plank = p.add("plankLight", 0x9b6d43);
      const glow = p.add("lanternGlow", 0xffd77a, { emissive: true, bloom: 1.7 });
      const blueprint = p.add("screenGlow", 0x62e6b8, { emissive: true, bloom: 1.4 });

      g.fillBox(2, 0, 2, 23, 0, 21, cobble);
      // Corner surveyor stakes
      for (const [sx, sz] of [[3, 3], [22, 3], [3, 20], [22, 20]]) {
        g.fillBox(sx, 1, sz, sx, 4, sz, timber);
      }
      if (building.status === "CONSTRUCTION") {
        // Stacked lumber beams + partial wall framing
        g.fillBox(5, 1, 5, 12, 2, 8, plank);
        g.fillBox(14, 1, 5, 20, 6, 5, (x, y) => (x % 3 === 0 || y === 1 || y === 6 ? timber : 0));
      }
      // Glowing Blueprint Signpost at front edge
      g.fillBox(12, 1, 19, 13, 5, 19, timber);
      g.fillBox(10, 3, 20, 15, 5, 20, blueprint);
      // Warm corner lantern
      g.fillBox(4, 1, 19, 4, 5, 19, timber);
      g.set(4, 6, 19, glow);
    });
    group.add(mesh);
    const l = new THREE.PointLight(0xffcb70, 1.4, 8, 1.6);
    l.position.set(-2.0, 2.0, 2.0);
    group.add(l);
    return {
      group,
      chimneyPos: null,
      colliderHalf: { x: 3.1, z: 2.8 },
      stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
    };
  }

  // Full Cozy Alpine Micro-Voxel Cottage (Craft Shop / Bounty Forge / Post Office / Unlocked Pod Cabin)
  const theme =
    building.kind === "craft_shop"
      ? { wall: 0xeadbc2, accent: 0xb3262a, trim: 0x1b6b43, roof: 0x4e3628, glow: 0xffcf70 }
      : building.kind === "bounty_forge"
      ? { wall: 0x8f8a82, accent: 0x2563eb, trim: 0xc49435, roof: 0x3b3532, glow: 0xffa63b }
      : building.kind === "post_office"
      ? { wall: 0x9e2a2b, accent: 0xe5b84b, trim: 0x4b2e1b, roof: 0x432d21, glow: 0xffd782 }
      : { wall: 0xe6d4b5, accent: 0x1f7a4c, trim: 0xe5b84b, roof: 0x4a3426, glow: 0xffd782 };

  const vs = 0.25;
  const mesh = createVoxelModel(28, 30, 24, vs, (g, p) => {
    const stone = p.add("stone", 0x7c7872, { jitter: 0.05 });
    const wall = p.add("plaster", theme.wall, { jitter: 0.03 });
    const timber = p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
    const plank = p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
    const accent = p.add("crimson", theme.accent, { jitter: 0.03 });
    const trim = p.add("garland", theme.trim, { jitter: 0.04 });
    const roof = p.add("shingle", theme.roof, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf4fa, { jitter: 0.025 });
    const brick = p.add("brick", 0x9a4033, { jitter: 0.05 });
    const winGlow = p.add("windowWarm", theme.glow, { emissive: true, bloom: 1.75 });
    const bulbGold = p.add("bulbGold", 0xffe27a, { emissive: true, bloom: 1.8 });
    const beacon = p.add("screenGlow", 0x5eead4, { emissive: true, bloom: 1.65 });

    // Stone foundation & front stoop
    g.fillBox(3, 0, 3, 24, 1, 20, stone);
    g.fillBox(10, 0, 20, 17, 0, 22, plank);

    // Timber-framed cottage walls (2 stories)
    g.fillBox(4, 2, 4, 23, 15, 19, (x, y, z) => {
      const shell = x === 4 || x === 23 || z === 4 || z === 19;
      if (!shell) return 0;
      const beam = x === 4 || x === 23 || x === 10 || x === 17 || y === 2 || y === 9 || y === 15;
      return beam ? timber : wall;
    });

    // Cozy Arched Front Door + Porch Lantern
    g.fillBox(12, 2, 19, 15, 7, 19, timber);
    g.fillBox(13, 3, 19, 14, 6, 19, plank);
    g.set(11, 7, 20, winGlow);
    g.set(16, 7, 20, winGlow);

    // Warm Glowing Multi-Pane Windows (Front + Sides)
    const addWindow = (x0, y0, z, w, h) => {
      g.fillBox(x0, y0, z, x0 + w - 1, y0 + h - 1, z, (x, y) => {
        if (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || x === x0 + Math.floor(w / 2)) {
          return timber;
        }
        return winGlow;
      });
    };
    addWindow(5, 4, 19, 5, 4);
    addWindow(18, 4, 19, 5, 4);
    addWindow(11, 10, 19, 6, 4);

    // Side windows
    for (const sx of [4, 23]) {
      g.fillBox(sx, 4, 9, sx, 7, 14, (x, y, z) =>
        y === 4 || y === 7 || z === 9 || z === 14 || z === 11 ? timber : winGlow
      );
    }

    // Festive Awning & Holly Garland across Front Eave
    g.fillBox(4, 9, 20, 23, 9, 21, (x) => (x % 2 === 0 ? accent : snow));
    g.fillBox(4, 15, 20, 23, 15, 20, (x) => (x % 3 === 0 ? bulbGold : trim));

    // Snow-Draped Pitched Alpine Gable Roof (y=15..26)
    const cx = 13.5;
    for (let x = 2; x <= 25; x++) {
      const dist = Math.abs(x - cx);
      const ry = Math.max(15, Math.floor(25 - dist * 0.82));
      // Gable triangle walls
      if (x >= 4 && x <= 23) {
        g.fillBox(x, 16, 4, x, ry - 1, 4, wall);
        g.fillBox(x, 16, 19, x, ry - 1, 19, wall);
      }
      for (let z = 3; z <= 21; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }

    // Brick Chimney on right roof slope
    g.fillBox(19, 16, 7, 21, 28, 9, brick);

    // Kind-specific exterior micro-props!
    if (building.kind === "craft_shop") {
      // Toy display crates outside shop window
      g.fillBox(5, 1, 21, 8, 2, 22, plank);
      g.set(6, 3, 21, accent);
      g.set(7, 3, 21, trim);
    } else if (building.kind === "bounty_forge") {
      // Outdoor Glowing Code Forge Beacon & Anvil!
      g.fillBox(19, 1, 21, 21, 3, 22, stone);
      g.set(20, 4, 21, beacon);
    } else if (building.kind === "post_office") {
      // Festive Red & Gold North Pole Mailbox!
      g.fillBox(19, 1, 21, 20, 4, 22, accent);
      g.set(19, 5, 21, bulbGold);
    }
  });
  group.add(mesh);

  // Emissive windows & porch lanterns radiate golden glow via selective HDR UnrealBloomPass!
  return {
    group,
    chimneyLocal: new THREE.Vector3(1.6, 7.2, -1.0),
    colliderHalf: { x: 3.1, z: 2.7 },
    stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the majestic snow-capped Voxel Alpine Mountain Ring & outer evergreen forest
 * framing the North Pole Valley horizon (inspired by the attached village JPEG!).
 */
export function buildAlpineMountainRing() {
  const group = new THREE.Group();
  const pal = new VoxelPalette();
  const rock = pal.add("stone", 0x4b5c6e, { jitter: 0.04 });
  const rockDark = pal.add("cobbleDark", 0x354454, { jitter: 0.04 });
  const snow = pal.add("snow", 0xe2eef7, { jitter: 0.025 });
  const pine = pal.add("pineLeaf", 0x16442d, { jitter: 0.04 });
  const bark = pal.add("timberDark", 0x462b19);

  // Build 7 towering snow-capped voxel peaks around the northern & flank horizon (fast macro-voxels!)
  const peaks = [
    { x: -34, z: -26, r: 6, h: 10 },
    { x: -16, z: -31, r: 7, h: 12 },
    { x: 2, z: -34, r: 8, h: 13 },
    { x: 20, z: -30, r: 7, h: 11 },
    { x: 36, z: -24, r: 6, h: 10 },
    { x: -40, z: -4, r: 6, h: 8 },
    { x: 41, z: -2, r: 6, h: 9 },
  ];

  let totalVoxels = 0;
  let totalQuads = 0;

  for (const pk of peaks) {
    const dim = pk.r * 2 + 2;
    const grid = new VoxelGrid(dim, pk.h + 2, dim, 2.3, pal);
    const c = pk.r + 1;
    for (let y = 0; y < pk.h; y++) {
      const t = y / pk.h;
      const rad = pk.r * (1 - t * 0.86);
      for (let z = 0; z < dim; z++) {
        for (let x = 0; x < dim; x++) {
          const dx = x - c;
          const dz = z - c;
          const ridge = Math.sin(dx * 0.7 + pk.x) * 0.75 + Math.cos(dz * 0.7 + pk.z) * 0.65;
          if (Math.hypot(dx, dz) <= rad + ridge * (1 - t)) {
            const isSnowCap = y > pk.h * 0.45 || (y > pk.h * 0.28 && (x + z) % 2 === 0);
            grid.set(x, y, z, isSnowCap ? snow : (x + y) % 3 === 0 ? rockDark : rock);
          }
        }
      }
    }
    const m = grid.buildMesh({ ao: true, roughness: 0.94, castShadow: false, receiveShadow: true });
    m.position.set(pk.x, 0.2, pk.z);
    group.add(m);
    if (m.userData.voxelStats) {
      totalVoxels += m.userData.voxelStats.solidVoxels;
      totalQuads += m.userData.voxelStats.exposedQuads;
    }
  }

  // Outer Village Snow-Dusted Pine Groves (reused instanced/cloned voxel trees)
  const treeProto = createVoxelModel(11, 18, 11, 0.34, (g, p) => {
    const tBark = p.add("bark", 0x4b2e1b);
    const tLeaf = p.add("leaf", 0x184c32, { jitter: 0.04 });
    const tSnow = p.add("snow", 0xebf3fa, { jitter: 0.02 });
    g.fillBox(5, 0, 5, 5, 4, 5, tBark);
    for (let tier = 0; tier < 3; tier++) {
      const y0 = 4 + tier * 4;
      const rB = 4.6 - tier * 1.2;
      g.fillCone(5, y0, 5, 6, rB, 0.4, (x, y, z, dy) => (dy >= 4 ? tSnow : tLeaf));
    }
  });

  const treeSpots = [
    [-25, 14], [-28, 22], [-22, 30], [-14, 34],
    [25, 12], [28, 21], [23, 31], [15, 34],
    [-26, -6], [26, -6], [-19, -12], [19, -12],
  ];
  for (const [tx, tz] of treeSpots) {
    const clone = treeProto.clone();
    const sc = 0.85 + Math.abs(Math.sin(tx * 1.7 + tz)) * 0.45;
    clone.scale.setScalar(sc);
    clone.position.set(tx, 0.5, tz);
    group.add(clone);
  }

  return { group, stats: { solidVoxels: totalVoxels, exposedQuads: totalQuads } };
}

/**
 * Builds a Ceremonial Micro-Voxel Nutcracker Toy Soldier!
 */
export function buildNutcracker(blueCoat = false) {
  return createVoxelModel(7, 17, 7, 0.095, (g, p) => {
    const boot = p.add("boot", 0x221d1a);
    const pant = p.add("pant", 0xf4eee2);
    const coat = p.add("coat", blueCoat ? 0x1e4b8f : 0xb3262a);
    const gold = p.add("gold", 0xe5b84b);
    const skin = p.add("skin", 0xf4cfb0);
    const hair = p.add("hair", 0xf7f5f0);
    const eye = p.add("eye", 0x1b1918);
    const hat = p.add("hat", 0x262328);

    // Boots & legs
    g.fillBox(1, 0, 2, 2, 2, 4, boot);
    g.fillBox(4, 0, 2, 5, 2, 4, boot);
    g.fillBox(1, 3, 2, 2, 4, 4, pant);
    g.fillBox(4, 3, 2, 5, 4, 4, pant);
    // Coat & Gold Epaulets
    g.fillBox(1, 5, 2, 5, 9, 4, coat);
    g.set(3, 6, 4, gold);
    g.set(3, 8, 4, gold);
    g.set(0, 9, 3, gold);
    g.set(6, 9, 3, gold);
    // Head, Mustache & Tall Guard Hat
    g.fillBox(2, 10, 2, 4, 12, 4, skin);
    g.fillBox(1, 10, 2, 1, 12, 3, hair);
    g.fillBox(5, 10, 2, 5, 12, 3, hair);
    g.fillBox(2, 10, 5, 4, 10, 5, hair); // Mustache!
    g.set(2, 12, 4, eye);
    g.set(4, 12, 4, eye);
    g.fillBox(1, 13, 1, 5, 16, 5, hat);
    g.fillBox(2, 14, 5, 4, 14, 5, gold);
  });
}

/**
 * Builds a Wooden-Wheeled Micro-Voxel Gift Cart loaded with colorful presents!
 */
export function buildGiftCart() {
  return createVoxelModel(14, 10, 10, 0.095, (g, p) => {
    const wood = p.add("wood", 0x73492c);
    const wheel = p.add("wheel", 0x3b2416);
    const red = p.add("red", 0xb82428);
    const green = p.add("green", 0x1b6b43);
    const blue = p.add("blue", 0x2563eb);
    const gold = p.add("gold", 0xe5b84b);

    // Wheels
    for (const [wx, wz] of [[3, 1], [3, 8], [10, 1], [10, 8]]) {
      g.fillBox(wx - 1, 0, wz, wx + 1, 2, wz, wheel);
    }
    // Wooden wagon bed & handle
    g.fillBox(2, 2, 2, 11, 4, 7, wood);
    g.carveBox(3, 3, 3, 10, 4, 6);
    g.fillBox(12, 3, 4, 13, 5, 5, wood);
    // Piled presents inside cart
    g.fillBox(3, 3, 3, 5, 6, 5, (x, y, z) => (x === 4 || z === 4 ? gold : red));
    g.fillBox(6, 3, 3, 8, 5, 5, (x, y, z) => (x === 7 ? gold : green));
    g.fillBox(8, 3, 4, 10, 7, 6, (x, y, z) => (z === 5 ? red : blue));
    g.fillBox(5, 6, 4, 7, 8, 6, (x, y, z) => (x === 6 ? red : gold));
  });
}

/**
 * Builds the Miniature Circular Wooden Toy Train Track & Animated Voxel Steam Engine
 * for Floor 1 of Santa's Workshop (Concept A detail!).
 */
export function buildMiniatureToyTrain() {
  const group = new THREE.Group();
  // Circular wooden rail loop
  const trackGeo = new THREE.TorusGeometry(1.15, 0.055, 6, 24);
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.8 });
  const trackOuter = new THREE.Mesh(trackGeo, trackMat);
  trackOuter.rotation.x = Math.PI / 2;
  trackOuter.position.y = 0.08;
  group.add(trackOuter);

  const trackInner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 24), trackMat);
  trackInner.rotation.x = Math.PI / 2;
  trackInner.position.y = 0.08;
  group.add(trackInner);

  // Tiny Voxel Steam Locomotive + Coal Car
  const engine = createVoxelModel(8, 6, 5, 0.06, (g, p) => {
    const red = p.add("red", 0xb82428);
    const gold = p.add("gold", 0xe5b84b);
    const dark = p.add("dark", 0x262626);
    const glow = p.add("glow", 0xffe27a, { emissive: true, bloom: 1.6 });
    g.fillBox(0, 1, 1, 7, 2, 3, red);
    g.fillBox(0, 2, 1, 2, 4, 3, dark);
    g.fillBox(5, 3, 2, 6, 5, 2, gold);
    g.set(7, 2, 2, glow); // Tiny headlight!
    g.set(1, 0, 1, dark);
    g.set(5, 0, 1, dark);
    g.set(1, 0, 3, dark);
    g.set(5, 0, 3, dark);
  });
  group.add(engine);

  return { group, engine, radius: 1.05 };
}

/**
 * Subtle volumetric Arctic moonlight shafts slanting through the Workshop's arched windows!
 */
export function buildMoonlightShafts(positions) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x9cd3ff,
    transparent: true,
    opacity: 0.065,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const pos of positions) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 8, 1, true), mat);
    cone.position.set(pos[0], pos[1], pos[2]);
    cone.rotation.x = 0.58;
    cone.rotation.z = -0.18;
    group.add(cone);
  }
  return group;
}
