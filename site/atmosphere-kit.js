/* Santa Claws — Atmospheric Lighting, Painted Sky Dome, Warm Snow Light-Spill Pools & Market Props (#3)
   Dramatically elevates visual richness with zero GPU bottleneck:
   - 360° Painted Arctic Twilight Aurora, Full Moon & Mountain Horizon Sky Dome
   - Additive Warm Golden Snow Light-Spill Decals under windows, lanterns, furnaces, mines & Giving Tree
   - Festive Red-and-White Striped Holiday Market Stalls + Street Clutter (crates, barrels, snowbanks)
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { createVoxelModel } from "./voxel-engine.js";

/**
 * Wraps the entire North Pole valley in our high-res painted Arctic Aurora & Full Moon panorama.
 */
export function buildPaintedSkyDome(textureUrl = "./assets/north-pole-sky.webp") {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(textureUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const geo = new THREE.SphereGeometry(125, 32, 20);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(geo, mat);
  // Align the painted Arctic Aurora & Full Moon directly behind the northern Alpine valley skyline!
  dome.rotation.y = -Math.PI * 0.48;
  dome.position.y = 14;
  return dome;
}

let cachedGlowTex = null;
function getSoftRadialGlowTexture() {
  if (cachedGlowTex) return cachedGlowTex;
  const cvs = document.createElement("canvas");
  cvs.width = 128;
  cvs.height = 128;
  const ctx = cvs.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, "rgba(255, 255, 255, 0.92)");
  grad.addColorStop(0.35, "rgba(255, 244, 210, 0.55)");
  grad.addColorStop(0.7, "rgba(255, 210, 140, 0.18)");
  grad.addColorStop(1.0, "rgba(255, 190, 100, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedGlowTex = new THREE.CanvasTexture(cvs);
  cachedGlowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedGlowTex;
}

/**
 * Places warm golden (or crystal cyan) light-spill pools right onto the cool blue-white snow surface,
 * recreating the cozy Concept Art #1 warm-window-bounce-on-snow aesthetic across all GPUs!
 */
export function buildSnowLightPools(poolSpecs) {
  const group = new THREE.Group();
  const tex = getSoftRadialGlowTexture();
  const geo = new THREE.PlaneGeometry(1, 1);

  for (const spec of poolSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: spec.color ?? 0xffb347,
      transparent: true,
      opacity: spec.opacity ?? 0.52,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    const r = spec.radius ?? 5.5;
    m.scale.set(r * 2, r * 2, 1);
    m.position.set(spec.x, spec.y ?? 0.535, spec.z);
    group.add(m);
  }
  return group;
}

/**
 * Builds a Festive Red-and-White Striped Holiday Market Stall for the Town Square Plaza (Concept Art #1!).
 */
export function buildHolidayMarketStall(variant = 0) {
  return createVoxelModel(14, 13, 10, 0.2, (g, p) => {
    const wood = p.add("timberDark", 0x52341f, { jitter: 0.04 });
    const plank = p.add("plankLight", 0x9b6d43, { jitter: 0.04 });
    const stripeA = p.add("crimson", variant % 2 === 0 ? 0xb82428 : 0x1b6b43);
    const stripeB = p.add("snow", 0xf2f5f8);
    const gold = p.add("gold", 0xe5b84b);
    const glow = p.add("lantern", 0xffd77a, { emissive: true, bloom: 1.85 });
    const mug = p.add("mug", 0x2563eb);

    // Timber counter & posts
    g.fillBox(1, 0, 1, 12, 3, 8, (x, y, z) => (y === 3 ? plank : x === 1 || x === 12 || z === 1 || z === 8 ? wood : 0));
    for (const [px, pz] of [[1, 1], [12, 1], [1, 8], [12, 8]]) {
      g.fillBox(px, 4, pz, px, 9, pz, wood);
    }
    // Goods on counter (tiny toys, cocoa jars, gift boxes)
    g.fillBox(3, 4, 5, 4, 5, 6, stripeA);
    g.set(6, 4, 6, gold);
    g.set(8, 4, 5, mug);
    g.fillBox(10, 4, 5, 11, 5, 6, gold);

    // Warm Hanging Lanterns under awning
    g.set(4, 8, 7, glow);
    g.set(9, 8, 7, glow);

    // Sloped Striped Festive Awning + Snow dusting on top!
    for (let z = 0; z <= 9; z++) {
      const y = z < 5 ? 11 : 10;
      for (let x = 0; x <= 13; x++) {
        g.set(x, y, z, Math.floor(x / 2) % 2 === 0 ? stripeA : stripeB);
        if (z <= 4 && (x + z) % 3 !== 0) g.set(x, y + 1, z, stripeB);
      }
    }
  });
}

/**
 * Builds micro-voxel street clutter clusters (barrels, snow-topped crates, firewood, wooden signposts)
 * to give the industrial lanes and plazas rich lived-in detail!
 */
export function buildStreetClutterCluster() {
  return createVoxelModel(12, 8, 10, 0.16, (g, p) => {
    const wood = p.add("wood", 0x73492c, { jitter: 0.04 });
    const dark = p.add("dark", 0x452a18);
    const iron = p.add("iron", 0x383d45);
    const snow = p.add("snow", 0xedf4fa);
    const gift = p.add("crimson", 0xb82428);
    const gold = p.add("gold", 0xe5b84b);

    // Barrel with iron hoops
    g.fillBox(1, 0, 2, 3, 4, 4, (x, y) => (y === 1 || y === 3 ? iron : wood));
    g.set(2, 5, 3, snow);
    // Stacked wooden crates
    g.fillBox(5, 0, 2, 8, 3, 5, (x, y, z) => (x === 5 || x === 8 || y === 0 || y === 3 ? dark : wood));
    g.fillBox(6, 4, 3, 8, 6, 5, (x, y, z) => (x === 7 ? gold : gift));
    // Firewood pile
    g.fillBox(2, 0, 6, 6, 1, 8, dark);
    g.fillBox(3, 2, 6, 5, 2, 8, wood);
  });
}
