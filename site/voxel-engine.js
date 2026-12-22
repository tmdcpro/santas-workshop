/* Santa Claws Micro-Voxel Engine v2 (MIT)
   Zero-dependency Three.js micro-voxel engine with:
   - Dense 3D micro-voxel grids with procedural material palettes & HDR selective bloom colors
   - Face culling + authentic 4-level Per-Vertex Voxel Ambient Occlusion (AO) with quad-diagonal flipping
   - Multi-zone 3rd-person player collision & smooth stair-stepping (interiors + exterior village)
   - Minecraft .mcfunction schematic exporter (analogue build export)
   - Optional MagicaVoxel (.vox) loader hook via Three.js VOXLoader
*/

import * as THREE from "https://esm.sh/three@0.170.0";

const FACES = [
  // +X (right)
  {
    dir: [1, 0, 0],
    corners: [
      { pos: [1, 0, 1], s1: [1, -1, 0], s2: [1, 0, 1], c: [1, -1, 1] },
      { pos: [1, 0, 0], s1: [1, -1, 0], s2: [1, 0, -1], c: [1, -1, -1] },
      { pos: [1, 1, 0], s1: [1, 1, 0], s2: [1, 0, -1], c: [1, 1, -1] },
      { pos: [1, 1, 1], s1: [1, 1, 0], s2: [1, 0, 1], c: [1, 1, 1] },
    ],
    shade: 0.90,
  },
  // -X (left)
  {
    dir: [-1, 0, 0],
    corners: [
      { pos: [0, 0, 0], s1: [-1, -1, 0], s2: [-1, 0, -1], c: [-1, -1, -1] },
      { pos: [0, 0, 1], s1: [-1, -1, 0], s2: [-1, 0, 1], c: [-1, -1, 1] },
      { pos: [0, 1, 1], s1: [-1, 1, 0], s2: [-1, 0, 1], c: [-1, 1, 1] },
      { pos: [0, 1, 0], s1: [-1, 1, 0], s2: [-1, 0, -1], c: [-1, 1, -1] },
    ],
    shade: 0.84,
  },
  // +Y (top)
  {
    dir: [0, 1, 0],
    corners: [
      { pos: [0, 1, 1], s1: [-1, 1, 0], s2: [0, 1, 1], c: [-1, 1, 1] },
      { pos: [1, 1, 1], s1: [1, 1, 0], s2: [0, 1, 1], c: [1, 1, 1] },
      { pos: [1, 1, 0], s1: [1, 1, 0], s2: [0, 1, -1], c: [1, 1, -1] },
      { pos: [0, 1, 0], s1: [-1, 1, 0], s2: [0, 1, -1], c: [-1, 1, -1] },
    ],
    shade: 1.0,
  },
  // -Y (bottom)
  {
    dir: [0, -1, 0],
    corners: [
      { pos: [0, 0, 0], s1: [-1, -1, 0], s2: [0, -1, -1], c: [-1, -1, -1] },
      { pos: [1, 0, 0], s1: [1, -1, 0], s2: [0, -1, -1], c: [1, -1, -1] },
      { pos: [1, 0, 1], s1: [1, -1, 0], s2: [0, -1, 1], c: [1, -1, 1] },
      { pos: [0, 0, 1], s1: [-1, -1, 0], s2: [0, -1, 1], c: [-1, -1, 1] },
    ],
    shade: 0.64,
  },
  // +Z (front)
  {
    dir: [0, 0, 1],
    corners: [
      { pos: [0, 0, 1], s1: [-1, 0, 1], s2: [0, -1, 1], c: [-1, -1, 1] },
      { pos: [1, 0, 1], s1: [1, 0, 1], s2: [0, -1, 1], c: [1, -1, 1] },
      { pos: [1, 1, 1], s1: [1, 0, 1], s2: [0, 1, 1], c: [1, 1, 1] },
      { pos: [0, 1, 1], s1: [-1, 0, 1], s2: [0, 1, 1], c: [-1, 1, 1] },
    ],
    shade: 0.94,
  },
  // -Z (back)
  {
    dir: [0, 0, -1],
    corners: [
      { pos: [1, 0, 0], s1: [1, 0, -1], s2: [0, -1, -1], c: [1, -1, -1] },
      { pos: [0, 0, 0], s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
      { pos: [0, 1, 0], s1: [-1, 0, -1], s2: [0, 1, -1], c: [-1, 1, -1] },
      { pos: [1, 1, 0], s1: [1, 0, -1], s2: [0, 1, -1], c: [1, 1, -1] },
    ],
    shade: 0.80,
  },
];

// 4-level crisp MagicaVoxel ambient occlusion curve
const AO_CURVE = [0.46, 0.68, 0.85, 1.0];

function hash3(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

const MINECRAFT_BLOCK_MAP = {
  snow: "minecraft:snow_block",
  snowShadow: "minecraft:packed_ice",
  cobble: "minecraft:cobblestone",
  cobbleDark: "minecraft:mossy_cobblestone",
  pineLeaf: "minecraft:spruce_leaves",
  pineDark: "minecraft:spruce_leaves",
  timberDark: "minecraft:dark_oak_log",
  timberMid: "minecraft:spruce_log",
  plankLight: "minecraft:oak_planks",
  plankWarm: "minecraft:spruce_planks",
  plaster: "minecraft:birch_planks",
  stone: "minecraft:stone_bricks",
  brick: "minecraft:bricks",
  shingle: "minecraft:dark_oak_planks",
  crimson: "minecraft:red_wool",
  garland: "minecraft:spruce_leaves",
  gold: "minecraft:gold_block",
  brass: "minecraft:raw_gold_block",
  iron: "minecraft:iron_block",
  beltRubber: "minecraft:black_concrete",
  parchment: "minecraft:sandstone",
  rugRed: "minecraft:red_carpet",
  rugGold: "minecraft:yellow_carpet",
  frostGlow: "minecraft:sea_lantern",
  lanternGlow: "minecraft:ochre_froglight",
  fireCore: "minecraft:shroomlight",
  fireOrange: "minecraft:magma_block",
  bulbRed: "minecraft:redstone_lamp",
  bulbGold: "minecraft:glowstone",
  screenGlow: "minecraft:sea_lantern",
  vaultGlow: "minecraft:glowstone",
  windowWarm: "minecraft:ochre_froglight",
};

export class VoxelPalette {
  constructor() {
    this.entries = [null]; // 0 = empty air
    this.byName = new Map();
  }

  add(name, hexColor, opts = {}) {
    if (this.byName.has(name)) return this.byName.get(name);
    const id = this.entries.length;
    const c = new THREE.Color(hexColor);
    this.entries.push({
      id,
      name,
      r: c.r,
      g: c.g,
      b: c.b,
      emissive: Boolean(opts.emissive),
      bloom: opts.bloom ?? (opts.emissive ? 1.55 : 1.0),
      transparent: Boolean(opts.transparent),
      solid: opts.solid !== false,
      jitter: opts.jitter ?? 0.032,
    });
    this.byName.set(name, id);
    return id;
  }

  get(id) {
    return this.entries[id] || null;
  }

  id(name) {
    return this.byName.get(name) || 0;
  }
}

export class VoxelGrid {
  constructor(sizeX, sizeY, sizeZ, voxelSize = 0.25, palette = new VoxelPalette()) {
    this.sx = sizeX;
    this.sy = sizeY;
    this.sz = sizeZ;
    this.voxelSize = voxelSize;
    this.palette = palette;
    this.data = new Uint16Array(sizeX * sizeY * sizeZ);
    this.originX = -(sizeX * voxelSize) / 2;
    this.originY = 0;
    this.originZ = -(sizeZ * voxelSize) / 2;
    this.solidCount = 0;
  }

  idx(x, y, z) {
    return x + this.sx * (z + this.sz * y);
  }

  inBounds(x, y, z) {
    return x >= 0 && x < this.sx && y >= 0 && y < this.sy && z >= 0 && z < this.sz;
  }

  set(x, y, z, matId) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (!this.inBounds(ix, iy, iz)) return;
    const i = this.idx(ix, iy, iz);
    const prev = this.data[i];
    if (prev === 0 && matId !== 0) this.solidCount++;
    else if (prev !== 0 && matId === 0) this.solidCount--;
    this.data[i] = matId;
  }

  get(x, y, z) {
    if (x < 0 || x >= this.sx || y < 0 || y >= this.sy || z < 0 || z >= this.sz) return 0;
    return this.data[x + this.sx * (z + this.sz * y)];
  }

  isOpaque(x, y, z) {
    const id = this.get(x, y, z);
    if (id === 0) return false;
    const mat = this.palette.entries[id];
    return mat && !mat.transparent;
  }

  isSolid(x, y, z) {
    const id = this.get(x, y, z);
    if (id === 0) return false;
    const mat = this.palette.entries[id];
    return mat && mat.solid;
  }

  voxelToWorld(vx, vy, vz) {
    return new THREE.Vector3(
      this.originX + (vx + 0.5) * this.voxelSize,
      this.originY + vy * this.voxelSize,
      this.originZ + (vz + 0.5) * this.voxelSize
    );
  }

  worldToVoxel(wx, wy, wz) {
    return [
      Math.floor((wx - this.originX) / this.voxelSize),
      Math.floor((wy - this.originY) / this.voxelSize),
      Math.floor((wz - this.originZ) / this.voxelSize),
    ];
  }

  containsWorldXZ(wx, wz, margin = 0.25) {
    const minX = this.originX + margin;
    const maxX = this.originX + this.sx * this.voxelSize - margin;
    const minZ = this.originZ + margin;
    const maxZ = this.originZ + this.sz * this.voxelSize - margin;
    return wx >= minX && wx <= maxX && wz >= minZ && wz <= maxZ;
  }

  fillBox(x0, y0, z0, x1, y1, z1, matOrFn) {
    const minX = Math.max(0, Math.floor(Math.min(x0, x1)));
    const maxX = Math.min(this.sx - 1, Math.floor(Math.max(x0, x1)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1)));
    const maxY = Math.min(this.sy - 1, Math.floor(Math.max(y0, y1)));
    const minZ = Math.max(0, Math.floor(Math.min(z0, z1)));
    const maxZ = Math.min(this.sz - 1, Math.floor(Math.max(z0, z1)));
    const isFn = typeof matOrFn === "function";
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const m = isFn ? matOrFn(x, y, z) : matOrFn;
          if (m !== undefined && m !== null) this.set(x, y, z, m);
        }
      }
    }
  }

  carveBox(x0, y0, z0, x1, y1, z1) {
    this.fillBox(x0, y0, z0, x1, y1, z1, 0);
  }

  fillSphere(cx, cy, cz, r, matOrFn) {
    const r2 = r * r;
    const isFn = typeof matOrFn === "function";
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dz = z - cz;
          if (dx * dx + dy * dy + dz * dz <= r2) {
            const m = isFn ? matOrFn(x, y, z) : matOrFn;
            if (m !== undefined && m !== null) this.set(x, y, z, m);
          }
        }
      }
    }
  }

  fillCone(cx, y0, cz, height, rBottom, rTop, matOrFn) {
    const isFn = typeof matOrFn === "function";
    for (let dy = 0; dy < height; dy++) {
      const t = height > 1 ? dy / (height - 1) : 0;
      const r = rBottom + (rTop - rBottom) * t;
      const r2 = r * r;
      const y = Math.floor(y0 + dy);
      for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const dx = x - cx;
          const dz = z - cz;
          if (dx * dx + dz * dz <= r2) {
            const m = isFn ? matOrFn(x, y, z, dy) : matOrFn;
            if (m !== undefined && m !== null) this.set(x, y, z, m);
          }
        }
      }
    }
  }

  buildArchedWindow(cx, y0, cz, width, height, frameMat, glassMat, facing = "z") {
    const halfW = Math.floor(width / 2);
    const archStart = Math.max(2, height - halfW);
    for (let dy = 0; dy < height; dy++) {
      for (let du = -halfW; du <= halfW; du++) {
        let inside = true;
        if (dy >= archStart) {
          const ay = dy - archStart;
          inside = du * du + ay * ay <= (halfW + 0.35) * (halfW + 0.35);
        }
        if (!inside) continue;
        const isBorder =
          Math.abs(du) === halfW ||
          dy === 0 ||
          (dy >= archStart && du * du + (dy - archStart) * (dy - archStart) >= (halfW - 0.85) * (halfW - 0.85));
        const isMullion = du === 0 || dy === Math.floor(archStart / 2) || dy === archStart;
        const mat = isBorder || isMullion ? frameMat : glassMat;
        if (facing === "z") this.set(cx + du, y0 + dy, cz, mat);
        else this.set(cx, y0 + dy, cz + du, mat);
      }
    }
  }

  /**
   * Resolves 3rd-person player movement across BOTH this dense interior voxel grid
   * AND the wider exterior North Pole Village (with circular/box building colliders).
   */
  resolveWorldMove(
    pos,
    targetX,
    targetZ,
    villageColliders = [],
    worldBounds = { minX: -32, maxX: 32, minZ: -14, maxZ: 34 },
    radiusWorld = 0.28,
    heightWorld = 1.15,
    maxStepVoxels = 2
  ) {
    const vs = this.voxelSize;
    const heightVox = Math.max(2, Math.ceil(heightWorld / vs));
    const currentFootY = Math.round((pos.y - this.originY) / vs);
    const villageGroundY = 0.5; // matches y=2 top surface of voxel ground

    const hitsCollider = (wx, wz) => {
      if (wx < worldBounds.minX || wx > worldBounds.maxX || wz < worldBounds.minZ || wz > worldBounds.maxZ) {
        return true;
      }
      for (const col of villageColliders) {
        if (
          wx + radiusWorld > col.minX &&
          wx - radiusWorld < col.maxX &&
          wz + radiusWorld > col.minZ &&
          wz - radiusWorld < col.maxZ
        ) {
          return true;
        }
      }
      return false;
    };

    const isSpaceFree = (wx, footVy, wz) => {
      if (hitsCollider(wx, wz)) return false;
      if (!this.containsWorldXZ(wx, wz, 0.35)) {
        return footVy >= 2;
      }
      const checks = [
        [wx - radiusWorld, wz - radiusWorld],
        [wx + radiusWorld, wz - radiusWorld],
        [wx - radiusWorld, wz + radiusWorld],
        [wx + radiusWorld, wz + radiusWorld],
        [wx, wz],
      ];
      for (const [cx, cz] of checks) {
        if (!this.containsWorldXZ(cx, cz, 0.05)) continue;
        const vx = Math.floor((cx - this.originX) / vs);
        const vz = Math.floor((cz - this.originZ) / vs);
        for (let dy = 0; dy < heightVox; dy++) {
          if (this.isSolid(vx, footVy + dy, vz)) return false;
        }
      }
      return true;
    };

    const findFloorBelow = (wx, startVy, wz) => {
      if (!this.containsWorldXZ(wx, wz, 0.1)) return villageGroundY;
      const vx = Math.floor((wx - this.originX) / vs);
      const vz = Math.floor((wz - this.originZ) / vs);
      for (let y = Math.min(this.sy - 1, startVy); y >= 0; y--) {
        if (this.isSolid(vx, y - 1, vz)) {
          return this.originY + y * vs;
        }
      }
      return villageGroundY;
    };

    let nextX = pos.x;
    let nextZ = pos.z;
    let nextFootVy = currentFootY;

    const tryMove = (tx, tz) => {
      for (let step = 0; step <= maxStepVoxels; step++) {
        if (isSpaceFree(tx, currentFootY + step, tz)) {
          return { ok: true, footVy: currentFootY + step };
        }
      }
      return { ok: false, footVy: currentFootY };
    };

    const both = tryMove(targetX, targetZ);
    if (both.ok) {
      nextX = targetX;
      nextZ = targetZ;
      nextFootVy = both.footVy;
    } else {
      const onlyX = tryMove(targetX, pos.z);
      if (onlyX.ok) {
        nextX = targetX;
        nextFootVy = onlyX.footVy;
      }
      const onlyZ = tryMove(nextX, targetZ);
      if (onlyZ.ok) {
        nextZ = targetZ;
        nextFootVy = onlyZ.footVy;
      }
    }

    const groundY = findFloorBelow(nextX, nextFootVy + 1, nextZ);
    return { x: nextX, z: nextZ, groundY };
  }

  /**
   * Builds optimized Three.js BufferGeometry with interior face culling,
   * AO-preserving 2D Greedy Quad Merging, 4-level Per-Vertex Voxel Ambient Occlusion,
   * HDR selective bloom colors on emissive voxels, and blazing-fast MeshLambertMaterial.
   */
  buildMesh(opts = {}) {
    const vs = this.voxelSize;
    const enableAO = opts.ao !== false;
    const dims = [this.sx, this.sy, this.sz];
    const origin = [this.originX, this.originY, this.originZ];

    const opaque = { pos: [], norm: [], col: [], idx: [] };
    const emissive = { pos: [], norm: [], col: [], idx: [] };

    const faceShade = [
      [0.84, 0.90], // -X, +X
      [0.64, 1.00], // -Y, +Y
      [0.80, 0.94], // -Z, +Z
    ];

    const computeCornerAO = (x, y, z, d, u, v, side, su, sv) => {
      if (!enableAO) return 3;
      const p1 = [x, y, z];
      p1[d] += side;
      p1[u] += su;
      const s1 = this.isOpaque(p1[0], p1[1], p1[2]) ? 1 : 0;

      const p2 = [x, y, z];
      p2[d] += side;
      p2[v] += sv;
      const s2 = this.isOpaque(p2[0], p2[1], p2[2]) ? 1 : 0;

      if (s1 && s2) return 0;

      const pc = [x, y, z];
      pc[d] += side;
      pc[u] += su;
      pc[v] += sv;
      const c = this.isOpaque(pc[0], pc[1], pc[2]) ? 1 : 0;
      return 3 - (s1 + s2 + c);
    };

    let faceCount = 0;

    // 6-direction AO-preserving Greedy Mesher
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3;
      const v = (d + 2) % 3;
      const dimD = dims[d];
      const dimU = dims[u];
      const dimV = dims[v];
      const mask = new Int32Array(dimU * dimV);

      for (const side of [-1, 1]) {
        const shade = faceShade[d][side > 0 ? 1 : 0];
        const norm = [0, 0, 0];
        norm[d] = side;
        const planeOffset = side > 0 ? 1 : 0;

        for (let slice = 0; slice < dimD; slice++) {
          mask.fill(0);
          const pos = [0, 0, 0];
          pos[d] = slice;

          // Populate 2D face visibility + AO mask for this slice
          for (let iv = 0; iv < dimV; iv++) {
            pos[v] = iv;
            for (let iu = 0; iu < dimU; iu++) {
              pos[u] = iu;
              const matId = this.get(pos[0], pos[1], pos[2]);
              if (matId === 0) continue;
              const mat = this.palette.entries[matId];
              if (!mat) continue;

              const nPos = [pos[0], pos[1], pos[2]];
              nPos[d] += side;
              const nId = this.get(nPos[0], nPos[1], nPos[2]);
              if (nId !== 0) {
                const nMat = this.palette.entries[nId];
                if (nMat && !nMat.transparent) continue;
                if (mat.transparent && nId === matId) continue;
              }

              // Corners in (du, dv) order: (0,0), (1,0), (1,1), (0,1)
              const ao0 = mat.emissive ? 3 : computeCornerAO(pos[0], pos[1], pos[2], d, u, v, side, -1, -1);
              const ao1 = mat.emissive ? 3 : computeCornerAO(pos[0], pos[1], pos[2], d, u, v, side, 1, -1);
              const ao2 = mat.emissive ? 3 : computeCornerAO(pos[0], pos[1], pos[2], d, u, v, side, 1, 1);
              const ao3 = mat.emissive ? 3 : computeCornerAO(pos[0], pos[1], pos[2], d, u, v, side, -1, 1);

              // Subtle 2-bit deterministic texture bucket on jittered materials preserves hand-crafted voxel look while still greedy-merging!
              const texBucket = mat.jitter > 0.045 ? ((pos[0] * 3 + pos[1] * 5 + pos[2] * 7) & 1) : 0;
              mask[iu + iv * dimU] = (matId << 10) | (texBucket << 8) | (ao0 << 6) | (ao1 << 4) | (ao2 << 2) | ao3;
            }
          }

          // Greedy rectangle merge over the 2D slice mask
          for (let iv = 0; iv < dimV; iv++) {
            for (let iu = 0; iu < dimU; ) {
              const key = mask[iu + iv * dimU];
              if (key === 0) {
                iu++;
                continue;
              }
              const matId = key >>> 10;
              const texBucket = (key >>> 8) & 1;
              const ao0 = (key >>> 6) & 3;
              const ao1 = (key >>> 4) & 3;
              const ao2 = (key >>> 2) & 3;
              const ao3 = key & 3;
              const uniformAO = ao0 === ao1 && ao1 === ao2 && ao2 === ao3;

              let w = 1;
              let h = 1;
              if (uniformAO) {
                while (iu + w < dimU && mask[iu + w + iv * dimU] === key) w++;
                outer: while (iv + h < dimV) {
                  for (let k = 0; k < w; k++) {
                    if (mask[iu + k + (iv + h) * dimU] !== key) break outer;
                  }
                  h++;
                }
              }

              // Clear merged rectangle from mask
              for (let dv = 0; dv < h; dv++) {
                for (let du = 0; du < w; du++) {
                  mask[iu + du + (iv + dv) * dimU] = 0;
                }
              }

              const mat = this.palette.entries[matId];
              const target = mat.emissive ? emissive : opaque;
              const jit = texBucket ? -mat.jitter * 0.65 : mat.jitter * 0.25;
              const baseIndex = target.pos.length / 3;

              // Exact CCW corners in (u, v):
              // For +side: (0,0), (w,0), (w,h), (0,h) -> e_u x e_v = +e_d
              // For -side: (0,0), (0,h), (w,h), (w,0) -> e_v x e_u = -e_d
              const quadCorners =
                side > 0
                  ? [
                      [0, 0, ao0],
                      [w, 0, ao1],
                      [w, h, ao2],
                      [0, h, ao3],
                    ]
                  : [
                      [0, 0, ao0],
                      [0, h, ao3],
                      [w, h, ao2],
                      [w, 0, ao1],
                    ];

              for (let c = 0; c < 4; c++) {
                const [cu, cv, cao] = quadCorners[c];
                const vtx = [0, 0, 0];
                vtx[d] = origin[d] + (slice + planeOffset) * vs;
                vtx[u] = origin[u] + (iu + cu) * vs;
                vtx[v] = origin[v] + (iv + cv) * vs;
                target.pos.push(vtx[0], vtx[1], vtx[2]);
                target.norm.push(norm[0], norm[1], norm[2]);

                if (mat.emissive) {
                  const boost = mat.bloom || 1.55;
                  target.col.push(mat.r * boost, mat.g * boost, mat.b * boost);
                } else {
                  const lightFactor = AO_CURVE[cao] * shade;
                  target.col.push(
                    Math.min(1, Math.max(0, (mat.r + jit) * lightFactor)),
                    Math.min(1, Math.max(0, (mat.g + jit) * lightFactor)),
                    Math.min(1, Math.max(0, (mat.b + jit) * lightFactor))
                  );
                }
              }

              // Flip diagonal to prevent AO interpolation anisotropy
              const ca = quadCorners[0][2];
              const cb = quadCorners[1][2];
              const cc = quadCorners[2][2];
              const cd = quadCorners[3][2];
              if (ca + cc > cb + cd) {
                target.idx.push(
                  baseIndex, baseIndex + 1, baseIndex + 2,
                  baseIndex, baseIndex + 2, baseIndex + 3
                );
              } else {
                target.idx.push(
                  baseIndex + 1, baseIndex + 2, baseIndex + 3,
                  baseIndex + 1, baseIndex + 3, baseIndex
                );
              }
              faceCount++;
              iu += w;
            }
          }
        }
      }
    }

    const group = new THREE.Group();
    group.userData.voxelStats = { solidVoxels: this.solidCount, exposedQuads: faceCount };

    if (opaque.pos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(opaque.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(opaque.norm, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(opaque.col, 3));
      geo.setIndex(opaque.idx);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
        })
      );
      mesh.castShadow = opts.castShadow !== false;
      mesh.receiveShadow = opts.receiveShadow !== false;
      group.add(mesh);
    }

    if (emissive.pos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(emissive.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(emissive.norm, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(emissive.col, 3));
      geo.setIndex(emissive.idx);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          toneMapped: false,
        })
      );
      group.add(mesh);
    }

    return group;
  }

  /**
   * Exports exposed surface voxels as Minecraft Java Edition .mcfunction `setblock` commands
   * so Santa Claws' Workshop can also be spawned inside a Minecraft Christmas Village world!
   */
  exportToMinecraftFunction(maxCommands = 12000) {
    const lines = [
      "# Santa Claws 3D Micro-Voxel Workshop — Minecraft .mcfunction Blueprint",
      "# Place in <world>/datapacks/santa_claws/data/santaclaws/function/workshop.mcfunction",
      "# Run in-game: /function santaclaws:workshop",
    ];
    let count = 0;
    const cx = Math.floor(this.sx / 2);
    const cz = Math.floor(this.sz / 2);
    for (let y = 0; y < this.sy && count < maxCommands; y++) {
      for (let z = 0; z < this.sz && count < maxCommands; z++) {
        for (let x = 0; x < this.sx && count < maxCommands; x++) {
          const id = this.get(x, y, z);
          if (id === 0) continue;
          // Only export surface voxels to keep .mcfunction compact
          if (
            this.get(x + 1, y, z) &&
            this.get(x - 1, y, z) &&
            this.get(x, y + 1, z) &&
            this.get(x, y - 1, z) &&
            this.get(x, y, z + 1) &&
            this.get(x, y, z - 1)
          ) {
            continue;
          }
          const mat = this.palette.entries[id];
          const block = (mat && MINECRAFT_BLOCK_MAP[mat.name]) || "minecraft:spruce_planks";
          lines.push(`setblock ~${x - cx} ~${y} ~${z - cz} ${block}`);
          count++;
        }
      }
    }
    return lines.join("\n") + "\n";
  }
}

export function createVoxelModel(sx, sy, sz, voxelSize, buildFn, meshOpts = {}) {
  const palette = new VoxelPalette();
  const grid = new VoxelGrid(sx, sy, sz, voxelSize, palette);
  buildFn(grid, palette);
  return grid.buildMesh({ ao: true, roughness: 0.78, ...meshOpts });
}

export async function loadMagicaVoxelProp(url, scale = 0.08) {
  const { VOXLoader, VOXMesh } = await import(
    "https://esm.sh/three@0.170.0/examples/jsm/loaders/VOXLoader.js"
  );
  return new Promise((resolve, reject) => {
    const loader = new VOXLoader();
    loader.load(
      url,
      (chunks) => {
        const group = new THREE.Group();
        for (const chunk of chunks) {
          const mesh = new VOXMesh(chunk);
          mesh.scale.setScalar(scale);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          group.add(mesh);
        }
        resolve(group);
      },
      undefined,
      reject
    );
  });
}
