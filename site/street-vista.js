/* Santa Claws — High-Resolution Fine Micro-Voxel North Pole Street Vista
   Faithful 1:1 3D recreation of the Steampunk North Pole Factory Avenue with ultra-fine micro-voxel
   granularity & spacious monumental workshop proportions:
   - True 0.10m micro-voxel bottom-left snow-on-dirt terrace + 0.032m Ultra-Fine Hero Explorer Elf
     (2x voxel resolution backpack, ribbed knit hat, tousled hair & wireframe glowing brass lantern)
   - True 0.22m sculpted micro-voxel basalt Mine Cliffside + 0.14m sculpted micro-voxel Snowy Pine Trees
     + Timber A-Frame Mine Tunnel with 2 hanging lanterns, loaded ore minecart & curving steel railway
   - Larger, grander Left Boiler & Gear Factory Hall (fine cedar logs, 32-step snowy gable roof,
     delicate 3-tier icicles, roaring furnace, double burnished-copper steam pipes & 20-tooth brass gears)
   - Grander Overhead Gift Conveyor Skybridge spanning the spacious 11.8m cobblestone canyon with a
     23-segment parabolic arched timber truss, fine balustrade spindles & 10 moving colorful presents
   - Grander Right Factory Hall + Front-Right Gabled Workshop (glowing quatrefoil attic window,
     shuttered glowing windows, fine micro-voxel holly garlands with 3-piece bows & tiny fairy bulbs,
     spacious timber porch with railings, hanging lantern, 4 stone steps & gift crates)
   - 8 receding warm-lit snowy cottages, 3 bustling fine-voxel Elf gift cart teams + solo Elves,
     and towering 0.34m fine-voxel jagged snow-capped Alpine peaks!
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";
import { createPixelVoxelMaterials } from "./voxel-textures.js?v=7";

/**
 * Helper to create a crisp box mesh with properly scaled pixel-art UV tiling (zero stretched pixels!).
 */
function makeTiledBox(w, h, d, mat, tileSize = 1.6, castShadow = true, receiveShadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faceDims = [
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceDims[f];
    const rx = Math.max(0.5, fw / tileSize);
    const ry = Math.max(0.5, fh / tileSize);
    for (let v = 0; v < 4; v++) {
      const idx = f * 4 + v;
      uv.setXY(idx, uv.getX(idx) * rx, uv.getY(idx) * ry);
    }
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Builds a delicate fine micro-voxel evergreen holly garland batched into 4 InstancedMeshes (50x fewer draw calls!).
 */
function buildFestiveGarland(x0, y0, z0, x1, y1, z1, mats, sag = 0.28) {
  const g = new THREE.Group();
  const dist = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const segs = Math.max(10, Math.round(dist * 7.5));
  const leaves = [];
  const goldBulbs = [];
  const redBulbs = [];
  const bows = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const drop = Math.sin(t * Math.PI) * sag;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t - drop;
    const pz = z0 + (z1 - z0) * t;

    leaves.push([px, py, pz]);
    if (i % 2 === 0) leaves.push([px + 0.04, py - 0.05, pz + 0.03]);

    if (i % 3 === 1) {
      if (i % 9 === 4) redBulbs.push([px, py - 0.09, pz + 0.06]);
      else goldBulbs.push([px, py - 0.09, pz + 0.06]);
    }
    if (i === Math.floor(segs / 2) || (segs > 18 && (i === Math.floor(segs / 4) || i === Math.floor((3 * segs) / 4)))) {
      bows.push([px - 0.07, py + 0.02, pz + 0.07, 0.11, 0.12, 0.08]);
      bows.push([px + 0.07, py + 0.02, pz + 0.07, 0.11, 0.12, 0.08]);
      bows.push([px, py - 0.09, pz + 0.07, 0.06, 0.15, 0.06]);
    }
  }

  const d = new THREE.Object3D();
  const addBatched = (arr, geo, mat, hasScale = false) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      d.position.set(a[0], a[1], a[2]);
      d.rotation.set(0, 0, 0);
      if (hasScale) d.scale.set(a[3], a[4], a[5]);
      else d.scale.set(1, 1, 1);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    }
    g.add(im);
  };

  addBatched(leaves, new THREE.BoxGeometry(0.11, 0.11, 0.11), mats.garlandGreen);
  addBatched(goldBulbs, new THREE.BoxGeometry(0.058, 0.058, 0.058), mats.fairyGold);
  addBatched(redBulbs, new THREE.BoxGeometry(0.058, 0.058, 0.058), mats.fairyRed);
  addBatched(bows, new THREE.BoxGeometry(1, 1, 1), mats.bowRed, true);
  return g;
}

/**
 * Builds crisp hanging translucent 3-tier micro-voxel icicles batched into 1 InstancedMesh!
 */
function buildIcicleRow(x0, y, z0, x1, z1, mats, count = 14) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats.icicle, count * 3);
  const d = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.3) / count;
    const px = x0 + (x1 - x0) * t;
    const pz = z0 + (z1 - z0) * t;
    const h = 0.20 + ((i * 37) % 6) * 0.09;

    d.position.set(px, y - h * 0.21, pz);
    d.scale.set(0.085, h * 0.42, 0.085);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);

    d.position.set(px, y - h * 0.58, pz);
    d.scale.set(0.055, h * 0.34, 0.055);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);

    d.position.set(px, y - h * 0.87, pz);
    d.scale.set(0.032, h * 0.26, 0.032);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);
  }
  return im;
}

/**
 * Builds a finely toothed double-rimmed spinning Steampunk Brass Cogwheel batched into 2 draw calls!
 */
function buildSteampunkGear(radius = 1.15, thickness = 0.18, mats) {
  const g = new THREE.Group();
  const teeth = Math.max(14, Math.round(radius * 18));
  const rimSegs = 32;
  const parts = [];
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    parts.push([Math.cos(a) * radius * 0.88, Math.sin(a) * radius * 0.88, a + Math.PI / 2, radius * 0.22, radius * 0.14, thickness]);
    if (i % 2 === 0) {
      parts.push([Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, a + Math.PI / 2, radius * 0.16, radius * 0.08, thickness * 0.82]);
    }
  }
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    parts.push([Math.cos(a) * (radius * 1.02), Math.sin(a) * (radius * 1.02), a + Math.PI / 2, radius * 0.12, radius * 0.17, thickness * 0.9]);
  }
  for (let i = 0; i < 4; i++) {
    parts.push([0, 0, (i * Math.PI) / 4, radius * 1.72, radius * 0.095, thickness * 0.72]);
  }
  parts.push([0, 0, 0, radius * 0.14, radius * 0.14, thickness * 1.55]);

  const brassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats.brass, parts.length);
  const d = new THREE.Object3D();
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    d.position.set(p[0], p[1], 0);
    d.rotation.set(0, 0, p[2]);
    d.scale.set(p[3], p[4], p[5]);
    d.updateMatrix();
    brassInst.setMatrixAt(i, d.matrix);
  }
  const hub = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.30, radius * 0.30, thickness * 1.35), mats.iron);
  g.add(brassInst, hub);
  return g;
}

/**
 * Builds a finely detailed warm glowing hanging Brass Street/Porch Lantern!
 */
function buildHangingLantern(mats) {
  const g = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), mats.iron);
  chain.position.y = -0.14;
  const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), mats.iron);
  capTop.position.y = -0.27;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.30), mats.iron);
  cap.position.y = -0.33;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.28, 0.20), mats.lanternGlass);
  glass.position.y = -0.49;
  for (const [cx, cz] of [[-0.105, -0.105], [0.105, -0.105], [-0.105, 0.105], [0.105, 0.105]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.30, 0.028), mats.iron);
    bar.position.set(cx, -0.49, cz);
    g.add(bar);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.26), mats.iron);
  base.position.y = -0.65;
  g.add(chain, capTop, cap, glass, base);
  return g;
}

/**
 * Builds a finely wrapped Christmas Present Box with crossing ribbons & sculpted bow!
 */
function buildGiftBox(w, h, d, bodyHex, ribbonHex) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.75 });
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonHex, roughness: 0.42, metalness: 0.16 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  box.position.y = h / 2;
  box.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h * 0.14, d + 0.04), bodyMat);
  lid.position.y = h - h * 0.06;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.03, d * 0.18), ribMat);
  r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, h + 0.03, d + 0.05), ribMat);
  r2.position.y = h / 2;
  const bowL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, h * 0.18, d * 0.16), ribMat);
  bowL.position.set(-w * 0.14, h + h * 0.09, 0);
  bowL.rotation.z = 0.22;
  const bowR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, h * 0.18, d * 0.16), ribMat);
  bowR.position.set(w * 0.14, h + h * 0.09, 0);
  bowR.rotation.z = -0.22;
  g.add(box, lid, r1, r2, bowL, bowR);
  return g;
}

/**
 * Builds a finely detailed Micro-Voxel Wooden-Wheeled Gift Cart piled high with colorful presents!
 */
function buildWoodenGiftCart(mats) {
  const g = new THREE.Group();
  const bed = makeTiledBox(0.96, 0.46, 1.44, mats.crate, 0.72);
  bed.position.y = 0.58;
  g.add(bed);
  // Corner timber posts + side trim rail
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.70, 0.70]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), mats.darkTimber);
      post.position.set(sx, 0.62, sz);
      g.add(post);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.60), mats.darkTimber);
    handle.position.set(sx * 0.78, 0.70, 0.96);
    const rearH = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.50), mats.darkTimber);
    rearH.position.set(sx * 0.78, 0.70, -0.92);
    g.add(handle, rearH);
  }
  // 2 Finely Spoked Wooden Wheels
  for (const sx of [-0.54, 0.54]) {
    const wheel = buildSteampunkGear(0.38, 0.08, { brass: mats.darkTimber, iron: mats.iron });
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(sx, 0.38, 0);
    g.add(wheel);
  }
  const gifts = [
    [-0.20, 0.80, -0.28, 0.42, 0.42, 0.42, 0xc8242b, 0xf2c94c],
    [0.20, 0.80, 0.20, 0.40, 0.38, 0.42, 0x2262c8, 0xf2c94c],
    [-0.18, 0.80, 0.26, 0.36, 0.34, 0.36, 0x1e7a48, 0xc8242b],
    [0.16, 0.80, -0.30, 0.36, 0.48, 0.36, 0x9b30c8, 0xf2c94c],
    [0.0, 1.18, -0.02, 0.34, 0.32, 0.34, 0xe8b238, 0xc8242b],
  ];
  for (const [gx, gy, gz, gw, gh, gd, c1, c2] of gifts) {
    const p = buildGiftBox(gw, gh, gd, c1, c2);
    p.position.set(gx, gy, gz);
    g.add(p);
  }
  return g;
}

/**
 * Builds the ULTRA-FINE 2x-Resolution Foreground 3rd-Person Hero Explorer Elf (vs = 0.032m -> 8x denser micro-voxels!).
 * Sculpted ribbed knit hat, layered tousled hair, stitched leather explorer backpack with brass buckles & rolled bedroll,
 * detailed green/red winter coat, snow boots, and screen-right wireframe glowing brass lantern!
 */
export function buildHeroExplorerElf(mats) {
  const root = new THREE.Group();
  const vs = 0.032; // 2x finer per axis (8x denser micro-voxels!)

  // Articulated High-Res Legs & Laced Snow Boots
  const leftLeg = createVoxelModel(10, 21, 10, vs, (g, p) => {
    const sole = p.add("sole", 0x2e1a0c);
    const boot = p.add("boot", 0x5c361c, { jitter: 0.035 });
    const bootLight = p.add("bootLight", 0x764726);
    const fur = p.add("fur", 0xe8eef4);
    const pant = p.add("pant", 0x354434, { jitter: 0.025 });
    const trim = p.add("trim", 0xc8242b);
    const gold = p.add("gold", 0xe8bc4e);

    // Boot soles & sculpted snow boots with toe cap & fur cuff
    g.fillBox(1, 0, 1, 8, 2, 9, sole);
    g.fillBox(1, 3, 1, 8, 8, 8, boot);
    g.fillBox(2, 3, 8, 7, 6, 9, bootLight); // Toe cap
    g.fillBox(3, 5, 8, 6, 7, 8, gold); // Lace eyelets
    g.fillBox(1, 8, 1, 8, 9, 8, fur); // Boot fur trim
    // Trousers & red/gold tunic hem
    g.fillBox(2, 10, 2, 7, 17, 7, pant);
    g.fillBox(1, 18, 1, 8, 19, 8, trim);
    g.fillBox(1, 20, 1, 8, 20, 8, gold);
  });
  leftLeg.position.set(-0.18, 0, 0);

  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.18, 0, 0);

  // Ultra-Detailed Torso + Stitched Leather Explorer Backpack (facing the camera!)
  const torso = createVoxelModel(26, 28, 24, vs, (g, p) => {
    const coat = p.add("coat", 0x1a5c38, { jitter: 0.04 });
    const coatShade = p.add("coatShade", 0x114026, { jitter: 0.03 });
    const trimRed = p.add("red", 0xb82428, { jitter: 0.03 });
    const gold = p.add("gold", 0xebc052);
    const belt = p.add("belt", 0x452815);
    const leather = p.add("leather", 0x7e4f2e, { jitter: 0.045 });
    const leatherDark = p.add("leatherDark", 0x4c2d17, { jitter: 0.03 });
    const leatherHi = p.add("leatherHi", 0x9b653c, { jitter: 0.03 });
    const bedroll = p.add("bedroll", 0xa87a4e, { jitter: 0.04 });

    // Layered winter tunic (z=11..21)
    g.fillBox(6, 1, 11, 19, 24, 21, (x, y, z) => {
      if (y <= 3) return trimRed;
      if (y === 4) return gold;
      if (y >= 10 && y <= 12) return belt;
      if (x === 6 || x === 19 || (z === 11 && (x === 12 || x === 13))) return coatShade;
      return coat;
    });
    // Front belt buckle & coat buttons
    g.fillBox(11, 9, 21, 14, 13, 22, gold);
    g.fillBox(12, 16, 21, 13, 17, 22, gold);
    g.fillBox(12, 20, 21, 13, 21, 22, gold);
    // Scalloped red/dark collar
    g.fillBox(5, 24, 11, 20, 26, 21, trimRed);
    g.fillBox(7, 27, 13, 18, 27, 19, coatShade);

    // Sculpted 3D Stitched Leather Explorer Backpack (z=1..10, directly visible from behind!)
    g.fillBox(5, 5, 2, 20, 22, 10, (x, y, z) => {
      if (x === 5 || x === 20 || y === 5) return leatherDark;
      if (z === 2 && (y === 15 || y === 14)) return leatherDark; // Curved flap bottom edge
      if (z === 2 && y >= 16 && y <= 21) return leatherHi; // Top flap leather
      return leather;
    });
    // Side utility pouches on left & right of backpack
    g.fillBox(3, 7, 4, 4, 14, 8, leatherDark);
    g.fillBox(21, 7, 4, 22, 14, 8, leatherDark);
    // Twin vertical leather cinch straps & gleaming brass buckles across back of pack!
    for (const sx of [8, 17]) {
      g.fillBox(sx, 7, 1, sx + 1, 22, 2, leatherDark);
      g.fillBox(sx, 12, 0, sx + 1, 15, 1, gold); // Brass buckle clasp
    }
    // Lower front pockets with stitched seams
    g.fillBox(6, 6, 1, 11, 11, 1, leatherHi);
    g.fillBox(14, 6, 1, 19, 11, 1, leatherHi);
    // Rolled canvas bedroll strapped across top of backpack
    g.fillBox(6, 22, 3, 19, 26, 8, (x, y) => {
      if (x === 8 || x === 9 || x === 16 || x === 17) return belt;
      if (y === 22 || y === 26) return leatherDark;
      return bedroll;
    });
    // Shoulder harness straps wrapping cleanly over shoulders
    g.fillBox(7, 14, 10, 9, 26, 21, leatherDark);
    g.fillBox(16, 14, 10, 18, 26, 21, leatherDark);
  });
  torso.position.set(0, 0.62, 0);

  // Ultra-Detailed Head + Tousled Layered Brown Hair + Chunky Ribbed Red/Green Knit Santa Hat!
  const head = createVoxelModel(26, 30, 26, vs, (g, p) => {
    const skin = p.add("skin", 0xf2c8a5, { jitter: 0.02 });
    const cheek = p.add("cheek", 0xe89e84);
    const hair = p.add("hair", 0x5c361c, { jitter: 0.045 });
    const hairDark = p.add("hairDark", 0x3e2210, { jitter: 0.03 });
    const eye = p.add("eye", 0x1c1816);
    const white = p.add("white", 0xf0f4f8, { jitter: 0.025 });
    const whiteShade = p.add("whiteShade", 0xd6e1ec);
    const red = p.add("red", 0xba2328, { jitter: 0.035 });
    const redDark = p.add("redDark", 0x8f181c);
    const green = p.add("green", 0x1b643c, { jitter: 0.035 });

    // Sculpted face & head
    g.fillBox(6, 1, 6, 19, 13, 19, skin);
    g.fillBox(7, 0, 7, 18, 1, 18, skin);
    // Tousled layered brown micro-voxel hair wrapping back & sides (highly visible from behind!)
    g.fillBox(5, 3, 4, 20, 14, 15, (x, y, z) => ((x + y) % 4 === 0 && z <= 5 ? hairDark : hair));
    g.fillBox(6, 1, 4, 19, 3, 7, (x) => (x % 3 === 0 ? hairDark : hair)); // Layered locks at nape
    g.fillBox(5, 4, 15, 6, 13, 17, hair); // Sideburns
    g.fillBox(19, 4, 15, 20, 13, 17, hair);
    // Cute eyes & rosy cheeks on front (+Z)
    g.fillBox(9, 6, 19, 10, 8, 19, eye);
    g.fillBox(15, 6, 19, 16, 8, 19, eye);
    g.fillBox(7, 4, 19, 8, 5, 19, cheek);
    g.fillBox(17, 4, 19, 18, 5, 19, cheek);
    // Pointed Elf ears peeking beneath hat!
    g.fillBox(3, 6, 11, 5, 9, 14, skin);
    g.fillBox(2, 8, 12, 3, 9, 13, skin);
    g.fillBox(20, 6, 11, 22, 9, 14, skin);
    g.fillBox(22, 8, 12, 23, 9, 13, skin);

    // Fluffy White Fur Knit Hat Brim (ribbed micro-voxels!)
    g.fillBox(4, 13, 4, 21, 17, 21, (x, y, z) => {
      if ((x === 4 || x === 21) && (z === 4 || z === 21)) return 0; // Rounded brim corners
      return y === 13 || x % 3 === 0 ? whiteShade : white;
    });
    // Chunky Striped Green & Red Knit Crown tapering gracefully!
    g.fillBox(5, 18, 5, 20, 21, 20, (x, y) => (y === 18 ? green : x % 2 === 0 ? green : green));
    g.fillBox(6, 22, 5, 19, 25, 18, (x, y) => (y === 22 && x % 3 === 0 ? redDark : red));
    g.fillBox(8, 26, 4, 17, 28, 15, red);
    // Drooping knit tail & fluffy white pom-pom at back-left!
    g.fillBox(7, 24, 2, 13, 28, 6, red);
    g.fillBox(5, 23, 1, 10, 27, 5, white);
  });
  head.position.set(0, 1.44, 0.08);

  // Articulated Arms (local -X -> SCREEN-RIGHT holding the glowing Brass Lantern!)
  const freeArm = createVoxelModel(8, 20, 8, vs, (g, p) => {
    const coat = p.add("coat", 0x1a5c38, { jitter: 0.035 });
    const cuff = p.add("cuff", 0xb82428);
    const gold = p.add("gold", 0xebc052);
    const skin = p.add("skin", 0xf2c8a5);
    g.fillBox(1, 5, 1, 6, 19, 6, coat);
    g.fillBox(1, 3, 1, 6, 4, 6, cuff);
    g.fillBox(1, 5, 1, 6, 5, 6, gold);
    g.fillBox(2, 0, 2, 5, 2, 5, skin);
  });
  freeArm.position.set(0.41, 0.88, 0.05);

  const lanternArm = freeArm.clone();
  lanternArm.position.set(-0.43, 0.90, 0.04);
  lanternArm.rotation.x = -0.34;
  lanternArm.rotation.z = -0.34;

  // Delicate Wireframe Glowing Brass Hand-Lantern hanging from screen-right hand!
  const handLantern = new THREE.Group();
  const lRing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.04), mats.iron);
  lRing.position.y = 0.07;
  const lDome = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.20), mats.brass);
  lDome.position.y = 0.03;
  const lTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), mats.brass);
  const lCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), mats.lanternGlass);
  lCore.position.y = -0.21;
  const lBot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), mats.brass);
  lBot.position.y = -0.42;
  for (const [cx, cz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.40, 0.032), mats.iron);
    bar.position.set(cx, -0.21, cz);
    handLantern.add(bar);
  }
  const glowCvs = document.createElement("canvas");
  glowCvs.width = 64;
  glowCvs.height = 64;
  const gCtx = glowCvs.getContext("2d");
  const gg = gCtx.createRadialGradient(32, 32, 3, 32, 32, 31);
  gg.addColorStop(0.0, "rgba(255, 242, 180, 0.95)");
  gg.addColorStop(0.38, "rgba(255, 190, 74, 0.50)");
  gg.addColorStop(1.0, "rgba(255, 160, 40, 0)");
  gCtx.fillStyle = gg;
  gCtx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCvs);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glowSprite.scale.set(1.25, 1.25, 1);
  glowSprite.position.y = -0.21;
  handLantern.add(lRing, lDome, lTop, lCore, lBot, glowSprite);
  handLantern.position.set(-0.08, -0.02, 0.08);
  lanternArm.add(handLantern);

  const lanternLight = new THREE.PointLight(0xffb84d, 5.6, 12.5, 1.38);
  lanternLight.position.set(-0.62, 0.84, 0.18);
  root.add(lanternLight);

  root.add(leftLeg, rightLeg, torso, head, freeArm, lanternArm);
  root.userData.rig = { leftLeg, rightLeg, leftArm: freeArm, rightArm: lanternArm, head, lanternLight };
  return root;
}

/**
 * Builds a finely sculpted high-resolution Micro-Voxel Street Worker Elf (vs = 0.030m -> ~6x denser voxels!).
 * Cached by hat+coat color so spawning 12+ bustling Elves costs almost nothing!
 */
const _elfTemplateCache = new Map();
function buildStreetElf(hatHex = 0xc2282d, coatHex = 0x1e6b40) {
  const key = `${hatHex}_${coatHex}`;
  if (!_elfTemplateCache.has(key)) {
    const vs = 0.030;
    const model = createVoxelModel(18, 38, 18, vs, (g, p) => {
      const boot = p.add("boot", 0x4f2e17, { jitter: 0.03 });
      const coat = p.add("coat", coatHex, { jitter: 0.04 });
      const hat = p.add("hat", hatHex, { jitter: 0.035 });
      const white = p.add("white", 0xf2f6fa);
      const skin = p.add("skin", 0xf3c8a4);
      const cheek = p.add("cheek", 0xe89e84);
      const hair = p.add("hair", 0x623b1e, { jitter: 0.03 });
      const eye = p.add("eye", 0x1d1917);
      const gold = p.add("gold", 0xe8bc4e);

      // Boots & legs
      g.fillBox(4, 0, 5, 7, 5, 11, boot);
      g.fillBox(10, 0, 5, 13, 5, 11, boot);
      g.fillBox(5, 5, 6, 7, 7, 10, coat);
      g.fillBox(10, 5, 6, 12, 7, 10, coat);
      // Detailed tunic, white trim, leather belt & brass buckle
      g.fillBox(4, 8, 5, 13, 18, 11, (x, y) => (y === 8 ? white : y === 11 || y === 12 ? boot : coat));
      g.fillBox(8, 11, 11, 9, 12, 12, gold);
      // Arms reaching forward to push carts
      g.fillBox(1, 11, 7, 3, 17, 13, coat);
      g.fillBox(14, 11, 7, 16, 17, 13, coat);
      g.fillBox(1, 11, 13, 3, 13, 14, skin);
      g.fillBox(14, 11, 13, 16, 13, 14, skin);
      // Sculpted charming Elf head + ears + eyes + cheeks
      g.fillBox(4, 19, 4, 13, 27, 13, skin);
      g.fillBox(4, 21, 3, 13, 27, 7, hair);
      g.fillBox(2, 22, 7, 3, 24, 9, skin);
      g.fillBox(14, 22, 7, 15, 24, 9, skin);
      g.fillBox(6, 23, 13, 7, 24, 13, eye);
      g.fillBox(10, 23, 13, 11, 24, 13, eye);
      g.set(5, 21, 13, cheek);
      g.set(12, 21, 13, cheek);
      // Pointed festive Elf Hat with fluffy fur brim & pom-pom!
      g.fillBox(3, 27, 3, 14, 29, 14, white);
      g.fillBox(4, 30, 4, 13, 32, 13, hat);
      g.fillBox(6, 33, 4, 11, 35, 10, hat);
      g.fillBox(7, 35, 2, 10, 37, 6, white);
    });
    _elfTemplateCache.set(key, model);
  }
  const root = new THREE.Group();
  root.add(_elfTemplateCache.get(key).clone());
  return root;
}

/**
 * Builds a TRUE sculpted high-resolution Micro-Voxel Snowy Pine Tree (vs = 0.14m, 28x44x28 VoxelGrid!)
 * Built once and cloned across the left snowy ridge with organic cascading snowy boughs!
 */
let _pineTemplateMesh = null;
function buildSnowyPineTree(heightScale = 1.0) {
  if (!_pineTemplateMesh) {
    const pal = new VoxelPalette();
    const bark = pal.add("bark", 0x4e301c, { jitter: 0.04 });
    const needleDark = pal.add("needleDark", 0x16442c, { jitter: 0.04 });
    const needleMid = pal.add("needleMid", 0x1f5c3b, { jitter: 0.04 });
    const snow = pal.add("snow", 0xf0f6ff, { jitter: 0.02 });
    const snowShade = pal.add("snowShade", 0xd2e3f5, { jitter: 0.02 });

    const grid = new VoxelGrid(28, 44, 28, 0.14, pal);
    const c = 14;
    // Fine textured timber trunk
    grid.fillBox(c - 1, 0, c - 1, c + 1, 14, c + 1, bark);

    // 9 lush cascading micro-voxel pine tiers with irregular jagged branch tips & snow pillows!
    const layers = [
      { y0: 6, h: 5, rad: 12.2 },
      { y0: 10, h: 5, rad: 10.6 },
      { y0: 14, h: 5, rad: 9.2 },
      { y0: 18, h: 5, rad: 7.8 },
      { y0: 22, h: 5, rad: 6.4 },
      { y0: 26, h: 4, rad: 5.0 },
      { y0: 30, h: 4, rad: 3.8 },
      { y0: 34, h: 4, rad: 2.5 },
      { y0: 38, h: 5, rad: 1.4 },
    ];
    for (const l of layers) {
      for (let dy = 0; dy < l.h; dy++) {
        const y = l.y0 + dy;
        const t = dy / l.h;
        const rBase = l.rad * (1 - t * 0.48);
        for (let z = 1; z < 27; z++) {
          for (let x = 1; x < 27; x++) {
            const dx = x - c;
            const dz = z - c;
            const dist = Math.hypot(dx, dz);
            const ang = Math.atan2(dz, dx);
            const bough = Math.sin(ang * 5 + l.y0 * 0.7) * 1.1 + Math.cos(ang * 3 - y * 0.4) * 0.65;
            if (dist <= rBase + bough * (1 - t * 0.5)) {
              const isSnowTop = dy >= l.h - 2 && dist > rBase * 0.32;
              if (isSnowTop) {
                grid.set(x, y, z, dy === l.h - 1 ? snow : snowShade);
              } else {
                grid.set(x, y, z, (x + y + z) % 3 === 0 ? needleDark : needleMid);
              }
            }
          }
        }
      }
    }
    grid.set(c, 43, c, snow);
    _pineTemplateMesh = grid.buildMesh({ ao: true, roughness: 0.92, castShadow: true, receiveShadow: true });
  }
  const grp = new THREE.Group();
  grp.add(_pineTemplateMesh.clone());
  grp.scale.setScalar(heightScale);
  return grp;
}

/**
 * Builds a TRUE high-resolution sculpted Micro-Voxel Bottom-Left Snow-on-Dirt Terrace Block (vs = 0.11m)!
 * Gives crisp visible individual tiny voxel cubes right in the immediate bottom-left foreground!
 */
function buildFineVoxelCornerLedge() {
  const pal = new VoxelPalette();
  const dirt = pal.add("dirt", 0x6f482c, { jitter: 0.05 });
  const dirtDark = pal.add("dirtDark", 0x4d301c, { jitter: 0.04 });
  const snow = pal.add("snow", 0xf0f7ff, { jitter: 0.018 });
  const snowShade = pal.add("snowShade", 0xd4e5f7, { jitter: 0.02 });

  const sx = 34;
  const sy = 15;
  const sz = 36;
  const grid = new VoxelGrid(sx, sy, sz, 0.115, pal);
  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      const edgeLip = 11 + Math.round(Math.sin(x * 0.65 + z * 0.45) * 1.5 + ((x * 7 + z * 13) % 3 === 0 ? -1 : 0));
      for (let y = 0; y < sy; y++) {
        if (y >= edgeLip) {
          grid.set(x, y, z, y === sy - 1 ? snow : snowShade);
        } else {
          grid.set(x, y, z, (x * 11 + y * 7 + z * 5) % 5 === 0 ? dirtDark : dirt);
        }
      }
    }
  }
  return grid.buildMesh({ ao: true, roughness: 0.92, castShadow: true, receiveShadow: true });
}

/**
 * Builds a TRUE sculpted high-resolution Micro-Voxel Craggy Basalt Mine Cliffside (vs = 0.24m)!
 * Includes natural rocky outcrops, snow blankets, and a real recessed dark tunnel cavity!
 */
function buildSculptedMineCliff() {
  const pal = new VoxelPalette();
  const rock = pal.add("rock", 0x5c6876, { jitter: 0.05 });
  const rockDark = pal.add("rockDark", 0x3e4754, { jitter: 0.045 });
  const rockLight = pal.add("rockLight", 0x768392, { jitter: 0.04 });
  const snow = pal.add("snow", 0xf0f7ff, { jitter: 0.018 });
  const snowShade = pal.add("snowShade", 0xd2e3f6, { jitter: 0.02 });

  const sx = 46;
  const sy = 24;
  const sz = 40;
  const grid = new VoxelGrid(sx, sy, sz, 0.24, pal);

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // Natural rising snowy hillside back-left, craggy rocky cliff front-right
      const backSlope = Math.max(0, (24 - z) * 0.26) + Math.max(0, (18 - x) * 0.28);
      const crag = Math.sin(x * 0.42) * 1.4 + Math.cos(z * 0.38) * 1.2;
      let maxH = Math.min(sy - 1, Math.floor(13 + backSlope + crag));
      // Taper the extreme front-right edge next to the boiler furnace
      if (x > 37 && z > 24) maxH = Math.max(8, maxH - (x - 37) * 1.4);
      // Trim irregular rocky front cliff face
      const frontEdge = 33 + Math.round(Math.sin(x * 0.55) * 2.5);
      if (z > frontEdge) continue;

      for (let y = 0; y <= maxH; y++) {
        // Carve out the arched Mine Tunnel cave mouth right at x=21..33, z>=26, y=0..10!
        const inTunnelX = x >= 21 && x <= 33;
        const inTunnelZ = z >= 25;
        const archTop = 10 - Math.floor(Math.pow((x - 27) / 6.2, 2) * 2.2);
        if (inTunnelX && inTunnelZ && y <= archTop) continue;

        if (y >= maxH - 2) {
          grid.set(x, y, z, y === maxH ? snow : snowShade);
        } else {
          const hVal = (x * 13 + y * 7 + z * 19) % 7;
          grid.set(x, y, z, hVal <= 1 ? rockDark : hVal === 6 ? rockLight : rock);
        }
      }
    }
  }
  return grid.buildMesh({ ao: true, roughness: 0.94, castShadow: true, receiveShadow: true });
}

/**
 * Builds an ULTRA-FINE stepped snowy Alpine gable roof (~32 micro-voxel courses) batched into 3 InstancedMeshes!
 */
function buildSnowyGableRoof(width, depth, ridgeHeight, mats, axis = "z", addIcicles = true) {
  const g = new THREE.Group();
  const span = axis === "z" ? width + 0.9 : depth + 0.9;
  const run = axis === "z" ? depth + 0.9 : width + 0.9;
  const steps = Math.max(18, Math.round(span / 0.22));
  const stepW = span / steps + 0.03;

  const timberGeo =
    axis === "z"
      ? new THREE.BoxGeometry(stepW, 0.16, run)
      : new THREE.BoxGeometry(run, 0.16, stepW);
  const snowGeo =
    axis === "z"
      ? new THREE.BoxGeometry(stepW + 0.05, 0.22, run + 0.10)
      : new THREE.BoxGeometry(run + 0.10, 0.22, stepW + 0.05);

  const timberInst = new THREE.InstancedMesh(timberGeo, mats.darkTimber, steps);
  const snowInst = new THREE.InstancedMesh(snowGeo, mats.snow, steps);
  const d = new THREE.Object3D();

  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps - 0.5;
    const y = (1 - Math.abs(u) * 2) * ridgeHeight;
    if (axis === "z") {
      d.position.set(u * span, y, 0);
      d.updateMatrix();
      timberInst.setMatrixAt(i, d.matrix);
      d.position.set(u * span, y + 0.16, 0);
      d.updateMatrix();
      snowInst.setMatrixAt(i, d.matrix);
    } else {
      d.position.set(0, y, u * span);
      d.updateMatrix();
      timberInst.setMatrixAt(i, d.matrix);
      d.position.set(0, y + 0.16, u * span);
      d.updateMatrix();
      snowInst.setMatrixAt(i, d.matrix);
    }
  }
  g.add(timberInst, snowInst);

  // Fine stepped triangular cedar-log gable walls batched into 1 InstancedMesh!
  const gableRows = Math.max(10, Math.round(ridgeHeight / 0.24));
  const rowH = ridgeHeight / gableRows + 0.03;
  const gableBaseGeo =
    axis === "z"
      ? makeTiledBox(width, rowH, 0.28, mats.cedarLog, 2.2).geometry
      : makeTiledBox(0.28, rowH, depth, mats.cedarLog, 2.2).geometry;
  const gableInst = new THREE.InstancedMesh(gableBaseGeo, mats.cedarLog, gableRows * 2);
  let gi = 0;
  for (let r = 0; r < gableRows; r++) {
    const frac = (r + 0.5) / gableRows;
    const rowY = frac * ridgeHeight;
    const scaleSpan = Math.max(0.06, 1 - frac);
    if (axis === "z") {
      d.scale.set(scaleSpan, 1, 1);
      d.position.set(0, rowY, depth / 2 - 0.12);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
      d.position.set(0, rowY, -depth / 2 + 0.12);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
    } else {
      d.scale.set(1, 1, scaleSpan);
      d.position.set(-width / 2 + 0.12, rowY, 0);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
      d.position.set(width / 2 - 0.12, rowY, 0);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
    }
  }
  g.add(gableInst);

  if (addIcicles) {
    if (axis === "z") {
      g.add(buildIcicleRow(-width / 2 - 0.42, -0.02, -depth / 2, -width / 2 - 0.42, depth / 2, mats, 16));
      g.add(buildIcicleRow(width / 2 + 0.42, -0.02, -depth / 2, width / 2 + 0.42, depth / 2, mats, 16));
    } else {
      g.add(buildIcicleRow(-width / 2, -0.02, depth / 2 + 0.42, width / 2, depth / 2 + 0.42, mats, 16));
      g.add(buildIcicleRow(-width / 2, -0.02, -depth / 2 - 0.42, width / 2, -depth / 2 - 0.42, mats, 16));
    }
  }

  return g;
}

/**
 * Adds FINE interlocking Lincoln-log end-grain corners batched into 1 InstancedMesh!
 */
function addLincolnLogCorners(parent, w, y0, y1, d, mats) {
  const step = 0.275;
  const pts = [];
  for (let y = y0 + 0.14; y < y1; y += step) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pts.push([sx * (w / 2 + 0.08), y, sz * (d / 2 - 0.15)]);
        pts.push([sx * (w / 2 - 0.15), y + step * 0.5, sz * (d / 2 + 0.08)]);
      }
    }
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.17, 0.18), mats.logEnd, pts.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pts.length; i++) {
    dummy.position.set(pts[i][0], pts[i][1], pts[i][2]);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  parent.add(inst);
}

/**
 * Adds a finely framed glowing multi-pane window with timber sill, lintel & optional shutters!
 */
function buildGlowingWindow(w, h, mats, shutters = true) {
  const g = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mats.warmWindow);
  g.add(pane);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.11, 0.22), mats.darkTimber);
  sill.position.set(0, -h / 2 - 0.05, 0.06);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.10, 0.18), mats.darkTimber);
  lintel.position.set(0, h / 2 + 0.05, 0.05);
  g.add(sill, lintel);
  if (shutters) {
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.07), mats.darkTimber);
      sh.position.set(s * (w / 2 + 0.13), 0, 0.04);
      g.add(sh);
    }
  }
  return g;
}

/**
 * Builds the COMPLETE High-Resolution Fine Micro-Voxel Steampunk North Pole Street Canyon World!
 */
export function buildSteampunkStreetVista() {
  const mats = createPixelVoxelMaterials();
  const group = new THREE.Group();
  const spinningGears = [];
  const chimneyOrigins = [];
  const animatedConveyorGifts = [];
  const animatedElves = [];
  const interactiveObjects = [];
  const colliders = [];

  // =========================================================================
  // 1. SPACIOUS FINE COBBLESTONE AVENUE & FINE MICRO-VOXEL FOREGROUND TERRACE
  // =========================================================================
  const snowValley = makeTiledBox(115, 0.6, 125, mats.snow, 2.8, false, true);
  snowValley.position.set(0, -0.3, -12);
  group.add(snowValley);

  // Wider, more spacious snow-cracked cobblestone avenue (11.6m wide, fine 16x10 cobbles per 2.2m tile!)
  const cobbleStreet = makeTiledBox(11.6, 0.08, 86, mats.cobbleSnow, 2.2, false, true);
  cobbleStreet.position.set(0.6, 0.01, -12);
  group.add(cobbleStreet);

  // Foreground cobblestone plaza flare across bottom-right
  const cobbleFlare = makeTiledBox(18.5, 0.08, 20, mats.cobbleSnow, 2.2, false, true);
  cobbleFlare.position.set(4.2, 0.012, 16.5);
  group.add(cobbleFlare);

  // Stepped Foreground Snow-on-Dirt Hero Terrace (fine tiled dirt-snow rim!)
  const makeDirtSnowBlock = (w, h, d, tile = 1.1) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const faceDims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      const [fw, fh] = faceDims[f];
      const rx = Math.max(1, Math.round(fw / tile));
      const ry = f === 2 || f === 3 ? Math.max(1, Math.round(fh / tile)) : 1;
      for (let v = 0; v < 4; v++) {
        const idx = f * 4 + v;
        uv.setXY(idx, uv.getX(idx) * rx, uv.getY(idx) * ry);
      }
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, [
      mats.dirtSnowSide, mats.dirtSnowSide, mats.snow, mats.darkTimber, mats.dirtSnowSide, mats.dirtSnowSide,
    ]);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  };

  const heroLedge = makeDirtSnowBlock(10.4, 0.88, 8.8, 1.25);
  heroLedge.position.set(-5.8, 0.44, 17.8);
  group.add(heroLedge);

  // TRUE 0.115m Fine Micro-Voxel Corner Dirt-and-Snow Block in extreme bottom-left foreground!
  const cornerLedge = buildFineVoxelCornerLedge();
  cornerLedge.position.set(-8.1, 0.0, 17.6);
  group.add(cornerLedge);

  // 3 crisp stepped snow stairs leading off the Hero Elf's terrace onto the cobblestone plaza
  const snowStep1 = makeTiledBox(4.8, 0.56, 4.2, mats.snow, 1.8, false, true);
  snowStep1.position.set(-1.3, 0.28, 18.8);
  const snowStep2 = makeTiledBox(2.6, 0.34, 4.0, mats.snow, 1.8, false, true);
  snowStep2.position.set(0.5, 0.17, 19.0);
  const snowStep3 = makeTiledBox(1.5, 0.16, 3.8, mats.snow, 1.8, false, true);
  snowStep3.position.set(1.5, 0.08, 19.1);
  group.add(snowStep1, snowStep2, snowStep3);

  // =========================================================================
  // 2. FAR-LEFT SCULPTED FINE-VOXEL MINE CLIFF, 6 FINE-VOXEL PINES & CURVING RAILWAY
  // =========================================================================
  const mineGroup = new THREE.Group();
  const cliffMesh = buildSculptedMineCliff();
  cliffMesh.position.set(-14.6, 0.0, 7.6);
  mineGroup.add(cliffMesh);

  // Dark backing wall deep inside the carved Mine Tunnel cavity
  const tunnelDarkBack = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.5, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x100b07 })
  );
  tunnelDarkBack.position.set(-12.3, 1.25, 9.6);
  mineGroup.add(tunnelDarkBack);

  // Heavy Weathered Timber A-Frame Mine Portal framing the carved cave mouth!
  for (const [dx, tilt] of [[-1.58, -0.09], [1.58, 0.09]]) {
    const post = makeTiledBox(0.34, 2.7, 0.40, mats.darkTimber, 1.0);
    post.position.set(-12.2 + dx, 1.32, 11.45);
    post.rotation.z = tilt;
    mineGroup.add(post);
  }
  const lintelBeam = makeTiledBox(3.9, 0.36, 0.48, mats.darkTimber, 1.0);
  lintelBeam.position.set(-12.2, 2.68, 11.45);
  const lintelSnow = makeTiledBox(3.96, 0.18, 0.52, mats.snow, 1.5);
  lintelSnow.position.set(-12.2, 2.94, 11.45);
  mineGroup.add(lintelBeam, lintelSnow);

  // Two Warm Glowing Hanging Brass Lanterns flanking the Mine Portal!
  for (const lx of [-13.4, -11.0]) {
    const l = buildHangingLantern(mats);
    l.position.set(lx, 2.55, 11.72);
    mineGroup.add(l);
  }
  const mineLight = new THREE.PointLight(0xffad42, 5.2, 14.0, 1.35);
  mineLight.position.set(-12.2, 1.95, 12.1);
  mineGroup.add(mineLight);

  // Wooden Minecart loaded with ore/crates rolling right out of the Mine Tunnel!
  const minecart = new THREE.Group();
  const cartBody = makeTiledBox(1.26, 0.64, 1.46, mats.crate, 0.75);
  cartBody.position.y = 0.52;
  const cartOre = makeTiledBox(0.96, 0.36, 1.06, mats.copper, 0.7);
  cartOre.position.y = 0.94;
  minecart.add(cartBody, cartOre);
  for (const [wx, wz] of [[-0.56, -0.45], [0.56, -0.45], [-0.56, 0.45], [0.56, 0.45]]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.34), mats.iron);
    w.position.set(wx, 0.17, wz);
    minecart.add(w);
  }
  minecart.position.set(-12.1, 0.08, 11.45);
  minecart.rotation.y = 0.22;
  mineGroup.add(minecart);

  // Wooden barrels flanking the right side of the mine portal
  for (const [bx, bz] of [[-10.0, 11.6], [-9.25, 11.9]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.84, 10), mats.darkTimber);
    b.position.set(bx, 0.42, bz);
    mineGroup.add(b);
  }

  // 6 TRUE Sculpted Fine-Voxel Snowy Conifer Pine Trees cascading up the left snowy ridge!
  for (const [px, py, pz, sc, ry] of [
    [-16.8, 3.6, 8.8, 1.05, 0.2],
    [-14.2, 4.1, 5.2, 0.92, 1.1],
    [-17.4, 4.9, 2.0, 1.02, 2.3],
    [-12.4, 3.5, 2.8, 0.84, 0.7],
    [-19.2, 5.1, -3.2, 1.15, 1.8],
    [-15.0, 4.4, -1.6, 0.88, 2.9],
  ]) {
    const pine = buildSnowyPineTree(sc);
    pine.position.set(px, py, pz);
    pine.rotation.y = ry;
    mineGroup.add(pine);
  }

  group.add(mineGroup);
  colliders.push({ minX: -20.0, maxX: -8.6, minZ: 3.0, maxZ: 12.2 });

  // Curving Steel-and-Timber Minecart Track emerging from Mine Tunnel -> sweeping 90° down the grand avenue!
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12.1, 0.08, 11.5),
    new THREE.Vector3(-7.4, 0.08, 11.4),
    new THREE.Vector3(-2.0, 0.08, 10.9),
    new THREE.Vector3(0.55, 0.08, 8.2),
    new THREE.Vector3(0.75, 0.08, 2.0),
    new THREE.Vector3(0.75, 0.08, -14.0),
    new THREE.Vector3(0.75, 0.08, -32.0),
    new THREE.Vector3(0.55, 0.08, -50.0),
  ]);
  const tieCount = 185;
  const tieGeo = new THREE.BoxGeometry(1.18, 0.07, 0.16);
  const railSegGeo = new THREE.BoxGeometry(0.07, 0.10, 0.48);
  const tieInst = new THREE.InstancedMesh(tieGeo, mats.darkTimber, tieCount);
  const railLInst = new THREE.InstancedMesh(railSegGeo, mats.iron, tieCount);
  const railRInst = new THREE.InstancedMesh(railSegGeo, mats.iron, tieCount);
  const rDummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < tieCount; i++) {
    const u = i / (tieCount - 1);
    const pt = railCurve.getPointAt(u);
    const tan = railCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    rDummy.position.copy(pt);
    rDummy.rotation.set(0, yaw, 0);
    rDummy.updateMatrix();
    tieInst.setMatrixAt(i, rDummy.matrix);

    rDummy.position.copy(pt).addScaledVector(right, 0.38).setY(0.13);
    rDummy.updateMatrix();
    railLInst.setMatrixAt(i, rDummy.matrix);

    rDummy.position.copy(pt).addScaledVector(right, -0.38).setY(0.13);
    rDummy.updateMatrix();
    railRInst.setMatrixAt(i, rDummy.matrix);
  }
  group.add(tieInst, railLInst, railRInst);

  // =========================================================================
  // 3. GRANDER LEFT HERO STEAMPUNK BOILER & GEAR FACTORY HALL (x = -8.4, z = -1.6)
  // =========================================================================
  const leftFactory = new THREE.Group();
  leftFactory.position.set(-8.4, 0, -1.6);

  // Spacious Stone Masonry Ground Floor (3.4m) + Dense Interlocking Cedar-Log Upper Factory (6.4m -> eaves 9.8m!)
  const lfStone = makeTiledBox(6.8, 3.4, 9.0, mats.stoneMasonry, 2.2);
  lfStone.position.y = 1.7;
  const lfLogs = makeTiledBox(6.6, 6.4, 8.8, mats.cedarLog, 2.2);
  lfLogs.position.y = 6.6;
  leftFactory.add(lfStone, lfLogs);
  addLincolnLogCorners(leftFactory, 6.6, 3.4, 9.8, 8.8, mats);

  // Fine 32-step Snowy Alpine Gable Roof + delicate 3-tier icicles + fine red-brick chimney!
  const lfRoof = buildSnowyGableRoof(6.8, 9.0, 3.2, mats, "x", true);
  lfRoof.position.y = 9.8;
  leftFactory.add(lfRoof);

  const lfChimney = makeTiledBox(1.3, 3.4, 1.3, mats.brick, 1.3);
  lfChimney.position.set(-1.4, 13.0, 2.2);
  const lfChimCap = makeTiledBox(1.52, 0.26, 1.52, mats.stoneMasonry, 1.2);
  lfChimCap.position.set(-1.4, 14.8, 2.2);
  leftFactory.add(lfChimney, lfChimCap);
  chimneyOrigins.push(new THREE.Vector3(-9.8, 15.0, 0.6));

  // Glowing Front Upper Multi-Pane Windows + Gable Round Window!
  for (const wx of [-1.6, 1.15]) {
    const win = buildGlowingWindow(1.18, 1.42, mats, false);
    win.position.set(wx, 8.2, 4.44);
    leftFactory.add(win);
  }
  const lfRoundWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.25), mats.roundWindow);
  lfRoundWin.position.set(3.44, 11.1, 0.0);
  leftFactory.add(lfRoundWin);

  // Street-facing doorway, glowing side windows, warm lantern & fine festive holly garland!
  const lfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.28), mats.door);
  lfDoor.position.set(3.42, 1.15, 1.9);
  const lfSideWin = buildGlowingWindow(1.05, 1.18, mats, false);
  lfSideWin.rotation.y = Math.PI / 2;
  lfSideWin.position.set(3.44, 1.8, -0.8);
  const lfDoorLantern = buildHangingLantern(mats);
  lfDoorLantern.position.set(3.75, 2.9, 2.8);
  leftFactory.add(lfDoor, lfSideWin, lfDoorLantern);
  leftFactory.add(buildFestiveGarland(3.48, 3.45, 4.1, 3.48, 3.45, -1.5, mats, 0.30));

  // MASSIVE FRONT EXTERIOR ROARING SMELTING FURNACE + DOUBLE CURVING RIVETED COPPER PIPES!
  const furnaceBase = makeTiledBox(2.35, 2.85, 2.35, mats.stoneMasonry, 1.5);
  furnaceBase.position.set(0.15, 1.425, 5.55);
  const furnaceCap = makeTiledBox(2.58, 0.30, 2.58, mats.iron, 1.0);
  furnaceCap.position.set(0.15, 2.95, 5.55);
  const furnaceFireBox = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.38, 0.18), mats.furnaceFire);
  furnaceFireBox.position.set(0.15, 1.35, 6.70);
  leftFactory.add(furnaceBase, furnaceCap, furnaceFireBox);

  const furnaceLight = new THREE.PointLight(0xff842b, 7.2, 17.5, 1.3);
  furnaceLight.position.set(0.15, 1.9, 7.6);
  leftFactory.add(furnaceLight);

  // Gleaming Riveted Burnished-Copper Steampunk Boiler Pipes sweeping up from Furnace -> Log Wall & Cogwheel!
  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.42, 3.35, 14), mats.copper);
  pipeVert.position.set(0.15, 4.65, 5.55);
  for (const fy of [3.75, 4.8, 5.65]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 14), mats.brass);
    fl.position.set(0.15, fy, 5.55);
    leftFactory.add(fl);
  }
  const pipeElbow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), mats.copper);
  pipeElbow.position.set(0.15, 6.32, 5.55);
  const pipeIntoWall = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.85, 14), mats.copper);
  pipeIntoWall.rotation.x = Math.PI / 2;
  pipeIntoWall.position.set(0.15, 6.32, 4.7);
  // Secondary copper loop pipe curving from side of furnace into spinning brass cogwheel hub!
  const pipeSecV = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 4.15, 12), mats.copper);
  pipeSecV.position.set(1.75, 3.55, 5.2);
  for (const fy of [2.4, 3.8, 4.9]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 12), mats.brass);
    fl.position.set(1.75, fy, 5.2);
    leftFactory.add(fl);
  }
  const pipeSecTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 12), mats.copper);
  pipeSecTop.rotation.x = Math.PI / 2;
  pipeSecTop.position.set(1.75, 5.55, 4.8);
  const pipeSecH = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.45, 12), mats.copper);
  pipeSecH.rotation.z = Math.PI / 2;
  pipeSecH.position.set(1.1, 1.6, 5.2);
  leftFactory.add(pipeVert, pipeElbow, pipeIntoWall, pipeSecV, pipeSecTop, pipeSecH);
  chimneyOrigins.push(new THREE.Vector3(-8.25, 6.7, 4.0));

  // Two Large Finely Toothed Spinning Brass Cogwheels bolted to Left Factory walls!
  const lfFrontGear = buildSteampunkGear(1.22, 0.18, mats);
  lfFrontGear.position.set(2.05, 5.8, 4.54);
  leftFactory.add(lfFrontGear);
  spinningGears.push({ mesh: lfFrontGear, axis: "z", speed: 0.65 });

  const lfStreetGear = buildSteampunkGear(1.25, 0.18, mats);
  lfStreetGear.rotation.y = Math.PI / 2;
  lfStreetGear.position.set(3.44, 5.7, 2.6);
  leftFactory.add(lfStreetGear);
  spinningGears.push({ mesh: lfStreetGear, axis: "x", speed: -0.58 });

  for (const [bx, bz] of [[-1.3, 6.2], [-2.05, 6.5], [2.75, 5.0]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.88, 10), mats.darkTimber);
    barrel.position.set(bx, 0.44, bz);
    leftFactory.add(barrel);
  }

  group.add(leftFactory);
  colliders.push({ minX: -12.0, maxX: -4.6, minZ: -6.4, maxZ: 5.2 });

  // =========================================================================
  // 4. GRANDER ELEVATED OVERHEAD GIFT CONVEYOR SKYBRIDGE (x = -5.2..+5.2, y = 7.4, z = -1.6)
  // =========================================================================
  const skybridge = new THREE.Group();
  skybridge.position.set(0, 7.4, -1.6);

  const sbDeck = makeTiledBox(10.6, 0.40, 2.8, mats.darkTimber, 1.3);
  skybridge.add(sbDeck);

  // 23-segment Ultra-Fine Parabolic Voxel Arch underneath framing the receding canyon & Alpine peak!
  const archSegs = 23;
  for (let i = 0; i < archSegs; i++) {
    const u = (i / (archSegs - 1)) * 2 - 1;
    const ax = u * 4.95;
    const drop = u * u * 1.95;
    const archBlock = makeTiledBox(0.48, 0.28 + drop * 0.24, 2.62, mats.darkTimber, 1.0);
    archBlock.position.set(ax, -0.30 - drop * 0.55, 0);
    skybridge.add(archBlock);
  }

  // Open timber colonnade pillars, top beams & fine slatted balustrade spindles!
  for (let px = -4.5; px <= 4.55; px += 1.8) {
    for (const pz of [-1.22, 1.22]) {
      const col = makeTiledBox(0.22, 2.15, 0.22, mats.darkTimber, 0.9);
      col.position.set(px, 1.26, pz);
      skybridge.add(col);
    }
  }
  for (const pz of [-1.25, 1.25]) {
    const rail = makeTiledBox(10.4, 0.14, 0.12, mats.darkTimber, 1.2);
    rail.position.set(0, 0.72, pz);
    const topBeam = makeTiledBox(10.6, 0.22, 0.20, mats.darkTimber, 1.2);
    topBeam.position.set(0, 2.28, pz);
    skybridge.add(rail, topBeam);
    for (let sx = -4.8; sx <= 4.85; sx += 0.36) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.50, 0.06), mats.darkTimber);
      sp.position.set(sx, 0.45, pz);
      skybridge.add(sp);
    }
  }

  // Fine stepped snow-draped skybridge gallery roof!
  const sbRoof = buildSnowyGableRoof(10.8, 3.0, 0.96, mats, "x", false);
  sbRoof.position.y = 2.36;
  skybridge.add(sbRoof);

  const sbLight = new THREE.PointLight(0xffcb66, 5.0, 16.0, 1.3);
  sbLight.position.set(0, 1.75, 0.7);
  skybridge.add(sbLight);

  const sbPalette = [
    [0xc8242b, 0xf2c94c],
    [0x2468d4, 0xf2c94c],
    [0x22824c, 0xc8242b],
    [0xa832d4, 0xf2c94c],
    [0xe8b238, 0xc8242b],
  ];
  for (let i = 0; i < 10; i++) {
    const [c1, c2] = sbPalette[i % sbPalette.length];
    const gift = buildGiftBox(0.66, 0.68 + (i % 2) * 0.20, 0.66, c1, c2);
    gift.position.set(-4.6 + i * 1.0, 0.22, 0.06);
    skybridge.add(gift);
    animatedConveyorGifts.push({ mesh: gift, baseT: i / 10 });
  }

  group.add(skybridge);

  // =========================================================================
  // 5. GRANDER RIGHT TALL FACTORY HALL (x = +8.4, z = -1.6) + FRONT-RIGHT GABLED WORKSHOP (x = +9.2, z = +8.6)
  // =========================================================================
  const rightFactory = new THREE.Group();
  rightFactory.position.set(8.4, 0, -1.6);

  const rfStone = makeTiledBox(6.8, 3.4, 9.0, mats.stoneMasonry, 2.2);
  rfStone.position.y = 1.7;
  const rfLogs = makeTiledBox(6.6, 6.8, 8.8, mats.cedarLog, 2.2);
  rfLogs.position.y = 6.8;
  rightFactory.add(rfStone, rfLogs);
  addLincolnLogCorners(rightFactory, 6.6, 3.4, 10.2, 8.8, mats);

  const rfRoof = buildSnowyGableRoof(6.8, 9.0, 3.3, mats, "x", true);
  rfRoof.position.y = 10.2;
  rightFactory.add(rfRoof);

  const rfChim = makeTiledBox(1.3, 3.4, 1.3, mats.brick, 1.3);
  rfChim.position.set(0.3, 13.4, 1.7);
  const rfChimCap = makeTiledBox(1.52, 0.26, 1.52, mats.stoneMasonry, 1.2);
  rfChimCap.position.set(0.3, 15.2, 1.7);
  const rfStack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 12), mats.iron);
  rfStack1.position.set(2.15, 13.0, 1.2);
  const rfStack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 2.8, 12), mats.iron);
  rfStack2.position.set(2.75, 12.8, 1.45);
  rightFactory.add(rfChim, rfChimCap, rfStack1, rfStack2);
  chimneyOrigins.push(new THREE.Vector3(8.7, 15.4, 0.1));
  chimneyOrigins.push(new THREE.Vector3(10.55, 14.8, -0.4));

  const rfRoundWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.25), mats.roundWindow);
  rfRoundWin.position.set(-3.44, 11.4, 0.2);
  rightFactory.add(rfRoundWin);

  const rfGear1 = buildSteampunkGear(1.12, 0.16, mats);
  rfGear1.rotation.y = Math.PI / 2;
  rfGear1.position.set(-3.44, 5.6, 1.7);
  const rfGear2 = buildSteampunkGear(0.86, 0.16, mats);
  rfGear2.rotation.y = Math.PI / 2;
  rfGear2.position.set(-3.44, 5.6, -0.2);
  rightFactory.add(rfGear1, rfGear2);
  spinningGears.push({ mesh: rfGear1, axis: "x", speed: 0.62 });
  spinningGears.push({ mesh: rfGear2, axis: "x", speed: -0.84 });

  const rfPipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.9, 10), mats.copper);
  rfPipe1.position.set(-3.65, 1.45, 3.6);
  const rfPipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 2.5, 10), mats.copper);
  rfPipe2.position.set(-3.65, 1.25, 4.3);
  const rfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.28), mats.door);
  rfDoor.position.set(-3.42, 1.15, 0.9);
  rightFactory.add(rfPipe1, rfPipe2, rfDoor);
  rightFactory.add(buildFestiveGarland(-3.48, 3.4, 3.2, -3.48, 3.4, -1.6, mats, 0.28));

  group.add(rightFactory);
  colliders.push({ minX: 4.6, maxX: 12.2, minZ: -6.4, maxZ: 3.4 });

  // GRANDER STEPPED-FORWARD FRONT-RIGHT GABLED WORKSHOP COTTAGE (x = +9.2, z = +8.6)
  const frontRightShop = new THREE.Group();
  frontRightShop.position.set(9.2, 0, 8.6);

  const frStone = makeTiledBox(6.2, 3.1, 7.2, mats.stoneMasonry, 2.0);
  frStone.position.y = 1.55;
  const frLogs = makeTiledBox(6.0, 3.8, 7.0, mats.cedarLog, 2.0);
  frLogs.position.y = 5.0;
  frontRightShop.add(frStone, frLogs);
  addLincolnLogCorners(frontRightShop, 6.0, 3.1, 6.9, 7.0, mats);

  const frRoof = buildSnowyGableRoof(6.4, 7.4, 3.2, mats, "z", true);
  frRoof.position.y = 6.9;
  frontRightShop.add(frRoof);

  // Glowing Circular Quatrefoil Attic Window cleanly framed in front of gable wall!
  const frAtticWin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.36, 0.16), mats.roundWindow);
  frAtticWin.position.set(0.0, 8.15, 3.74);
  const frAtticFrame = new THREE.Mesh(new THREE.BoxGeometry(1.50, 1.50, 0.12), mats.darkTimber);
  frAtticFrame.position.set(0.0, 8.15, 3.68);
  frontRightShop.add(frAtticFrame, frAtticWin);

  const frFrontWin = buildGlowingWindow(1.36, 1.52, mats, true);
  frFrontWin.position.set(0.0, 5.05, 3.56);
  frontRightShop.add(frFrontWin);

  for (const wz of [-1.6, 1.35]) {
    const sWinU = buildGlowingWindow(1.18, 1.34, mats, false);
    sWinU.rotation.y = -Math.PI / 2;
    sWinU.position.set(-3.06, 5.05, wz);
    frontRightShop.add(sWinU);
  }
  const sWinL = buildGlowingWindow(1.16, 1.30, mats, false);
  sWinL.rotation.y = -Math.PI / 2;
  sWinL.position.set(-3.14, 1.75, 0.95);
  frontRightShop.add(sWinL);

  // Spacious Snow-Covered Front Timber Porch, Fine Railings, 4 Stone Steps, Door & Hanging Warm Lantern!
  const porchDeck = makeTiledBox(5.6, 0.52, 2.4, mats.stoneMasonry, 1.6);
  porchDeck.position.set(0, 0.26, 4.65);
  const porchStep1 = makeTiledBox(3.0, 0.38, 0.52, mats.stoneMasonry, 1.4);
  porchStep1.position.set(0, 0.19, 6.0);
  const porchStep2 = makeTiledBox(3.0, 0.24, 0.50, mats.stoneMasonry, 1.4);
  porchStep2.position.set(0, 0.12, 6.45);
  const porchStep3 = makeTiledBox(3.0, 0.12, 0.46, mats.stoneMasonry, 1.4);
  porchStep3.position.set(0, 0.06, 6.88);
  const porchRoof = makeTiledBox(6.1, 0.22, 2.7, mats.darkTimber, 1.5);
  porchRoof.position.set(0, 3.15, 4.78);
  porchRoof.rotation.x = 0.14;
  const porchSnow = makeTiledBox(6.18, 0.22, 2.76, mats.snow, 1.8);
  porchSnow.position.set(0, 3.36, 4.78);
  porchSnow.rotation.x = 0.14;
  frontRightShop.add(porchDeck, porchStep1, porchStep2, porchStep3, porchRoof, porchSnow);

  for (const px of [-2.55, -1.15, 1.15, 2.55]) {
    const pCol = makeTiledBox(0.24, 2.6, 0.24, mats.darkTimber, 0.9);
    pCol.position.set(px, 1.78, 5.65);
    frontRightShop.add(pCol);
  }
  for (const sx of [-1.85, 1.85]) {
    const pRail = makeTiledBox(1.42, 0.12, 0.10, mats.darkTimber, 1.0);
    pRail.position.set(sx, 1.32, 5.65);
    frontRightShop.add(pRail);
    for (let bx = sx - 0.5; bx <= sx + 0.55; bx += 0.25) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.80, 0.05), mats.darkTimber);
      bal.position.set(bx, 0.92, 5.65);
      frontRightShop.add(bal);
    }
  }
  const pSideRail = makeTiledBox(0.10, 0.12, 2.1, mats.darkTimber, 1.0);
  pSideRail.position.set(-2.55, 1.32, 4.6);
  frontRightShop.add(pSideRail);
  const frDoor = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.35, 0.16), mats.door);
  frDoor.position.set(0, 1.68, 3.62);
  const frPorchLantern = buildHangingLantern(mats);
  frPorchLantern.position.set(0.82, 3.02, 5.55);
  frontRightShop.add(frDoor, frPorchLantern);

  const porchLight = new THREE.PointLight(0xffbd52, 5.2, 15.0, 1.3);
  porchLight.position.set(-1.3, 2.7, 5.6);
  frontRightShop.add(porchLight);

  // Fine festive evergreen garlands studded with bows & glowing fairy lights!
  frontRightShop.add(buildFestiveGarland(-3.0, 6.75, 3.66, 3.0, 6.75, 3.66, mats, 0.30));
  frontRightShop.add(buildFestiveGarland(-3.16, 6.75, -3.4, -3.16, 6.75, 3.5, mats, 0.34));
  frontRightShop.add(buildFestiveGarland(-3.16, 3.28, -3.1, -3.16, 3.28, 3.3, mats, 0.28));
  frontRightShop.add(buildFestiveGarland(-2.6, 2.94, 5.82, 2.6, 2.94, 5.82, mats, 0.25));

  for (const [cx, cz, s] of [[-3.7, 2.8, 1.02], [-3.82, 1.45, 0.84], [-3.6, -0.3, 0.92]]) {
    const cr = makeTiledBox(s, s, s, mats.crate, 0.85);
    cr.position.set(cx, s / 2, cz);
    frontRightShop.add(cr);
    const topGift = buildGiftBox(0.46, 0.38, 0.46, cx < -3.75 ? 0x1e7a48 : 0xc8242b, 0xf2c94c);
    topGift.position.set(cx, s, cz);
    frontRightShop.add(topGift);
  }
  const porchGift = buildGiftBox(0.70, 0.58, 0.70, 0xc8242b, 0xf2c94c);
  porchGift.position.set(1.75, 0.52, 4.9);
  frontRightShop.add(porchGift);

  group.add(frontRightShop);
  colliders.push({ minX: 5.4, maxX: 12.8, minZ: 4.5, maxZ: 14.5 });

  // =========================================================================
  // 6. SPACIOUS RECEDING COBBLESTONE VILLAGE CANYON (8 WARM-LIT SNOWY COTTAGES)
  // =========================================================================
  const buildDistantCottage = (side, zPos, scale = 1.0) => {
    const c = new THREE.Group();
    const w = 5.4 * scale;
    const d = 6.2 * scale;
    const st = makeTiledBox(w, 2.5 * scale, d, mats.stoneMasonry, 2.0);
    st.position.y = 1.25 * scale;
    const lg = makeTiledBox(w * 0.96, 2.9 * scale, d * 0.96, mats.cedarLog, 2.0);
    lg.position.y = 3.95 * scale;
    const rf = buildSnowyGableRoof(w + 0.24, d + 0.24, 2.4 * scale, mats, "z", false);
    rf.position.y = 5.4 * scale;
    const ch = makeTiledBox(0.84 * scale, 2.3 * scale, 0.84 * scale, mats.brick, 1.2);
    ch.position.set(side * 1.3 * scale, 7.1 * scale, 0);
    c.add(st, lg, rf, ch);

    const fw = buildGlowingWindow(1.0 * scale, 1.12 * scale, mats, false);
    fw.position.set(0, 3.8 * scale, (d * 0.48) + 0.06);
    const sw1 = buildGlowingWindow(0.95 * scale, 1.05 * scale, mats, false);
    sw1.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    sw1.position.set(-side * (w * 0.49), 3.8 * scale, 0.8 * scale);
    const sw2 = buildGlowingWindow(0.95 * scale, 1.05 * scale, mats, false);
    sw2.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    sw2.position.set(-side * (w * 0.49), 1.5 * scale, -0.7 * scale);
    c.add(fw, sw1, sw2);

    c.add(buildFestiveGarland(-side * (w * 0.52), 2.85 * scale, -2.3 * scale, -side * (w * 0.52), 2.85 * scale, 2.3 * scale, mats, 0.22));
    c.position.set(side * (6.2 + (Math.abs(zPos) > 26 ? -0.5 : 0)), 0, zPos);
    return c;
  };

  for (const [side, zp, sc] of [
    [-1, -13.5, 0.98],
    [1, -14.5, 0.98],
    [-1, -22.5, 0.90],
    [1, -23.5, 0.92],
    [-1, -31.0, 0.84],
    [1, -32.0, 0.86],
    [-1, -39.0, 0.78],
    [1, -40.0, 0.80],
  ]) {
    group.add(buildDistantCottage(side, zp, sc));
    colliders.push({ minX: side * 6.2 - 2.8, maxX: side * 6.2 + 2.8, minZ: zp - 3.2, maxZ: zp + 3.2 });
  }

  const canyonLight = new THREE.PointLight(0xffbb56, 7.6, 38.0, 1.1);
  canyonLight.position.set(0, 4.4, -18.5);
  group.add(canyonLight);

  // =========================================================================
  // 7. ULTRA-FINE HERO EXPLORER ELF + BUSTLING FINE-VOXEL GIFT CART TEAMS!
  // =========================================================================
  const heroElf = buildHeroExplorerElf(mats);
  heroElf.scale.setScalar(1.06); // Natural foreground scale so the grander workshop feels huge & spacious!
  heroElf.position.set(-3.2, 0.88, 15.6);
  heroElf.rotation.y = Math.PI - 0.16;
  group.add(heroElf);

  // Foreground Right 2-Elf Gift Cart Team
  const fgCartGroup = new THREE.Group();
  fgCartGroup.add(buildWoodenGiftCart(mats));
  const fgElfPull = buildStreetElf(0x1b633c, 0x1b633c);
  fgElfPull.position.set(0, 0, 1.2);
  const fgElfPush = buildStreetElf(0xc2282d, 0x1e6b40);
  fgElfPush.position.set(0, 0, -1.2);
  fgCartGroup.add(fgElfPull, fgElfPush);
  fgCartGroup.position.set(4.1, 0.04, 13.6);
  fgCartGroup.rotation.y = -1.12;
  group.add(fgCartGroup);
  animatedElves.push({ mesh: fgCartGroup, a: new THREE.Vector3(4.5, 0.04, 14.0), b: new THREE.Vector3(2.4, 0.04, 12.2), speed: 0.065, phase: 0.2 });

  // Center-Left 2-Elf Gift Cart Team right beside the curved rail track
  const clCartGroup = new THREE.Group();
  clCartGroup.add(buildWoodenGiftCart(mats));
  const clElf1 = buildStreetElf(0xc2282d, 0x1b633c);
  clElf1.position.set(0, 0, -1.15);
  const clElf2 = buildStreetElf(0x1b633c, 0x1e6b40);
  clElf2.position.set(0, 0, 1.2);
  clCartGroup.add(clElf1, clElf2);
  clCartGroup.position.set(-1.6, 0.04, 6.6);
  clCartGroup.rotation.y = 1.15;
  group.add(clCartGroup);
  animatedElves.push({ mesh: clCartGroup, a: new THREE.Vector3(-2.5, 0.04, 7.0), b: new THREE.Vector3(-0.7, 0.04, 5.8), speed: 0.075, phase: 1.4 });

  // Mid-Avenue Third Gift Cart moving deeper toward the village canyon!
  const midCartGroup = new THREE.Group();
  midCartGroup.add(buildWoodenGiftCart(mats));
  const mElf = buildStreetElf(0xc2282d, 0x1b633c);
  mElf.position.set(0, 0, -1.15);
  midCartGroup.add(mElf);
  midCartGroup.position.set(2.4, 0.04, -5.0);
  group.add(midCartGroup);
  animatedElves.push({ mesh: midCartGroup, a: new THREE.Vector3(2.5, 0.04, -3.5), b: new THREE.Vector3(2.3, 0.04, -12.5), speed: 0.055, phase: 0.8 });

  // Bustling solo micro-voxel Elves across the spacious avenue
  for (const [ax, az, bx, bz, hat, coat, ph] of [
    [-6.6, 7.8, -5.8, 8.4, 0xc2282d, 0x1e6b40, 0.5],   // Furnace Elf!
    [4.9, 7.6, 4.7, 5.4, 0xc2282d, 0x1b633c, 1.1],     // Right Workshop Crate Elf!
    [2.1, 4.2, 2.0, -2.8, 0x1b633c, 0x1e6b40, 2.0],    // Mid-street walker
    [3.0, 9.2, 2.7, 6.2, 0xc2282d, 0x20683c, 2.7],     // Right-center scout
    [-1.4, -5.8, -1.0, -14.0, 0xc2282d, 0x1b633c, 3.2], // Under skybridge walker
    [-10.2, 10.6, -9.2, 10.2, 0x1b633c, 0x1e6b40, 1.9], // Mine portal tender!
  ]) {
    const e = buildStreetElf(hat, coat);
    e.position.set(ax, 0.04, az);
    group.add(e);
    animatedElves.push({ mesh: e, a: new THREE.Vector3(ax, 0.04, az), b: new THREE.Vector3(bx, 0.04, bz), speed: 0.10, phase: ph });
  }

  // =========================================================================
  // 8. ULTRA-FINE MICRO-VOXEL BROAD PYRAMIDAL SNOW-AND-SLATE ALPINE PEAKS!
  // =========================================================================
  const buildHighResAlpinePeak = (rad, height, voxelSize, seedOff = 0) => {
    const pal = new VoxelPalette();
    const rock = pal.add("rock", 0x4f6d8c, { jitter: 0.03 });
    const rockDark = pal.add("rockDark", 0x334d69, { jitter: 0.035 });
    const snowShade = pal.add("snowShade", 0xbed5ec, { jitter: 0.02 });
    const snow = pal.add("snow", 0xf2f8ff, { jitter: 0.015 });

    const dim = rad * 2 + 2;
    const grid = new VoxelGrid(dim, height + 2, dim, voxelSize, pal);
    const c = rad + 1;
    for (let y = 0; y < height; y++) {
      const t = y / height;
      // Broad pyramidal Alpine silhouette (wider shoulders & majestic triangular ridges!)
      const r = rad * Math.pow(1 - t, 0.94);
      for (let z = Math.floor(c - rad * 0.2); z < dim; z++) {
        for (let x = 0; x < dim; x++) {
          const dx = x - c;
          const dz = z - c;
          const ang = Math.atan2(dz, dx);
          // Prominent diagonal Alpine spurs + jagged crag ribs
          const spur = Math.cos(ang * 3 + seedOff) * 0.22 + Math.sin(ang * 5 - seedOff) * 0.10;
          const d = (Math.hypot(dx, dz) * 0.58 + (Math.abs(dx) + Math.abs(dz)) * 0.38) * (1 - spur);
          const crag = Math.sin(dx * 0.28 + seedOff) * 1.6 + Math.cos(dz * 0.28 - seedOff) * 1.4;
          if (d <= r + crag * (1 - t)) {
            // Dramatic slate rock faces peeking through sculpted white snow ridges (just like image.png!)
            const ridgeField = Math.sin(dx * 0.26 - y * 0.14 + seedOff) * 0.28 + Math.cos(dz * 0.22 + y * 0.10) * 0.18;
            const sunlit = dx < 2 ? 0.14 : -0.16;
            const snowScore = t * 0.85 + ridgeField + sunlit;
            if (snowScore > 0.62 || t > 0.86) grid.set(x, y, z, snow);
            else if (snowScore > 0.48) grid.set(x, y, z, snowShade);
            else grid.set(x, y, z, dx + dz * 0.35 > 1.5 ? rockDark : rock);
          }
        }
      }
    }
    const mesh = grid.buildMesh({ ao: true, roughness: 0.92, castShadow: false, receiveShadow: false });
    if (mesh.material) mesh.material.fog = false;
    return mesh;
  };

  // Build 3 distinct broad, majestic 0.46m micro-voxel Alpine mountain massifs!
  const peakA = buildHighResAlpinePeak(34, 68, 0.46, 0.4); // Broad dramatic right peak
  const peakB = buildHighResAlpinePeak(30, 62, 0.46, 1.9); // Iconic center peak framed above skybridge
  const peakC = buildHighResAlpinePeak(36, 74, 0.46, 3.1); // Towering broad left Alpine massif

  const leftPeak = peakC;
  leftPeak.position.set(-25, -0.5, -48);
  group.add(leftPeak);

  const saddlePeak = peakB.clone();
  saddlePeak.scale.set(0.85, 0.72, 0.85);
  saddlePeak.rotation.y = 1.2;
  saddlePeak.position.set(-12, -0.5, -58);
  group.add(saddlePeak);

  const centerPeak = peakB;
  centerPeak.position.set(2.4, -0.5, -56);
  group.add(centerPeak);

  const rightPeak = peakA;
  rightPeak.scale.set(1.14, 1.20, 1.14);
  rightPeak.position.set(30, -0.5, -44);
  group.add(rightPeak);

  const farLeftPeak = peakA.clone();
  farLeftPeak.scale.set(0.95, 0.90, 0.95);
  farLeftPeak.rotation.y = 2.1;
  farLeftPeak.position.set(-44, -0.5, -36);
  group.add(farLeftPeak);

  const farRightPeak = peakB.clone();
  farRightPeak.scale.set(1.0, 0.95, 1.0);
  farRightPeak.rotation.y = 0.8;
  farRightPeak.position.set(46, -0.5, -38);
  group.add(farRightPeak);

  // Register clickable world stations for the Inspector Panel!
  interactiveObjects.push(
    {
      root: leftFactory,
      station: {
        id: "steampunk-foundry",
        name: "Left Boiler & Gear Foundry",
        kind: "foundry",
        status: "ACTIVE",
        tier_owner: "Tier 1 · Compute & Boiler Wing",
        summary: "Roaring copper boiler furnace, finely toothed brass cogwheels, brick smokestack, and overhead Gift Conveyor Skybridge.",
        action_label: "Open Master Site Plan",
        action_type: "siteplan",
        worldPos: new THREE.Vector3(-8.4, 0.5, -1.6),
        interactRadius: 7.0,
      },
    },
    {
      root: frontRightShop,
      station: {
        id: "holiday-craft-shop",
        name: "Elves' Craft & Toy Workshop",
        kind: "craft_shop",
        status: "ACTIVE",
        tier_owner: "Tier 2 · Holly-Crafter",
        summary: "Shipped Product #1: Free zero-server Secret Santa Draw & Holiday Gift Budget Planner.",
        action_label: "Open Secret Santa Studio",
        action_type: "link",
        action_url: "./studio-tools.html",
        worldPos: new THREE.Vector3(9.2, 0.5, 8.6),
        interactRadius: 7.0,
      },
    },
    {
      root: rightFactory,
      station: {
        id: "bounty-guildhall",
        name: "Right Factory & Bounty Guildhall",
        kind: "bounty_forge",
        status: "ACTIVE",
        tier_owner: "Tier 1 · Tinsel-Tinkerer",
        summary: "Twin-cogwheel grand log factory hall receiving the overhead Gift Conveyor Skybridge and hosting sandboxed bounty builds.",
        action_label: "Inspect Bounty Engineer",
        action_type: "agent",
        target_lane: "bounties",
        worldPos: new THREE.Vector3(8.4, 0.5, -1.6),
        interactRadius: 7.0,
      },
    },
    {
      root: mineGroup,
      station: {
        id: "coal-crystal-mine",
        name: "West Cliffside Coal & Resource Mine",
        kind: "mine",
        status: "ACTIVE",
        tier_owner: "Tier 0 · Pip-Apprentice Forager",
        summary: "Lantern-lit carved basalt mine tunnel feeding steel-rail ore carts straight into the Foundry & Virtual Coal for the Naughty List.",
        action_label: "Sign Nice & Naughty Scroll",
        action_type: "scroll",
        worldPos: new THREE.Vector3(-12.2, 0.5, 11.4),
        interactRadius: 7.0,
      },
    }
  );

  return {
    group,
    heroElf,
    furnaceLight,
    spinningGears,
    chimneyOrigins,
    animatedConveyorGifts,
    animatedElves,
    interactiveObjects,
    colliders,
    heroSlotTargets: {
      "holiday-craft-shop": frontRightShop,
      "steampunk-foundry": leftFactory,
      "bounty-guildhall": rightFactory,
      "coal-crystal-mine": mineGroup,
    },
  };
}
