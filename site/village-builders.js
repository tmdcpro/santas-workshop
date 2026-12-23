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
    const icicle = p.add("icicle", 0xb8e6ff, { emissive: true, bloom: 1.25, jitter: 0.01 });
    const winGlow = p.add("windowWarm", theme.glow, { emissive: true, bloom: 1.8 });
    const bulbGold = p.add("bulbGold", 0xffe27a, { emissive: true, bloom: 1.85 });
    const beacon = p.add("screenGlow", 0x5eead4, { emissive: true, bloom: 1.65 });

    // Stone foundation, snowbanks & front timber porch stoop
    g.fillBox(3, 0, 3, 24, 1, 20, stone);
    g.fillBox(10, 0, 20, 17, 0, 22, plank);
    g.fillBox(3, 1, 20, 9, 1, 21, snow);
    g.fillBox(18, 1, 20, 24, 1, 21, snow);

    // Timber-framed log-cabin walls (2 stories) + Interlocking protruding log-cabin corners!
    g.fillBox(4, 2, 4, 23, 15, 19, (x, y, z) => {
      const shell = x === 4 || x === 23 || z === 4 || z === 19;
      if (!shell) return 0;
      const beam = x === 4 || x === 23 || x === 10 || x === 17 || y === 2 || y === 9 || y === 15;
      return beam ? timber : wall;
    });
    // Protruding Lincoln-log corner ends poking cleanly past every corner!
    for (let y = 3; y <= 14; y += 2) {
      for (const [cx, cz] of [[3, 4], [24, 4], [3, 19], [24, 19], [4, 3], [23, 3], [4, 20], [23, 20]]) {
        g.set(cx, y, cz, timber);
      }
    }

    // Cozy Arched Front Door + Covered Porch Pillars & Lanterns
    g.fillBox(12, 2, 19, 15, 7, 19, timber);
    g.fillBox(13, 3, 19, 14, 6, 19, plank);
    g.fillBox(10, 1, 21, 10, 8, 21, timber);
    g.fillBox(17, 1, 21, 17, 8, 21, timber);
    g.set(11, 7, 20, winGlow);
    g.set(16, 7, 20, winGlow);

    // Warm Glowing Multi-Pane Windows + Wooden Shutters & Holly Window Boxes
    const addWindow = (x0, y0, z, w, h) => {
      g.fillBox(x0, y0, z, x0 + w - 1, y0 + h - 1, z, (x, y) => {
        if (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || x === x0 + Math.floor(w / 2)) {
          return timber;
        }
        return winGlow;
      });
      // Decorative holly window box & wooden shutters
      g.fillBox(x0, y0, z + 1, x0 + w - 1, y0, z + 1, trim);
      g.fillBox(x0 - 1, y0 + 1, z + 1, x0 - 1, y0 + h - 2, z + 1, accent);
      g.fillBox(x0 + w, y0 + 1, z + 1, x0 + w, y0 + h - 2, z + 1, accent);
    };
    addWindow(5, 4, 19, 5, 4);
    addWindow(18, 4, 19, 5, 4);
    addWindow(11, 10, 19, 6, 4);

    // Side windows with glowing panes
    for (const sx of [4, 23]) {
      g.fillBox(sx, 4, 9, sx, 7, 14, (x, y, z) =>
        y === 4 || y === 7 || z === 9 || z === 14 || z === 11 ? timber : winGlow
      );
    }

    // Festive Awning & Holly Garland across Front Eave
    g.fillBox(4, 9, 20, 23, 9, 21, (x) => (x % 2 === 0 ? accent : snow));
    g.fillBox(4, 15, 20, 23, 15, 20, (x) => (x % 3 === 0 ? bulbGold : trim));

    // Snow-Draped Pitched Alpine Gable Roof (y=15..26) + Sparkling Hanging Icicles!
    const cx = 13.5;
    for (let x = 2; x <= 25; x++) {
      const dist = Math.abs(x - cx);
      const ry = Math.max(15, Math.floor(25 - dist * 0.82));
      if (x >= 4 && x <= 23) {
        g.fillBox(x, 16, 4, x, ry - 1, 4, wall);
        g.fillBox(x, 16, 19, x, ry - 1, 19, wall);
      }
      for (let z = 3; z <= 21; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
      // Hanging icy-blue icicles along front & back snowy roof eaves!
      if ((x === 2 || x === 25 || x % 4 === 0) && ry <= 19) {
        g.set(x, ry - 1, 21, icicle);
        if (x % 8 === 0) g.set(x, ry - 2, 21, icicle);
      }
    }

    // Glowing Attic Gable Dormer Window on front peak!
    g.fillBox(12, 18, 19, 15, 21, 20, (x, y, z) =>
      x === 12 || x === 15 || y === 18 || y === 21 ? timber : winGlow
    );

    // Brick Chimney on right roof slope
    g.fillBox(19, 16, 7, 21, 28, 9, brick);

    // Kind-specific exterior micro-props!
    if (building.kind === "craft_shop") {
      g.fillBox(5, 1, 21, 8, 2, 22, plank);
      g.set(6, 3, 21, accent);
      g.set(7, 3, 21, trim);
    } else if (building.kind === "bounty_forge") {
      g.fillBox(19, 1, 21, 21, 3, 22, stone);
      g.set(20, 4, 21, beacon);
    } else if (building.kind === "post_office") {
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

/**
 * Builds the Steampunk Foundry Annex (East Factory Wing) with copper boiler pipes,
 * glowing furnace door, tall brick smokestack, and elevated enclosed Timber Conveyor Skybridge!
 */
export function buildSteampunkFoundryWing() {
  const group = new THREE.Group();
  const vs = 0.25;
  const annex = createVoxelModel(26, 40, 26, vs, (g, p) => {
    const stone = p.add("stone", 0x6f6c68, { jitter: 0.05 });
    const log = p.add("timberDark", 0x52341f, { jitter: 0.04 });
    const logMid = p.add("timberMid", 0x734a2d, { jitter: 0.04 });
    const brick = p.add("brick", 0x9b4133, { jitter: 0.05 });
    const copper = p.add("brass", 0xc87a43, { jitter: 0.03 });
    const iron = p.add("iron", 0x383d45, { jitter: 0.03 });
    const snow = p.add("snow", 0xebf3fa, { jitter: 0.025 });
    const roof = p.add("shingle", 0x433025, { jitter: 0.04 });
    const fire = p.add("fireOrange", 0xff852b, { emissive: true, bloom: 1.9 });
    const winGlow = p.add("windowWarm", 0xffcf70, { emissive: true, bloom: 1.7 });

    // Stone foundry base + log-cabin upper factory
    g.fillBox(3, 0, 3, 22, 6, 22, (x, y, z) =>
      x === 3 || x === 22 || z === 3 || z === 22 ? stone : 0
    );
    g.fillBox(3, 7, 3, 22, 20, 22, (x, y, z) => {
      if (!(x === 3 || x === 22 || z === 3 || z === 22)) return 0;
      return y % 2 === 0 ? log : logMid;
    });

    // Glowing Archway Furnace Door facing front (+Z) & mine-side (+X)
    g.fillBox(9, 1, 22, 16, 6, 23, brick);
    g.fillBox(11, 1, 22, 14, 4, 23, fire);
    g.fillBox(22, 1, 9, 23, 6, 16, brick);
    g.fillBox(22, 1, 11, 23, 4, 14, fire);

    // Exterior Copper Steam Boiler Pipes wrapping the front-left corner!
    g.fillBox(1, 1, 16, 2, 14, 17, copper);
    g.fillBox(1, 14, 16, 4, 15, 17, copper);
    g.fillBox(1, 1, 10, 2, 11, 11, iron);
    g.fillBox(1, 11, 10, 4, 12, 11, copper);

    // Warm glowing factory windows
    for (const wx of [6, 15]) {
      g.fillBox(wx, 10, 22, wx + 4, 15, 22, (x, y) =>
        x === wx || x === wx + 4 || y === 10 || y === 15 || x === wx + 2 ? log : winGlow
      );
    }

    // Snow-draped pitched gable roof
    for (let x = 2; x <= 23; x++) {
      const dist = Math.abs(x - 12.5);
      const ry = Math.max(20, Math.floor(29 - dist * 0.8));
      if (x >= 3 && x <= 22) {
        g.fillBox(x, 21, 3, x, ry - 1, 3, logMid);
        g.fillBox(x, 21, 22, x, ry - 1, 22, logMid);
      }
      for (let z = 2; z <= 23; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }

    // Twin Towering Brick & Copper Industrial Smokestacks!
    g.fillBox(17, 22, 5, 20, 38, 8, (x, y) => (y === 37 || y === 31 ? copper : brick));
    g.fillBox(5, 22, 5, 7, 34, 7, (x, y) => (y === 33 ? copper : brick));
  });
  group.add(annex);

  // Elevated Enclosed Wooden Conveyor Skybridge spanning from Workshop Floor 2 -> Foundry Wing!
  const skybridge = createVoxelModel(34, 10, 10, 0.25, (g, p) => {
    const log = p.add("timberDark", 0x4b2e1b);
    const plank = p.add("plankLight", 0x9b6d43);
    const snow = p.add("snow", 0xebf3fa);
    const roof = p.add("shingle", 0x433025);
    const glow = p.add("lanternGlow", 0xffd782, { emissive: true, bloom: 1.75 });
    const giftRed = p.add("crimson", 0xc8282c, { emissive: true, bloom: 1.3 });
    const giftGold = p.add("gold", 0xf2c94c, { emissive: true, bloom: 1.4 });

    // Timber floor & supporting truss
    g.fillBox(0, 0, 1, 33, 1, 8, plank);
    for (let x = 2; x <= 31; x += 5) {
      g.fillBox(x, 2, 1, x, 7, 1, log);
      g.fillBox(x, 2, 8, x, 7, 8, log);
      g.set(x + 2, 6, 4, glow);
    }
    // Railings + visible gift boxes traveling across skybridge!
    g.fillBox(0, 2, 1, 33, 3, 1, log);
    g.fillBox(0, 2, 8, 33, 3, 8, log);
    for (let x = 4; x <= 30; x += 6) {
      g.fillBox(x, 2, 4, x + 1, 3, 5, x % 12 === 4 ? giftRed : giftGold);
    }
    // Snow-topped bridge roof
    g.fillBox(0, 8, 0, 33, 8, 9, roof);
    g.fillBox(0, 9, 0, 33, 9, 9, snow);
  });
  skybridge.position.set(-6.5, 4.1, 0);
  group.add(skybridge);

  return {
    group,
    chimneyLocal: new THREE.Vector3(1.5, 9.8, -1.6),
    colliderHalf: { x: 3.1, z: 3.1 },
    stats: annex.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the East Cliffside Coal & Crystal Mine + Wooden Minecart Trestle Rail
 * feeding directly into the Steampunk Foundry Wing!
 */
export function buildCoalCrystalMine() {
  const group = new THREE.Group();
  const mine = createVoxelModel(26, 22, 22, 0.3, (g, p) => {
    const rock = p.add("stone", 0x5d646e, { jitter: 0.05 });
    const rockDark = p.add("cobbleDark", 0x3b424c, { jitter: 0.05 });
    const snow = p.add("snow", 0xe8f1f8, { jitter: 0.025 });
    const timber = p.add("timberDark", 0x4b2e1b, { jitter: 0.04 });
    const coal = p.add("beltRubber", 0x202226, { jitter: 0.02 });
    const lantern = p.add("lanternGlow", 0xffd782, { emissive: true, bloom: 1.85 });
    const crystalCyan = p.add("crystalCyan", 0x52e5ff, { emissive: true, bloom: 1.85 });
    const crystalViolet = p.add("crystalViolet", 0xc084fc, { emissive: true, bloom: 1.75 });

    // Rugged Snowy Cliffside Rock Mass
    for (let y = 0; y < 18; y++) {
      const shrink = Math.floor(y * 0.45);
      for (let z = shrink; z < 22 - shrink; z++) {
        for (let x = Math.max(4, shrink); x < 26; x++) {
          const isTop = y >= 14 - Math.floor((x - 4) * 0.12);
          g.set(x, y, z, isTop ? snow : (x + y + z) % 3 === 0 ? rockDark : rock);
        }
      }
    }
    // Carve glowing dark Mine Tunnel opening facing West (-X toward Foundry!)
    g.carveBox(4, 1, 7, 14, 9, 14);
    // Heavy Timber Mine Portal Arch & Support Beams
    g.fillBox(4, 1, 6, 6, 10, 7, timber);
    g.fillBox(4, 1, 14, 6, 10, 15, timber);
    g.fillBox(4, 9, 6, 6, 10, 15, timber);
    g.set(4, 7, 7, lantern);
    g.set(4, 7, 14, lantern);

    // Glowing North Pole Crystal Clusters & Coal Piles outside portal!
    g.fillBox(2, 1, 3, 3, 5, 4, crystalCyan);
    g.fillBox(1, 1, 16, 3, 4, 18, crystalViolet);
    g.fillBox(1, 1, 8, 3, 2, 10, coal);
  });
  group.add(mine);

  // Wooden Minecart Trestle leading West toward the Foundry Annex
  const trestle = createVoxelModel(30, 4, 6, 0.25, (g, p) => {
    const wood = p.add("timberDark", 0x52341f);
    const iron = p.add("iron", 0x7b8490);
    g.fillBox(0, 1, 0, 29, 1, 5, (x) => (x % 2 === 0 ? wood : 0));
    g.fillBox(0, 2, 1, 29, 2, 1, iron);
    g.fillBox(0, 2, 4, 29, 2, 4, iron);
    for (let x = 2; x <= 28; x += 6) {
      g.set(x, 0, 0, wood);
      g.set(x, 0, 5, wood);
    }
  });
  trestle.position.set(-5.8, 0, 0);
  group.add(trestle);

  // Animated Micro-Voxel Coal Minecart rolling along the trestle!
  const minecart = createVoxelModel(8, 6, 6, 0.14, (g, p) => {
    const iron = p.add("iron", 0x454c56);
    const coal = p.add("coal", 0x1e2024);
    const crystal = p.add("crystal", 0x52e5ff, { emissive: true, bloom: 1.8 });
    g.fillBox(1, 1, 1, 6, 4, 4, iron);
    g.fillBox(2, 3, 2, 5, 5, 3, coal);
    g.set(4, 5, 2, crystal);
    for (const [wx, wz] of [[2, 0], [5, 0], [2, 5], [5, 5]]) g.set(wx, 0, wz, iron);
  });
  minecart.position.set(-5.0, 0.72, 0);
  group.add(minecart);

  return {
    group,
    minecart,
    colliderHalf: { x: 3.6, z: 3.2 },
    stats: mine.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the West Evergreen Logging Sawmill with spinning Waterwheel & Stacked Lumber!
 */
export function buildWaterwheelSawmill() {
  const group = new THREE.Group();
  const cabin = createVoxelModel(22, 18, 18, 0.25, (g, p) => {
    const log = p.add("timberDark", 0x52341f, { jitter: 0.04 });
    const plank = p.add("plankLight", 0xa17347, { jitter: 0.04 });
    const snow = p.add("snow", 0xebf3fa, { jitter: 0.02 });
    const roof = p.add("shingle", 0x4a3527, { jitter: 0.04 });
    const glow = p.add("windowWarm", 0xffcf70, { emissive: true, bloom: 1.75 });
    const ice = p.add("ice", 0x7bc6f0, { jitter: 0.02 });

    // Frozen stream strip under waterwheel side
    g.fillBox(0, 0, 2, 4, 0, 16, ice);
    // Open-front Timber Sawmill Shelter
    g.fillBox(5, 0, 3, 20, 0, 15, plank);
    g.fillBox(5, 1, 3, 20, 9, 15, (x, y, z) => {
      if (z === 15 && x >= 8 && x <= 17 && y <= 6) return 0; // open timber bay
      if (!(x === 5 || x === 20 || z === 3 || z === 15)) return 0;
      return y % 2 === 0 ? log : plank;
    });
    g.fillBox(10, 3, 5, 15, 5, 5, glow); // Warm hearth inside sawmill
    // Snow-topped gable roof
    for (let x = 4; x <= 21; x++) {
      const ry = Math.max(9, Math.floor(15 - Math.abs(x - 12.5) * 0.65));
      for (let z = 2; z <= 16; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }
    // Stacked Raw Timber Logs beside Sawmill
    for (let row = 0; row < 3; row++) {
      g.fillBox(6 + row, 1 + row, 16, 13 - row, 1 + row, 17, log);
    }
  });
  group.add(cabin);

  // Spinning Wooden Waterwheel mounted on the left side!
  const wheel = createVoxelModel(2, 11, 11, 0.22, (g, p) => {
    const wood = p.add("wood", 0x6b4226);
    const rim = p.add("rim", 0x4b2e1b);
    const c = 5;
    for (let y = 0; y < 11; y++) {
      for (let z = 0; z < 11; z++) {
        const r = Math.hypot(y - c, z - c);
        if ((r >= 3.6 && r <= 4.8) || r <= 1.2 || (r < 4.5 && (y === c || z === c))) {
          g.set(0, y, z, r > 3.6 ? rim : wood);
          g.set(1, y, z, wood);
        }
      }
    }
  });
  wheel.children.forEach((ch) => ch.position.set(0, -1.21, 0));
  wheel.position.set(-1.75, 1.35, 0);
  group.add(wheel);

  return {
    group,
    wheel,
    colliderHalf: { x: 2.8, z: 2.4 },
    stats: cabin.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the Log-Cabin Sleigh Hangar & Snow Launch Runway markers!
 */
export function buildSleighHangar() {
  const group = new THREE.Group();
  const hangar = createVoxelModel(26, 18, 22, 0.25, (g, p) => {
    const log = p.add("timberDark", 0x52341f, { jitter: 0.04 });
    const plank = p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
    const roof = p.add("shingle", 0x453126, { jitter: 0.04 });
    const snow = p.add("snow", 0xebf3fa, { jitter: 0.025 });
    const red = p.add("crimson", 0xb3262a);
    const glow = p.add("lanternGlow", 0xffd782, { emissive: true, bloom: 1.8 });

    g.fillBox(2, 0, 2, 23, 0, 19, plank);
    g.fillBox(2, 1, 2, 23, 10, 19, (x, y, z) => {
      if (z === 19 && x >= 6 && x <= 19 && y <= 8) return 0; // Wide open sleigh hangar doors!
      if (!(x === 2 || x === 23 || z === 2 || z === 19)) return 0;
      return y % 2 === 0 ? log : plank;
    });
    // Warm interior hangar glow + runway edge beacons
    g.fillBox(10, 8, 5, 15, 8, 5, glow);
    g.set(4, 8, 20, glow);
    g.set(21, 8, 20, glow);
    g.fillBox(5, 1, 20, 5, 8, 21, red); // Swung-open barn door left
    g.fillBox(20, 1, 20, 20, 8, 21, red); // Swung-open barn door right

    // Curved Snow-Covered Hangar Roof
    for (let x = 1; x <= 24; x++) {
      const dist = (x - 12.5) / 12.0;
      const ry = Math.max(10, Math.round(16 - dist * dist * 6));
      if (x >= 2 && x <= 23) g.fillBox(x, 11, 2, x, ry - 1, 2, plank);
      for (let z = 1; z <= 20; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }
  });
  group.add(hangar);
  return {
    group,
    colliderHalf: { x: 3.1, z: 2.7 },
    stats: hangar.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the "Santa Claws Express" Full-Complex Scenic Railway Track + Station Depot
 * AND the articulated 3-Unit Steam Locomotive + Coal Hopper + Holiday Express Coach!
 */
export function buildSantaClawsExpressSystem() {
  const group = new THREE.Group();

  // Closed Scenic Railway Loop circling the entire North Pole Industrial Complex!
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-19.5, 0.56, 29.0),
      new THREE.Vector3(0.0, 0.56, 30.8),   // South Express Depot & Plaza Crossing
      new THREE.Vector3(21.5, 0.56, 29.0),
      new THREE.Vector3(23.5, 0.56, 11.0),  // East Industrial Line past Bounty Forge & Coal Mine
      new THREE.Vector3(22.5, 0.56, -11.5),
      new THREE.Vector3(0.0, 0.56, -13.5),  // North Mountain Foothills Line behind Workshop
      new THREE.Vector3(-21.5, 0.56, -11.5),
      new THREE.Vector3(-20.0, 0.56, 6.5),  // West Timber & Sleigh Hangar Line
    ],
    true,
    "catmullrom",
    0.35
  );

  // Render crisp Wooden Railroad Ties + Twin Steel Rails via fast InstancedMesh (3 draw calls total!)
  const tieCount = 210;
  const tieMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.5, 0.08, 0.24),
    new THREE.MeshLambertMaterial({ color: 0x52341f }),
    tieCount
  );
  const railLeftMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.11, 0.12, 0.95),
    new THREE.MeshLambertMaterial({ color: 0x8b95a2 }),
    tieCount
  );
  const railRightMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.11, 0.12, 0.95),
    new THREE.MeshLambertMaterial({ color: 0x8b95a2 }),
    tieCount
  );
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < tieCount; i++) {
    const u = i / tieCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    dummy.position.copy(pt);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    tieMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.copy(pt).addScaledVector(right, 0.48).setY(0.64);
    dummy.updateMatrix();
    railLeftMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.copy(pt).addScaledVector(right, -0.48).setY(0.64);
    dummy.updateMatrix();
    railRightMesh.setMatrixAt(i, dummy.matrix);
  }
  group.add(tieMesh, railLeftMesh, railRightMesh);

  // Cozy South Express Train Depot Platform at (0, 0.5, 33.4)
  const depot = createVoxelModel(26, 14, 12, 0.22, (g, p) => {
    const plank = p.add("plankLight", 0x9b6d43);
    const log = p.add("timberDark", 0x4b2e1b);
    const red = p.add("crimson", 0xb3262a);
    const roof = p.add("shingle", 0x422d22);
    const snow = p.add("snow", 0xebf3fa);
    const glow = p.add("lanternGlow", 0xffd782, { emissive: true, bloom: 1.8 });

    g.fillBox(1, 0, 1, 24, 1, 10, plank);
    for (const px of [3, 12, 22]) {
      g.fillBox(px, 2, 2, px, 8, 2, log);
      g.fillBox(px, 2, 9, px, 8, 9, log);
    }
    g.fillBox(8, 2, 6, 17, 7, 9, (x, y, z) => (y === 4 && z === 6 ? glow : red));
    g.fillBox(0, 9, 0, 25, 10, 11, roof);
    g.fillBox(0, 11, 0, 25, 11, 11, snow);
    g.set(3, 8, 1, glow);
    g.set(22, 8, 1, glow);
  });
  depot.position.set(0, 0.5, 33.4);
  group.add(depot);

  // Articulated Car 1: "Santa Claws Express" Micro-Voxel Steam Locomotive!
  const locomotive = createVoxelModel(10, 12, 18, 0.16, (g, p) => {
    const iron = p.add("iron", 0x2a2f38);
    const red = p.add("crimson", 0xb82428);
    const gold = p.add("gold", 0xe5b84b);
    const brass = p.add("brass", 0xc88a35);
    const lamp = p.add("lamp", 0xffe478, { emissive: true, bloom: 2.1 });
    const cabGlow = p.add("cabGlow", 0xffcc66, { emissive: true, bloom: 1.65 });

    // Wheels & Chassis (+Z is front of locomotive!)
    g.fillBox(2, 1, 1, 7, 2, 16, iron);
    for (const wz of [3, 7, 11, 14]) {
      g.fillBox(1, 0, wz, 1, 2, wz + 1, red);
      g.fillBox(8, 0, wz, 8, 2, wz + 1, red);
    }
    // Cowcatcher plow on front (+Z)
    g.fillBox(2, 0, 16, 7, 1, 17, gold);
    // Cylindrical-feel Steampunk Boiler
    g.fillBox(2, 3, 7, 7, 7, 15, (x, y, z) => (z === 11 || z === 15 ? gold : red));
    // Tall Smokestack + Brass Steam Dome
    g.fillBox(4, 8, 13, 5, 11, 14, (x, y) => (y === 11 ? gold : iron));
    g.fillBox(4, 8, 9, 5, 9, 10, brass);
    // Radiant Headlamp!
    g.fillBox(4, 5, 16, 5, 6, 16, lamp);
    // Engineer Cab at Rear (-Z)
    g.fillBox(1, 3, 1, 8, 9, 7, (x, y, z) => {
      if (y >= 5 && y <= 7 && (x === 1 || x === 8) && z >= 3 && z <= 5) return cabGlow;
      return y === 9 ? gold : red;
    });
    g.fillBox(1, 10, 0, 8, 10, 8, iron);
  });

  // Articulated Car 2: Coal & Crystal Resource Hopper Car!
  const hopperCar = createVoxelModel(10, 9, 14, 0.16, (g, p) => {
    const iron = p.add("iron", 0x333840);
    const wood = p.add("wood", 0x6b4226);
    const coal = p.add("coal", 0x1d1f23);
    const crystal = p.add("crystal", 0x52e5ff, { emissive: true, bloom: 1.8 });
    const gold = p.add("gold", 0xe5b84b);

    g.fillBox(2, 1, 1, 7, 2, 12, iron);
    for (const wz of [3, 10]) {
      g.fillBox(1, 0, wz, 1, 1, wz + 1, iron);
      g.fillBox(8, 0, wz, 8, 1, wz + 1, iron);
    }
    g.fillBox(1, 3, 1, 8, 6, 12, wood);
    g.fillBox(2, 5, 2, 7, 7, 11, coal);
    g.set(4, 8, 5, crystal);
    g.set(6, 8, 8, gold);
  });

  // Articulated Car 3: Holiday Passenger & Gift Express Coach!
  const passengerCoach = createVoxelModel(10, 11, 16, 0.16, (g, p) => {
    const iron = p.add("iron", 0x2b3038);
    const pine = p.add("pine", 0x1b5e3c);
    const red = p.add("crimson", 0xb3262a);
    const gold = p.add("gold", 0xe5b84b);
    const snow = p.add("snow", 0xebf3fa);
    const win = p.add("win", 0xffd57a, { emissive: true, bloom: 1.75 });

    g.fillBox(2, 1, 1, 7, 2, 14, iron);
    for (const wz of [3, 11]) {
      g.fillBox(1, 0, wz, 1, 1, wz + 1, iron);
      g.fillBox(8, 0, wz, 8, 1, wz + 1, iron);
    }
    g.fillBox(1, 3, 1, 8, 8, 14, (x, y, z) => {
      if ((x === 1 || x === 8) && y >= 5 && y <= 7 && (z === 3 || z === 4 || z === 7 || z === 8 || z === 11 || z === 12)) {
        return win;
      }
      if (y === 4) return gold;
      return y <= 3 ? red : pine;
    });
    g.fillBox(1, 9, 0, 8, 9, 15, red);
    g.fillBox(2, 10, 1, 7, 10, 14, snow);
  });

  group.add(locomotive, hopperCar, passengerCoach);

  // Rhythmic Voxel Steam Plume Cubes trailing from the Locomotive Smokestack!
  const steamPuffs = [];
  const steamGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(
      steamGeo,
      new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.55 })
    );
    puff.userData.phase = i / 6;
    group.add(puff);
    steamPuffs.push(puff);
  }

  return {
    group,
    curve,
    cars: [
      { mesh: locomotive, offset: 0.0 },
      { mesh: hopperCar, offset: 0.024 },
      { mesh: passengerCoach, offset: 0.047 },
    ],
    steamPuffs,
    depotPos: new THREE.Vector3(0, 0.5, 33.4),
  };
}

/**
 * City-Builder Mode Prefab Factory: builds any player-commissioned micro-voxel structure!
 */
export function buildPlaceableStructure(kind) {
  if (kind === "elf_cottage") {
    return buildVillageBuilding({ id: "custom_cottage", kind: "craft_shop", status: "ACTIVE" });
  }
  if (kind === "boiler_annex") {
    const group = new THREE.Group();
    const mesh = createVoxelModel(18, 28, 18, 0.25, (g, p) => {
      const stone = p.add("stone", 0x6f6c68, { jitter: 0.05 });
      const brick = p.add("brick", 0x9b4133, { jitter: 0.05 });
      const copper = p.add("copper", 0xc87a43, { jitter: 0.03 });
      const snow = p.add("snow", 0xebf3fa);
      const fire = p.add("fire", 0xff852b, { emissive: true, bloom: 1.9 });
      g.fillBox(2, 0, 2, 15, 11, 15, (x, y, z) =>
        x === 2 || x === 15 || z === 2 || z === 15 ? (y < 4 ? stone : brick) : 0
      );
      g.fillBox(6, 1, 15, 11, 5, 16, fire);
      g.fillBox(1, 2, 7, 2, 12, 9, copper);
      g.fillBox(1, 12, 1, 16, 12, 16, snow);
      g.fillBox(10, 12, 4, 13, 27, 7, (x, y) => (y === 25 ? copper : brick));
    });
    group.add(mesh);
    return { group, colliderHalf: { x: 2.2, z: 2.2 }, stats: mesh.userData.voxelStats };
  }
  if (kind === "sawmill_cabin") {
    return buildWaterwheelSawmill();
  }
  if (kind === "mine_outpost") {
    const group = new THREE.Group();
    const mesh = createVoxelModel(16, 14, 16, 0.25, (g, p) => {
      const rock = p.add("stone", 0x5c636d, { jitter: 0.05 });
      const timber = p.add("timber", 0x4b2e1b);
      const snow = p.add("snow", 0xebf3fa);
      const lantern = p.add("lantern", 0xffd782, { emissive: true, bloom: 1.85 });
      const crystal = p.add("crystal", 0x52e5ff, { emissive: true, bloom: 1.85 });
      g.fillBox(2, 0, 2, 13, 9, 10, (x, y) => (y >= 8 ? snow : rock));
      g.carveBox(5, 1, 7, 10, 6, 10);
      g.fillBox(4, 1, 10, 5, 7, 11, timber);
      g.fillBox(10, 1, 10, 11, 7, 11, timber);
      g.fillBox(4, 7, 10, 11, 8, 11, timber);
      g.set(4, 5, 11, lantern);
      g.fillBox(12, 1, 11, 13, 4, 12, crystal);
    });
    group.add(mesh);
    return { group, colliderHalf: { x: 2.0, z: 2.0 }, stats: mesh.userData.voxelStats };
  }
  if (kind === "pine_grove") {
    const group = new THREE.Group();
    const mesh = createVoxelModel(16, 18, 16, 0.28, (g, p) => {
      const bark = p.add("bark", 0x4b2e1b);
      const leaf = p.add("leaf", 0x184c32, { jitter: 0.04 });
      const snow = p.add("snow", 0xebf3fa, { jitter: 0.02 });
      for (const [cx, cz, h] of [[5, 6, 15], [11, 10, 13], [8, 11, 11]]) {
        g.fillBox(cx, 0, cz, cx, 3, cz, bark);
        g.fillCone(cx, 3, cz, h - 3, 3.6, 0.4, (x, y, z, dy) => (dy >= h - 6 ? snow : leaf));
      }
    });
    group.add(mesh);
    return { group, colliderHalf: { x: 1.8, z: 1.8 }, stats: mesh.userData.voxelStats };
  }
  // lamp_post default
  const group = new THREE.Group();
  const mesh = createVoxelModel(7, 15, 7, 0.22, (g, p) => {
    const iron = p.add("iron", 0x333840);
    const wreath = p.add("garland", 0x1b6b43);
    const glow = p.add("lantern", 0xffd77a, { emissive: true, bloom: 1.9 });
    g.fillBox(3, 0, 3, 3, 12, 3, iron);
    g.fillBox(1, 11, 3, 5, 11, 3, iron);
    g.set(1, 10, 3, glow);
    g.set(5, 10, 3, glow);
    g.fillBox(2, 7, 3, 4, 9, 3, wreath);
  });
  group.add(mesh);
  return { group, colliderHalf: { x: 0.7, z: 0.7 }, stats: mesh.userData.voxelStats };
}
