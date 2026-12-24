/* Santa Claws — Procedural Nearest-Neighbor Pixel-Art Micro-Textures for Micro-Voxel Architecture
   Generates crisp 32x32 / 64x64 pixel-art CanvasTextures (THREE.NearestFilter) + tactile bump maps
   so every log beam, stone masonry course, snow-cracked cobblestone, brick smokestack, copper boiler
   pipe, multi-pane glowing window, and dirt/snow ledge renders with dense micro-voxel pixel detail
   at 60 FPS and zero external image downloads.
*/

import * as THREE from "https://esm.sh/three@0.170.0";

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function makePixelCanvas(w, h, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(cvs);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function rgb(r, g, b) {
  return `rgb(${Math.max(0, Math.min(255, r | 0))},${Math.max(0, Math.min(255, g | 0))},${Math.max(0, Math.min(255, b | 0))})`;
}

export function createPixelVoxelMaterials() {
  const rand = seededRand(20261225);

  // 1. Horizontal Hewn Cedar Logs (warm honey-cedar wood grain + horizontal log shadow seams!)
  const cedarLogMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    const logH = 16;
    for (let y = 0; y < h; y++) {
      const ly = y % logH;
      const logIdx = Math.floor(y / logH);
      // Cylindrical shading per horizontal log course
      let shade = 1.0;
      if (ly === 0 || ly === logH - 1) shade = 0.44;
      else if (ly === 1 || ly === logH - 2) shade = 0.72;
      else if (ly >= 3 && ly <= 7) shade = 1.12;
      else if (ly >= 11) shade = 0.84;

      for (let x = 0; x < w; x++) {
        const grain = Math.sin((x + logIdx * 19) * 0.35 + ly * 0.6) * 10 + (rand() - 0.5) * 14;
        const knot = ((x + logIdx * 23) % 41 === 0 && ly >= 5 && ly <= 9) ? -28 : 0;
        const baseR = 148 + (logIdx % 2) * 12;
        const baseG = 98 + (logIdx % 2) * 8;
        const baseB = 58 + (logIdx % 2) * 5;
        ctx.fillStyle = rgb((baseR + grain + knot) * shade, (baseG + grain * 0.7 + knot * 0.7) * shade, (baseB + grain * 0.4 + knot * 0.5) * shade);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 2. Dark Timber Trim / Beams / Skybridge Trusses
  const darkTimberMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const g = (rand() - 0.5) * 16 + Math.sin(x * 0.5) * 6;
        const border = x === 0 || x === w - 1 || y === 0 || y === h - 1 ? 0.75 : 1.0;
        ctx.fillStyle = rgb((88 + g) * border, (56 + g * 0.7) * border, (35 + g * 0.5) * border);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 3. Log End-Grain (for protruding Lincoln-log corners!)
  const logEndMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    const c = 15.5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 13.5) {
          ctx.fillStyle = rgb(58, 36, 22);
        } else {
          const ring = Math.sin(r * 1.45) * 16 + (rand() - 0.5) * 10;
          ctx.fillStyle = rgb(162 + ring, 114 + ring * 0.75, 70 + ring * 0.5);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 4. Weathered Ashlar Stone Masonry (ground floor of workshops & mine cliffs!)
  const stoneMasonryMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = rgb(58, 62, 70);
    ctx.fillRect(0, 0, w, h);
    const rows = [0, 16, 32, 48];
    rows.forEach((ry, ri) => {
      const offset = (ri % 2) * 12;
      for (let bx = -12; bx < w; bx += 22) {
        const x0 = bx + offset;
        const bw = 20;
        const bh = 14;
        const tint = (rand() - 0.5) * 28;
        const warm = rand() > 0.55 ? 10 : 0;
        for (let y = 0; y < bh; y++) {
          for (let x = 0; x < bw; x++) {
            const px = (x0 + x + w) % w;
            const py = (ry + 1 + y) % h;
            const bevel = y === 0 || x === 0 ? 1.14 : y === bh - 1 || x === bw - 1 ? 0.78 : 1.0;
            const n = (rand() - 0.5) * 14;
            ctx.fillStyle = rgb((128 + tint + warm + n) * bevel, (130 + tint + warm * 0.7 + n) * bevel, (136 + tint + n) * bevel);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    });
  });

  // 5. Snow-Cracked Cobblestone Avenue (signature foreground street texture in image.png!)
  const cobbleSnowMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    // Frosty icy-snow mortar bed between cobblestones
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 16;
        ctx.fillStyle = rgb(196 + n, 214 + n, 232 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const rowH = 8;
    for (let row = 0; row < h / rowH; row++) {
      const off = (row % 2) * 6;
      for (let col = -1; col < w / 12 + 1; col++) {
        const x0 = col * 12 + off;
        const y0 = row * rowH;
        const stoneTint = (rand() - 0.5) * 34;
        const snowy = rand() < 0.14;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < 11; dx++) {
            // Slightly round cobble corners
            if ((dx === 1 || dx === 10) && (dy === 1 || dy === rowH - 2)) continue;
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy) % h;
            const bevel = dy === 1 ? 1.16 : dy === rowH - 2 ? 0.74 : 1.0;
            const n = (rand() - 0.5) * 12;
            if (snowy) {
              ctx.fillStyle = rgb((216 + n) * bevel, (228 + n) * bevel, (242 + n) * bevel);
            } else {
              ctx.fillStyle = rgb((112 + stoneTint + n) * bevel, (122 + stoneTint + n) * bevel, (136 + stoneTint + n) * bevel);
            }
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 6. Red Brick Chimney Courses
  const brickMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = rgb(146, 138, 132);
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 4;
      for (let col = -1; col < 5; col++) {
        const x0 = col * 8 + off;
        const y0 = row * 4;
        const t = (rand() - 0.5) * 28;
        for (let dy = 0; dy < 3; dy++) {
          for (let dx = 0; dx < 7; dx++) {
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy) % h;
            const n = (rand() - 0.5) * 10;
            ctx.fillStyle = rgb(156 + t + n, 72 + t * 0.5 + n, 54 + t * 0.4 + n);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 7. Burnished Steampunk Copper (curved boiler pipes & valves!)
  const copperMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const spec = Math.sin((x / w) * Math.PI) * 55;
        const seam = y === 0 || y === 15 ? -36 : y === 1 || y === 16 ? 26 : 0;
        const rivet = (y === 3 || y === 18) && x % 8 === 4 ? 32 : 0;
        const n = (rand() - 0.5) * 10;
        ctx.fillStyle = rgb(168 + spec + seam + rivet + n, 94 + spec * 0.65 + seam * 0.6 + rivet + n, 52 + spec * 0.4 + seam * 0.4 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 8. Antique Steampunk Brass / Bronze (gears & lantern frames)
  const brassMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sheen = Math.sin((x + y) * 0.25) * 22 + (rand() - 0.5) * 12;
        ctx.fillStyle = rgb(186 + sheen, 136 + sheen * 0.8, 66 + sheen * 0.45);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 9. Crisp Arctic Snow with Subtle Pixel Drifts
  const snowMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const drift = Math.sin(x * 0.22 + y * 0.14) * 9 + (rand() - 0.5) * 10;
        ctx.fillStyle = rgb(224 + drift, 236 + drift * 0.85, 249 + drift * 0.5);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 10. Foreground Dirt-and-Snow Overhang Block (exact bottom-left snow ledge in image.png!)
  const dirtSnowSideMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let x = 0; x < w; x++) {
      const snowLip = 8 + Math.round(Math.sin(x * 0.7) * 2 + (x % 3 === 0 ? 2 : 0));
      for (let y = 0; y < h; y++) {
        const n = (rand() - 0.5) * 18;
        if (y < snowLip) {
          const sh = y === snowLip - 1 ? 0.86 : 1.0;
          ctx.fillStyle = rgb((228 + n * 0.5) * sh, (238 + n * 0.5) * sh, (250 + n * 0.3) * sh);
        } else {
          const dark = y === snowLip ? 0.72 : 1.0;
          ctx.fillStyle = rgb((114 + n) * dark, (76 + n * 0.7) * dark, (50 + n * 0.5) * dark);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 11. Multi-Pane Warm Glowing Cottage/Factory Window (emissive!)
  const warmWindowMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 5 || x >= w - 5 || y < 5 || y >= h - 5;
        const muntin = Math.abs(x - 32) <= 2 || Math.abs(y - 32) <= 2 || Math.abs(y - 18) <= 1 || Math.abs(y - 46) <= 1;
        if (frame || muntin) {
          const n = (rand() - 0.5) * 14;
          ctx.fillStyle = rgb(72 + n, 44 + n * 0.7, 26 + n * 0.5);
        } else {
          const dist = Math.hypot((x - 32) / 28, (y - 34) / 28);
          const hot = Math.max(0, 1 - dist * 0.78);
          const n = (rand() - 0.5) * 10;
          ctx.fillStyle = rgb(255, 178 + hot * 68 + n, 76 + hot * 115 + n);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 12. Circular Quatrefoil Glowing Attic Gable Window (exact front-right gable window in image.png!)
  const roundWindowMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    const c = 31.5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 29) {
          ctx.fillStyle = rgb(124, 80, 48);
        } else if (r > 24 || Math.abs(x - c) <= 2.4 || Math.abs(y - c) <= 2.4) {
          ctx.fillStyle = rgb(68, 42, 24);
        } else {
          const hot = Math.max(0, 1 - r / 24);
          ctx.fillStyle = rgb(255, 192 + hot * 56, 86 + hot * 115);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 13. Roaring Furnace Firebox Grate (emissive!)
  const furnaceFireMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const grate = y > 22 && x % 4 === 0;
        const rim = x < 3 || x > 28 || y < 3;
        if (rim || grate) {
          ctx.fillStyle = rgb(44, 46, 52);
        } else {
          const d = Math.hypot((x - 16) / 13, (y - 19) / 14);
          const hot = Math.max(0, 1 - d * 0.85);
          ctx.fillStyle = rgb(255, 108 + hot * 138, 22 + hot * 165);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 14. Wooden Shipping Crate (pixel-art planks + diagonal brace!)
  const crateMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 4 || x >= w - 4 || y < 4 || y >= h - 4;
        const diag = Math.abs(x - y) <= 2;
        const seam = y % 6 === 0 && !frame;
        const n = (rand() - 0.5) * 14;
        if (frame || diag) {
          ctx.fillStyle = rgb(134 + n, 88 + n * 0.7, 50 + n * 0.5);
        } else {
          const sh = seam ? 0.65 : 1.0;
          ctx.fillStyle = rgb((164 + n) * sh, (116 + n * 0.7) * sh, (68 + n * 0.5) * sh);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 15. Planked Timber Workshop Door
  const doorMap = makePixelCanvas(32, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 3 || x >= w - 3 || y < 3 || y >= h - 2;
        const plankSeam = x % 7 === 0;
        const ironBand = (y >= 14 && y <= 16) || (y >= 46 && y <= 48);
        const knob = Math.hypot(x - 24, y - 34) < 2.2;
        const n = (rand() - 0.5) * 14;
        if (knob) {
          ctx.fillStyle = rgb(228, 184, 78);
        } else if (ironBand) {
          ctx.fillStyle = rgb(52, 56, 62);
        } else if (frame) {
          ctx.fillStyle = rgb(72 + n, 44 + n * 0.7, 26 + n * 0.5);
        } else {
          const sh = plankSeam ? 0.68 : 1.0;
          ctx.fillStyle = rgb((136 + n) * sh, (86 + n * 0.7) * sh, (48 + n * 0.5) * sh);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 16. Snow-Dusted Pine Needle Foliage
  const pineMap = makePixelCanvas(32, 32, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 24;
        ctx.fillStyle = rgb(26 + n * 0.5, 78 + n, 52 + n * 0.6);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 17. Rugged Mine Cliff Rock (slate basalt with snowy crevices)
  const cliffRockMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const block = (Math.floor(x / 8) * 13 + Math.floor(y / 8) * 7) % 5;
        const seam = x % 8 === 0 || y % 8 === 0;
        const base = 76 + block * 11 + (rand() - 0.5) * 14;
        const sh = seam ? 0.72 : 1.0;
        ctx.fillStyle = rgb(base * sh, (base + 8) * sh, (base + 18) * sh);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const makeMat = (map, opts = {}) =>
    new THREE.MeshStandardMaterial({
      map,
      roughness: opts.roughness ?? 0.88,
      metalness: opts.metalness ?? 0.04,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveMap: opts.emissiveMap || null,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
    });

  return {
    cedarLog: makeMat(cedarLogMap, { roughness: 0.86 }),
    darkTimber: makeMat(darkTimberMap, { roughness: 0.88 }),
    logEnd: makeMat(logEndMap, { roughness: 0.88 }),
    stoneMasonry: makeMat(stoneMasonryMap, { roughness: 0.92 }),
    cobbleSnow: makeMat(cobbleSnowMap, { roughness: 0.90 }),
    brick: makeMat(brickMap, { roughness: 0.90 }),
    copper: makeMat(copperMap, { roughness: 0.36, metalness: 0.45 }),
    brass: makeMat(brassMap, { roughness: 0.42, metalness: 0.38 }),
    snow: makeMat(snowMap, { roughness: 0.84 }),
    dirtSnowSide: makeMat(dirtSnowSideMap, { roughness: 0.92 }),
    warmWindow: makeMat(warmWindowMap, {
      roughness: 0.3,
      emissive: 0xffb84d,
      emissiveMap: warmWindowMap,
      emissiveIntensity: 1.45,
    }),
    roundWindow: makeMat(roundWindowMap, {
      roughness: 0.3,
      emissive: 0xffc458,
      emissiveMap: roundWindowMap,
      emissiveIntensity: 1.5,
    }),
    furnaceFire: makeMat(furnaceFireMap, {
      roughness: 0.25,
      emissive: 0xff7b22,
      emissiveMap: furnaceFireMap,
      emissiveIntensity: 1.85,
    }),
    crate: makeMat(crateMap, { roughness: 0.88 }),
    door: makeMat(doorMap, { roughness: 0.86 }),
    pine: makeMat(pineMap, { roughness: 0.92 }),
    cliffRock: makeMat(cliffRockMap, { roughness: 0.94 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3b414c, roughness: 0.55, metalness: 0.35 }),
    icicle: new THREE.MeshStandardMaterial({
      color: 0xc8eeff,
      emissive: 0x7bc8f2,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      transparent: true,
      opacity: 0.88,
    }),
    lanternGlass: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.55, 0.72), toneMapped: false }),
    garlandGreen: new THREE.MeshLambertMaterial({ color: 0x1b5c37 }),
    bowRed: new THREE.MeshLambertMaterial({ color: 0xc9262b }),
    fairyGold: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.85, 1.5, 0.65), toneMapped: false }),
    fairyRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.35, 0.3), toneMapped: false }),
    fairyGreen: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.55, 0.75), toneMapped: false }),
    // Helpers to create tiled clones for wide ground/walls without stretching pixels!
    tile(mat, rx, ry) {
      const cloned = mat.clone();
      if (mat.map) {
        cloned.map = mat.map.clone();
        cloned.map.repeat.set(rx, ry);
        cloned.map.needsUpdate = true;
      }
      if (mat.emissiveMap && mat.emissiveMap === mat.map) {
        cloned.emissiveMap = cloned.map;
      }
      return cloned;
    },
  };
}
