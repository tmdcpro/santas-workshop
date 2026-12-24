/* Santa Claws — Ultra-Fine 256x256 Nearest-Neighbor Micro-Voxel Pixel Textures
   Generates dense, fine-grained 256x256 / 512x512 pixel-art CanvasTextures (THREE.NearestFilter)
   matching the tiny-cube micro-voxel resolution and weathered surface details of the concept art:
   - Fine horizontal hewn cedar logs (12 narrow log courses per 256px tile with chinking & grain)
   - Fine weathered ashlar stone masonry (12 dressed stone courses per tile)
   - Ultra-fine snow-cracked cobblestones + organic snow-drifted road-curb blend texture (Yellow Circle!)
   - Weathered dark-slate roof shingles + patchy melted/windblown snow-on-shingle roof atlas (Orange Circles!)
   - Ultra-fine 24-course red chimney bricks, riveted copper, brass, multi-pane & circular quatrefoil windows.
*/

import * as THREE from "https://esm.sh/three@0.170.0";

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function makePixelCanvas(w, h, drawFn, repeatX = 1, repeatY = 1, isColor = true, clampX = false, clampY = false) {
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(cvs);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = clampX ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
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

  // 1. Ultra-Fine Horizontal Hewn Cedar Logs (256x256: 12 crisp narrow log courses per tile!)
  const cedarLogMap = makePixelCanvas(256, 256, (ctx, w, h) => {
    const logH = 21; // ~12 narrow fine courses across 256px
    for (let y = 0; y < h; y++) {
      const ly = y % logH;
      const logIdx = Math.floor(y / logH);
      let shade = 1.0;
      if (ly === 0 || ly === logH - 1) shade = 0.36;
      else if (ly === 1 || ly === logH - 2) shade = 0.68;
      else if (ly >= 4 && ly <= 8) shade = 1.15;
      else if (ly >= 15) shade = 0.80;

      const courseTint = ((logIdx * 7) % 3 - 1) * 11;
      for (let x = 0; x < w; x++) {
        const jointX = (logIdx * 67 + 28) % w;
        const isJoint = Math.abs(x - jointX) <= 0;
        const grain = Math.sin((x + logIdx * 31) * 0.22 + ly * 0.45) * 9 + (rand() - 0.5) * 14;
        const knot = ((x + logIdx * 43) % 89 === 0 && ly >= 6 && ly <= 12) ? -28 : 0;
        const jShade = isJoint ? 0.48 : shade;
        const baseR = 148 + courseTint;
        const baseG = 95 + courseTint * 0.65;
        const baseB = 54 + courseTint * 0.4;
        ctx.fillStyle = rgb(
          (baseR + grain + knot) * jShade,
          (baseG + grain * 0.7 + knot * 0.7) * jShade,
          (baseB + grain * 0.4 + knot * 0.5) * jShade
        );
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 2. Fine Dark Timber Trim / Beams / Skybridge Trusses (128x128)
  const darkTimberMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const plank = y % 16 === 0 ? 0.62 : 1.0;
        const g = (rand() - 0.5) * 14 + Math.sin(x * 0.28 + y * 0.12) * 6;
        const border = x === 0 || x === w - 1 || y === 0 || y === h - 1 ? 0.72 : 1.0;
        ctx.fillStyle = rgb((84 + g) * border * plank, (52 + g * 0.7) * border * plank, (32 + g * 0.5) * border * plank);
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
          ctx.fillStyle = rgb(52, 32, 18);
        } else {
          const ring = Math.sin(r * 1.25) * 17 + (rand() - 0.5) * 9;
          ctx.fillStyle = rgb(162 + ring, 114 + ring * 0.75, 68 + ring * 0.5);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 4. Ultra-Fine Weathered Ashlar Stone Masonry (256x256: 12 fine dressed stone courses per tile!)
  const stoneMasonryMap = makePixelCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = rgb(52, 57, 66);
    ctx.fillRect(0, 0, w, h);
    const rowH = 21;
    for (let ri = 0; ri < Math.ceil(h / rowH); ri++) {
      const ry = ri * rowH;
      const offset = (ri % 2) * 15;
      for (let bx = -24; bx < w + 24; bx += 30) {
        const x0 = bx + offset;
        const bw = 28;
        const bh = 19;
        const tint = (rand() - 0.5) * 34;
        const warm = rand() > 0.58 ? 11 : 0;
        const frosty = rand() < 0.09 ? 30 : 0;
        for (let y = 0; y < bh; y++) {
          for (let x = 0; x < bw; x++) {
            const px = (x0 + x + w) % w;
            const py = (ry + 1 + y) % h;
            const bevel = y <= 1 || x <= 1 ? 1.15 : y >= bh - 2 || x >= bw - 2 ? 0.74 : 1.0;
            const n = (rand() - 0.5) * 14;
            ctx.fillStyle = rgb(
              (122 + tint + warm + frosty + n) * bevel,
              (126 + tint + warm * 0.7 + frosty + n) * bevel,
              (135 + tint + frosty * 1.15 + n) * bevel
            );
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 5. Ultra-Fine Snow-Cracked Cobblestone Avenue (256x256: 24x20 miniature rounded cobbles!)
  const drawCobblesOnCtx = (ctx, w, h, edgeSnowBlend = false) => {
    // Frosty icy-snow mortar bed
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 14;
        ctx.fillStyle = rgb(206 + n, 222 + n, 240 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const rowH = 10;
    const colW = 12;
    for (let row = 0; row < Math.ceil(h / rowH); row++) {
      const off = (row % 2) * 6;
      for (let col = -1; col < Math.ceil(w / colW) + 1; col++) {
        const x0 = col * colW + off;
        const y0 = row * rowH;
        const cx = x0 + colW * 0.5;
        const cy = y0 + rowH * 0.5;
        const u = cx / w; // 0..1 across road width
        const v = cy / h; // 0..1 along road length

        // Organic windblown snow encroaching along BOTH road curbs (Yellow Circle fix!)
        let snowCover = rand() < 0.14;
        if (edgeSnowBlend) {
          const edgeDist = Math.min(u, 1 - u); // 0 at curbs, 0.5 at center
          const driftNoise =
            Math.sin(v * Math.PI * 6 + u * 8) * 0.055 +
            Math.cos(v * Math.PI * 14 - u * 11) * 0.032 +
            Math.sin(v * Math.PI * 2 + (u > 0.5 ? 2.1 : 0.4)) * 0.04;
          if (edgeDist < 0.16 + driftNoise) snowCover = true;
          else if (edgeDist < 0.25 + driftNoise && rand() < 0.55) snowCover = true;
        }

        const stoneTint = (rand() - 0.5) * 38;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < colW - 1; dx++) {
            if ((dx === 1 || dx === colW - 2) && (dy === 1 || dy === rowH - 2)) continue;
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy + h) % h;
            const bevel = dy === 1 ? 1.16 : dy === rowH - 2 ? 0.72 : 1.0;
            const n = (rand() - 0.5) * 11;
            if (snowCover) {
              const sDrift = Math.sin(px * 0.06 + py * 0.05) * 7;
              ctx.fillStyle = rgb(224 + sDrift + n * 0.5, 236 + sDrift + n * 0.5, 249 + sDrift * 0.5 + n * 0.3);
            } else {
              ctx.fillStyle = rgb((104 + stoneTint + n) * bevel, (115 + stoneTint + n) * bevel, (132 + stoneTint + n) * bevel);
            }
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
    // Soft feather snow drifts over the outer 12% curbs for seamless curb blending
    if (edgeSnowBlend) {
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const leftW = Math.floor(w * (0.11 + Math.sin(v * Math.PI * 6) * 0.035 + Math.cos(v * Math.PI * 14) * 0.02));
        const rightW = Math.floor(w * (0.12 + Math.cos(v * Math.PI * 6 + 1.4) * 0.04 + Math.sin(v * Math.PI * 12) * 0.02));
        for (let x = 0; x < leftW; x++) {
          const n = (rand() - 0.5) * 8;
          ctx.fillStyle = rgb(226 + n, 238 + n, 250 + n * 0.4);
          ctx.fillRect(x, y, 1, 1);
        }
        for (let x = w - rightW; x < w; x++) {
          const n = (rand() - 0.5) * 8;
          ctx.fillStyle = rgb(226 + n, 238 + n, 250 + n * 0.4);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  };

  const cobbleSnowMap = makePixelCanvas(256, 256, (ctx, w, h) => drawCobblesOnCtx(ctx, w, h, false));
  const cobbleRoadBlendedMap = makePixelCanvas(512, 512, (ctx, w, h) => drawCobblesOnCtx(ctx, w, h, true), 1, 5, true, true, false);

  // 6. Ultra-Fine Red Brick Chimney Courses (256x256: 24 miniature courses!)
  const brickMap = makePixelCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = rgb(146, 138, 132);
    ctx.fillRect(0, 0, w, h);
    const rowH = 10;
    const colW = 20;
    for (let row = 0; row < Math.ceil(h / rowH); row++) {
      const off = (row % 2) * 10;
      for (let col = -1; col < Math.ceil(w / colW) + 1; col++) {
        const x0 = col * colW + off;
        const y0 = row * rowH;
        const t = (rand() - 0.5) * 32;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < colW - 1; dx++) {
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy + h) % h;
            const bevel = dy === 1 ? 1.12 : dy === rowH - 2 ? 0.80 : 1.0;
            const n = (rand() - 0.5) * 10;
            ctx.fillStyle = rgb((152 + t + n) * bevel, (68 + t * 0.5 + n) * bevel, (50 + t * 0.4 + n) * bevel);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 7. Weathered Dark-Slate Wood/Stone Roof Shingles (256x256) — Exposed roof areas (Orange Circles!)
  const roofShingleMap = makePixelCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = rgb(36, 42, 52);
    ctx.fillRect(0, 0, w, h);
    const rowH = 12;
    const colW = 14;
    for (let row = 0; row < Math.ceil(h / rowH); row++) {
      const off = (row % 2) * 7;
      for (let col = -1; col < Math.ceil(w / colW) + 1; col++) {
        const x0 = col * colW + off;
        const y0 = row * rowH;
        const tint = (rand() - 0.5) * 24;
        const frosted = rand() < 0.14;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < colW - 1; dx++) {
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy + h) % h;
            const bevel = dy === rowH - 2 ? 0.65 : dy === 1 ? 1.15 : 1.0;
            const n = (rand() - 0.5) * 9;
            if (frosted && dy <= 4) {
              ctx.fillStyle = rgb(198 + n, 214 + n, 232 + n);
            } else {
              ctx.fillStyle = rgb((74 + tint + n) * bevel, (84 + tint + n) * bevel, (98 + tint + n) * bevel);
            }
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  });

  // 8. Patchy Melted/Windblown Snow-on-Shingle Roof (256x256) — Thick snow at ridges/eaves, exposed shingles mid-slope (Orange Circles!)
  const roofSnowPatchyMap = makePixelCanvas(256, 256, (ctx, w, h) => {
    // Base weathered dark slate shingles
    const rowH = 12;
    const colW = 14;
    ctx.fillStyle = rgb(36, 42, 52);
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < Math.ceil(h / rowH); row++) {
      const off = (row % 2) * 7;
      for (let col = -1; col < Math.ceil(w / colW) + 1; col++) {
        const x0 = col * colW + off;
        const y0 = row * rowH;
        const tint = (rand() - 0.5) * 24;
        for (let dy = 1; dy < rowH - 1; dy++) {
          for (let dx = 1; dx < colW - 1; dx++) {
            const px = (x0 + dx + w) % w;
            const py = (y0 + dy + h) % h;
            const bevel = dy === rowH - 2 ? 0.65 : dy === 1 ? 1.14 : 1.0;
            const n = (rand() - 0.5) * 9;
            ctx.fillStyle = rgb((74 + tint + n) * bevel, (84 + tint + n) * bevel, (98 + tint + n) * bevel);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      }
    }
    // Overlay windblown patchy white snow on edges + organic tongues (pixel-stepped at 4px micro-voxels!)
    for (let py = 0; py < h; py += 4) {
      for (let px = 0; px < w; px += 4) {
        const u = px / w;
        const v = py / h;
        const edgeBand = Math.min(v, 1 - v); // Snow thick along ridge & eaves
        const sideBand = Math.min(u, 1 - u); // Snow thick along gable edges
        const patchNoise =
          Math.sin(u * Math.PI * 4 + 0.6) * 0.14 +
          Math.cos(v * Math.PI * 3 - u * 4.5) * 0.12 +
          Math.sin((u + v) * Math.PI * 7) * 0.06;
        const isSnow = edgeBand < 0.22 + patchNoise * 0.6 || sideBand < 0.14 + patchNoise * 0.4 || patchNoise > 0.17;
        if (isSnow) {
          for (let dy = 0; dy < 4; dy++) {
            for (let dx = 0; dx < 4; dx++) {
              const n = (rand() - 0.5) * 10;
              ctx.fillStyle = rgb(224 + n, 236 + n, 249 + n * 0.5);
              ctx.fillRect(px + dx, py + dy, 1, 1);
            }
          }
        }
      }
    }
  }, 1, 1, true, false, true);

  // 9. Riveted Burnished Steampunk Copper (128x128)
  const copperMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const spec = Math.sin((x / w) * Math.PI) * 60;
        const seam = y % 24 === 0 ? -40 : y % 24 === 1 ? 28 : 0;
        const rivet = (y % 24 === 4) && x % 12 === 6 ? 38 : 0;
        const n = (rand() - 0.5) * 9;
        ctx.fillStyle = rgb(174 + spec + seam + rivet + n, 97 + spec * 0.65 + seam * 0.6 + rivet + n, 52 + spec * 0.4 + seam * 0.4 + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 10. Antique Steampunk Brass / Bronze (64x64)
  const brassMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sheen = Math.sin((x + y) * 0.18) * 24 + (rand() - 0.5) * 11;
        ctx.fillStyle = rgb(192 + sheen, 142 + sheen * 0.8, 66 + sheen * 0.45);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 11. Crisp Fine-Pixel Arctic Snow (128x128)
  const snowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const drift = Math.sin(x * 0.16 + y * 0.11) * 9 + Math.cos(x * 0.08 - y * 0.18) * 5 + (rand() - 0.5) * 9;
        ctx.fillStyle = rgb(225 + drift, 237 + drift * 0.85, 250 + drift * 0.45);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 12. Ultra-Fine Foreground Dirt-and-Snow Overhang Block (128x128 micro-stepped edge!)
  const dirtSnowSideMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let x = 0; x < w; x++) {
      const col = Math.floor(x / 4);
      const snowLip = 26 + Math.round(Math.sin(col * 0.9) * 8 + (col % 3 === 0 ? 6 : 0));
      for (let y = 0; y < h; y++) {
        const bx = Math.floor(x / 4);
        const by = Math.floor(y / 4);
        const blockVar = (((bx * 31 + by * 17) % 7) - 3) * 6;
        const n = (rand() - 0.5) * 12;
        if (y < snowLip) {
          const sh = y >= snowLip - 3 ? 0.84 : 1.0;
          ctx.fillStyle = rgb((228 + n * 0.4) * sh, (239 + n * 0.4) * sh, (251 + n * 0.3) * sh);
        } else {
          const dark = y < snowLip + 4 ? 0.70 : 1.0;
          ctx.fillStyle = rgb((112 + blockVar + n) * dark, (74 + blockVar * 0.7 + n * 0.7) * dark, (48 + blockVar * 0.5 + n * 0.5) * dark);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 13. Ultra-Fine Multi-Pane Warm Glowing Window (128x128)
  const warmWindowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 7 || x >= w - 7 || y < 7 || y >= h - 7;
        const muntin =
          Math.abs(x - 64) <= 2 ||
          Math.abs(x - 36) <= 1 ||
          Math.abs(x - 92) <= 1 ||
          Math.abs(y - 64) <= 2 ||
          Math.abs(y - 36) <= 1 ||
          Math.abs(y - 92) <= 1;
        if (frame || muntin) {
          const n = (rand() - 0.5) * 12;
          ctx.fillStyle = rgb(66 + n, 40 + n * 0.7, 23 + n * 0.5);
        } else {
          const dist = Math.hypot((x - 64) / 56, (y - 68) / 56);
          const hot = Math.max(0, 1 - dist * 0.74);
          const n = (rand() - 0.5) * 8;
          ctx.fillStyle = rgb(255, 180 + hot * 68 + n, 76 + hot * 124 + n);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 14. True Circular Quatrefoil Glowing Attic Gable Window (128x128 with transparent corners!)
  const roundWindowMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    const c = 63.5;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 58) {
          ctx.fillStyle = "rgba(0,0,0,0)";
        } else if (r > 48 || Math.abs(x - c) <= 3.5 || Math.abs(y - c) <= 3.5) {
          ctx.fillStyle = rgb(62, 38, 20);
        } else {
          const hot = Math.max(0, 1 - r / 48);
          ctx.fillStyle = rgb(255, 196 + hot * 54, 88 + hot * 120);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 15. Fine Roaring Furnace Firebox Grate (128x128 blazing embers + arched iron bars!)
  const furnaceFireMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const arch = y < 34 && Math.hypot((x - 64) / 52, (y - 34) / 34) > 1.0;
        const grate = y > 88 && x % 14 < 3;
        const rim = x < 10 || x > 117 || y < 8 || arch;
        if (rim || grate) {
          const n = (rand() - 0.5) * 10;
          ctx.fillStyle = rgb(42 + n, 44 + n, 52 + n);
        } else {
          const d = Math.hypot((x - 64) / 48, (y - 76) / 52);
          const hot = Math.max(0, 1 - d * 0.84);
          const flicker = Math.sin(x * 0.22 + y * 0.16) * 12;
          ctx.fillStyle = rgb(255, 114 + hot * 136 + flicker, 22 + hot * 170);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 16. Fine Wooden Shipping Crate (128x128)
  const crateMap = makePixelCanvas(128, 128, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const frame = x < 12 || x >= w - 12 || y < 12 || y >= h - 12;
        const diag = Math.abs(x - y) <= 7;
        const seam = y % 18 === 0 && !frame;
        const nail = ((x === 6 || x === w - 7) && (y === 6 || y === h - 7)) ? -40 : 0;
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

  // 17. Fine Planked Timber Workshop Door (64x128)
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

  // 18. Snow-Dusted Pine Needle Foliage (64x64)
  const pineMap = makePixelCanvas(64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = (rand() - 0.5) * 24;
        ctx.fillStyle = rgb(24 + n * 0.5, 76 + n, 50 + n * 0.6);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 19. Rugged Fine-Block Mine Cliff Rock (128x128)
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
      transparent: Boolean(opts.transparent),
      alphaTest: opts.alphaTest ?? 0,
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
    cobbleRoadBlended: makeMat(cobbleRoadBlendedMap, { roughness: 0.90 }),
    brick: makeMat(brickMap, { roughness: 0.90 }),
    roofShingle: makeMat(roofShingleMap, { roughness: 0.92 }),
    roofSnowPatchy: makeMat(roofSnowPatchyMap, { roughness: 0.88 }),
    copper: makeMat(copperMap, { roughness: 0.36, metalness: 0.45 }),
    brass: makeMat(brassMap, { roughness: 0.42, metalness: 0.38 }),
    snow: makeMat(snowMap, { roughness: 0.84 }),
    dirtSnowSide: makeMat(dirtSnowSideMap, { roughness: 0.92 }),
    warmWindow: makeMat(warmWindowMap, {
      roughness: 0.3,
      emissive: 0xffb84d,
      emissiveMap: warmWindowMap,
      emissiveIntensity: 1.5,
    }),
    roundWindow: makeMat(roundWindowMap, {
      roughness: 0.3,
      transparent: true,
      alphaTest: 0.3,
      emissive: 0xffc458,
      emissiveMap: roundWindowMap,
      emissiveIntensity: 1.55,
    }),
    furnaceFire: makeMat(furnaceFireMap, {
      roughness: 0.25,
      emissive: 0xff7b22,
      emissiveMap: furnaceFireMap,
      emissiveIntensity: 1.95,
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
    fairyGold: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 1.62, 0.72), toneMapped: false }),
    fairyRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.65, 0.35, 0.3), toneMapped: false }),
    fairyGreen: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.55, 0.75), toneMapped: false }),
  };
}
