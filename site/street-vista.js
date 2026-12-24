/* Santa Claws — Ultra-Fine Micro-Voxel North Pole Street Vista (Iteration #12)
   High-resolution tiny-cube 3D recreation matching every marked detail of the target concept art:
   - ORANGE CIRCLES: Weathered dark-slate roof shingles with partial melted/windblown snow drifts
     concentrated along ridges, eaves & patches (Left Factory, Right Factory, Front-Right Porch!)
   - RED CIRCLE: Pitched snowy Roof Dormer with glowing multi-pane window on Front-Right Workshop roof!
   - BLUE CIRCLE: Double-loop swooping festive evergreen garlands (loops=2) with prominent central
     crimson bows & warm golden fairy lights + true circular wooden bezel around round attic window!
   - PINK CIRCLE: 3 stepped stone entryway stairs + flanking glowing lanterns + intricate riveted
     copper boiler tank & curved pipe manifold between Right Factory & Front-Right Workshop!
   - YELLOW CIRCLE: Organic windblown snow-drifted road curbs (512x512 cobbleRoadBlended + sculpted
     micro-voxel snow drifts pooling naturally in front of porch steps, crates & road edges!)
   - SMALLER VOXELS EVERYWHERE (2x finer cubes, greedy-meshed): 0.068m dirt-snow corner ledge,
     0.095m lacy snowy pines, 0.13m terraced basalt mine cliff, 0.27m snow-and-slate Alpine peaks,
     0.12m ~58-step roofs, 0.125m Lincoln-log corners, 0.030m Hero Explorer Elf!
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";
import { createPixelVoxelMaterials } from "./voxel-textures.js?v=12";

/**
 * Helper to create a crisp box mesh with properly scaled pixel-art UV tiling (zero stretched pixels!).
 */
function makeTiledBox(w, h, d, mat, tileSize = 1.6, castShadow = true, receiveShadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faceDims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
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
 * Builds a delicate multi-loop (double/triple swag!) evergreen holly garland studded with prominent
 * crimson ribbon bows & sparkling golden fairy bulbs — batched into 4 InstancedMeshes (Blue Circle fix!).
 */
function buildFestiveGarland(x0, y0, z0, x1, y1, z1, mats, sag = 0.42, loops = 2) {
  const g = new THREE.Group();
  const dist = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const segs = Math.max(16, Math.round(dist * 10.0));
  const leaves = [];
  const goldBulbs = [];
  const redBulbs = [];
  const bows = [];

  // Outward normal nudge so bulbs/bows sit slightly proud of wall
  const isZWall = Math.abs(z1 - z0) < 0.05;
  const nx = isZWall ? 0 : (x0 > 0 ? 1 : -1) * 0.06;
  const nz = isZWall ? 0.06 : 0;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // Authentic multi-swag catenary loops (loops=2 -> double loop meeting at center crest!)
    const drop = Math.abs(Math.sin(t * Math.PI * loops)) * sag;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t - drop;
    const pz = z0 + (z1 - z0) * t;

    leaves.push([px, py, pz]);
    if (i % 2 === 0) leaves.push([px + nx * 0.5, py - 0.045, pz + nz * 0.5]);

    if (i % 2 === 1) {
      if (i % 10 === 5) redBulbs.push([px + nx, py - 0.075, pz + nz]);
      else goldBulbs.push([px + nx, py - 0.075, pz + nz]);
    }
  }

  // Prominent sculpted crimson bows at every swag peak (especially the center junction of a double loop!)
  for (let k = 1; k < loops; k++) {
    const t = k / loops;
    const bx = x0 + (x1 - x0) * t + nx * 1.4;
    const by = y0 + (y1 - y0) * t + 0.02;
    const bz = z0 + (z1 - z0) * t + nz * 1.4;
    if (isZWall) {
      bows.push([bx - 0.11, by + 0.03, bz, 0.14, 0.14, 0.09]);
      bows.push([bx + 0.11, by + 0.03, bz, 0.14, 0.14, 0.09]);
      bows.push([bx, by, bz + 0.02, 0.09, 0.09, 0.10]);
      bows.push([bx - 0.05, by - 0.12, bz, 0.06, 0.18, 0.07]);
      bows.push([bx + 0.05, by - 0.12, bz, 0.06, 0.18, 0.07]);
    } else {
      bows.push([bx, by + 0.03, bz - 0.11, 0.09, 0.14, 0.14]);
      bows.push([bx, by + 0.03, bz + 0.11, 0.09, 0.14, 0.14]);
      bows.push([bx, by, bz, 0.10, 0.09, 0.09]);
      bows.push([bx, by - 0.12, bz - 0.05, 0.07, 0.18, 0.06]);
      bows.push([bx, by - 0.12, bz + 0.05, 0.07, 0.18, 0.06]);
    }
  }
  // Smaller accent bows at the bottom center of each swag arc
  if (loops === 1) {
    const bx = (x0 + x1) * 0.5 + nx * 1.2;
    const by = (y0 + y1) * 0.5 - sag + 0.02;
    const bz = (z0 + z1) * 0.5 + nz * 1.2;
    bows.push([bx - 0.07, by + 0.02, bz, 0.10, 0.10, 0.08]);
    bows.push([bx + 0.07, by + 0.02, bz, 0.10, 0.10, 0.08]);
    bows.push([bx, by - 0.08, bz, 0.06, 0.13, 0.06]);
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

  addBatched(leaves, new THREE.BoxGeometry(0.085, 0.085, 0.085), mats.garlandGreen);
  addBatched(goldBulbs, new THREE.BoxGeometry(0.052, 0.052, 0.052), mats.fairyGold);
  addBatched(redBulbs, new THREE.BoxGeometry(0.052, 0.052, 0.052), mats.fairyRed);
  addBatched(bows, new THREE.BoxGeometry(1, 1, 1), mats.bowRed, true);
  return g;
}

/**
 * Builds crisp delicate 3-tier micro-voxel icicles batched into 1 InstancedMesh!
 */
function buildIcicleRow(x0, y, z0, x1, z1, mats, count = 22) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats.icicle, count * 3);
  const d = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.28) / count;
    const px = x0 + (x1 - x0) * t;
    const pz = z0 + (z1 - z0) * t;
    const h = 0.18 + ((i * 37) % 7) * 0.075;

    d.position.set(px, y - h * 0.20, pz);
    d.scale.set(0.062, h * 0.40, 0.062);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);

    d.position.set(px, y - h * 0.55, pz);
    d.scale.set(0.040, h * 0.34, 0.040);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);

    d.position.set(px, y - h * 0.85, pz);
    d.scale.set(0.024, h * 0.26, 0.024);
    d.updateMatrix();
    im.setMatrixAt(idx++, d.matrix);
  }
  return im;
}

/**
 * Builds a finely toothed double-rimmed spinning Steampunk Brass Cogwheel batched into 2 draw calls!
 */
function buildSteampunkGear(radius = 1.15, thickness = 0.16, mats) {
  const g = new THREE.Group();
  const teeth = Math.max(16, Math.round(radius * 20));
  const rimSegs = 36;
  const parts = [];
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    parts.push([Math.cos(a) * radius * 0.88, Math.sin(a) * radius * 0.88, a + Math.PI / 2, radius * 0.20, radius * 0.12, thickness]);
    if (i % 2 === 0) {
      parts.push([Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, a + Math.PI / 2, radius * 0.15, radius * 0.07, thickness * 0.82]);
    }
  }
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    parts.push([Math.cos(a) * (radius * 1.02), Math.sin(a) * (radius * 1.02), a + Math.PI / 2, radius * 0.10, radius * 0.15, thickness * 0.9]);
  }
  for (let i = 0; i < 4; i++) {
    parts.push([0, 0, (i * Math.PI) / 4, radius * 1.72, radius * 0.085, thickness * 0.72]);
  }
  parts.push([0, 0, 0, radius * 0.13, radius * 0.13, thickness * 1.55]);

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
  const hub = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.28, radius * 0.28, thickness * 1.35), mats.iron);
  g.add(brassInst, hub);
  return g;
}

/**
 * Builds a finely detailed warm glowing hanging Brass Street/Porch Lantern!
 */
function buildHangingLantern(mats) {
  const g = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.28, 0.036), mats.iron);
  chain.position.y = -0.14;
  const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), mats.iron);
  capTop.position.y = -0.27;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), mats.iron);
  cap.position.y = -0.32;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), mats.lanternGlass);
  glass.position.y = -0.47;
  for (const [cx, cz] of [[-0.095, -0.095], [0.095, -0.095], [-0.095, 0.095], [0.095, 0.095]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.28, 0.024), mats.iron);
    bar.position.set(cx, -0.47, cz);
    g.add(bar);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.24), mats.iron);
  base.position.y = -0.62;
  g.add(chain, capTop, cap, glass, base);
  return g;
}

/**
 * Builds a true Circular Wooden-Framed Glowing Quatrefoil Attic Window (Blue Circle fix!).
 */
function buildCircularAtticWindow(radius, mats) {
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.10, radius * 1.10, 0.16, 18), mats.darkTimber);
  bezel.rotation.x = Math.PI / 2;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.02, radius * 2.02), mats.roundWindow);
  pane.position.z = 0.09;
  g.add(bezel, pane);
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
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.035, h * 0.14, d + 0.035), bodyMat);
  lid.position.y = h - h * 0.06;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.045, h + 0.025, d * 0.16), ribMat);
  r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h + 0.025, d + 0.045), ribMat);
  r2.position.y = h / 2;
  const bowL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, h * 0.16, d * 0.14), ribMat);
  bowL.position.set(-w * 0.13, h + h * 0.08, 0);
  bowL.rotation.z = 0.22;
  const bowR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, h * 0.16, d * 0.14), ribMat);
  bowR.position.set(w * 0.13, h + h * 0.08, 0);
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
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.70, 0.70]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.07), mats.darkTimber);
      post.position.set(sx, 0.62, sz);
      g.add(post);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.60), mats.darkTimber);
    handle.position.set(sx * 0.78, 0.70, 0.96);
    const rearH = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.50), mats.darkTimber);
    rearH.position.set(sx * 0.78, 0.70, -0.92);
    g.add(handle, rearH);
  }
  for (const sx of [-0.54, 0.54]) {
    const wheel = buildSteampunkGear(0.38, 0.07, { brass: mats.darkTimber, iron: mats.iron });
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
 * Builds the ULTRA-FINE Hero Explorer Elf (vs = 0.030m -> ~9x denser micro-voxels!).
 */
export function buildHeroExplorerElf(mats) {
  const root = new THREE.Group();
  const vs = 0.030;

  const leftLeg = createVoxelModel(10, 22, 10, vs, (g, p) => {
    const sole = p.add("sole", 0x2e1a0c);
    const boot = p.add("boot", 0x5c361c, { jitter: 0.035 });
    const bootLight = p.add("bootLight", 0x764726);
    const fur = p.add("fur", 0xe8eef4);
    const pant = p.add("pant", 0x354434, { jitter: 0.025 });
    const trim = p.add("trim", 0xc8242b);
    const gold = p.add("gold", 0xe8bc4e);

    g.fillBox(1, 0, 1, 8, 2, 9, sole);
    g.fillBox(1, 3, 1, 8, 8, 8, boot);
    g.fillBox(2, 3, 8, 7, 6, 9, bootLight);
    g.fillBox(3, 5, 8, 6, 7, 8, gold);
    g.fillBox(1, 8, 1, 8, 9, 8, fur);
    g.fillBox(2, 10, 2, 7, 18, 7, pant);
    g.fillBox(1, 19, 1, 8, 20, 8, trim);
    g.fillBox(1, 21, 1, 8, 21, 8, gold);
  });
  leftLeg.position.set(-0.17, 0, 0);

  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.17, 0, 0);

  const torso = createVoxelModel(28, 30, 26, vs, (g, p) => {
    const coat = p.add("coat", 0x1a5c38, { jitter: 0.04 });
    const coatShade = p.add("coatShade", 0x114026, { jitter: 0.03 });
    const trimRed = p.add("red", 0xb82428, { jitter: 0.03 });
    const gold = p.add("gold", 0xebc052);
    const belt = p.add("belt", 0x452815);
    const leather = p.add("leather", 0x7e4f2e, { jitter: 0.045 });
    const leatherDark = p.add("leatherDark", 0x4c2d17, { jitter: 0.03 });
    const leatherHi = p.add("leatherHi", 0x9b653c, { jitter: 0.03 });
    const bedroll = p.add("bedroll", 0xa87a4e, { jitter: 0.04 });

    g.fillBox(7, 1, 12, 20, 26, 22, (x, y, z) => {
      if (y <= 3) return trimRed;
      if (y === 4) return gold;
      if (y >= 11 && y <= 13) return belt;
      if (x === 7 || x === 20 || (z === 12 && (x === 13 || x === 14))) return coatShade;
      return coat;
    });
    g.fillBox(12, 10, 22, 15, 14, 23, gold);
    g.fillBox(13, 17, 22, 14, 18, 23, gold);
    g.fillBox(13, 21, 22, 14, 22, 23, gold);
    g.fillBox(6, 26, 12, 21, 28, 22, trimRed);
    g.fillBox(8, 29, 14, 19, 29, 20, coatShade);

    // Sculpted 3D Stitched Leather Explorer Backpack (facing the camera!)
    g.fillBox(6, 5, 2, 21, 23, 11, (x, y, z) => {
      if (x === 6 || x === 21 || y === 5) return leatherDark;
      if (z === 2 && (y === 16 || y === 15)) return leatherDark;
      if (z === 2 && y >= 17 && y <= 22) return leatherHi;
      return leather;
    });
    g.fillBox(4, 7, 4, 5, 15, 9, leatherDark);
    g.fillBox(22, 7, 4, 23, 15, 9, leatherDark);
    for (const sx of [9, 18]) {
      g.fillBox(sx, 7, 1, sx + 1, 23, 2, leatherDark);
      g.fillBox(sx, 13, 0, sx + 1, 16, 1, gold);
    }
    g.fillBox(7, 6, 1, 12, 12, 1, leatherHi);
    g.fillBox(15, 6, 1, 20, 12, 1, leatherHi);
    g.fillBox(7, 23, 3, 20, 27, 9, (x, y) => {
      if (x === 9 || x === 10 || x === 17 || x === 18) return belt;
      if (y === 23 || y === 27) return leatherDark;
      return bedroll;
    });
    g.fillBox(8, 15, 11, 10, 28, 22, leatherDark);
    g.fillBox(17, 15, 11, 19, 28, 22, leatherDark);
  });
  torso.position.set(0, 0.62, 0);

  const head = createVoxelModel(28, 32, 28, vs, (g, p) => {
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

    g.fillBox(7, 1, 7, 20, 14, 20, skin);
    g.fillBox(8, 0, 8, 19, 1, 19, skin);
    g.fillBox(6, 3, 5, 21, 15, 16, (x, y, z) => ((x + y) % 4 === 0 && z <= 6 ? hairDark : hair));
    g.fillBox(7, 1, 5, 20, 3, 8, (x) => (x % 3 === 0 ? hairDark : hair));
    g.fillBox(6, 4, 16, 7, 14, 18, hair);
    g.fillBox(20, 4, 16, 21, 14, 18, hair);
    g.fillBox(10, 6, 20, 11, 8, 20, eye);
    g.fillBox(16, 6, 20, 17, 8, 20, eye);
    g.fillBox(8, 4, 20, 9, 5, 20, cheek);
    g.fillBox(18, 4, 20, 19, 5, 20, cheek);
    g.fillBox(4, 6, 12, 6, 9, 15, skin);
    g.fillBox(3, 8, 13, 4, 9, 14, skin);
    g.fillBox(21, 6, 12, 23, 9, 15, skin);
    g.fillBox(23, 8, 13, 24, 9, 14, skin);

    g.fillBox(5, 14, 5, 22, 18, 22, (x, y, z) => {
      if ((x === 5 || x === 22) && (z === 5 || z === 22)) return 0;
      return y === 14 || x % 3 === 0 ? whiteShade : white;
    });
    g.fillBox(6, 19, 6, 21, 22, 21, green);
    g.fillBox(7, 23, 6, 20, 26, 19, (x, y) => (y === 23 && x % 3 === 0 ? redDark : red));
    g.fillBox(9, 27, 5, 18, 29, 16, red);
    g.fillBox(8, 25, 3, 14, 29, 7, red);
    g.fillBox(6, 24, 2, 11, 28, 6, white);
  });
  head.position.set(0, 1.44, 0.08);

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
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.40, 0.03), mats.iron);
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

  const lanternLight = new THREE.PointLight(0xffb84d, 5.8, 13.0, 1.35);
  lanternLight.position.set(-0.62, 0.84, 0.18);
  root.add(lanternLight);

  root.add(leftLeg, rightLeg, torso, head, freeArm, lanternArm);
  root.userData.rig = { leftLeg, rightLeg, leftArm: freeArm, rightArm: lanternArm, head, lanternLight };
  return root;
}

/**
 * Builds a finely sculpted high-resolution Micro-Voxel Street Worker Elf (vs = 0.030m, cached templates!).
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

      g.fillBox(4, 0, 5, 7, 5, 11, boot);
      g.fillBox(10, 0, 5, 13, 5, 11, boot);
      g.fillBox(5, 5, 6, 7, 7, 10, coat);
      g.fillBox(10, 5, 6, 12, 7, 10, coat);
      g.fillBox(4, 8, 5, 13, 18, 11, (x, y) => (y === 8 ? white : y === 11 || y === 12 ? boot : coat));
      g.fillBox(8, 11, 11, 9, 12, 12, gold);
      g.fillBox(1, 11, 7, 3, 17, 13, coat);
      g.fillBox(14, 11, 7, 16, 17, 13, coat);
      g.fillBox(1, 11, 13, 3, 13, 14, skin);
      g.fillBox(14, 11, 13, 16, 13, 14, skin);
      g.fillBox(4, 19, 4, 13, 27, 13, skin);
      g.fillBox(4, 21, 3, 13, 27, 7, hair);
      g.fillBox(2, 22, 7, 3, 24, 9, skin);
      g.fillBox(14, 22, 7, 15, 24, 9, skin);
      g.fillBox(6, 23, 13, 7, 24, 13, eye);
      g.fillBox(10, 23, 13, 11, 24, 13, eye);
      g.set(5, 21, 13, cheek);
      g.set(12, 21, 13, cheek);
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
 * Builds an ULTRA-FINE sculpted Micro-Voxel Snowy Pine Tree (vs = 0.095m, 40x64x40 greedy-meshed VoxelGrid!).
 * 3.8x denser tiny cubes with 13 lacy cascading spruce boughs & delicate overhanging snow pillows!
 */
let _pineTemplateMesh = null;
function buildSnowyPineTree(heightScale = 1.0) {
  if (!_pineTemplateMesh) {
    const pal = new VoxelPalette();
    const bark = pal.add("bark", 0x4e301c, { jitter: 0.04 });
    const needleDark = pal.add("needleDark", 0x154129, { jitter: 0.038 });
    const needleMid = pal.add("needleMid", 0x1f5b3a, { jitter: 0.038 });
    const snow = pal.add("snow", 0xf2f7ff, { jitter: 0.018 });
    const snowShade = pal.add("snowShade", 0xcfe1f4, { jitter: 0.02 });

    const grid = new VoxelGrid(40, 64, 40, 0.095, pal);
    const c = 20;
    grid.fillBox(c - 2, 0, c - 2, c + 1, 18, c + 1, bark);

    // 13 delicate cascading bough tiers!
    const numLayers = 13;
    for (let li = 0; li < numLayers; li++) {
      const frac = li / (numLayers - 1);
      const y0 = 9 + Math.round(frac * 47);
      const h = li < 9 ? 6 : 5;
      const rad = 17.5 * Math.pow(1 - frac * 0.90, 0.92);
      for (let dy = 0; dy < h; dy++) {
        const y = y0 + dy;
        const t = dy / h;
        const rBase = rad * (1 - t * 0.52);
        for (let z = 1; z < 39; z++) {
          for (let x = 1; x < 39; x++) {
            const dx = x - c;
            const dz = z - c;
            const dist = Math.hypot(dx, dz);
            const ang = Math.atan2(dz, dx);
            const bough = Math.sin(ang * 7 + li * 1.1) * 1.6 + Math.cos(ang * 4 - y * 0.35) * 0.9;
            if (dist <= rBase + bough * (1 - t * 0.45)) {
              const isSnowTop = dy >= h - 2 && dist > rBase * 0.18;
              if (isSnowTop) {
                grid.set(x, y, z, dy >= h - 1 || dist > rBase * 0.62 ? snow : snowShade);
              } else {
                grid.set(x, y, z, (x + y + z) % 3 === 0 ? needleDark : needleMid);
              }
            }
          }
        }
      }
    }
    grid.fillBox(c, 61, c, c, 63, c, snow);
    _pineTemplateMesh = grid.buildMesh({ ao: true, roughness: 0.92, castShadow: true, receiveShadow: true });
  }
  const grp = new THREE.Group();
  grp.add(_pineTemplateMesh.clone());
  grp.scale.setScalar(heightScale);
  return grp;
}

/**
 * Builds an ULTRA-FINE 0.068m Micro-Voxel Bottom-Left Snow-on-Dirt Terrace Block (56x24x58 greedy-meshed!).
 * 5.5x denser tiny cubes than Iteration #11 — shows genuine miniature pixel-cubes right in the foreground!
 */
function buildFineVoxelCornerLedge() {
  const pal = new VoxelPalette();
  const dirt = pal.add("dirt", 0x6f482c, { jitter: 0.042 });
  const dirtDark = pal.add("dirtDark", 0x4d301c, { jitter: 0.038 });
  const snow = pal.add("snow", 0xf1f7ff, { jitter: 0.016 });
  const snowShade = pal.add("snowShade", 0xd2e4f7, { jitter: 0.018 });

  const sx = 56;
  const sy = 24;
  const sz = 58;
  const grid = new VoxelGrid(sx, sy, sz, 0.068, pal);
  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // Crisp miniature jagged overhanging snow drip edge!
      const edgeLip = 17 + Math.round(Math.sin(x * 0.42 + z * 0.35) * 2.2 + Math.cos(x * 0.85 - z * 0.6) * 1.1);
      for (let y = 0; y < sy; y++) {
        if (y >= edgeLip) {
          grid.set(x, y, z, y >= sy - 2 ? snow : snowShade);
        } else {
          const blk = ((Math.floor(x / 2) * 11 + Math.floor(y / 2) * 7 + Math.floor(z / 2) * 5) % 5 === 0);
          grid.set(x, y, z, blk ? dirtDark : dirt);
        }
      }
    }
  }
  return grid.buildMesh({ ao: true, roughness: 0.92, castShadow: true, receiveShadow: true });
}

/**
 * Builds an ULTRA-FINE 0.13m Sculpted Micro-Voxel Craggy Basalt Mine Cliffside (84x38x72 greedy-meshed!).
 * 6.3x denser tiny cubes — eliminates chunky steps and yields smooth snowy terraced hills over craggy slate rock!
 */
function buildSculptedMineCliff() {
  const pal = new VoxelPalette();
  const rock = pal.add("rock", 0x5c6876, { jitter: 0.042 });
  const rockDark = pal.add("rockDark", 0x3e4754, { jitter: 0.04 });
  const rockLight = pal.add("rockLight", 0x768392, { jitter: 0.038 });
  const snow = pal.add("snow", 0xf1f7ff, { jitter: 0.016 });
  const snowShade = pal.add("snowShade", 0xcfe2f5, { jitter: 0.018 });

  const sx = 84;
  const sy = 38;
  const sz = 72;
  const grid = new VoxelGrid(sx, sy, sz, 0.13, pal);

  for (let z = 0; z < sz; z++) {
    for (let x = 0; x < sx; x++) {
      // Gentle fine terraced snowy hillside rising softly behind the mine cliff
      const backSlope = Math.max(0, (44 - z) * 0.24) + Math.max(0, (34 - x) * 0.24);
      const undul = Math.sin(x * 0.18) * 1.4 + Math.cos(z * 0.20) * 1.2 + Math.sin((x + z) * 0.32) * 0.6;
      let maxH = Math.min(sy - 1, Math.floor(23 + backSlope + undul));
      // Taper cleanly on right edge next to smelting furnace
      if (x > 68 && z > 42) maxH = Math.max(12, maxH - Math.floor((x - 68) * 1.1));
      const frontEdge = 61 + Math.round(Math.sin(x * 0.28) * 3.5 + Math.cos(x * 0.62) * 1.4);
      if (z > frontEdge) continue;

      for (let y = 0; y <= maxH; y++) {
        // Carve crisp arched Mine Tunnel cave mouth right at x=39..61, z>=46, y=0..18!
        const inTunnelX = x >= 39 && x <= 61;
        const inTunnelZ = z >= 46;
        const archTop = 19 - Math.floor(Math.pow((x - 50) / 11.2, 2) * 4.0);
        if (inTunnelX && inTunnelZ && y <= archTop) continue;

        if (y >= maxH - 3) {
          grid.set(x, y, z, y >= maxH - 1 ? snow : snowShade);
        } else {
          const hVal = (Math.floor(x / 2) * 13 + Math.floor(y / 2) * 7 + Math.floor(z / 2) * 19) % 7;
          grid.set(x, y, z, hVal <= 1 ? rockDark : hVal === 6 ? rockLight : rock);
        }
      }
    }
  }
  return grid.buildMesh({ ao: true, roughness: 0.94, castShadow: true, receiveShadow: true });
}

/**
 * Builds an ULTRA-FINE ~58-step Alpine gable roof with EXPOSED WEATHERED SLATE SHINGLES &
 * PARTIAL MELTED/WINDBLOWN SNOW DRIFTS along edges, ridges & patches (solves ALL Orange Circles!).
 * Batched into 4 InstancedMeshes!
 */
function buildSnowyGableRoof(width, depth, ridgeHeight, mats, axis = "z", addIcicles = true, patchySnow = true) {
  const g = new THREE.Group();
  const span = axis === "z" ? width + 0.95 : depth + 0.95;
  const run = axis === "z" ? depth + 0.95 : width + 0.95;
  // ~0.12m ultra-fine roof micro-steps (nearly 2x finer than Iter #11!)
  const steps = Math.max(28, Math.round(span / 0.125));
  const stepW = span / steps + 0.02;

  // Base dark timber rafters + weathered slate shingle steps across entire slope!
  const shingleGeo =
    axis === "z"
      ? new THREE.BoxGeometry(stepW, 0.11, run)
      : new THREE.BoxGeometry(run, 0.11, stepW);
  const shingleInst = new THREE.InstancedMesh(shingleGeo, mats.roofShingle, steps);
  const d = new THREE.Object3D();

  // Partial patchy windblown snow micro-drifts sitting on top of the weathered slate shingles!
  const runSegs = patchySnow ? 14 : 1;
  const runSegLen = (run + 0.08) / runSegs;
  const snowPatchGeo =
    axis === "z"
      ? new THREE.BoxGeometry(stepW + 0.03, 0.13, runSegLen + 0.02)
      : new THREE.BoxGeometry(runSegLen + 0.02, 0.13, stepW + 0.03);

  const snowTransforms = [];

  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps - 0.5; // -0.5 .. +0.5 across gable span
    const slopeFrac = Math.abs(u) * 2; // 0 at ridge .. 1 at eave
    const y = (1 - slopeFrac) * ridgeHeight;

    if (axis === "z") {
      d.position.set(u * span, y, 0);
      d.updateMatrix();
      shingleInst.setMatrixAt(i, d.matrix);
    } else {
      d.position.set(0, y, u * span);
      d.updateMatrix();
      shingleInst.setMatrixAt(i, d.matrix);
    }

    if (!patchySnow) {
      snowTransforms.push(axis === "z" ? [u * span, y + 0.11, 0] : [0, y + 0.11, u * span]);
    } else {
      // Windblown / partially melted snow: organic ragged edges along ridge, eaves & verges + snow tongues across dark slate!
      for (let j = 0; j < runSegs; j++) {
        const v = (j + 0.5) / runSegs - 0.5;
        const wave =
          Math.sin(v * 11.5 + u * 8.0) * 0.14 +
          Math.cos(v * 19.0 - slopeFrac * 7.5) * 0.10 +
          Math.sin((u * 13.0 - v * 17.0)) * 0.08;
        const onRidge = slopeFrac < 0.16 + wave * 0.72;
        const onEave = slopeFrac > 0.76 - wave * 0.72;
        const onVerge = Math.abs(v) > 0.40 - wave * 0.55;
        const driftPatch = wave > 0.135;
        if (onRidge || onEave || onVerge || driftPatch) {
          const rPos = v * (run + 0.08);
          snowTransforms.push(axis === "z" ? [u * span, y + 0.11, rPos] : [rPos, y + 0.11, u * span]);
        }
      }
    }
  }
  g.add(shingleInst);

  if (snowTransforms.length) {
    const snowInst = new THREE.InstancedMesh(snowPatchGeo, mats.snow, snowTransforms.length);
    for (let i = 0; i < snowTransforms.length; i++) {
      d.position.set(snowTransforms[i][0], snowTransforms[i][1], snowTransforms[i][2]);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      snowInst.setMatrixAt(i, d.matrix);
    }
    g.add(snowInst);
  }

  // Fine stepped triangular cedar-log gable walls batched into 1 InstancedMesh!
  const gableRows = Math.max(14, Math.round(ridgeHeight / 0.18));
  const rowH = ridgeHeight / gableRows + 0.025;
  const gableBaseGeo =
    axis === "z"
      ? makeTiledBox(width, rowH, 0.26, mats.cedarLog, 2.2).geometry
      : makeTiledBox(0.26, rowH, depth, mats.cedarLog, 2.2).geometry;
  const gableInst = new THREE.InstancedMesh(gableBaseGeo, mats.cedarLog, gableRows * 2);
  let gi = 0;
  for (let r = 0; r < gableRows; r++) {
    const frac = (r + 0.5) / gableRows;
    const rowY = frac * ridgeHeight;
    const scaleSpan = Math.max(0.05, 1 - frac);
    if (axis === "z") {
      d.scale.set(scaleSpan, 1, 1);
      d.position.set(0, rowY, depth / 2 - 0.11);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
      d.position.set(0, rowY, -depth / 2 + 0.11);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
    } else {
      d.scale.set(1, 1, scaleSpan);
      d.position.set(-width / 2 + 0.11, rowY, 0);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
      d.position.set(width / 2 - 0.11, rowY, 0);
      d.updateMatrix();
      gableInst.setMatrixAt(gi++, d.matrix);
    }
  }
  g.add(gableInst);

  if (addIcicles) {
    if (axis === "z") {
      g.add(buildIcicleRow(-width / 2 - 0.44, -0.02, -depth / 2, -width / 2 - 0.44, depth / 2, mats, 22));
      g.add(buildIcicleRow(width / 2 + 0.44, -0.02, -depth / 2, width / 2 + 0.44, depth / 2, mats, 22));
    } else {
      g.add(buildIcicleRow(-width / 2, -0.02, depth / 2 + 0.44, width / 2, depth / 2 + 0.44, mats, 22));
      g.add(buildIcicleRow(-width / 2, -0.02, -depth / 2 - 0.44, width / 2, -depth / 2 - 0.44, mats, 22));
    }
  }

  return g;
}

/**
 * Builds the pitched snowy Roof Dormer Window mounted on the Front-Right Workshop roof slope (RED CIRCLE fix!).
 */
function buildRoofDormer(mats) {
  const g = new THREE.Group();
  // Dormer cedar-log walls jutting cleanly out of the roof slope
  const body = makeTiledBox(2.2, 1.45, 1.85, mats.cedarLog, 1.8);
  body.position.set(0, 0.72, 0);
  g.add(body);
  // Warm glowing multi-pane dormer window facing -X (toward the street canyon!)
  const win = buildGlowingWindow(0.88, 0.96, mats, false);
  win.rotation.y = -Math.PI / 2;
  win.position.set(-1.12, 0.76, 0);
  g.add(win);
  // Miniature pitched patchy-snow shingle dormer roof!
  const roof = buildSnowyGableRoof(2.5, 2.1, 0.92, mats, "x", true, true);
  roof.position.set(-0.1, 1.42, 0);
  g.add(roof);
  return g;
}

/**
 * Adds ULTRA-FINE interlocking Lincoln-log end-grain corners batched into 1 InstancedMesh!
 */
function addLincolnLogCorners(parent, w, y0, y1, d, mats) {
  const step = 0.185; // Matches our fine 12-course cedar log walls!
  const pts = [];
  for (let y = y0 + 0.10; y < y1; y += step) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pts.push([sx * (w / 2 + 0.06), y, sz * (d / 2 - 0.11)]);
        pts.push([sx * (w / 2 - 0.11), y + step * 0.5, sz * (d / 2 + 0.06)]);
      }
    }
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), mats.logEnd, pts.length);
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
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.10, 0.20), mats.darkTimber);
  sill.position.set(0, -h / 2 - 0.05, 0.06);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.20, 0.09, 0.16), mats.darkTimber);
  lintel.position.set(0, h / 2 + 0.05, 0.05);
  g.add(sill, lintel);
  if (shutters) {
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.20, h, 0.06), mats.darkTimber);
      sh.position.set(s * (w / 2 + 0.12), 0, 0.04);
      g.add(sh);
    }
  }
  return g;
}

/**
 * Builds the COMPLETE Ultra-Fine Micro-Voxel Steampunk North Pole Street Canyon World!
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
  // 1. ORGANIC SNOW-DRIFTED COBBLESTONE AVENUE & ULTRA-FINE FOREGROUND TERRACE (YELLOW CIRCLE!)
  // =========================================================================
  const snowValley = makeTiledBox(125, 0.6, 135, mats.snow, 2.8, false, true);
  snowValley.position.set(0, -0.3, -12);
  group.add(snowValley);

  // Wide blended cobblestone road whose outer 18% curbs fade organically into ragged windblown snow!
  const roadGeo = new THREE.PlaneGeometry(16.8, 92);
  const cobbleStreet = new THREE.Mesh(roadGeo, mats.cobbleRoadBlended);
  cobbleStreet.rotation.x = -Math.PI / 2;
  cobbleStreet.position.set(0.7, 0.045, -14);
  cobbleStreet.receiveShadow = true;
  group.add(cobbleStreet);

  // Foreground plaza cobblestone flare with aspect-matched 1:1.25 repeat so foreground cobbles stay crisp & rounded!
  const plazaTex = mats.cobbleRoadBlended.map.clone();
  plazaTex.repeat.set(1, 1.25);
  plazaTex.needsUpdate = true;
  const plazaMat = mats.cobbleRoadBlended.clone();
  plazaMat.map = plazaTex;
  const plazaGeo = new THREE.PlaneGeometry(17.2, 22);
  const cobbleFlare = new THREE.Mesh(plazaGeo, plazaMat);
  cobbleFlare.rotation.x = -Math.PI / 2;
  cobbleFlare.position.set(3.8, 0.048, 16.5);
  cobbleFlare.receiveShadow = true;
  group.add(cobbleFlare);

  // Sculpted low micro-voxel snow-drift aprons pooling organically at the road edges, crates & porch steps (Yellow Circle!)
  const driftSpecs = [
    // Right foreground snow drifts encroaching onto cobblestones in front of porch steps & crates (exact Yellow Circle!)
    [6.4, 0.055, 16.5, 4.2, 0.09, 2.8],
    [7.8, 0.065, 15.2, 3.4, 0.11, 2.6],
    [5.8, 0.045, 13.8, 2.6, 0.07, 2.2],
    [5.3, 0.055, 10.6, 2.0, 0.08, 3.2],
    [4.9, 0.045, 6.4, 1.6, 0.07, 3.4],
    // Left curb windblown snow drifts softening the left edge of the cobblestones & railway!
    [-5.4, 0.055, 8.8, 3.6, 0.09, 4.2],
    [-4.8, 0.048, 4.2, 2.4, 0.08, 3.8],
    [-4.4, 0.045, -2.0, 2.0, 0.07, 5.5],
    [4.5, 0.045, -2.5, 1.9, 0.07, 5.2],
    // Soft foreground snow tongue right in front of the Hero Elf's snow steps
    [0.2, 0.048, 16.2, 3.0, 0.07, 2.4],
  ];
  const driftInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats.snow, driftSpecs.length);
  const dTmp = new THREE.Object3D();
  driftSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
    dTmp.position.set(x, y, z);
    dTmp.scale.set(sx, sy, sz);
    dTmp.rotation.set(0, (i % 3 - 1) * 0.14, 0);
    dTmp.updateMatrix();
    driftInst.setMatrixAt(i, dTmp.matrix);
  });
  driftInst.receiveShadow = true;
  group.add(driftInst);

  // Stepped Foreground Snow-on-Dirt Hero Terrace
  const makeDirtSnowBlock = (w, h, d, tile = 1.0) => {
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

  const heroLedge = makeDirtSnowBlock(10.4, 0.88, 8.8, 1.15);
  heroLedge.position.set(-5.8, 0.44, 17.8);
  group.add(heroLedge);

  // TRUE 0.068m Ultra-Fine Micro-Voxel Corner Dirt-and-Snow Block in extreme bottom-left foreground!
  const cornerLedge = buildFineVoxelCornerLedge();
  cornerLedge.position.set(-8.0, 0.0, 17.5);
  group.add(cornerLedge);

  // Crisp stepped snow stairs leading off the Hero Elf's terrace onto the cobblestone plaza
  const snowStep1 = makeTiledBox(4.8, 0.54, 4.2, mats.snow, 1.8, false, true);
  snowStep1.position.set(-1.3, 0.27, 18.8);
  const snowStep2 = makeTiledBox(2.6, 0.32, 4.0, mats.snow, 1.8, false, true);
  snowStep2.position.set(0.5, 0.16, 19.0);
  const snowStep3 = makeTiledBox(1.5, 0.14, 3.8, mats.snow, 1.8, false, true);
  snowStep3.position.set(1.5, 0.07, 19.1);
  group.add(snowStep1, snowStep2, snowStep3);

  // =========================================================================
  // 2. FAR-LEFT ULTRA-FINE 0.13m BASALT MINE CLIFF, 0.095m PINES & CURVING RAILWAY
  // =========================================================================
  const mineGroup = new THREE.Group();
  const cliffMesh = buildSculptedMineCliff();
  cliffMesh.position.set(-14.6, 0.0, 7.6);
  mineGroup.add(cliffMesh);

  const tunnelDarkBack = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.5, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x100b07 })
  );
  tunnelDarkBack.position.set(-12.3, 1.25, 9.6);
  mineGroup.add(tunnelDarkBack);

  // Heavy Weathered Timber A-Frame Mine Portal framing the carved cave mouth!
  for (const [dx, tilt] of [[-1.58, -0.09], [1.58, 0.09]]) {
    const post = makeTiledBox(0.32, 2.7, 0.38, mats.darkTimber, 1.0);
    post.position.set(-12.2 + dx, 1.32, 11.45);
    post.rotation.z = tilt;
    mineGroup.add(post);
  }
  const lintelBeam = makeTiledBox(3.9, 0.34, 0.46, mats.darkTimber, 1.0);
  lintelBeam.position.set(-12.2, 2.68, 11.45);
  const lintelSnow = makeTiledBox(3.96, 0.16, 0.50, mats.snow, 1.5);
  lintelSnow.position.set(-12.2, 2.92, 11.45);
  mineGroup.add(lintelBeam, lintelSnow);

  for (const lx of [-13.4, -11.0]) {
    const l = buildHangingLantern(mats);
    l.position.set(lx, 2.55, 11.72);
    mineGroup.add(l);
  }
  const mineLight = new THREE.PointLight(0xffad42, 5.6, 15.0, 1.35);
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

  for (const [bx, bz] of [[-10.0, 11.6], [-9.25, 11.9]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.84, 12), mats.darkTimber);
    b.position.set(bx, 0.42, bz);
    mineGroup.add(b);
  }

  // 6 TRUE Ultra-Fine 0.095m Sculpted Micro-Voxel Snowy Pine Trees cascading up the left snowy ridge!
  for (const [px, py, pz, sc, ry] of [
    [-16.8, 3.2, 8.8, 1.04, 0.2],
    [-14.2, 3.7, 5.2, 0.90, 1.1],
    [-17.4, 4.5, 2.0, 1.00, 2.3],
    [-12.4, 3.2, 2.8, 0.82, 0.7],
    [-19.2, 4.7, -3.2, 1.14, 1.8],
    [-15.0, 4.0, -1.6, 0.86, 2.9],
  ]) {
    const pine = buildSnowyPineTree(sc);
    pine.position.set(px, py, pz);
    pine.rotation.y = ry;
    mineGroup.add(pine);
  }

  group.add(mineGroup);
  colliders.push({ minX: -20.0, maxX: -8.6, minZ: 3.0, maxZ: 12.2 });

  // Curving Steel-and-Timber Minecart Track emerging from Mine Tunnel -> sweeping 90° down the avenue!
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
  const tieCount = 205;
  const tieGeo = new THREE.BoxGeometry(1.18, 0.065, 0.14);
  const railSegGeo = new THREE.BoxGeometry(0.065, 0.095, 0.44);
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

    rDummy.position.copy(pt).addScaledVector(right, 0.38).setY(0.125);
    rDummy.updateMatrix();
    railLInst.setMatrixAt(i, rDummy.matrix);

    rDummy.position.copy(pt).addScaledVector(right, -0.38).setY(0.125);
    rDummy.updateMatrix();
    railRInst.setMatrixAt(i, rDummy.matrix);
  }
  group.add(tieInst, railLInst, railRInst);

  // =========================================================================
  // 3. GRANDER LEFT HERO STEAMPUNK BOILER & GEAR FACTORY HALL (x = -8.4, z = -1.6)
  // =========================================================================
  const leftFactory = new THREE.Group();
  leftFactory.position.set(-8.4, 0, -1.6);

  const lfStone = makeTiledBox(6.8, 3.4, 9.0, mats.stoneMasonry, 2.2);
  lfStone.position.y = 1.7;
  const lfLogs = makeTiledBox(6.6, 6.4, 8.8, mats.cedarLog, 2.2);
  lfLogs.position.y = 6.6;
  leftFactory.add(lfStone, lfLogs);
  addLincolnLogCorners(leftFactory, 6.6, 3.4, 9.8, 8.8, mats);

  // Ultra-Fine ~58-step Partially Snow-Covered Slate Shingle Roof (ORANGE CIRCLE #1!)
  const lfRoof = buildSnowyGableRoof(6.8, 9.0, 3.2, mats, "x", true, true);
  lfRoof.position.y = 9.8;
  leftFactory.add(lfRoof);

  const lfChimney = makeTiledBox(1.3, 3.4, 1.3, mats.brick, 1.3);
  lfChimney.position.set(-1.4, 13.0, 2.2);
  const lfChimCap = makeTiledBox(1.52, 0.24, 1.52, mats.stoneMasonry, 1.2);
  lfChimCap.position.set(-1.4, 14.8, 2.2);
  leftFactory.add(lfChimney, lfChimCap);
  chimneyOrigins.push(new THREE.Vector3(-9.8, 15.0, 0.6));

  for (const wx of [-1.6, 1.15]) {
    const win = buildGlowingWindow(1.18, 1.42, mats, false);
    win.position.set(wx, 8.2, 4.44);
    leftFactory.add(win);
  }
  const lfRoundWin = buildCircularAtticWindow(0.62, mats);
  lfRoundWin.rotation.y = Math.PI / 2;
  lfRoundWin.position.set(3.42, 11.1, 0.0);
  leftFactory.add(lfRoundWin);

  const lfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.28), mats.door);
  lfDoor.position.set(3.42, 1.15, 1.9);
  const lfSideWin = buildGlowingWindow(1.05, 1.18, mats, false);
  lfSideWin.rotation.y = Math.PI / 2;
  lfSideWin.position.set(3.44, 1.8, -0.8);
  const lfDoorLantern = buildHangingLantern(mats);
  lfDoorLantern.position.set(3.75, 2.9, 2.8);
  leftFactory.add(lfDoor, lfSideWin, lfDoorLantern);
  leftFactory.add(buildFestiveGarland(3.48, 3.45, 4.1, 3.48, 3.45, -1.5, mats, 0.36, 2));

  // MASSIVE FRONT EXTERIOR ROARING SMELTING FURNACE + DOUBLE RIVETED COPPER PIPES!
  const furnaceBase = makeTiledBox(2.35, 2.85, 2.35, mats.stoneMasonry, 1.5);
  furnaceBase.position.set(0.15, 1.425, 5.55);
  const furnaceCap = makeTiledBox(2.58, 0.28, 2.58, mats.iron, 1.0);
  furnaceCap.position.set(0.15, 2.95, 5.55);
  const furnaceFireBox = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.38, 0.18), mats.furnaceFire);
  furnaceFireBox.position.set(0.15, 1.35, 6.70);
  leftFactory.add(furnaceBase, furnaceCap, furnaceFireBox);

  const furnaceLight = new THREE.PointLight(0xff842b, 7.2, 17.5, 1.3);
  furnaceLight.position.set(0.15, 1.9, 7.6);
  leftFactory.add(furnaceLight);

  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.42, 3.35, 14), mats.copper);
  pipeVert.position.set(0.15, 4.65, 5.55);
  for (const fy of [3.75, 4.8, 5.65]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.14, 14), mats.brass);
    fl.position.set(0.15, fy, 5.55);
    leftFactory.add(fl);
  }
  const pipeElbow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), mats.copper);
  pipeElbow.position.set(0.15, 6.32, 5.55);
  const pipeIntoWall = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.85, 14), mats.copper);
  pipeIntoWall.rotation.x = Math.PI / 2;
  pipeIntoWall.position.set(0.15, 6.32, 4.7);
  const pipeSecV = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 4.15, 12), mats.copper);
  pipeSecV.position.set(1.75, 3.55, 5.2);
  for (const fy of [2.4, 3.8, 4.9]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.13, 12), mats.brass);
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

  const lfFrontGear = buildSteampunkGear(1.22, 0.16, mats);
  lfFrontGear.position.set(2.05, 5.8, 4.54);
  leftFactory.add(lfFrontGear);
  spinningGears.push({ mesh: lfFrontGear, axis: "z", speed: 0.65 });

  const lfStreetGear = buildSteampunkGear(1.25, 0.16, mats);
  lfStreetGear.rotation.y = Math.PI / 2;
  lfStreetGear.position.set(3.44, 5.7, 2.6);
  leftFactory.add(lfStreetGear);
  spinningGears.push({ mesh: lfStreetGear, axis: "x", speed: -0.58 });

  for (const [bx, bz] of [[-1.3, 6.2], [-2.05, 6.5], [2.75, 5.0]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.88, 12), mats.darkTimber);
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

  const sbDeck = makeTiledBox(10.6, 0.38, 2.8, mats.darkTimber, 1.3);
  skybridge.add(sbDeck);

  // 29-segment Ultra-Fine Parabolic Voxel Arch underneath framing the receding canyon & Alpine peak!
  const archSegs = 29;
  for (let i = 0; i < archSegs; i++) {
    const u = (i / (archSegs - 1)) * 2 - 1;
    const ax = u * 4.98;
    const drop = u * u * 1.98;
    const archBlock = makeTiledBox(0.38, 0.24 + drop * 0.22, 2.62, mats.darkTimber, 1.0);
    archBlock.position.set(ax, -0.28 - drop * 0.55, 0);
    skybridge.add(archBlock);
  }

  for (let px = -4.5; px <= 4.55; px += 1.8) {
    for (const pz of [-1.22, 1.22]) {
      const col = makeTiledBox(0.20, 2.15, 0.20, mats.darkTimber, 0.9);
      col.position.set(px, 1.26, pz);
      skybridge.add(col);
    }
  }
  const sbSpindlePts = [];
  for (const pz of [-1.25, 1.25]) {
    const rail = makeTiledBox(10.4, 0.13, 0.11, mats.darkTimber, 1.2);
    rail.position.set(0, 0.72, pz);
    const topBeam = makeTiledBox(10.6, 0.20, 0.18, mats.darkTimber, 1.2);
    topBeam.position.set(0, 2.28, pz);
    skybridge.add(rail, topBeam);
    for (let sx = -4.8; sx <= 4.85; sx += 0.34) {
      sbSpindlePts.push([sx, 0.45, pz]);
    }
  }
  const sbSpindles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.50, 0.055), mats.darkTimber, sbSpindlePts.length);
  sbSpindlePts.forEach(([x, y, z], i) => {
    dTmp.position.set(x, y, z);
    dTmp.rotation.set(0, 0, 0);
    dTmp.scale.set(1, 1, 1);
    dTmp.updateMatrix();
    sbSpindles.setMatrixAt(i, dTmp.matrix);
  });
  skybridge.add(sbSpindles);

  // Patchy snow-on-shingle skybridge gallery roof!
  const sbRoof = buildSnowyGableRoof(10.8, 3.0, 0.96, mats, "x", false, true);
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
  // 5. GRANDER RIGHT TALL FACTORY HALL + PINK CIRCLE STEPS & COPPER MANIFOLD +
  //    FRONT-RIGHT GABLED WORKSHOP (RED DORMER + BLUE DOUBLE-LOOP + ORANGE PORCH!)
  // =========================================================================
  const rightFactory = new THREE.Group();
  rightFactory.position.set(8.4, 0, -1.6);

  const rfStone = makeTiledBox(6.8, 3.4, 9.0, mats.stoneMasonry, 2.2);
  rfStone.position.y = 1.7;
  const rfLogs = makeTiledBox(6.6, 6.8, 8.8, mats.cedarLog, 2.2);
  rfLogs.position.y = 6.8;
  rightFactory.add(rfStone, rfLogs);
  addLincolnLogCorners(rightFactory, 6.6, 3.4, 10.2, 8.8, mats);

  // Ultra-Fine Partially Snow-Covered Slate Shingle Roof (ORANGE CIRCLE #2!)
  const rfRoof = buildSnowyGableRoof(6.8, 9.0, 3.3, mats, "x", true, true);
  rfRoof.position.y = 10.2;
  rightFactory.add(rfRoof);

  const rfChim = makeTiledBox(1.3, 3.4, 1.3, mats.brick, 1.3);
  rfChim.position.set(0.3, 13.4, 1.7);
  const rfChimCap = makeTiledBox(1.52, 0.24, 1.52, mats.stoneMasonry, 1.2);
  rfChimCap.position.set(0.3, 15.2, 1.7);
  const rfStack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 12), mats.iron);
  rfStack1.position.set(2.15, 13.0, 1.2);
  const rfStack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 2.8, 12), mats.iron);
  rfStack2.position.set(2.75, 12.8, 1.45);
  rightFactory.add(rfChim, rfChimCap, rfStack1, rfStack2);
  chimneyOrigins.push(new THREE.Vector3(8.7, 15.4, 0.1));
  chimneyOrigins.push(new THREE.Vector3(10.55, 14.8, -0.4));

  const rfRoundWin = buildCircularAtticWindow(0.62, mats);
  rfRoundWin.rotation.y = -Math.PI / 2;
  rfRoundWin.position.set(-3.42, 11.4, 0.2);
  rightFactory.add(rfRoundWin);

  const rfGear1 = buildSteampunkGear(1.12, 0.15, mats);
  rfGear1.rotation.y = Math.PI / 2;
  rfGear1.position.set(-3.44, 5.6, 1.7);
  const rfGear2 = buildSteampunkGear(0.86, 0.15, mats);
  rfGear2.rotation.y = Math.PI / 2;
  rfGear2.position.set(-3.44, 5.6, -0.2);
  rightFactory.add(rfGear1, rfGear2);
  spinningGears.push({ mesh: rfGear1, axis: "x", speed: 0.62 });
  spinningGears.push({ mesh: rfGear2, axis: "x", speed: -0.84 });

  // PINK CIRCLE FIX: 3 Stepped Stone Entryway Stairs, Flanking Lanterns & Intricate Copper Boiler Manifold!
  const rfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.28), mats.door);
  rfDoor.position.set(-3.42, 1.45, 0.9);
  for (let s = 0; s < 3; s++) {
    const st = makeTiledBox(0.55 + s * 0.42, 0.16, 1.9 + s * 0.16, mats.stoneMasonry, 1.2);
    st.position.set(-3.65 - s * 0.22, 0.42 - s * 0.15, 0.9);
    rightFactory.add(st);
  }
  for (const lz of [-0.05, 1.85]) {
    const dl = buildHangingLantern(mats);
    dl.position.set(-3.72, 2.75, lz);
    rightFactory.add(dl);
  }
  // Intricate Copper Boiler Tank & Curved Pipe Manifold right at the stone junction (Pink Circle!)
  const boilerTank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.2, 14), mats.copper);
  boilerTank.position.set(-3.85, 1.15, 3.65);
  const boilerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.14, 14), mats.brass);
  boilerCap.position.set(-3.85, 2.28, 3.65);
  const boilerMidBand = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.12, 14), mats.brass);
  boilerMidBand.position.set(-3.85, 1.15, 3.65);
  const rfPipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 3.2, 12), mats.copper);
  rfPipe1.position.set(-3.68, 1.6, 2.95);
  const rfPipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 2.7, 12), mats.copper);
  rfPipe2.position.set(-3.75, 1.35, 4.35);
  const rfPipeCross = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 10), mats.copper);
  rfPipeCross.rotation.x = Math.PI / 2;
  rfPipeCross.position.set(-3.75, 2.35, 3.65);
  const valveWheel = buildSteampunkGear(0.26, 0.06, { brass: mats.bowRed, iron: mats.brass });
  valveWheel.rotation.y = Math.PI / 2;
  valveWheel.position.set(-4.34, 1.55, 3.65);
  rightFactory.add(rfDoor, boilerTank, boilerCap, boilerMidBand, rfPipe1, rfPipe2, rfPipeCross, valveWheel);
  rightFactory.add(buildFestiveGarland(-3.48, 3.4, 3.2, -3.48, 3.4, -1.6, mats, 0.34, 2));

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

  // Ultra-Fine Partially Snow-Covered Slate Shingle Roof!
  const frRoof = buildSnowyGableRoof(6.4, 7.4, 3.2, mats, "z", true, true);
  frRoof.position.y = 6.9;
  frontRightShop.add(frRoof);

  // RED CIRCLE FIX: Charming Pitched Snowy Roof Dormer with Glowing Multi-Pane Window on Street Slope!
  const roofDormer = buildRoofDormer(mats);
  roofDormer.position.set(-1.62, 7.38, -0.35);
  frontRightShop.add(roofDormer);

  // BLUE CIRCLE FIX: True Circular Wooden-Framed Glowing Quatrefoil Attic Window!
  const frAtticWin = buildCircularAtticWindow(0.68, mats);
  frAtticWin.position.set(0.0, 8.22, 3.66);
  frontRightShop.add(frAtticWin);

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

  // Spacious Timber Porch with PARTIALLY SNOW-COVERED SLATE SHINGLE ROOF (ORANGE CIRCLE #3!)
  const porchDeck = makeTiledBox(5.6, 0.52, 2.4, mats.stoneMasonry, 1.6);
  porchDeck.position.set(0, 0.26, 4.65);
  const porchStep1 = makeTiledBox(3.0, 0.38, 0.52, mats.stoneMasonry, 1.4);
  porchStep1.position.set(0, 0.19, 6.0);
  const porchStep2 = makeTiledBox(3.0, 0.24, 0.50, mats.stoneMasonry, 1.4);
  porchStep2.position.set(0, 0.12, 6.45);
  const porchStep3 = makeTiledBox(3.0, 0.12, 0.46, mats.stoneMasonry, 1.4);
  porchStep3.position.set(0, 0.06, 6.88);
  frontRightShop.add(porchDeck, porchStep1, porchStep2, porchStep3);

  // Crisp 14-step Weathered Slate-Shingle Porch Awning with Organic Windblown Snow Drifts (ORANGE CIRCLE #3!)
  const pSteps = 14;
  const pSpan = 2.75;
  const pWidth = 6.2;
  const pShingleInst = new THREE.InstancedMesh(new THREE.BoxGeometry(pWidth, 0.11, pSpan / pSteps + 0.03), mats.roofShingle, pSteps);
  const pSnowPts = [];
  const pColSegs = 16;
  const pColW = pWidth / pColSegs;
  for (let i = 0; i < pSteps; i++) {
    const t = i / (pSteps - 1); // 0 back (against wall) .. 1 front eave
    const py = 3.55 - t * 0.56;
    const pz = 3.52 + t * pSpan;
    dTmp.position.set(0, py, pz);
    dTmp.rotation.set(0, 0, 0);
    dTmp.scale.set(1, 1, 1);
    dTmp.updateMatrix();
    pShingleInst.setMatrixAt(i, dTmp.matrix);

    for (let j = 0; j < pColSegs; j++) {
      const u = (j + 0.5) / pColSegs - 0.5;
      const wv = Math.sin(u * 12.0 + t * 5.0) * 0.14 + Math.cos(u * 20.0 - t * 8.0) * 0.08;
      // Snow clinging to front eave, back wall junction & left edge, leaving weathered dark slate clearly exposed mid-awning!
      if (t > 0.72 - wv * 0.7 || t < 0.24 + wv * 0.6 || u < -0.28 + wv * 0.5 || wv > 0.15) {
        pSnowPts.push([u * pWidth, py + 0.11, pz]);
      }
    }
  }
  frontRightShop.add(pShingleInst);
  if (pSnowPts.length) {
    const pSnowInst = new THREE.InstancedMesh(new THREE.BoxGeometry(pColW + 0.03, 0.12, pSpan / pSteps + 0.04), mats.snow, pSnowPts.length);
    pSnowPts.forEach(([x, y, z], idx) => {
      dTmp.position.set(x, y, z);
      dTmp.rotation.set(0, 0, 0);
      dTmp.scale.set(1, 1, 1);
      dTmp.updateMatrix();
      pSnowInst.setMatrixAt(idx, dTmp.matrix);
    });
    frontRightShop.add(pSnowInst);
  }

  for (const px of [-2.55, -1.15, 1.15, 2.55]) {
    const pCol = makeTiledBox(0.22, 2.6, 0.22, mats.darkTimber, 0.9);
    pCol.position.set(px, 1.78, 5.65);
    frontRightShop.add(pCol);
  }
  for (const sx of [-1.85, 1.85]) {
    const pRail = makeTiledBox(1.42, 0.11, 0.09, mats.darkTimber, 1.0);
    pRail.position.set(sx, 1.32, 5.65);
    frontRightShop.add(pRail);
    for (let bx = sx - 0.5; bx <= sx + 0.55; bx += 0.24) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.80, 0.045), mats.darkTimber);
      bal.position.set(bx, 0.92, 5.65);
      frontRightShop.add(bal);
    }
  }
  const pSideRail = makeTiledBox(0.09, 0.11, 2.1, mats.darkTimber, 1.0);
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

  // BLUE CIRCLE FIX: Double-Loop (loops=2) Swooping Garlands with Prominent Central Crimson Bows & Golden Fairy Lights!
  frontRightShop.add(buildFestiveGarland(-3.0, 6.76, 3.66, 3.0, 6.76, 3.66, mats, 0.52, 2));
  frontRightShop.add(buildFestiveGarland(-3.16, 6.76, -3.4, -3.16, 6.76, 3.5, mats, 0.44, 2));
  frontRightShop.add(buildFestiveGarland(-3.16, 3.28, -3.1, -3.16, 3.28, 3.3, mats, 0.36, 2));
  frontRightShop.add(buildFestiveGarland(-2.6, 2.94, 5.82, 2.6, 2.94, 5.82, mats, 0.34, 2));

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
    const rf = buildSnowyGableRoof(w + 0.24, d + 0.24, 2.4 * scale, mats, "z", false, true);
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

    c.add(buildFestiveGarland(-side * (w * 0.52), 2.85 * scale, -2.3 * scale, -side * (w * 0.52), 2.85 * scale, 2.3 * scale, mats, 0.28, 2));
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

  const canyonLight = new THREE.PointLight(0xffbb56, 7.8, 40.0, 1.1);
  canyonLight.position.set(0, 4.4, -18.5);
  group.add(canyonLight);

  // =========================================================================
  // 7. ULTRA-FINE 0.030m HERO EXPLORER ELF + BUSTLING FINE-VOXEL GIFT CART TEAMS!
  // =========================================================================
  const heroElf = buildHeroExplorerElf(mats);
  heroElf.scale.setScalar(1.06);
  heroElf.position.set(-3.2, 0.88, 15.6);
  heroElf.rotation.y = Math.PI - 0.16;
  group.add(heroElf);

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

  const midCartGroup = new THREE.Group();
  midCartGroup.add(buildWoodenGiftCart(mats));
  const mElf = buildStreetElf(0xc2282d, 0x1b633c);
  mElf.position.set(0, 0, -1.15);
  midCartGroup.add(mElf);
  midCartGroup.position.set(2.4, 0.04, -5.0);
  group.add(midCartGroup);
  animatedElves.push({ mesh: midCartGroup, a: new THREE.Vector3(2.5, 0.04, -3.5), b: new THREE.Vector3(2.3, 0.04, -12.5), speed: 0.055, phase: 0.8 });

  for (const [ax, az, bx, bz, hat, coat, ph] of [
    [-6.6, 7.8, -5.8, 8.4, 0xc2282d, 0x1e6b40, 0.5],
    [4.9, 7.6, 4.7, 5.4, 0xc2282d, 0x1b633c, 1.1],
    [2.1, 4.2, 2.0, -2.8, 0x1b633c, 0x1e6b40, 2.0],
    [3.0, 9.2, 2.7, 6.2, 0xc2282d, 0x20683c, 2.7],
    [-1.4, -5.8, -1.0, -14.0, 0xc2282d, 0x1b633c, 3.2],
    [-10.2, 10.6, -9.2, 10.2, 0x1b633c, 0x1e6b40, 1.9],
  ]) {
    const e = buildStreetElf(hat, coat);
    e.position.set(ax, 0.04, az);
    group.add(e);
    animatedElves.push({ mesh: e, a: new THREE.Vector3(ax, 0.04, az), b: new THREE.Vector3(bx, 0.04, bz), speed: 0.10, phase: ph });
  }

  // =========================================================================
  // 8. ULTRA-FINE 0.27m MICRO-VOXEL BROAD PYRAMIDAL SNOW-AND-SLATE ALPINE PEAKS!
  //    (~5x denser tiny mountain cubes than Iteration #11, greedy-meshed!)
  // =========================================================================
  const buildHighResAlpinePeak = (rad, height, voxelSize, seedOff = 0) => {
    const pal = new VoxelPalette();
    const rock = pal.add("rock", 0x4f6d8c, { jitter: 0.025 });
    const rockDark = pal.add("rockDark", 0x334d69, { jitter: 0.028 });
    const snowShade = pal.add("snowShade", 0xbed5ec, { jitter: 0.018 });
    const snow = pal.add("snow", 0xf2f8ff, { jitter: 0.014 });

    const dim = rad * 2 + 2;
    const grid = new VoxelGrid(dim, height + 2, dim, voxelSize, pal);
    const c = rad + 1;
    for (let y = 0; y < height; y++) {
      const t = y / height;
      const r = rad * Math.pow(1 - t, 0.94);
      for (let z = Math.floor(c - rad * 0.18); z < dim; z++) {
        for (let x = 0; x < dim; x++) {
          const dx = x - c;
          const dz = z - c;
          const ang = Math.atan2(dz, dx);
          const spur = Math.cos(ang * 3 + seedOff) * 0.22 + Math.sin(ang * 5 - seedOff) * 0.10;
          const d = (Math.hypot(dx, dz) * 0.58 + (Math.abs(dx) + Math.abs(dz)) * 0.38) * (1 - spur);
          const crag = Math.sin(dx * 0.17 + seedOff) * 2.5 + Math.cos(dz * 0.17 - seedOff) * 2.2;
          if (d <= r + crag * (1 - t)) {
            const ridgeField = Math.sin(dx * 0.16 - y * 0.09 + seedOff) * 0.28 + Math.cos(dz * 0.14 + y * 0.07) * 0.18;
            const sunlit = dx < 3 ? 0.14 : -0.16;
            const snowScore = t * 0.85 + ridgeField + sunlit;
            if (snowScore > 0.62 || t > 0.86) grid.set(x, y, z, snow);
            else if (snowScore > 0.48) grid.set(x, y, z, snowShade);
            else grid.set(x, y, z, dx + dz * 0.35 > 2.5 ? rockDark : rock);
          }
        }
      }
    }
    const mesh = grid.buildMesh({ ao: true, roughness: 0.92, castShadow: false, receiveShadow: false });
    if (mesh.material) mesh.material.fog = false;
    return mesh;
  };

  // Build 3 ultra-fine 0.28m micro-voxel Alpine massifs (nearly 2x smaller cubes per axis!)
  const peakA = buildHighResAlpinePeak(54, 112, 0.28, 0.4); // Broad dramatic right peak (~31m)
  const peakB = buildHighResAlpinePeak(48, 102, 0.28, 1.9); // Iconic center peak framed above skybridge (~28.5m)
  const peakC = buildHighResAlpinePeak(58, 122, 0.28, 3.1); // Towering broad left Alpine massif (~34m)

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
