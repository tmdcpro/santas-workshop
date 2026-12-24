/* Santa Claws — High-Resolution 128x128 Nearest-Neighbor Micro-Voxel Pixel Textures
   Generates dense, fine-grained 128x128 pixel-art CanvasTextures (THREE.NearestFilter)
   matching the tiny-cube / high-resolution voxel density of the North Pole Steampunk concept art:
   - Fine horizontal hewn cedar logs (8 narrow log courses per tile with grain, knots & chinking)
   - Fine weathered ashlar stone masonry (8 courses per tile with micro-bevels & mortar)
   - Fine snow-cracked cobblestones (16x10 rounded slate cobbles per tile with frosty snow crevices)
   - Fine red chimney brick courses (16 courses per tile)
   - Riveted burnished copper, antique brass, sculpted multi-pane & quatrefoil windows,
     roaring arched furnace grate, fine pine needles, craggy slate rock, and fine dirt-snow edge.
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

  // 1. Fine Horizontal Hewn Cedar Logs (128x128: 8 crisp narrow log courses per tile!)
  const cedarLogMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    const logH = 16; // 8 courses across 128px
    for (let y = 0; y < h; y++) {
      const ly = y % logH;
      const logIdx = Math.floor(y / logH);
      let shade = 1.0;
      if (ly === 0 || ly === logH - 1) shade = 0.40;
      else if (ly === 1 || ly === logH - 2) shade = 0.70;
      else if (ly >= 3 && ly <= 6) shade = 1.14;
      else if (ly >= 11) shade = 0.82;

      const courseTint = ((logIdx * 7) % 3 - 1) * 10;
      for (let x = 0; x < w; x++) {
        // Subtle vertical butt-joint seam on staggered logs
        const jointX = (logIdx * 37 + 18) % w;
        const isJoint = Math.abs(x - jointX) === 0;
        const grain = Math.sin((x + logIdx * 23) * 0.28 + ly * 0.55) * 9 + (rand() - 0.5) * 13;
        const knot = ((x + logIdx * 29) % 53 === 0 && ly >= 5 && ly <= 9) ? -26 : 0;
        const jShade = isJoint ? 0.52 : shade;
        const baseR = 148 + courseTint;
        const baseG = 96 + courseTint * 0.65;
        const baseB = 56 + courseTint * 0.4;
        ctx.fillStyle = rgb(
          (baseR + grain + knot) * jShade,
          (baseG + grain * 0.7 + knot * 0.7) * jShade,
          (baseB + grain * 0.4 + knot * 0.5) * jShade
        );
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 2. Fine Dark Timber Trim / Beams / Skybridge Trusses (64x64)
  const darkTimberMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const plank = y % 16 === 0 ? 0.65 : 1.0;
        const g = (rand() - 0.5) * 14 + Math.sin(x * 0.35 + y * 0.15) * 6;
        const border = x === 0 || x === w - 1 || y === 0 || y === h - 1 ? 0.74 : 1.0;
        ctx.fillStyle = rgb((86 + g) * border * plank, (54 + g * 0.7) * border * plank, (34 + g * 0.5) * border * plank);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 3. Fine Log End-Grain (64x64 with tight annual rings!)
  const logEndMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    const c = 31.5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 28) {
          ctx.fillStyle = rgb(54, 34, 20);
        } else {
          const ring = Math.sin(r * 1.15) * 16 + (rand() - 0.5) * 9;
          ctx.fillStyle = rgb(162 + ring, 114 + ring * 0.75, 68 + ring * 0.5);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 4. Fine Weathered Ashlar Stone Masonry (128x128: 8 crisp dressed-stone courses per tile!)
  const stoneMasonryMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = rgb(54, 59, 68);
    ctx.fillRect(0, 0, w, h);
    const rowH = 16;
    for (let ri = 0; ri < h / rowH; ri++) {
      const ry = ri * rowH;
      const offset = (ri % 2) * 11;
      for (let bx = -16; bx < w + 16; bx += 22) {
        const x0 = bx + offset;
        const bw = 20;
        const bh = 14;
        const tint = (rand() - 0.5) * 32;
        const warm = rand() > 0.58 ? 11 : 0;
        const frosty = rand() < 0.08 ? 28 : 0;
        for (let y = 0; y < bh; y++) {
          for (let x = 0; x < bw; x++) {
            const px = (x0 + x + w) % w;
            const py = (ry + 1 + y) % h;
            const bevel = y === 0 || x === 0 ? 1.15 : y === bh - 1 || x === bw - 1 ? 0.74 : 1.0;
            const n = (rand() - 0.5) * 13;
            ctx.fillStyle = rgb(
              (124 + tint + warm + frosty + n) * bevel,
              (128 + tint + warm * 0.7 + frosty + n) * bevel,
              (136 + tint + frosty * 1.15 + n) * bevel
            );
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 5. Fine Snow-Cracked Cobblestone Avenue (128x128: dense tiny rounded slate cobbles with frosty snow seams!)
  const cobbleSnowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    // Frosty icy-snow bed in the cracks between cobblestones
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 14;
        ctx.fillStyle = rgb(198 + n, 216 + n, 236 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const rowH = 8; // 16 rows of tiny fine cobblestones per tile!
    const colW = 10;
    for (let row = 0; row < h / rowH; row++) {
      const off = (row % 2) * 5;
      for (let col = -1; col < w / colW + 1; col++) {
        const x0 = col * colW + off;
        const y0 = row * rowH;
        const stoneTint = (rand() - 0.5) * 36;
        const snowy = rand() < 0.16;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < colW - 1; dx++) {
            if ((dx === 1 || dx === colW - 2) && (dy === 1 || dy === rowH - 2)) continue;
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy) % h;
            const bevel = dy === 1 ? 1.17 : dy === rowH - 2 ? 0.72 : 1.0;
            const n = (rand() - 0.5) * 11;
            if (snowy) {
              ctx.fillStyle = rgb((218 + n) * bevel, (230 + n) * bevel, (244 + n) * bevel);
            } else {
              ctx.fillStyle = rgb((108 + stoneTint + n) * bevel, (118 + stoneTint + n) * bevel, (134 + stoneTint + n) * bevel);
            }
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 6. Fine Red Brick Chimney Courses (128x128: 16 fine brick courses!)
  const brickMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = rgb(146, 138, 132);
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * 8;
      for (let col = -1; col < 9; col++) {
        const x0 = col * 16 + off;
        const y0 = row * 8;
        const t = (rand() - 0.5) * 30;
        for (let dy = 1; dy < 7; dy++) {
          for (let dx = 1; dx < 15; dx++) {
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy) % h;
            const bevel = dy === 1 ? 1.1 : dy === 6 ? 0.82 : 1.0;
            const n = (rand() - 0.5) * 10;
            ctx.fillStyle = rgb((154 + t + n) * bevel, (70 + t * 0.5 + n) * bevel, (52 + t * 0.4 + n) * bevel);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 7. Riveted Burnished Steampunk Copper (64x64)
  const copperMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const spec = Math.sin((x / w) * Math.PI) * 58;
        const seam = y % 16 === 0 ? -38 : y % 16 === 1 ? 26 : 0;
        const rivet = (y % 16 === 3) && x % 8 === 4 ? 36 : 0;
        const n = (rand() - 0.5) * 9;
        ctx.fillStyle = rgb(172 + spec + seam + rivet + n, 96 + spec * 0.65 + seam * 0.6 + rivet + n, 52 + spec * 0.4 + seam * 0.4 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 8. Antique Steampunk Brass / Bronze (64x64)
  const brassMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sheen = Math.sin((x + y) * 0.18) * 24 + (rand() - 0.5) * 11;
        ctx.fillStyle = rgb(190 + sheen, 140 + sheen * 0.8, 66 + sheen * 0.45);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 9. Crisp Fine-Pixel Arctic Snow (128x128 with subtle wind-sculpted drifts)
  const snowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const drift = Math.sin(x * 0.16 + y * 0.11) * 9 + Math.cos(x * 0.08 - y * 0.18) * 5 + (rand() - 0.5) * 9;
        ctx.fillStyle = rgb(225 + drift, 237 + drift * 0.85, 250 + drift * 0.45);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 10. Fine Foreground Dirt-and-Snow Overhang Block (64x64 fine voxel edge!)
  const dirtSnowSideMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let x = 0; x < w; x++) {
      // Crisp micro-stepped snow lip (4px horizontal micro-voxels!)
      const col = Math.floor(x / 4);
      const snowLip = 14 + Math.round(Math.sin(col * 1.1) * 4 + (col % 3 === 0 ? 4 : 0));
      for (let y = 0; y < h; y++) {
        const bx = Math.floor(x / 4);
        const by = Math.floor(y / 4);
        const blockVar = (((bx * 31 + by * 17) % 7) - 3) * 6;
        const n = (rand() - 0.5) * 12;
        if (y < snowLip) {
          const sh = y >= snowLip - 2 ? 0.84 : 1.0;
          ctx.fillStyle = rgb((228 + n * 0.4) * sh, (239 + n * 0.4) * sh, (251 + n * 0.3) * sh);
        } else {
          const dark = y < snowLip + 3 ? 0.70 : 1.0;
          ctx.fillStyle = rgb((112 + blockVar + n) * dark, (74 + blockVar * 0.7 + n * 0.7) * dark, (48 + blockVar * 0.5 + n * 0.5) * dark);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 11. Fine Multi-Pane Warm Glowing Cottage/Factory Window (128x128 with crisp timber mullions & cozy depth!)
  const warmWindowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 8 || x >= w - 8 || y < 8 || y >= h - 8;
        const muntin =
          Math.abs(x - 64) <= 3 ||
          Math.abs(x - 36) <= 1 ||
          Math.abs(x - 92) <= 1 ||
          Math.abs(y - 64) <= 3 ||
          Math.abs(y - 36) <= 2 ||
          Math.abs(y - 92) <= 2;
        if (frame || muntin) {
          const n = (rand() - 0.5) * 12;
          ctx.fillStyle = rgb(68 + n, 42 + n * 0.7, 24 + n * 0.5);
        } else {
          const dist = Math.hypot((x - 64) / 56, (y - 68) / 56);
          const hot = Math.max(0, 1 - dist * 0.76);
          const n = (rand() - 0.5) * 8;
          ctx.fillStyle = rgb(255, 178 + hot * 70 + n, 76 + hot * 120 + n);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 12. Fine Circular Quatrefoil Glowing Attic Gable Window (128x128)
  const roundWindowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    const c = 63.5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 58) {
          ctx.fillStyle = rgb(124, 80, 48);
        } else if (r > 48 || Math.abs(x - c) <= 4 || Math.abs(y - c) <= 4) {
          ctx.fillStyle = rgb(66, 40, 22);
        } else {
          const hot = Math.max(0, 1 - r / 48);
          ctx.fillStyle = rgb(255, 194 + hot * 56, 86 + hot * 118);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 13. Fine Roaring Furnace Firebox Grate (64x64 blazing embers + arched iron bars!)
  const furnaceFireMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const arch = y < 18 && Math.hypot((x - 32) / 26, (y - 18) / 18) > 1.0;
        const grate = y > 44 && x % 8 < 2;
        const rim = x < 6 || x > 57 || y < 5 || arch;
        if (rim || grate) {
          const n = (rand() - 0.5) * 10;
          ctx.fillStyle = rgb(44 + n, 46 + n, 54 + n);
        } else {
          const d = Math.hypot((x - 32) / 24, (y - 38) / 26);
          const hot = Math.max(0, 1 - d * 0.84);
          const flicker = Math.sin(x * 0.35 + y * 0.25) * 12;
          ctx.fillStyle = rgb(255, 112 + hot * 136 + flicker, 22 + hot * 168);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 14. Fine Wooden Shipping Crate (64x64 planks + mitered frame + diagonal brace!)
  const crateMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 7 || x >= w - 7 || y < 7 || y >= h - 7;
        const diag = Math.abs(x - y) <= 4;
        const seam = y % 10 === 0 && !frame;
        const nail = ((x === 3 || x === w - 4) && (y === 3 || y === h - 4)) ? -40 : 0;
        const n = (rand() - 0.5) * 12;
        if (frame || diag) {
          ctx.fillStyle = rgb(134 + n + nail, 88 + n * 0.7 + nail, 50 + n * 0.5 + nail);
        } else {
          const sh = seam ? 0.64 : 1.0;
          ctx.fillStyle = rgb((164 + n) * sh, (116 + n * 0.7) * sh, (68 + n * 0.5) * sh);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 15. Fine Planked Timber Workshop Door (64x128)
  const doorMap = makePixelCanvas(64, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 5 || x >= w - 5 || y < 5 || y >= h - 4;
        const plankSeam = x % 11 === 0;
        const ironBand = (y >= 26 && y <= 31) || (y >= 92 && y <= 97);
        const knob = Math.hypot(x - 48, y - 66) < 4.0;
        const n = (rand() - 0.5) * 12;
        if (knob) {
          ctx.fillStyle = rgb(232, 188, 78);
        } else if (ironBand) {
          ctx.fillStyle = rgb(48, 52, 60);
        } else if (frame) {
          ctx.fillStyle = rgb(70 + n, 42 + n * 0.7, 25 + n * 0.5);
        } else {
          const sh = plankSeam ? 0.66 : 1.0;
          ctx.fillStyle = rgb((138 + n) * sh, (88 + n * 0.7) * sh, (48 + n * 0.5) * sh);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 16. Snow-Dusted Pine Needle Foliage (64x64)
  const pineMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 24;
        ctx.fillStyle = rgb(24 + n * 0.5, 76 + n, 50 + n * 0.6);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 17. Rugged Fine-Block Mine Cliff Rock (128x128)
  const cliffRockMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const block = (Math.floor(x / 8) * 13 + Math.floor(y / 8) * 7) % 6;
        const seam = x % 8 === 0 || y % 8 === 0;
        const base = 74 + block * 10 + (rand() - 0.5) * 14;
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
      emissiveIntensity: 1.48,
    }),
    roundWindow: makeMat(roundWindowMap, {
      roughness: 0.3,
      emissive: 0xffc458,
      emissiveMap: roundWindowMap,
      emissiveIntensity: 1.52,
    }),
    furnaceFire: makeMat(furnaceFireMap, {
      roughness: 0.25,
      emissive: 0xff7b22,
      emissiveMap: furnaceFireMap,
      emissiveIntensity: 1.9,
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
    lanternGlass: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 1.58, 0.72), toneMapped: false }),
    garlandGreen: new THREE.MeshLambertMaterial({ color: 0x1b5c37 }),
    bowRed: new THREE.MeshLambertMaterial({ color: 0xc9262b }),
    fairyGold: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.55, 0.65), toneMapped: false }),
    fairyRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.65, 0.35, 0.3), toneMapped: false }),
    fairyGreen: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.55, 0.75), toneMapped: false }),
  };
}
