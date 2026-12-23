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
  const vs = 1.0; // 1.0m exterior terrain voxels -> fast 82m x 68m snowy valley at locked 60 FPS!
  const sx = 82;
  const sy = 7;
  const sz = 68;
  const pal = new VoxelPalette();
  const M = {
    snow: pal.add("snow", 0xedf4fc, { jitter: 0.02 }),
    snowDeep: pal.add("snowShadow", 0xcbdced, { jitter: 0.02 }),
    cobble: pal.add("cobble", 0x847e75, { jitter: 0.06 }),
    cobbleDark: pal.add("cobbleDark", 0x625d56, { jitter: 0.05 }),
    plazaGold: pal.add("timberMid", 0x99876c, { jitter: 0.04 }),
    rutRoad: pal.add("snowRut", 0xd0dcea, { jitter: 0.03 }),
    water: pal.add("arcticWater", 0x4ca6d8, { emissive: true, bloom: 1.08, jitter: 0.03 }),
    foam: pal.add("waterFoam", 0xcceeff, { emissive: true, bloom: 1.25 }),
  };

  const grid = new VoxelGrid(sx, sy, sz, vs, pal);
  grid.originZ = -24.0;
  grid.originY = -0.5; // Top of y=0 sits at world Y = 0.5 matching the inner workshop ground!

  for (let z = 0; z < sz; z++) {
    const wz = grid.originZ + (z + 0.5) * vs;
    for (let x = 0; x < sx; x++) {
      const wx = grid.originX + (x + 0.5) * vs;
      // Leave inner 3-floor Workshop Cutaway footprint untouched
      if (wx >= -10.8 && wx <= 10.8 && wz >= -8.3 && wz <= 8.3) continue;

      // 1) Turquoise Arctic Creek & Millpond (Left behind Sawmill) + Lagoon (Right behind Foundry/Mine)
      const inLeftPond = wx >= -35 && wx <= -23 && wz >= -14 && wz <= 1.5 && Math.hypot(wx + 28, wz + 5) < 7.2;
      const inRightLagoon = wx >= 18 && wx <= 31 && wz >= -16 && wz <= -3.5 && Math.hypot(wx - 24.5, wz + 10) < 7.8;

      // 2) Town Square Cobblestone Plaza centered at (6.0, 17.5) matching Concept #1!
      const distTree = Math.hypot(wx - 6.0, wz - 17.5);
      const onFactoryCourt = Math.abs(wx - 4.5) <= 4.0 && wz >= 6.0 && wz <= 14.0;
      const onFoundryLane = Math.abs(wz - 6.5) <= 2.4 && wx >= -6.0 && wx <= 20.0;
      const onSouthExit = Math.abs(wx - 6.0) <= 2.4 && wz >= 21.0 && wz <= 36.0;
      // Sweeping West Logging Sleigh Road curving past Sawmill (-24, -1) -> Hangar (-25, 16) -> Front-Left
      const westRoadCenter = -20.5 - Math.sin((wz + 6) * 0.085) * 6.5;
      const onWestLogRoad = Math.abs(wx - westRoadCenter) <= 2.2 && wz >= -14 && wz <= 34;

      if (inLeftPond || inRightLagoon) {
        const edge = (x + z) % 5 === 0;
        grid.set(x, 0, z, edge ? M.foam : M.water);
      } else if (distTree <= 7.8) {
        const ring = (distTree > 6.8 && distTree <= 7.8) || (distTree > 2.8 && distTree < 3.5);
        grid.set(x, 0, z, ring ? M.plazaGold : (x + z) % 3 === 0 ? M.cobbleDark : M.cobble);
      } else if (onFactoryCourt || onFoundryLane || onSouthExit) {
        grid.set(x, 0, z, (x + z) % 3 === 0 ? M.cobbleDark : M.cobble);
      } else if (onWestLogRoad) {
        grid.set(x, 0, z, (x + z) % 4 === 0 ? M.cobble : M.rutRoad);
      } else {
        grid.set(x, 0, z, M.snow);
        const edgeDist = Math.max(Math.abs(wx) - 31, wz - 34, -wz - 16);
        if (edgeDist > 0) {
          const driftH = Math.min(
            3,
            Math.floor(edgeDist * 0.16 + Math.sin(wx * 0.25) * 0.6 + Math.cos(wz * 0.25) * 0.6)
          );
          for (let dy = 1; dy <= driftH; dy++) {
            grid.set(x, dy, z, dy === driftH ? M.snow : M.snowDeep);
          }
        }
      }
    }
  }

  // Warm Glowing Village Plaza Lampposts framing the Christmas Tree Square & Courtyard!
  const lampPost = createVoxelModel(3, 12, 3, 0.21, (g, p) => {
    const iron = p.add("iron", 0x333840);
    const glow = p.add("lanternGlow", 0xffd77a, { emissive: true, bloom: 1.85 });
    g.fillBox(1, 0, 1, 1, 9, 1, iron);
    g.fillBox(0, 9, 0, 2, 10, 2, (x, y, z) => (x === 1 && z === 1 ? glow : iron));
    g.set(1, 11, 1, iron);
  });
  const plazaLamps = [
    [0.5, 13.5],
    [11.2, 13.5],
    [-0.4, 18.8],
    [12.2, 18.8],
    [2.5, 24.5],
    [9.8, 24.5],
    [-5.5, 8.8],
    [6.0, 9.2],
    [16.8, 8.8],
    [-16.5, 6.2],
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

  // Full Cozy Warm Timber-Log Alpine Micro-Voxel Cottage (Concept #1 Village Style!)
  const isWideGuildhall = building.kind === "bounty_forge";
  const theme =
    building.kind === "craft_shop"
      ? { wall: 0x94623d, accent: 0xc22b2f, trim: 0x1e754a, roof: 0x523b2c, glow: 0xffd572 }
      : building.kind === "bounty_forge"
      ? { wall: 0x915f3b, accent: 0xc22b2f, trim: 0x1e754a, roof: 0x4b3629, glow: 0xffce66 }
      : building.kind === "post_office"
      ? { wall: 0x9c6841, accent: 0x1e754a, trim: 0xe8be54, roof: 0x4e3729, glow: 0xffda82 }
      : { wall: 0x8e5d39, accent: 0x228252, trim: 0xc22b2f, roof: 0x523b2c, glow: 0xffda82 };

  const vs = 0.25;
  const gx = isWideGuildhall ? 34 : 28;
  const maxX = gx - 5;
  const mesh = createVoxelModel(gx, 32, 24, vs, (g, p) => {
    const stone = p.add("stone", 0x827e78, { jitter: 0.05 });
    const wall = p.add("logWall", theme.wall, { jitter: 0.04 });
    const timber = p.add("timberDark", 0x623d24, { jitter: 0.04 });
    const plank = p.add("plankLight", 0xae7e52, { jitter: 0.04 });
    const accent = p.add("crimson", theme.accent, { jitter: 0.03 });
    const trim = p.add("garland", theme.trim, { jitter: 0.04 });
    const roof = p.add("shingle", theme.roof, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const brick = p.add("brick", 0x9c5545, { jitter: 0.05 });
    const icicle = p.add("icicle", 0xb8e6ff, { emissive: true, bloom: 1.25, jitter: 0.01 });
    const winGlow = p.add("windowWarm", theme.glow, { emissive: true, bloom: 1.85 });
    const bulbGold = p.add("bulbGold", 0xffe27a, { emissive: true, bloom: 1.9 });
    const beacon = p.add("screenGlow", 0x5eead4, { emissive: true, bloom: 1.65 });

    const midX = Math.floor(gx / 2);

    // Stone foundation, snowbanks & front timber porch stoop
    g.fillBox(3, 0, 3, maxX + 1, 1, 20, stone);
    g.fillBox(midX - 3, 0, 20, midX + 3, 0, 22, plank);
    g.fillBox(3, 1, 20, midX - 4, 1, 21, snow);
    g.fillBox(midX + 4, 1, 20, maxX + 1, 1, 21, snow);

    // Timber-framed warm log-cabin walls (2 stories) + Interlocking Lincoln-log corners!
    g.fillBox(4, 2, 4, maxX, 15, 19, (x, y, z) => {
      const shell = x === 4 || x === maxX || z === 4 || z === 19;
      if (!shell) return 0;
      const beam = x === 4 || x === maxX || y === 2 || y === 9 || y === 15 || y % 2 === 0;
      return beam ? timber : wall;
    });
    for (let y = 3; y <= 14; y += 2) {
      for (const [cx, cz] of [[3, 4], [maxX + 1, 4], [3, 19], [maxX + 1, 19], [4, 3], [maxX, 3], [4, 20], [maxX, 20]]) {
        g.set(cx, y, cz, timber);
      }
    }

    // Cozy Arched Front Door + Covered Porch Pillars & Lanterns
    g.fillBox(midX - 2, 2, 19, midX + 1, 7, 19, timber);
    g.fillBox(midX - 1, 3, 19, midX, 6, 19, plank);
    g.fillBox(midX - 3, 1, 21, midX - 3, 8, 21, timber);
    g.fillBox(midX + 2, 1, 21, midX + 2, 8, 21, timber);
    g.set(midX - 2, 7, 20, winGlow);
    g.set(midX + 1, 7, 20, winGlow);

    // Warm Glowing Multi-Pane Windows + Wooden Shutters & Holly Window Boxes
    const addWindow = (x0, y0, z, w, h) => {
      g.fillBox(x0, y0, z, x0 + w - 1, y0 + h - 1, z, (x, y) => {
        if (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || x === x0 + Math.floor(w / 2)) {
          return timber;
        }
        return winGlow;
      });
      g.fillBox(x0, y0, z + 1, x0 + w - 1, y0, z + 1, trim);
      g.fillBox(x0 - 1, y0 + 1, z + 1, x0 - 1, y0 + h - 2, z + 1, accent);
      g.fillBox(x0 + w, y0 + 1, z + 1, x0 + w, y0 + h - 2, z + 1, accent);
    };
    addWindow(5, 4, 19, 5, 4);
    addWindow(maxX - 5, 4, 19, 5, 4);
    if (isWideGuildhall) {
      addWindow(6, 10, 19, 5, 4);
      addWindow(midX - 2, 10, 19, 5, 4);
      addWindow(maxX - 6, 10, 19, 5, 4);
    } else {
      addWindow(midX - 3, 10, 19, 6, 4);
    }

    // Side windows with glowing panes
    for (const sx of [4, maxX]) {
      g.fillBox(sx, 4, 9, sx, 7, 14, (x, y, z) =>
        y === 4 || y === 7 || z === 9 || z === 14 || z === 11 ? timber : winGlow
      );
    }

    // Festive Striped Awning & Holly Garland across Front Eave!
    g.fillBox(4, 9, 20, maxX, 9, 21, (x) => (Math.floor(x / 2) % 2 === 0 ? accent : snow));
    g.fillBox(4, 15, 20, maxX, 15, 20, (x) => (x % 3 === 0 ? bulbGold : trim));

    // Snow-Draped Pitched Alpine Roof + Sparkling Hanging Icicles!
    if (isWideGuildhall) {
      for (let z = 2; z <= 21; z++) {
        const dist = Math.abs(z - 11.5);
        const ry = Math.max(15, Math.floor(25 - dist * 0.92));
        if (z >= 4 && z <= 19) {
          g.fillBox(4, 16, z, 4, ry - 1, z, wall);
          g.fillBox(maxX, 16, z, maxX, ry - 1, z, wall);
        }
        for (let x = 2; x <= maxX + 2; x++) {
          g.set(x, ry, z, roof);
          g.set(x, ry + 1, z, snow);
        }
      }
      for (const dx of [7, midX - 2, maxX - 7]) {
        g.fillBox(dx, 17, 17, dx + 4, 21, 20, (x, y, z) => {
          if (y === 21) return snow;
          if (z === 20 && x > dx && x < dx + 4 && y >= 18 && y <= 20) return winGlow;
          return timber;
        });
      }
    } else {
      const cx = (gx - 1) / 2;
      for (let x = 2; x <= maxX + 2; x++) {
        const dist = Math.abs(x - cx);
        const ry = Math.max(15, Math.floor(25 - dist * 0.82));
        if (x >= 4 && x <= maxX) {
          g.fillBox(x, 16, 4, x, ry - 1, 4, wall);
          g.fillBox(x, 16, 19, x, ry - 1, 19, wall);
        }
        for (let z = 3; z <= 21; z++) {
          g.set(x, ry, z, roof);
          g.set(x, ry + 1, z, snow);
        }
        if ((x === 2 || x === maxX + 2 || x % 4 === 0) && ry <= 19) {
          g.set(x, ry - 1, 21, icicle);
          if (x % 8 === 0) g.set(x, ry - 2, 21, icicle);
        }
      }
      g.fillBox(midX - 2, 18, 19, midX + 1, 21, 20, (x, y) =>
        x === midX - 2 || x === midX + 1 || y === 18 || y === 21 ? timber : winGlow
      );
    }

    // Stone/Brick Chimney on right roof slope
    g.fillBox(maxX - 4, 16, 7, maxX - 2, 29, 9, building.kind === "post_office" ? stone : brick);

    // Kind-specific exterior micro-props!
    if (building.kind === "craft_shop") {
      g.fillBox(5, 1, 21, 8, 2, 22, plank);
      g.set(6, 3, 21, accent);
      g.set(7, 3, 21, trim);
    } else if (building.kind === "bounty_forge") {
      g.fillBox(maxX - 4, 1, 21, maxX - 2, 3, 22, stone);
      g.set(maxX - 3, 4, 21, beacon);
    } else if (building.kind === "post_office") {
      g.fillBox(maxX - 4, 1, 21, maxX - 3, 4, 22, accent);
      g.set(maxX - 4, 5, 21, bulbGold);
    }
  });
  group.add(mesh);

  return {
    group,
    chimneyLocal: new THREE.Vector3(isWideGuildhall ? 2.1 : 1.6, 7.4, -1.0),
    colliderHalf: { x: isWideGuildhall ? 3.8 : 3.1, z: 2.7 },
    stats: mesh.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds crisp, distant snow-capped pyramidal Voxel Alpine Peaks & dense framing evergreen forests
 * leaving an open twilight valley saddle behind the Full Moon & Aurora Borealis (exact Concept #1!).
 */
export function buildAlpineMountainRing() {
  const group = new THREE.Group();
  const pal = new VoxelPalette();
  const rock = pal.add("stone", 0x5c728a, { jitter: 0.04 });
  const rockDark = pal.add("cobbleDark", 0x3e5066, { jitter: 0.04 });
  const snow = pal.add("snow", 0xedf6fe, { jitter: 0.02 });

  // Distant sharp triangular alpine peaks (finer 1.35m voxels pushed back to z=-44..-56 so sky/moon/aurora frame cleanly!)
  const peaks = [
    { x: -42, z: -42, r: 10, h: 17 },  // Tall Left Alpine Peak
    { x: -24, z: -48, r: 7, h: 10 },   // Lower saddle directly beneath the Full Moon!
    { x: -6, z: -52, r: 8, h: 11 },    // Distant central ridge
    { x: 12, z: -48, r: 8, h: 12 },    // Mid-right ridge
    { x: 34, z: -42, r: 11, h: 19 },   // Tall Iconic Right Alpine Peak (exact Concept #1!)
    { x: 52, z: -32, r: 9, h: 15 },    // Far-right secondary peak
  ];

  let totalVoxels = 0;
  let totalQuads = 0;

  for (const pk of peaks) {
    const dim = pk.r * 2 + 2;
    const grid = new VoxelGrid(dim, pk.h + 2, dim, 1.38, pal);
    const c = pk.r + 1;
    for (let y = 0; y < pk.h; y++) {
      const t = y / pk.h;
      const rad = pk.r * Math.pow(1 - t, 1.08);
      for (let z = 0; z < dim; z++) {
        for (let x = 0; x < dim; x++) {
          const dx = x - c;
          const dz = z - c;
          // Sharp 4-ridge pyramidal mountain facet silhouette!
          const manhattan = Math.abs(dx) + Math.abs(dz);
          const d = Math.hypot(dx, dz) * 0.65 + manhattan * 0.32;
          const crag = Math.sin(dx * 0.9 + pk.x) * 0.55 + Math.cos(dz * 0.9 + pk.z) * 0.45;
          if (d <= rad + crag * (1 - t)) {
            const isSnowCap = y > pk.h * 0.34 || (y > pk.h * 0.2 && (x + z) % 2 === 0);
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

  // Lush Tiered Snow-Dusted Pine Forests framing Left Valley, Right Foreground & Cliff Tops!
  const treeProto = createVoxelModel(11, 19, 11, 0.34, (g, p) => {
    const tBark = p.add("bark", 0x4b2e1b);
    const tLeaf = p.add("leaf", 0x1a5639, { jitter: 0.04 });
    const tSnow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    g.fillBox(5, 0, 5, 5, 4, 5, tBark);
    for (let tier = 0; tier < 4; tier++) {
      const y0 = 4 + tier * 3.5;
      const rB = 4.6 - tier * 0.95;
      g.fillCone(5, Math.floor(y0), 5, 5, rB, 0.4, (x, y, z, dy) => (dy >= 3 ? tSnow : tLeaf));
    }
  });

  const treeSpots = [
    // Dense Left Evergreen Forest framing Sawmill & Sleigh Hangar!
    [-31, -4], [-33, 2], [-29, 7], [-32, 13], [-28, 17], [-31, 23], [-26, 26], [-22, 30], [-29, 31], [-19, 33],
    [-33, -12], [-27, -18], [-21, -20], [-14, -22],
    // Dense Right Foreground & Mine Cliff Rim Pines!
    [29, 13], [32, 18], [27, 22], [30, 26], [24, 29], [28, 32], [20, 33], [15, 35],
    [32, -8], [29, -14], [20, -22], [13, -23],
  ];
  for (const [tx, tz] of treeSpots) {
    const clone = treeProto.clone();
    const sc = 0.82 + Math.abs(Math.sin(tx * 1.7 + tz)) * 0.5;
    clone.scale.setScalar(sc);
    clone.position.set(tx, 0.5, tz);
    group.add(clone);
  }

  // Snowy pines perched atop the Right Mine Cliff ridge!
  for (const [tx, ty, tz, sc] of [
    [26.0, 7.2, 0.5, 0.72],
    [29.0, 7.6, -1.5, 0.78],
    [29.5, 7.2, 4.0, 0.75],
    [27.5, 7.0, 6.2, 0.68],
  ]) {
    const clone = treeProto.clone();
    clone.scale.setScalar(sc);
    clone.position.set(tx, ty, tz);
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
  const cabin = createVoxelModel(26, 22, 22, 0.25, (g, p) => {
    const log = p.add("timberDark", 0x52341f, { jitter: 0.04 });
    const plank = p.add("plankLight", 0xa17347, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const roof = p.add("shingle", 0x453124, { jitter: 0.04 });
    const stone = p.add("stone", 0x736f68, { jitter: 0.04 });
    const sawdust = p.add("sawdust", 0xd6b072, { jitter: 0.04 });
    const glow = p.add("windowWarm", 0xffd06e, { emissive: true, bloom: 1.85 });
    const ice = p.add("ice", 0x56b4e6, { emissive: true, bloom: 1.1, jitter: 0.02 });

    // Sparkling creek millrace channel under the waterwheel!
    g.fillBox(0, 0, 2, 5, 0, 19, ice);
    // Open-front Timber Sawmill Shelter
    g.fillBox(6, 0, 4, 22, 0, 16, plank);
    g.fillBox(6, 1, 4, 22, 10, 16, (x, y, z) => {
      if (z === 16 && x >= 9 && x <= 19 && y <= 7) return 0; // wide glowing open timber bay
      if (!(x === 6 || x === 22 || z === 4 || z === 16)) return 0;
      return y % 2 === 0 ? log : plank;
    });
    // Warm golden lit interior hearth & workbench glow!
    g.fillBox(10, 2, 6, 18, 6, 6, glow);
    g.set(8, 7, 17, glow);
    g.set(20, 7, 17, glow);
    // Snow-draped pitched gable roof
    for (let x = 5; x <= 23; x++) {
      const ry = Math.max(10, Math.floor(17 - Math.abs(x - 14) * 0.72));
      if (x >= 6 && x <= 22) {
        g.fillBox(x, 11, 4, x, ry - 1, 4, plank);
        g.fillBox(x, 11, 16, x, ry - 1, 16, plank);
      }
      for (let z = 3; z <= 17; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }
    // Smoking stone sawmill chimney!
    g.fillBox(17, 13, 6, 19, 21, 8, stone);
    // Two stacked piles of freshly felled timber logs + golden sawdust mound outside!
    for (let row = 0; row < 3; row++) {
      g.fillBox(7 + row, 1 + row, 18, 15 - row, 1 + row, 20, log);
      g.fillBox(18 + row, 1 + row, 18, 24 - row, 1 + row, 20, log);
    }
    g.fillBox(13, 1, 17, 17, 2, 18, sawdust);
  });
  group.add(cabin);

  // Larger Iconic Spinning Wooden Waterwheel dipped into the creek!
  const wheel = createVoxelModel(3, 15, 15, 0.22, (g, p) => {
    const wood = p.add("wood", 0x6b4226);
    const rim = p.add("rim", 0x452916);
    const c = 7;
    for (let y = 0; y < 15; y++) {
      for (let z = 0; z < 15; z++) {
        const r = Math.hypot(y - c, z - c);
        if ((r >= 5.0 && r <= 6.6) || r <= 1.5 || (r < 6.0 && (y === c || z === c || Math.abs(y - c) === Math.abs(z - c)))) {
          g.set(0, y, z, r > 5.0 ? rim : wood);
          g.set(1, y, z, wood);
          g.set(2, y, z, r > 5.0 ? rim : wood);
        }
      }
    }
  });
  wheel.children.forEach((ch) => ch.position.set(0, -1.65, 0));
  wheel.position.set(-2.1, 1.55, 0);
  group.add(wheel);

  return {
    group,
    wheel,
    chimneyLocal: new THREE.Vector3(1.2, 5.4, -1.1),
    colliderHalf: { x: 3.3, z: 2.8 },
    stats: cabin.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the Iconic Arched-Roof Timber Sleigh Hangar (matched to Concept #1 bottom-left!):
 * Curved snowy barrel-vault roof, glowing amber half-moon attic window, wide swung-open
 * wooden barn doors, warm lit interior bay, and cargo crates outside!
 */
export function buildSleighHangar() {
  const group = new THREE.Group();
  const hangar = createVoxelModel(30, 22, 26, 0.26, (g, p) => {
    const log = p.add("timberDark", 0x4e311d, { jitter: 0.04 });
    const plank = p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
    const roof = p.add("shingle", 0x423025, { jitter: 0.04 });
    const snow = p.add("snow", 0xedf5fc, { jitter: 0.02 });
    const stone = p.add("stone", 0x6f6c66, { jitter: 0.04 });
    const glow = p.add("lanternGlow", 0xffd26b, { emissive: true, bloom: 1.9 });
    const interiorWarm = p.add("interiorGlow", 0xffb84d, { emissive: true, bloom: 1.55 });

    // Timber deck & stone perimeter base
    g.fillBox(2, 0, 2, 27, 0, 22, plank);
    g.fillBox(2, 0, 2, 27, 1, 22, (x, y, z) => (x === 2 || x === 27 || z === 2 ? stone : plank));
    // Timber barn walls with huge wide-open front Sleigh Portal!
    g.fillBox(2, 2, 2, 27, 12, 22, (x, y, z) => {
      if (z === 22 && x >= 7 && x <= 22 && y <= 10) return 0; // Wide open sleigh hangar doors!
      if (!(x === 2 || x === 27 || z === 2 || z === 22)) return 0;
      if ((x === 2 || x === 27) && y >= 5 && y <= 8 && (z === 7 || z === 8 || z === 14 || z === 15)) return glow;
      return x === 2 || x === 27 || y === 12 || y % 2 === 0 ? log : plank;
    });
    // Warm golden interior walls & overhead hangar lantern beam!
    g.fillBox(7, 2, 4, 22, 9, 4, interiorWarm);
    g.fillBox(11, 10, 9, 18, 10, 12, glow);
    g.set(5, 9, 23, glow);
    g.set(24, 9, 23, glow);

    // Wide Swung-Open Wooden Barn Doors with cross-bracing!
    g.fillBox(5, 1, 23, 6, 10, 25, (x, y, z) => (y === 1 || y === 5 || y === 10 ? log : plank));
    g.fillBox(23, 1, 23, 24, 10, 25, (x, y, z) => (y === 1 || y === 5 || y === 10 ? log : plank));

    // Curved Snowy Barrel-Vault / Gambrel Hangar Roof (y=12..20)
    for (let x = 1; x <= 28; x++) {
      const dist = (x - 14.5) / 13.8;
      const ry = Math.max(12, Math.round(19 - dist * dist * 7.2));
      if (x >= 2 && x <= 27) {
        g.fillBox(x, 12, 2, x, ry - 1, 2, plank);
        g.fillBox(x, 12, 22, x, ry - 1, 22, log);
      }
      for (let z = 1; z <= 23; z++) {
        g.set(x, ry, z, roof);
        g.set(x, ry + 1, z, snow);
      }
    }

    // Glowing Half-Moon Attic Window centered above the open Sleigh Hangar Doors!
    for (let y = 13; y <= 17; y++) {
      for (let x = 11; x <= 18; x++) {
        const r = Math.hypot(x - 14.5, y - 13);
        if (r <= 3.3) g.set(x, y, 22, x === 14 || y === 13 ? log : glow);
      }
    }

    // Stacked timber cargo crates beside the front-left hangar corner!
    g.fillBox(0, 1, 18, 1, 4, 21, plank);
    g.fillBox(0, 1, 14, 1, 3, 16, log);
  });
  group.add(hangar);
  return {
    group,
    colliderHalf: { x: 3.9, z: 3.4 },
    stats: hangar.userData.voxelStats || { solidVoxels: 0, exposedQuads: 0 },
  };
}

/**
 * Builds the "Santa Claws Express" Full-Complex Scenic Railway Track + Station Depot
 * AND the articulated 3-Unit Steam Locomotive + Coal Hopper + Holiday Express Coach!
 */
export function buildSantaClawsExpressSystem() {
  const group = new THREE.Group();

  // Wide Perimeter Scenic Railway Loop circling cleanly outside the Concept #1 Complex!
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-25.0, 0.56, 32.5),
      new THREE.Vector3(6.0, 0.56, 33.5),   // South Express Depot behind Town Square
      new THREE.Vector3(26.5, 0.56, 30.0),
      new THREE.Vector3(26.5, 0.56, 13.0),  // East Industrial Line beside Mine & Guildhall
      new THREE.Vector3(23.5, 0.56, -15.5),
      new THREE.Vector3(2.0, 0.56, -21.5),  // North Mountain Foothills Line behind Clocktower Hall
      new THREE.Vector3(-24.5, 0.56, -16.5),
      new THREE.Vector3(-27.5, 0.56, 9.5),  // West Timber & Sleigh Hangar Line
    ],
    true,
    "catmullrom",
    0.35
  );

  // Render crisp Wooden Railroad Ties + Twin Steel Rails via fast InstancedMesh (3 draw calls total!)
  const tieCount = 240;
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
  depot.position.set(6.0, 0.5, 35.8);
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
    depotPos: new THREE.Vector3(6.0, 0.5, 35.8),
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
