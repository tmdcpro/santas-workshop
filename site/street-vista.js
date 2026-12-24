/* Santa Claws — Pixel-Textured 3rd-Person Micro-Voxel North Pole Street Vista
   Faithful 1:1 3D recreation of the Steampunk North Pole Factory Avenue:
   - Stepped foreground snow-on-dirt ledge with Hero 3rd-Person Explorer Elf (backpack + glowing brass lantern)
   - Far-left cliffside Mine Tunnel with hanging lanterns, minecart, snowy pines & curving steel railway
   - Left Steampunk Boiler & Gear Factory Hall (roaring iron furnace, massive curved copper pipes, spinning brass gears, brick chimney, icicles)
   - Elevated Overhead Gift Conveyor Skybridge spanning the cobblestone canyon with arched timber truss & moving colorful presents
   - Right Grand Factory Hall (twin cogwheels, brick chimney + iron smokestacks) + Stepped-Forward Front-Right Gabled Workshop (quatrefoil window, holly fairy garlands, snow porch, crates & gifts)
   - Receding cobblestone village avenue with 6 warm-lit snowy cottages, bustling micro-voxel Elves pushing wooden gift carts, towering Alpine peaks, Full Moon & Aurora!
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { VoxelGrid, VoxelPalette, createVoxelModel } from "./voxel-engine.js";
import { createPixelVoxelMaterials } from "./voxel-textures.js";

/**
 * Helper to create a crisp box mesh with properly scaled pixel-art UV tiling (zero stretched pixels!).
 */
function makeTiledBox(w, h, d, mat, tileSize = 1.6, castShadow = true, receiveShadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // Face order in Three.js BoxGeometry: +X (d,h), -X (d,h), +Y (w,d), -Y (w,d), +Z (w,h), -Z (w,h)
  const faceDims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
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
 * Builds a draped festive evergreen holly garland studded with crimson bows & tiny glowing fairy bulbs!
 */
function buildFestiveGarland(x0, y0, z0, x1, y1, z1, mats, sag = 0.22) {
  const g = new THREE.Group();
  const dist = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const segs = Math.max(6, Math.round(dist * 4.5));
  const pineGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const bulbGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const bowGeo = new THREE.BoxGeometry(0.24, 0.18, 0.14);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const drop = Math.sin(t * Math.PI) * sag;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t - drop;
    const pz = z0 + (z1 - z0) * t;

    const leaf = new THREE.Mesh(pineGeo, mats.garlandGreen);
    leaf.position.set(px, py, pz);
    g.add(leaf);

    if (i % 2 === 1) {
      const bMat = i % 6 === 1 ? mats.fairyGold : i % 6 === 3 ? mats.fairyRed : mats.fairyGold;
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(px, py - 0.1, pz + 0.06);
      g.add(bulb);
    }
    if (i === Math.floor(segs / 2) || (segs > 12 && (i === Math.floor(segs / 4) || i === Math.floor((3 * segs) / 4)))) {
      const bow = new THREE.Mesh(bowGeo, mats.bowRed);
      bow.position.set(px, py + 0.03, pz + 0.08);
      g.add(bow);
    }
  }
  return g;
}

/**
 * Builds crisp hanging translucent voxel icicles along a snowy roof eave!
 */
function buildIcicleRow(x0, y, z0, x1, z1, mats, count = 8) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.35) / count;
    const px = x0 + (x1 - x0) * t;
    const pz = z0 + (z1 - z0) * t;
    const h = 0.22 + ((i * 37) % 5) * 0.11;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.11, h * 0.55, 0.11), mats.icicle);
    top.position.set(px, y - h * 0.28, pz);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.065, h * 0.45, 0.065), mats.icicle);
    tip.position.set(px, y - h * 0.78, pz);
    g.add(top, tip);
  }
  return g;
}

/**
 * Builds an intricately toothed spinning Steampunk Brass Cogwheel (voxel-stepped rim, spokes, teeth, hub!).
 */
function buildSteampunkGear(radius = 0.95, thickness = 0.18, mats) {
  const g = new THREE.Group();
  const teeth = Math.max(10, Math.round(radius * 12));
  // Outer segmented voxel rim
  const rimSegs = 24;
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.3, radius * 0.2, thickness), mats.brass);
    seg.position.set(Math.cos(a) * radius * 0.85, Math.sin(a) * radius * 0.85, 0);
    seg.rotation.z = a + Math.PI / 2;
    g.add(seg);
  }
  // Gear teeth
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.17, radius * 0.22, thickness * 0.92), mats.brass);
    tooth.position.set(Math.cos(a) * (radius * 1.02), Math.sin(a) * (radius * 1.02), 0);
    tooth.rotation.z = a + Math.PI / 2;
    g.add(tooth);
  }
  // 6 spokes + iron center axle hub
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.65, radius * 0.14, thickness * 0.75), mats.brass);
    spoke.rotation.z = (i * Math.PI) / 3;
    g.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.38, radius * 0.38, thickness * 1.35), mats.iron);
  g.add(hub);
  return g;
}

/**
 * Builds a warm glowing hanging Brass Street/Porch Lantern!
 */
function buildHangingLantern(mats) {
  const g = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), mats.iron);
  chain.position.y = -0.13;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.28), mats.iron);
  cap.position.y = -0.28;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), mats.lanternGlass);
  glass.position.y = -0.45;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.24), mats.iron);
  base.position.y = -0.60;
  g.add(chain, cap, glass, base);
  return g;
}

/**
 * Builds a brightly wrapped Christmas Present Box with crossing ribbon & bow!
 */
function buildGiftBox(w, h, d, bodyHex, ribbonHex) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.75 });
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbonHex, roughness: 0.45, metalness: 0.15 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  box.position.y = h / 2;
  box.castShadow = true;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.025, d * 0.22), ribMat);
  r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, h + 0.025, d + 0.03), ribMat);
  r2.position.y = h / 2;
  const bow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h * 0.22, d * 0.36), ribMat);
  bow.position.y = h + h * 0.1;
  g.add(box, r1, r2, bow);
  return g;
}

/**
 * Builds a detailed Micro-Voxel Wooden-Wheeled Gift Cart piled high with colorful presents!
 */
function buildWoodenGiftCart(mats) {
  const g = new THREE.Group();
  // Wooden wagon box with corner posts
  const bed = makeTiledBox(0.92, 0.44, 1.38, mats.crate, 0.75);
  bed.position.y = 0.56;
  g.add(bed);
  // Push handles sticking out front (+Z) & rear (-Z)
  for (const sx of [-0.36, 0.36]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.56), mats.darkTimber);
    handle.position.set(sx, 0.68, 0.92);
    g.add(handle);
    const rearH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.46), mats.darkTimber);
    rearH.position.set(sx, 0.68, -0.88);
    g.add(rearH);
  }
  // 2 Large Spoked Wooden Wheels (left & right!)
  for (const sx of [-0.52, 0.52]) {
    const wheel = buildSteampunkGear(0.36, 0.09, { brass: mats.darkTimber, iron: mats.iron });
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(sx, 0.36, 0);
    g.add(wheel);
  }
  // Piled colorful wrapped gifts bursting out the top!
  const gifts = [
    [-0.18, 0.78, -0.25, 0.42, 0.42, 0.42, 0xc8242b, 0xf2c94c],
    [0.2, 0.78, 0.18, 0.4, 0.38, 0.42, 0x2262c8, 0xf2c94c],
    [-0.16, 0.78, 0.24, 0.36, 0.34, 0.36, 0x1e7a48, 0xc8242b],
    [0.14, 0.78, -0.28, 0.36, 0.46, 0.36, 0x9b30c8, 0xf2c94c],
    [0.0, 1.16, -0.02, 0.34, 0.32, 0.34, 0xe8b238, 0xc8242b],
  ];
  for (const [gx, gy, gz, gw, gh, gd, c1, c2] of gifts) {
    const p = buildGiftBox(gw, gh, gd, c1, c2);
    p.position.set(gx, gy, gz);
    g.add(p);
  }
  return g;
}

/**
 * Builds the Ultra-Fine Foreground 3rd-Person Hero Explorer Elf (standing on the snow ledge
 * seen from behind-3/4, with detailed voxel backpack, red/green knit hat & glowing brass lantern!).
 */
export function buildHeroExplorerElf(mats) {
  const root = new THREE.Group();
  const vs = 0.062; // Crisp ultra-fine foreground micro-voxels!

  // Articulated legs
  const leftLeg = createVoxelModel(5, 11, 5, vs, (g, p) => {
    const boot = p.add("boot", 0x5c361c, { jitter: 0.03 });
    const sole = p.add("sole", 0x382010);
    const pant = p.add("pant", 0x3b4838);
    const trim = p.add("trim", 0xc8242b);
    g.fillBox(0, 0, 0, 4, 1, 4, sole);
    g.fillBox(0, 2, 0, 4, 4, 4, boot);
    g.fillBox(1, 5, 1, 3, 9, 3, pant);
    g.fillBox(0, 9, 0, 4, 10, 4, trim);
  });
  leftLeg.position.set(-0.18, 0, 0);

  const rightLeg = leftLeg.clone();
  rightLeg.position.set(0.18, 0, 0);

  // Torso + Detailed Explorer Leather Backpack with Straps, Flap & Brass Buckles!
  const torso = createVoxelModel(14, 15, 13, vs, (g, p) => {
    const coat = p.add("coat", 0x1b5e39, { jitter: 0.04 });
    const coatDark = p.add("coatDark", 0x124227);
    const trimRed = p.add("red", 0xb82428);
    const gold = p.add("gold", 0xe8bc4e);
    const belt = p.add("belt", 0x452815);
    const leather = p.add("leather", 0x7c4e2d, { jitter: 0.04 });
    const leatherDark = p.add("leatherDark", 0x4f301a);
    const bedroll = p.add("bedroll", 0x9c6e44, { jitter: 0.03 });

    // Tunic body (z=6..11)
    g.fillBox(3, 1, 6, 10, 12, 11, (x, y) => (y <= 2 ? trimRed : y === 3 ? gold : y === 6 ? belt : coat));
    g.fillBox(6, 5, 11, 7, 7, 11, gold); // Front belt buckle
    // Collar
    g.fillBox(3, 12, 6, 10, 13, 11, trimRed);
    g.fillBox(4, 14, 7, 9, 14, 10, coatDark);

    // Rich 3D Explorer Leather Backpack strapped to his back (z=0..5 — facing the camera!)
    g.fillBox(2, 3, 1, 11, 12, 5, (x, y, z) => {
      if (z === 1 && (y === 8 || y === 4)) return leatherDark; // Flap seam
      if (x === 2 || x === 11) return leatherDark;
      return leather;
    });
    // Brass backpack buckles & twin pocket clasps
    g.fillBox(4, 7, 0, 4, 8, 1, gold);
    g.fillBox(9, 7, 0, 9, 8, 1, gold);
    g.fillBox(3, 4, 0, 5, 6, 0, leatherDark);
    g.fillBox(8, 4, 0, 10, 6, 0, leatherDark);
    // Rolled canvas bedroll strapped across top of backpack
    g.fillBox(3, 12, 1, 10, 14, 4, (x) => (x === 4 || x === 9 ? belt : bedroll));
    // Leather shoulder straps wrapping over shoulders
    g.fillBox(3, 8, 5, 4, 13, 11, leatherDark);
    g.fillBox(9, 8, 5, 10, 13, 11, leatherDark);
  });
  torso.position.set(0, 0.62, 0);

  // Expressive Head + Tousled Brown Voxel Hair + Chunky Red-and-Green Knit Santa Hat!
  const head = createVoxelModel(14, 16, 14, vs, (g, p) => {
    const skin = p.add("skin", 0xf2c8a5, { jitter: 0.02 });
    const hair = p.add("hair", 0x5c361c, { jitter: 0.04 });
    const eye = p.add("eye", 0x1e1a18);
    const white = p.add("white", 0xf0f4f8);
    const red = p.add("red", 0xb82428, { jitter: 0.03 });
    const green = p.add("green", 0x1b633c, { jitter: 0.03 });

    // Face & head
    g.fillBox(3, 0, 3, 10, 6, 10, skin);
    // Tousled brown voxel hair wrapping back & sides of head
    g.fillBox(2, 1, 2, 11, 7, 8, hair);
    g.fillBox(3, 0, 2, 10, 1, 3, hair);
    // Cute eyes on front (+Z)
    g.set(5, 3, 10, eye);
    g.set(8, 3, 10, eye);
    // Pointed Elf ears!
    g.fillBox(1, 3, 6, 2, 4, 7, skin);
    g.fillBox(11, 3, 6, 12, 4, 7, skin);
    // Chunky Striped Knit Santa/Elf Hat with fluffy white fur brim!
    g.fillBox(2, 7, 2, 11, 8, 11, white);
    g.fillBox(3, 9, 3, 10, 10, 10, green);
    g.fillBox(4, 11, 3, 9, 12, 9, red);
    g.fillBox(5, 13, 2, 8, 14, 7, red);
    // Drooping knit tail & white pom-pom at back-left
    g.fillBox(4, 13, 1, 6, 15, 3, white);
  });
  head.position.set(0, 1.46, 0.08);

  // Note: Elf faces local +Z (so when seen from behind down the street at rotation.y ~= PI,
  // local -X is SCREEN-RIGHT and local +X is SCREEN-LEFT!).
  const freeArm = createVoxelModel(4, 11, 4, vs, (g, p) => {
    const coat = p.add("coat", 0x1b5e39);
    const cuff = p.add("cuff", 0xb82428);
    const skin = p.add("skin", 0xf2c8a5);
    g.fillBox(0, 3, 0, 3, 10, 3, coat);
    g.fillBox(0, 2, 0, 3, 2, 3, cuff);
    g.fillBox(1, 0, 1, 2, 1, 2, skin);
  });
  freeArm.position.set(0.42, 0.88, 0.05);

  // Extended right arm (local -X -> SCREEN-RIGHT!) holding the glowing Brass Lantern!
  const lanternArm = freeArm.clone();
  lanternArm.position.set(-0.44, 0.9, 0.04);
  lanternArm.rotation.x = -0.34;
  lanternArm.rotation.z = -0.34;

  // Detailed Glowing Brass Hand-Lantern hanging from his screen-right hand (exact focal light of image.png!)
  const handLantern = new THREE.Group();
  const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.05), mats.iron);
  lHandle.position.y = 0.07;
  const lTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.32), mats.brass);
  const lCore = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), mats.lanternGlass);
  lCore.position.y = -0.22;
  const lBot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.32), mats.brass);
  lBot.position.y = -0.44;
  for (const [cx, cz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), mats.iron);
    bar.position.set(cx, -0.22, cz);
    handLantern.add(bar);
  }
  // Soft warm additive glow halo around the brass lantern flame
  const glowCvs = document.createElement("canvas");
  glowCvs.width = 64;
  glowCvs.height = 64;
  const gCtx = glowCvs.getContext("2d");
  const gg = gCtx.createRadialGradient(32, 32, 3, 32, 32, 31);
  gg.addColorStop(0.0, "rgba(255, 240, 175, 0.95)");
  gg.addColorStop(0.38, "rgba(255, 188, 72, 0.48)");
  gg.addColorStop(1.0, "rgba(255, 160, 40, 0)");
  gCtx.fillStyle = gg;
  gCtx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCvs);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glowSprite.scale.set(1.25, 1.25, 1);
  glowSprite.position.y = -0.22;
  handLantern.add(lHandle, lTop, lCore, lBot, glowSprite);
  handLantern.position.set(-0.08, -0.02, 0.08);
  lanternArm.add(handLantern);

  const lanternLight = new THREE.PointLight(0xffb84d, 5.4, 11.5, 1.4);
  lanternLight.position.set(-0.62, 0.84, 0.18);
  root.add(lanternLight);

  root.add(leftLeg, rightLeg, torso, head, freeArm, lanternArm);
  root.userData.rig = { leftLeg, rightLeg, leftArm: freeArm, rightArm: lanternArm, head, lanternLight };
  return root;
}

/**
 * Builds a charming chunky street worker Elf (matching the bustling cart-pushing Elves in image.png!).
 */
function buildStreetElf(hatHex = 0xc2282d, coatHex = 0x1e6b40) {
  const root = new THREE.Group();
  const vs = 0.055;
  const body = createVoxelModel(10, 22, 10, vs, (g, p) => {
    const boot = p.add("boot", 0x4f2e17);
    const coat = p.add("coat", coatHex, { jitter: 0.04 });
    const hat = p.add("hat", hatHex, { jitter: 0.03 });
    const white = p.add("white", 0xf2f6fa);
    const skin = p.add("skin", 0xf3c8a4);
    const hair = p.add("hair", 0x623b1e);
    const eye = p.add("eye", 0x1d1917);
    const gold = p.add("gold", 0xe8bc4e);

    // Boots & legs
    g.fillBox(2, 0, 3, 4, 3, 6, boot);
    g.fillBox(5, 0, 3, 7, 3, 6, boot);
    // Green/Red tunic & belt
    g.fillBox(2, 4, 3, 7, 10, 6, (x, y) => (y === 6 ? boot : y === 4 ? white : coat));
    g.set(4, 6, 7, gold);
    // Arms reaching slightly forward
    g.fillBox(0, 6, 4, 1, 9, 7, coat);
    g.fillBox(8, 6, 4, 9, 9, 7, coat);
    // Big charming voxel head
    g.fillBox(2, 11, 2, 7, 15, 7, skin);
    g.fillBox(2, 12, 2, 7, 15, 3, hair);
    g.set(3, 13, 7, eye);
    g.set(6, 13, 7, eye);
    // Pointed festive Elf Hat
    g.fillBox(1, 16, 1, 8, 17, 8, white);
    g.fillBox(2, 18, 2, 7, 19, 7, hat);
    g.fillBox(3, 20, 2, 6, 21, 5, hat);
    g.set(4, 21, 1, white);
  });
  root.add(body);
  return root;
}

/**
 * Builds a lush tiered snowy voxel Pine Tree (for the left snowy cliff ridge in image.png!).
 */
function buildSnowyPineTree(mats, heightScale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.8, 0.55), mats.darkTimber);
  trunk.position.y = 0.9;
  g.add(trunk);

  const tiers = [
    { y: 1.5, w: 3.1, h: 0.9 },
    { y: 2.35, w: 2.6, h: 0.85 },
    { y: 3.15, w: 2.1, h: 0.85 },
    { y: 3.9, w: 1.6, h: 0.8 },
    { y: 4.6, w: 1.05, h: 0.75 },
    { y: 5.2, w: 0.55, h: 0.6 },
  ];
  for (const t of tiers) {
    const foliage = makeTiledBox(t.w, t.h, t.w, mats.pine, 1.2);
    foliage.position.y = t.y;
    const snowCap = makeTiledBox(t.w * 0.96, 0.24, t.w * 0.96, mats.snow, 1.6);
    snowCap.position.y = t.y + t.h / 2 + 0.08;
    g.add(foliage, snowCap);
  }
  g.scale.setScalar(heightScale);
  return g;
}

/**
 * Builds a pitched snowy Alpine gable roof with stepped micro-voxel overhang & hanging icicles!
 */
function buildSnowyGableRoof(width, depth, ridgeHeight, mats, axis = "z", addIcicles = true) {
  const g = new THREE.Group();
  const steps = Math.max(8, Math.round((axis === "z" ? width : depth) * 2.1));
  const span = axis === "z" ? width + 0.8 : depth + 0.8;
  const run = axis === "z" ? depth + 0.8 : width + 0.8;

  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps - 0.5; // -0.5 .. +0.5
    const distFromCenter = Math.abs(u) * 2; // 0 at ridge .. 1 at eaves
    const y = (1 - distFromCenter) * ridgeHeight;
    const stepW = span / steps + 0.06;

    const timberUnder =
      axis === "z"
        ? makeTiledBox(stepW, 0.26, run, mats.darkTimber, 1.5)
        : makeTiledBox(run, 0.26, stepW, mats.darkTimber, 1.5);
    const snowTop =
      axis === "z"
        ? makeTiledBox(stepW, 0.28, run + 0.08, mats.snow, 1.8)
        : makeTiledBox(run + 0.08, 0.28, stepW, mats.snow, 1.8);

    if (axis === "z") {
      timberUnder.position.set(u * span, y, 0);
      snowTop.position.set(u * span, y + 0.24, 0);
    } else {
      timberUnder.position.set(0, y, u * span);
      snowTop.position.set(0, y + 0.24, u * span);
    }
    g.add(timberUnder, snowTop);
  }

  // Triangular gable end-walls filled with cedar logs!
  const gableRows = Math.max(4, Math.round(ridgeHeight * 2.5));
  for (let r = 0; r < gableRows; r++) {
    const frac = (r + 0.5) / gableRows;
    const rowY = frac * ridgeHeight;
    const rowSpan = Math.max(0.4, (1 - frac) * (axis === "z" ? width : depth));
    const rowH = ridgeHeight / gableRows + 0.04;
    if (axis === "z") {
      const fWall = makeTiledBox(rowSpan, rowH, 0.35, mats.cedarLog, 1.6);
      fWall.position.set(0, rowY, depth / 2 - 0.16);
      const bWall = makeTiledBox(rowSpan, rowH, 0.35, mats.cedarLog, 1.6);
      bWall.position.set(0, rowY, -depth / 2 + 0.16);
      g.add(fWall, bWall);
    } else {
      const lWall = makeTiledBox(0.35, rowH, rowSpan, mats.cedarLog, 1.6);
      lWall.position.set(-width / 2 + 0.16, rowY, 0);
      const rWall = makeTiledBox(0.35, rowH, rowSpan, mats.cedarLog, 1.6);
      rWall.position.set(width / 2 - 0.16, rowY, 0);
      g.add(lWall, rWall);
    }
  }

  if (addIcicles) {
    if (axis === "z") {
      g.add(buildIcicleRow(-width / 2 - 0.35, 0.0, -depth / 2, -width / 2 - 0.35, depth / 2, mats, 9));
      g.add(buildIcicleRow(width / 2 + 0.35, 0.0, -depth / 2, width / 2 + 0.35, depth / 2, mats, 9));
    } else {
      g.add(buildIcicleRow(-width / 2, 0.0, depth / 2 + 0.35, width / 2, depth / 2 + 0.35, mats, 9));
      g.add(buildIcicleRow(-width / 2, 0.0, -depth / 2 - 0.35, width / 2, -depth / 2 - 0.35, mats, 9));
    }
  }

  return g;
}

/**
 * Adds protruding interlocking Lincoln-log end-grain corners down all 4 vertical corners of a log building!
 */
function addLincolnLogCorners(parent, w, y0, y1, d, mats) {
  const step = 0.42;
  for (let y = y0 + 0.2; y < y1; y += step) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stubX = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), mats.logEnd);
        stubX.position.set(sx * (w / 2 + 0.12), y, sz * (d / 2 - 0.22));
        const stubZ = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), mats.logEnd);
        stubZ.position.set(sx * (w / 2 - 0.22), y + step * 0.5, sz * (d / 2 + 0.12));
        parent.add(stubX, stubZ);
      }
    }
  }
}

/**
 * Adds a glowing multi-pane window with recessed timber sill & dark green wooden shutters!
 */
function buildGlowingWindow(w, h, mats, shutters = true) {
  const g = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mats.warmWindow);
  g.add(pane);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, 0.24), mats.darkTimber);
  sill.position.set(0, -h / 2 - 0.06, 0.06);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.12, 0.2), mats.darkTimber);
  lintel.position.set(0, h / 2 + 0.05, 0.05);
  g.add(sill, lintel);
  if (shutters) {
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.08), mats.darkTimber);
      sh.position.set(s * (w / 2 + 0.14), 0, 0.04);
      g.add(sh);
    }
  }
  return g;
}

/**
 * Builds the COMPLETE 1:1 Pixel-Textured Micro-Voxel Steampunk North Pole Street Canyon World!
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
  // 1. COBBLESTONE STREET AVENUE, SNOWBANKS & STEPPED FOREGROUND DIRT-SNOW LEDGE
  // =========================================================================
  const snowValley = makeTiledBox(88, 0.6, 98, mats.snow, 3.2, false, true);
  snowValley.position.set(0, -0.3, -10);
  group.add(snowValley);

  // Crisp Snow-Cracked Cobblestone Avenue down the entire center canyon!
  const cobbleStreet = makeTiledBox(9.0, 0.08, 72, mats.cobbleSnow, 2.1, false, true);
  cobbleStreet.position.set(0.5, 0.01, -10);
  group.add(cobbleStreet);

  // Foreground cobblestone flare widening across bottom-right (exact image.png foreground!)
  const cobbleFlare = makeTiledBox(14.5, 0.08, 16, mats.cobbleSnow, 2.1, false, true);
  cobbleFlare.position.set(3.4, 0.012, 14.5);
  group.add(cobbleFlare);

  // Stepped Foreground Snow-on-Dirt Ledge (bottom-left platform where our Hero Explorer Elf stands!)
  const makeDirtSnowBlock = (w, h, d, tile = 1.6) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    const faceDims = [
      [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
    ];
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

  const heroLedge = makeDirtSnowBlock(8.8, 0.85, 7.6, 1.8);
  heroLedge.position.set(-5.0, 0.425, 15.6);
  group.add(heroLedge);

  // Iconic extreme-bottom-left stepped snow-and-dirt corner block (exact bottom-left foreground of image.png!)
  const cornerLedge = makeDirtSnowBlock(3.6, 1.56, 3.8, 1.4);
  cornerLedge.position.set(-7.6, 0.78, 16.0);
  group.add(cornerLedge);

  // Two crisp snow steps right in front of the Hero Elf's boots stepping down to cobblestones
  const snowStep1 = makeTiledBox(4.2, 0.44, 3.6, mats.snow, 2.0, false, true);
  snowStep1.position.set(-1.35, 0.22, 16.5);
  const snowStep2 = makeTiledBox(2.2, 0.22, 3.4, mats.snow, 2.0, false, true);
  snowStep2.position.set(0.35, 0.11, 16.6);
  group.add(snowStep1, snowStep2);

  // =========================================================================
  // 2. FAR-LEFT CRAGGY CLIFFSIDE MINE TUNNEL, 5 SNOWY PINES & CURVING STEEL RAILWAY
  // =========================================================================
  const mineGroup = new THREE.Group();
  // Craggy stepped rocky cliff mass positioned BEHIND the Mine Tunnel portal (z=2..9.0) so portal opens cleanly forward!
  const cliffLower = makeTiledBox(8.8, 3.0, 6.2, mats.cliffRock, 1.7);
  cliffLower.position.set(-11.8, 1.5, 5.9);
  const cliffOutcropLeft = makeTiledBox(2.4, 2.5, 2.4, mats.cliffRock, 1.4);
  cliffOutcropLeft.position.set(-13.2, 1.25, 9.6);
  const cliffOutcropRight = makeTiledBox(1.8, 2.3, 1.8, mats.cliffRock, 1.4);
  cliffOutcropRight.position.set(-7.5, 1.15, 8.2);
  const cliffSnowTop = makeTiledBox(9.4, 0.48, 6.6, mats.snow, 2.2);
  cliffSnowTop.position.set(-11.8, 3.22, 5.9);
  const cliffSnowLeft = makeTiledBox(2.6, 0.34, 2.6, mats.snow, 1.8);
  cliffSnowLeft.position.set(-13.2, 2.65, 9.6);
  const cliffSnowRight = makeTiledBox(2.0, 0.32, 2.0, mats.snow, 1.8);
  cliffSnowRight.position.set(-7.5, 2.45, 8.2);
  const cliffHill = makeTiledBox(12.2, 1.9, 10.6, mats.snow, 2.8);
  cliffHill.position.set(-15.2, 4.1, 2.2);
  mineGroup.add(cliffLower, cliffOutcropLeft, cliffOutcropRight, cliffSnowTop, cliffSnowLeft, cliffSnowRight, cliffHill);

  // Deep dark Mine Tunnel Portal opening cleanly IN FRONT of the cliff wall (z=9.0..10.3)!
  const tunnelRecess = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 2.25, 1.6),
    new THREE.MeshBasicMaterial({ color: 0x140e09 })
  );
  tunnelRecess.position.set(-9.9, 1.15, 9.15);
  tunnelRecess.rotation.y = 0.14;
  mineGroup.add(tunnelRecess);

  // Heavy Weathered Timber A-Frame Mine Portal (angled side posts + lintel beam + top snow cap)
  for (const [dx, tilt] of [[-1.48, -0.09], [1.48, 0.09]]) {
    const post = makeTiledBox(0.36, 2.55, 0.42, mats.darkTimber, 1.2);
    post.position.set(-9.9 + dx, 1.25, 10.05);
    post.rotation.z = tilt;
    mineGroup.add(post);
  }
  const lintelBeam = makeTiledBox(3.7, 0.38, 0.52, mats.darkTimber, 1.2);
  lintelBeam.position.set(-9.9, 2.52, 10.05);
  const lintelSnow = makeTiledBox(3.75, 0.2, 0.56, mats.snow, 1.6);
  lintelSnow.position.set(-9.9, 2.78, 10.05);
  mineGroup.add(lintelBeam, lintelSnow);

  // Two Warm Glowing Hanging Brass Lanterns flanking the Mine Portal (100% unobstructed!)
  for (const lx of [-11.0, -8.8]) {
    const l = buildHangingLantern(mats);
    l.position.set(lx, 2.38, 10.32);
    mineGroup.add(l);
  }
  const mineLight = new THREE.PointLight(0xffad42, 4.8, 12.0, 1.4);
  mineLight.position.set(-9.9, 1.85, 10.65);
  mineGroup.add(mineLight);

  // Wooden Minecart loaded with ore/crates rolling right out of the Mine Tunnel mouth!
  const minecart = new THREE.Group();
  const cartBody = makeTiledBox(1.22, 0.62, 1.4, mats.crate, 0.9);
  cartBody.position.y = 0.52;
  const cartOre = makeTiledBox(0.92, 0.36, 1.0, mats.copper, 0.8);
  cartOre.position.y = 0.92;
  minecart.add(cartBody, cartOre);
  for (const [wx, wz] of [[-0.56, -0.45], [0.56, -0.45], [-0.56, 0.45], [0.56, 0.45]]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.34), mats.iron);
    w.position.set(wx, 0.17, wz);
    minecart.add(w);
  }
  minecart.position.set(-9.8, 0.08, 10.1);
  minecart.rotation.y = 0.18;
  mineGroup.add(minecart);

  // Wooden barrels flanking the right side of the mine portal (between Mine & Furnace!)
  for (const [bx, bz] of [[-7.95, 10.2], [-7.25, 10.45]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.82, 8), mats.darkTimber);
    b.position.set(bx, 0.41, bz);
    mineGroup.add(b);
  }

  // 5 Crisp Tiered Snowy Voxel Pine Trees cascading up the left snowy ridge (proportioned so Left Peak towers above!)
  for (const [px, py, pz, sc] of [
    [-13.8, 3.38, 7.6, 0.86],
    [-11.5, 3.38, 4.8, 0.78],
    [-14.2, 4.95, 2.2, 0.84],
    [-9.8, 3.38, 2.6, 0.72],
    [-16.0, 4.95, -2.5, 0.94],
  ]) {
    const pine = buildSnowyPineTree(mats, sc);
    pine.position.set(px, py, pz);
    mineGroup.add(pine);
  }

  group.add(mineGroup);
  colliders.push({ minX: -16.5, maxX: -7.2, minZ: 3.5, maxZ: 10.8 });

  // Curving Steel-and-Timber Minecart Track emerging from Mine Tunnel -> curving 90° straight down the avenue!
  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.8, 0.08, 9.8),
    new THREE.Vector3(-5.8, 0.08, 9.7),
    new THREE.Vector3(-1.4, 0.08, 9.2),
    new THREE.Vector3(0.45, 0.08, 7.0),
    new THREE.Vector3(0.65, 0.08, 1.5),
    new THREE.Vector3(0.65, 0.08, -12.0),
    new THREE.Vector3(0.65, 0.08, -28.0),
    new THREE.Vector3(0.45, 0.08, -42.0),
  ]);
  const tieCount = 140;
  const tieGeo = new THREE.BoxGeometry(1.18, 0.08, 0.18);
  const railSegGeo = new THREE.BoxGeometry(0.08, 0.11, 0.55);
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

    rDummy.position.copy(pt).addScaledVector(right, 0.38).setY(0.14);
    rDummy.updateMatrix();
    railLInst.setMatrixAt(i, rDummy.matrix);

    rDummy.position.copy(pt).addScaledVector(right, -0.38).setY(0.14);
    rDummy.updateMatrix();
    railRInst.setMatrixAt(i, rDummy.matrix);
  }
  group.add(tieInst, railLInst, railRInst);

  // =========================================================================
  // 3. LEFT HERO STEAMPUNK BOILER & GEAR FACTORY HALL (x = -6.8, z = -1.2)
  // =========================================================================
  const leftFactory = new THREE.Group();
  leftFactory.position.set(-6.8, 0, -1.2);

  // Stone masonry base (y=0..2.8) + Interlocking cedar-log upper factory (y=2.8..8.2)
  const lfStone = makeTiledBox(5.8, 2.8, 7.6, mats.stoneMasonry, 1.8);
  lfStone.position.y = 1.4;
  const lfLogs = makeTiledBox(5.6, 5.4, 7.4, mats.cedarLog, 1.8);
  lfLogs.position.y = 5.5;
  leftFactory.add(lfStone, lfLogs);
  addLincolnLogCorners(leftFactory, 5.6, 2.8, 8.2, 7.4, mats);

  // Snow-draped pitched gable roof + icicles + tall red brick chimney!
  const lfRoof = buildSnowyGableRoof(5.8, 7.6, 2.7, mats, "x", true);
  lfRoof.position.y = 8.2;
  leftFactory.add(lfRoof);

  const lfChimney = makeTiledBox(1.15, 3.0, 1.15, mats.brick, 1.0);
  lfChimney.position.set(-1.2, 10.9, 1.8);
  const lfChimCap = makeTiledBox(1.36, 0.24, 1.36, mats.stoneMasonry, 1.0);
  lfChimCap.position.set(-1.2, 12.45, 1.8);
  leftFactory.add(lfChimney, lfChimCap);
  chimneyOrigins.push(new THREE.Vector3(-8.0, 12.7, 0.6));

  // Glowing Front Upper Multi-Pane Windows + Gable Round Window!
  for (const wx of [-1.35, 0.95]) {
    const win = buildGlowingWindow(1.05, 1.25, mats, false);
    win.position.set(wx, 6.8, 3.74);
    leftFactory.add(win);
  }
  const lfRoundWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 1.05), mats.roundWindow);
  lfRoundWin.position.set(2.85, 9.3, 0.0);
  leftFactory.add(lfRoundWin);

  // Street-facing doorway, warm lantern, glowing side window & festive holly garland!
  const lfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 1.15), mats.door);
  lfDoor.position.set(2.92, 1.05, 1.5);
  const lfSideWin = buildGlowingWindow(0.95, 1.05, mats, false);
  lfSideWin.rotation.y = Math.PI / 2;
  lfSideWin.position.set(2.94, 1.5, -0.5);
  const lfDoorLantern = buildHangingLantern(mats);
  lfDoorLantern.position.set(3.25, 2.55, 2.35);
  leftFactory.add(lfDoor, lfSideWin, lfDoorLantern);
  leftFactory.add(buildFestiveGarland(2.98, 2.85, 3.4, 2.98, 2.85, -1.2, mats, 0.28));

  // MASSIVE FRONT EXTERIOR ROARING SMELTING FURNACE + DOUBLE CURVING COPPER STEAM PIPES!
  const furnaceBase = makeTiledBox(2.05, 2.45, 2.05, mats.stoneMasonry, 1.2);
  furnaceBase.position.set(0.15, 1.225, 4.7);
  const furnaceCap = makeTiledBox(2.26, 0.28, 2.26, mats.iron, 1.0);
  furnaceCap.position.set(0.15, 2.52, 4.7);
  const furnaceFireBox = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.18, 0.16), mats.furnaceFire);
  furnaceFireBox.position.set(0.15, 1.15, 5.7);
  leftFactory.add(furnaceBase, furnaceCap, furnaceFireBox);

  const furnaceLight = new THREE.PointLight(0xff842b, 6.2, 14.5, 1.35);
  furnaceLight.position.set(0.15, 1.65, 6.55);
  leftFactory.add(furnaceLight);

  // Thick Gleaming Burnished-Copper Steampunk Boiler Pipes sweeping up from Furnace -> Log Wall & Cogwheel!
  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 2.85, 10), mats.copper);
  pipeVert.position.set(0.15, 3.9, 4.7);
  const pipeFlange1 = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.18, 10), mats.brass);
  pipeFlange1.position.set(0.15, 3.2, 4.7);
  const pipeFlange2 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 10), mats.brass);
  pipeFlange2.position.set(0.15, 4.65, 4.7);
  const pipeElbow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mats.copper);
  pipeElbow.position.set(0.15, 5.3, 4.7);
  const pipeIntoWall = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 10), mats.copper);
  pipeIntoWall.rotation.x = Math.PI / 2;
  pipeIntoWall.position.set(0.15, 5.3, 4.0);
  // Secondary copper loop pipe sweeping from side of furnace right up into the spinning brass cogwheel!
  const pipeSecV = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.55, 10), mats.copper);
  pipeSecV.position.set(1.5, 2.95, 4.4);
  const pipeSecFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10), mats.brass);
  pipeSecFlange.position.set(1.5, 3.65, 4.4);
  const pipeSecTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 10), mats.copper);
  pipeSecTop.rotation.x = Math.PI / 2;
  pipeSecTop.position.set(1.5, 4.65, 4.1);
  const pipeSecH = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.25, 10), mats.copper);
  pipeSecH.rotation.z = Math.PI / 2;
  pipeSecH.position.set(0.95, 1.35, 4.4);
  leftFactory.add(pipeVert, pipeFlange1, pipeFlange2, pipeElbow, pipeIntoWall, pipeSecV, pipeSecFlange, pipeSecTop, pipeSecH);
  chimneyOrigins.push(new THREE.Vector3(-6.65, 5.65, 3.6));

  // Two Large Intricately Toothed Spinning Brass Cogwheels bolted to Left Factory walls!
  const lfFrontGear = buildSteampunkGear(1.04, 0.18, mats);
  lfFrontGear.position.set(1.75, 4.85, 3.84);
  leftFactory.add(lfFrontGear);
  spinningGears.push({ mesh: lfFrontGear, axis: "z", speed: 0.65 });

  const lfStreetGear = buildSteampunkGear(1.08, 0.18, mats);
  lfStreetGear.rotation.y = Math.PI / 2;
  lfStreetGear.position.set(2.94, 4.75, 2.2);
  leftFactory.add(lfStreetGear);
  spinningGears.push({ mesh: lfStreetGear, axis: "x", speed: -0.58 });

  for (const [bx, bz] of [[-1.05, 5.3], [-1.75, 5.6], [2.4, 4.2]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.85, 8), mats.darkTimber);
    barrel.position.set(bx, 0.425, bz);
    leftFactory.add(barrel);
  }

  group.add(leftFactory);
  colliders.push({ minX: -9.8, maxX: -3.5, minZ: -5.2, maxZ: 4.2 });

  // =========================================================================
  // 4. ICONIC ELEVATED OVERHEAD GIFT CONVEYOR SKYBRIDGE (x = -4.0..+4.0, y = 6.1, z = -1.2)
  // =========================================================================
  const skybridge = new THREE.Group();
  skybridge.position.set(0, 6.1, -1.2);

  // Heavy Timber Deck + Graceful Segmented Parabolic Voxel Arch underneath framing the distant canyon & peak!
  const sbDeck = makeTiledBox(8.4, 0.42, 2.5, mats.darkTimber, 1.6);
  skybridge.add(sbDeck);

  const archSegs = 13;
  for (let i = 0; i < archSegs; i++) {
    const u = (i / (archSegs - 1)) * 2 - 1; // -1..+1
    const ax = u * 3.85;
    const drop = u * u * 1.48;
    const archBlock = makeTiledBox(0.74, 0.34 + drop * 0.25, 2.32, mats.darkTimber, 1.2);
    archBlock.position.set(ax, -0.32 - drop * 0.55, 0);
    skybridge.add(archBlock);
  }

  // Open timber colonnade pillars, angled knee braces, top beam & slatted lower balustrade!
  for (let px = -3.5; px <= 3.55; px += 1.75) {
    for (const pz of [-1.05, 1.05]) {
      const col = makeTiledBox(0.24, 1.95, 0.24, mats.darkTimber, 1.0);
      col.position.set(px, 1.15, pz);
      skybridge.add(col);
    }
  }
  for (const pz of [-1.08, 1.08]) {
    const rail = makeTiledBox(8.2, 0.16, 0.14, mats.darkTimber, 1.4);
    rail.position.set(0, 0.66, pz);
    const topBeam = makeTiledBox(8.4, 0.24, 0.22, mats.darkTimber, 1.4);
    topBeam.position.set(0, 2.08, pz);
    skybridge.add(rail, topBeam);
    // Vertical balustrade spindles along lower rail (exact open timber look of image.png!)
    for (let sx = -3.6; sx <= 3.65; sx += 0.52) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), mats.darkTimber);
      sp.position.set(sx, 0.42, pz);
      skybridge.add(sp);
    }
  }

  // Snow-draped pitched skybridge gallery roof!
  const sbRoof = buildSnowyGableRoof(8.6, 2.7, 0.85, mats, "x", false);
  sbRoof.position.y = 2.15;
  skybridge.add(sbRoof);

  const sbLight = new THREE.PointLight(0xffcb66, 4.4, 13.0, 1.35);
  sbLight.position.set(0, 1.65, 0.6);
  skybridge.add(sbLight);

  const sbPalette = [
    [0xc8242b, 0xf2c94c],
    [0x2468d4, 0xf2c94c],
    [0x22824c, 0xc8242b],
    [0xa832d4, 0xf2c94c],
    [0xe8b238, 0xc8242b],
  ];
  for (let i = 0; i < 8; i++) {
    const [c1, c2] = sbPalette[i % sbPalette.length];
    const gift = buildGiftBox(0.66, 0.68 + (i % 2) * 0.18, 0.66, c1, c2);
    gift.position.set(-3.5 + i * 1.0, 0.24, 0.05);
    skybridge.add(gift);
    animatedConveyorGifts.push({ mesh: gift, baseT: i / 8 });
  }

  group.add(skybridge);

  // =========================================================================
  // 5. RIGHT HERO TALL FACTORY HALL (x = +6.8, z = -1.2) + STEPPED-FORWARD GABLED WORKSHOP (x = +7.5, z = +7.2)
  // =========================================================================
  const rightFactory = new THREE.Group();
  rightFactory.position.set(6.8, 0, -1.2);

  const rfStone = makeTiledBox(5.8, 2.8, 7.6, mats.stoneMasonry, 1.8);
  rfStone.position.y = 1.4;
  const rfLogs = makeTiledBox(5.6, 5.7, 7.4, mats.cedarLog, 1.8);
  rfLogs.position.y = 5.65;
  rightFactory.add(rfStone, rfLogs);
  addLincolnLogCorners(rightFactory, 5.6, 2.8, 8.5, 7.4, mats);

  const rfRoof = buildSnowyGableRoof(5.8, 7.6, 2.8, mats, "x", true);
  rfRoof.position.y = 8.5;
  rightFactory.add(rfRoof);

  const rfChim = makeTiledBox(1.15, 3.0, 1.15, mats.brick, 1.0);
  rfChim.position.set(0.2, 11.2, 1.4);
  const rfStack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.8, 8), mats.iron);
  rfStack1.position.set(1.8, 10.8, 1.0);
  const rfStack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.4, 8), mats.iron);
  rfStack2.position.set(2.35, 10.6, 1.2);
  rightFactory.add(rfChim, rfStack1, rfStack2);
  chimneyOrigins.push(new THREE.Vector3(7.0, 12.8, 0.2));
  chimneyOrigins.push(new THREE.Vector3(8.6, 12.3, -0.2));

  const rfRoundWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 1.1), mats.roundWindow);
  rfRoundWin.position.set(-2.85, 9.55, 0.2);
  rightFactory.add(rfRoundWin);

  const rfGear1 = buildSteampunkGear(0.95, 0.16, mats);
  rfGear1.rotation.y = Math.PI / 2;
  rfGear1.position.set(-2.92, 4.7, 1.4);
  const rfGear2 = buildSteampunkGear(0.72, 0.16, mats);
  rfGear2.rotation.y = Math.PI / 2;
  rfGear2.position.set(-2.92, 4.7, -0.2);
  rightFactory.add(rfGear1, rfGear2);
  spinningGears.push({ mesh: rfGear1, axis: "x", speed: 0.62 });
  spinningGears.push({ mesh: rfGear2, axis: "x", speed: -0.84 });

  const rfPipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.5, 8), mats.copper);
  rfPipe1.position.set(-3.1, 1.25, 3.0);
  const rfPipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.1, 8), mats.copper);
  rfPipe2.position.set(-3.1, 1.05, 3.6);
  const rfDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 1.15), mats.door);
  rfDoor.position.set(-2.92, 1.05, 0.8);
  rightFactory.add(rfPipe1, rfPipe2, rfDoor);
  rightFactory.add(buildFestiveGarland(-2.98, 2.8, 2.6, -2.98, 2.8, -1.2, mats, 0.24));

  group.add(rightFactory);
  colliders.push({ minX: 3.6, maxX: 10.0, minZ: -5.2, maxZ: 2.8 });

  // STEPPED-FORWARD FRONT-RIGHT GABLED WORKSHOP COTTAGE (completely visible right-foreground hero!)
  const frontRightShop = new THREE.Group();
  frontRightShop.position.set(7.6, 0, 7.2);

  const frStone = makeTiledBox(5.2, 2.55, 6.2, mats.stoneMasonry, 1.6);
  frStone.position.y = 1.275;
  const frLogs = makeTiledBox(5.0, 3.1, 6.0, mats.cedarLog, 1.6);
  frLogs.position.y = 4.1;
  frontRightShop.add(frStone, frLogs);
  addLincolnLogCorners(frontRightShop, 5.0, 2.55, 5.65, 6.0, mats);

  const frRoof = buildSnowyGableRoof(5.4, 6.4, 2.6, mats, "z", true);
  frRoof.position.y = 5.65;
  frontRightShop.add(frRoof);

  const frAtticWin = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.16, 0.16), mats.roundWindow);
  frAtticWin.position.set(0.0, 6.68, 3.26);
  const frAtticFrame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.28, 0.12), mats.darkTimber);
  frAtticFrame.position.set(0.0, 6.68, 3.20);
  frontRightShop.add(frAtticFrame, frAtticWin);

  const frFrontWin = buildGlowingWindow(1.18, 1.32, mats, true);
  frFrontWin.position.set(0.0, 4.15, 3.06);
  frontRightShop.add(frFrontWin);

  for (const wz of [-1.4, 1.1]) {
    const sWinU = buildGlowingWindow(1.05, 1.18, mats, false);
    sWinU.rotation.y = -Math.PI / 2;
    sWinU.position.set(-2.56, 4.15, wz);
    frontRightShop.add(sWinU);
  }
  const sWinL = buildGlowingWindow(1.05, 1.15, mats, false);
  sWinL.rotation.y = -Math.PI / 2;
  sWinL.position.set(-2.64, 1.45, 0.8);
  frontRightShop.add(sWinL);

  // Snow-Covered Front Timber Porch, Railings, 3 Stone Steps, Planked Door & Hanging Warm Lantern!
  const porchDeck = makeTiledBox(4.8, 0.45, 2.1, mats.stoneMasonry, 1.4);
  porchDeck.position.set(0, 0.225, 3.95);
  const porchStep1 = makeTiledBox(2.6, 0.3, 0.55, mats.stoneMasonry, 1.2);
  porchStep1.position.set(0, 0.15, 5.15);
  const porchStep2 = makeTiledBox(2.6, 0.16, 0.48, mats.stoneMasonry, 1.2);
  porchStep2.position.set(0, 0.08, 5.58);
  const porchRoof = makeTiledBox(5.2, 0.22, 2.35, mats.darkTimber, 1.6);
  porchRoof.position.set(0, 2.65, 4.05);
  porchRoof.rotation.x = 0.14;
  const porchSnow = makeTiledBox(5.26, 0.24, 2.4, mats.snow, 1.8);
  porchSnow.position.set(0, 2.86, 4.05);
  porchSnow.rotation.x = 0.14;
  frontRightShop.add(porchDeck, porchStep1, porchStep2, porchRoof, porchSnow);

  for (const px of [-2.15, -0.95, 0.95, 2.15]) {
    const pCol = makeTiledBox(0.24, 2.2, 0.24, mats.darkTimber, 1.0);
    pCol.position.set(px, 1.5, 4.82);
    frontRightShop.add(pCol);
  }
  // Wooden porch side railings
  for (const sx of [-1.55, 1.55]) {
    const pRail = makeTiledBox(1.25, 0.14, 0.12, mats.darkTimber, 1.0);
    pRail.position.set(sx, 1.12, 4.82);
    frontRightShop.add(pRail);
  }
  const pSideRail = makeTiledBox(0.12, 0.14, 1.8, mats.darkTimber, 1.0);
  pSideRail.position.set(-2.15, 1.12, 3.9);
  frontRightShop.add(pSideRail);
  const frDoor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.05, 0.16), mats.door);
  frDoor.position.set(0, 1.45, 3.12);
  const frPorchLantern = buildHangingLantern(mats);
  frPorchLantern.position.set(0.68, 2.52, 4.72);
  frontRightShop.add(frDoor, frPorchLantern);

  const porchLight = new THREE.PointLight(0xffbd52, 4.6, 13.0, 1.35);
  porchLight.position.set(-1.2, 2.3, 4.8);
  frontRightShop.add(porchLight);

  frontRightShop.add(buildFestiveGarland(-2.5, 5.55, 3.16, 2.5, 5.55, 3.16, mats, 0.26));
  frontRightShop.add(buildFestiveGarland(-2.66, 5.55, -2.9, -2.66, 5.55, 3.0, mats, 0.30));
  frontRightShop.add(buildFestiveGarland(-2.66, 2.7, -2.6, -2.66, 2.7, 2.8, mats, 0.25));
  frontRightShop.add(buildFestiveGarland(-2.2, 2.45, 4.98, 2.2, 2.45, 4.98, mats, 0.22));

  for (const [cx, cz, s] of [[-3.15, 2.4, 0.95], [-3.25, 1.2, 0.78], [-3.05, -0.3, 0.85]]) {
    const cr = makeTiledBox(s, s, s, mats.crate, 0.9);
    cr.position.set(cx, s / 2, cz);
    frontRightShop.add(cr);
    const topGift = buildGiftBox(0.45, 0.36, 0.45, cx < -3.2 ? 0x1e7a48 : 0xc8242b, 0xf2c94c);
    topGift.position.set(cx, s, cz);
    frontRightShop.add(topGift);
  }
  const porchGift = buildGiftBox(0.65, 0.55, 0.65, 0xc8242b, 0xf2c94c);
  porchGift.position.set(1.45, 0.45, 4.15);
  frontRightShop.add(porchGift);

  group.add(frontRightShop);
  colliders.push({ minX: 4.4, maxX: 10.6, minZ: 3.8, maxZ: 12.2 });

  // =========================================================================
  // 6. RECEDING COBBLESTONE VILLAGE CANYON (6 WARM-LIT SNOWY LOG COTTAGES)
  // =========================================================================
  const buildDistantCottage = (side, zPos, scale = 1.0) => {
    const c = new THREE.Group();
    const w = 4.6 * scale;
    const d = 5.4 * scale;
    const st = makeTiledBox(w, 2.2 * scale, d, mats.stoneMasonry, 1.6);
    st.position.y = 1.1 * scale;
    const lg = makeTiledBox(w * 0.96, 2.5 * scale, d * 0.96, mats.cedarLog, 1.6);
    lg.position.y = 3.45 * scale;
    const rf = buildSnowyGableRoof(w + 0.2, d + 0.2, 2.1 * scale, mats, "z", false);
    rf.position.y = 4.7 * scale;
    const ch = makeTiledBox(0.75 * scale, 2.0 * scale, 0.75 * scale, mats.brick, 1.0);
    ch.position.set(side * 1.1 * scale, 6.2 * scale, 0);
    c.add(st, lg, rf, ch);

    const fw = buildGlowingWindow(0.9 * scale, 1.0 * scale, mats, false);
    fw.position.set(0, 3.3 * scale, (d * 0.48) + 0.05);
    const sw1 = buildGlowingWindow(0.85 * scale, 0.95 * scale, mats, false);
    sw1.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    sw1.position.set(-side * (w * 0.49), 3.3 * scale, 0.7 * scale);
    const sw2 = buildGlowingWindow(0.85 * scale, 0.95 * scale, mats, false);
    sw2.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    sw2.position.set(-side * (w * 0.49), 1.3 * scale, -0.6 * scale);
    c.add(fw, sw1, sw2);

    c.add(buildFestiveGarland(-side * (w * 0.52), 2.5 * scale, -2.0 * scale, -side * (w * 0.52), 2.5 * scale, 2.0 * scale, mats, 0.2));

    c.position.set(side * (5.1 + (Math.abs(zPos) > 22 ? -0.4 : 0)), 0, zPos);
    return c;
  };

  for (const [side, zp, sc] of [
    [-1, -11.5, 0.96],
    [1, -12.5, 0.96],
    [-1, -19.5, 0.88],
    [1, -20.5, 0.90],
    [-1, -27.5, 0.82],
    [1, -28.5, 0.84],
  ]) {
    group.add(buildDistantCottage(side, zp, sc));
    colliders.push({ minX: side * 5.0 - 2.4, maxX: side * 5.0 + 2.4, minZ: zp - 2.8, maxZ: zp + 2.8 });
  }

  const canyonLight = new THREE.PointLight(0xffbb56, 6.8, 32.0, 1.15);
  canyonLight.position.set(0, 3.8, -15.5);
  group.add(canyonLight);

  // =========================================================================
  // 7. HERO EXPLORER ELF + BUSTLING MICRO-VOXEL ELVES PUSHING WOODEN GIFT CARTS!
  // =========================================================================
  const heroElf = buildHeroExplorerElf(mats);
  heroElf.scale.setScalar(1.1);
  heroElf.position.set(-2.85, 0.85, 13.7);
  heroElf.rotation.y = Math.PI - 0.16; // Full head-to-boot silhouette with backpack & screen-right glowing lantern!
  group.add(heroElf);

  // Foreground Right Elf Cart Team (2 Elves pushing/pulling gift cart across foreground cobblestones!)
  const fgCartGroup = new THREE.Group();
  fgCartGroup.add(buildWoodenGiftCart(mats));
  const fgElfPull = buildStreetElf(0x1b633c, 0x1b633c);
  fgElfPull.position.set(0, 0, 1.15);
  const fgElfPush = buildStreetElf(0xc2282d, 0x1e6b40);
  fgElfPush.position.set(0, 0, -1.15);
  fgCartGroup.add(fgElfPull, fgElfPush);
  fgCartGroup.position.set(3.2, 0.04, 11.4);
  fgCartGroup.rotation.y = -1.12;
  group.add(fgCartGroup);
  animatedElves.push({ mesh: fgCartGroup, a: new THREE.Vector3(3.6, 0.04, 11.8), b: new THREE.Vector3(1.8, 0.04, 10.4), speed: 0.07, phase: 0.2 });

  // Center-Left Elf Cart Team (2 Elves wheeling presents right beside the curved rail track!)
  const clCartGroup = new THREE.Group();
  clCartGroup.add(buildWoodenGiftCart(mats));
  const clElf1 = buildStreetElf(0xc2282d, 0x1b633c);
  clElf1.position.set(0, 0, -1.1);
  const clElf2 = buildStreetElf(0x1b633c, 0x1e6b40);
  clElf2.position.set(0, 0, 1.15);
  clCartGroup.add(clElf1, clElf2);
  clCartGroup.position.set(-1.35, 0.04, 5.4);
  clCartGroup.rotation.y = 1.15;
  group.add(clCartGroup);
  animatedElves.push({ mesh: clCartGroup, a: new THREE.Vector3(-2.1, 0.04, 5.8), b: new THREE.Vector3(-0.6, 0.04, 4.8), speed: 0.08, phase: 1.4 });

  // Solo bustling Elves along the avenue (furnace tender, right crate elf, mid-street walkers!)
  for (const [ax, az, bx, bz, hat, coat, ph] of [
    [-5.2, 6.2, -4.6, 6.8, 0xc2282d, 0x1e6b40, 0.5],  // Furnace Elf!
    [4.0, 6.2, 3.8, 4.6, 0xc2282d, 0x1b633c, 1.1],    // Right Factory Crate Elf!
    [1.6, 3.5, 1.6, -2.5, 0x1b633c, 0x1e6b40, 2.0],   // Mid-street walker
    [2.4, 7.6, 2.2, 5.0, 0xc2282d, 0x20683c, 2.7],    // Right-center scout
    [-1.2, -5.0, -0.8, -11.5, 0xc2282d, 0x1b633c, 3.2], // Under skybridge walker
  ]) {
    const e = buildStreetElf(hat, coat);
    e.position.set(ax, 0.04, az);
    group.add(e);
    animatedElves.push({ mesh: e, a: new THREE.Vector3(ax, 0.04, az), b: new THREE.Vector3(bx, 0.04, bz), speed: 0.11, phase: ph });
  }

  // =========================================================================
  // 8. TOWERING FINE-VOXEL JAGGED SNOW-CAPPED ALPINE PEAKS (LEFT, CENTER-ARCHWAY & RIGHT!)
  // =========================================================================
  const buildSharpAlpinePeak = (rad, height, voxelSize) => {
    const pal = new VoxelPalette();
    const rock = pal.add("rock", 0x567391, { jitter: 0.03 });
    const rockDark = pal.add("rockDark", 0x3a5470, { jitter: 0.03 });
    const snowShade = pal.add("snowShade", 0xc8dcf0, { jitter: 0.02 });
    const snow = pal.add("snow", 0xf2f8ff, { jitter: 0.015 });
    const dim = rad * 2 + 2;
    const grid = new VoxelGrid(dim, height + 2, dim, voxelSize, pal);
    const c = rad + 1;
    for (let y = 0; y < height; y++) {
      const t = y / height;
      const r = rad * Math.pow(1 - t, 1.16);
      for (let z = 0; z < dim; z++) {
        for (let x = 0; x < dim; x++) {
          const dx = x - c;
          const dz = z - c;
          const d = Math.hypot(dx, dz) * 0.56 + (Math.abs(dx) + Math.abs(dz)) * 0.40;
          const crag = Math.sin(dx * 0.65) * 0.95 + Math.cos(dz * 0.65) * 0.85;
          if (d <= r + crag * (1 - t)) {
            // Sweeping Alpine snow ridges on sunlit upper slopes & craggy blue-slate cliff bands!
            const ridgeWave = Math.sin(dx * 0.36 + y * 0.16) * 0.16 + Math.cos(dz * 0.34 - y * 0.12) * 0.14;
            const snowThreshold = 0.38 + ridgeWave - (dx < 0 ? 0.08 : -0.06);
            if (t > snowThreshold + 0.12) grid.set(x, y, z, snow);
            else if (t > snowThreshold) grid.set(x, y, z, snowShade);
            else grid.set(x, y, z, dx + dz * 0.4 > 1.5 ? rockDark : rock);
          }
        }
      }
    }
    const mesh = grid.buildMesh({ ao: true, roughness: 0.92, castShadow: false, receiveShadow: false });
    if (mesh.material) mesh.material.fog = false;
    return mesh;
  };

  for (const [mx, mz, r, h, vs] of [
    [-19, -40, 18, 43, 0.74], // Towering Crisp Left Alpine Peak behind left pines & brick chimney!
    [-10, -50, 12, 23, 0.74], // Lower snow saddle directly under Full Moon!
    [2.2, -48, 16, 35, 0.74], // Iconic Center Peak framed RIGHT above & through the Gift Skybridge!
    [25, -36, 18, 50, 0.74],  // Towering Right Alpine Peak rising cleanly above Right Factory & Gable Roof!
    [35, -32, 14, 28, 0.76],
    [-34, -30, 14, 28, 0.76],
  ]) {
    const pk = buildSharpAlpinePeak(r, h, vs);
    pk.position.set(mx, -0.5, mz);
    group.add(pk);
  }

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
        summary: "Roaring copper boiler furnace, spinning brass cogwheels, brick smokestack, and overhead Gift Conveyor Skybridge.",
        action_label: "Open Master Site Plan",
        action_type: "siteplan",
        worldPos: new THREE.Vector3(-6.6, 0.5, -1.6),
        interactRadius: 6.0,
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
        worldPos: new THREE.Vector3(7.7, 0.5, 5.8),
        interactRadius: 6.0,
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
        summary: "Twin-cogwheel log factory hall receiving the overhead Gift Conveyor Skybridge and hosting sandboxed bounty builds.",
        action_label: "Inspect Bounty Engineer",
        action_type: "agent",
        target_lane: "bounties",
        worldPos: new THREE.Vector3(6.6, 0.5, -1.6),
        interactRadius: 6.0,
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
        summary: "Lantern-lit timber mine tunnel feeding steel-rail ore carts straight into the Foundry & Virtual Coal for the Naughty List.",
        action_label: "Sign Nice & Naughty Scroll",
        action_type: "scroll",
        worldPos: new THREE.Vector3(-8.5, 0.5, 7.5),
        interactRadius: 6.0,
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
