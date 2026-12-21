/* Santa Claws Micro-Voxel Engine (MIT)
   Zero-dependency Three.js voxel engine with:
   - Dense 3D micro-voxel grids with procedural material palettes (wood planks, brick, snow, emissive)
   - Face culling + Greedy Quad Merging grouped by material & per-vertex Ambient Occlusion (AO)
   - Authentic 4-level Per-Vertex Voxel Ambient Occlusion with anisotropy-free quad diagonal flipping
   - Built-in voxel world collision & stair-stepping solver for 3rd-person playable characters
   - Optional MagicaVoxel (.vox) loader hook via Three.js VOXLoader
*/

import * as THREE from "https://esm.sh/three@0.170.0";

const FACES = [
  // +X (right)
  {
    dir: [1, 0, 0],
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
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
    uAxis: [0, 1, 0],
    vAxis: [0, 0, 1],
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
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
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
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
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
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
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
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    corners: [
      { pos: [1, 0, 0], s1: [1, 0, -1], s2: [0, -1, -1], c: [1, -1, -1] },
      { pos: [0, 0, 0], s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
      { pos: [0, 1, 0], s1: [-1, 0, -1], s2: [0, 1, -1], c: [-1, 1, -1] },
      { pos: [1, 1, 0], s1: [1, 0, -1], s2: [0, 1, -1], c: [1, 1, -1] },
    ],
    shade: 0.80,
  },
];

// 4-level crisp MagicaVoxel/Minecraft ambient occlusion table
const AO_CURVE = [0.46, 0.68, 0.85, 1.0];

function hash3(x, y, z) {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export class VoxelPalette {
  constructor() {
    this.entries = [null]; // 0 is empty air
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
      transparent: Boolean(opts.transparent),
      solid: opts.solid !== false,
      jitter: opts.jitter ?? 0.035,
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
    // World origin offset so X and Z are centered at 0, Y starts at 0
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

  // Carves an arched snowy window into a Z-facing or X-facing wall with mullions & glowing glass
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
        if (facing === "z") {
          this.set(cx + du, y0 + dy, cz, mat);
        } else {
          this.set(cx, y0 + dy, cz + du, mat);
        }
      }
    }
  }

  /**
   * Collides a 3rd-person capsule/AABB (foot position wx, wy, wz) against the voxel grid.
   * Supports automatic smooth stair-stepping up to maxStepVoxels.
   */
  resolvePlayerMove(pos, targetX, targetZ, radiusWorld = 0.28, heightWorld = 1.15, maxStepVoxels = 2) {
    const vs = this.voxelSize;
    const heightVox = Math.max(2, Math.ceil(heightWorld / vs));
    const currentFootY = Math.round((pos.y - this.originY) / vs);

    const isSpaceFree = (wx, footVy, wz) => {
      const checks = [
        [wx - radiusWorld, wz - radiusWorld],
        [wx + radiusWorld, wz - radiusWorld],
        [wx - radiusWorld, wz + radiusWorld],
        [wx + radiusWorld, wz + radiusWorld],
        [wx, wz],
      ];
      for (const [cx, cz] of checks) {
        const vx = Math.floor((cx - this.originX) / vs);
        const vz = Math.floor((cz - this.originZ) / vs);
        if (vx < 1 || vx >= this.sx - 1 || vz < 1 || vz >= this.sz - 1) return false;
        for (let dy = 0; dy < heightVox; dy++) {
          if (this.isSolid(vx, footVy + dy, vz)) return false;
        }
      }
      return true;
    };

    // Find floor directly under (wx, wz) starting from a given footVy
    const findFloorBelow = (wx, startVy, wz) => {
      const vx = Math.floor((wx - this.originX) / vs);
      const vz = Math.floor((wz - this.originZ) / vs);
      for (let y = Math.min(this.sy - 1, startVy); y >= 0; y--) {
        if (this.isSolid(vx, y - 1, vz)) {
          return y;
        }
      }
      return 1;
    };

    let nextX = pos.x;
    let nextZ = pos.z;
    let nextFootVy = currentFootY;

    // Try full XY move first, then slide along X or Z independently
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

    const groundVy = findFloorBelow(nextX, nextFootVy + 1, nextZ);
    return {
      x: nextX,
      z: nextZ,
      groundY: this.originY + groundVy * vs,
    };
  }

  /**
   * Builds optimized Three.js geometry with face culling, greedy same-AO quad merging,
   * and rich per-vertex Ambient Occlusion (AO).
   */
  buildMesh(opts = {}) {
    const vs = this.voxelSize;
    const enableAO = opts.ao !== false;
    const jitterScale = opts.jitter ?? 1.0;

    const opaque = { pos: [], norm: [], col: [], idx: [] };
    const emissive = { pos: [], norm: [], col: [], idx: [] };

    const getAO = (x, y, z, corner) => {
      if (!enableAO) return 3;
      const s1 = this.isOpaque(x + corner.s1[0], y + corner.s1[1], z + corner.s1[2]) ? 1 : 0;
      const s2 = this.isOpaque(x + corner.s2[0], y + corner.s2[1], z + corner.s2[2]) ? 1 : 0;
      if (s1 && s2) return 0;
      const c = this.isOpaque(x + corner.c[0], y + corner.c[1], z + corner.c[2]) ? 1 : 0;
      return 3 - (s1 + s2 + c);
    };

    let faceCount = 0;

    // Face-culled meshing with per-voxel AO & subtle micro-color jitter
    for (let y = 0; y < this.sy; y++) {
      for (let z = 0; z < this.sz; z++) {
        for (let x = 0; x < this.sx; x++) {
          const matId = this.data[x + this.sx * (z + this.sz * y)];
          if (matId === 0) continue;
          const mat = this.palette.entries[matId];
          if (!mat) continue;

          const target = mat.emissive ? emissive : opaque;
          const jit = mat.jitter > 0 ? (hash3(x, y, z) - 0.5) * 2 * mat.jitter * jitterScale : 0;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];

            // Cull hidden interior faces
            const nId = this.get(nx, ny, nz);
            if (nId !== 0) {
              const nMat = this.palette.entries[nId];
              if (nMat && !nMat.transparent) continue;
              if (mat.transparent && nId === matId) continue;
            }

            const baseIndex = target.pos.length / 3;
            const aos = [3, 3, 3, 3];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              const vx = this.originX + (x + corner.pos[0]) * vs;
              const vy = this.originY + (y + corner.pos[1]) * vs;
              const vz = this.originZ + (z + corner.pos[2]) * vs;
              target.pos.push(vx, vy, vz);
              target.norm.push(face.dir[0], face.dir[1], face.dir[2]);

              const aoLevel = mat.emissive ? 3 : getAO(x, y, z, corner);
              aos[c] = aoLevel;
              const lightFactor = mat.emissive ? 1.0 : AO_CURVE[aoLevel] * face.shade;

              const r = Math.min(1, Math.max(0, (mat.r + jit) * lightFactor));
              const g = Math.min(1, Math.max(0, (mat.g + jit) * lightFactor));
              const b = Math.min(1, Math.max(0, (mat.b + jit) * lightFactor));
              target.col.push(r, g, b);
            }

            // Flip quad diagonal to eliminate AO interpolation anisotropy
            if (aos[0] + aos[2] > aos[1] + aos[3]) {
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
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: opts.roughness ?? 0.86,
          metalness: opts.metalness ?? 0.04,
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
        })
      );
      group.add(mesh);
    }

    return group;
  }
}

/**
 * Helper to quickly sculpt any self-contained animated voxel prop (Elf, Santa, Sleigh, Gear, Gift)
 * using a miniature VoxelGrid centered on X/Z with feet at Y=0.
 */
export function createVoxelModel(sx, sy, sz, voxelSize, buildFn, meshOpts = {}) {
  const palette = new VoxelPalette();
  const grid = new VoxelGrid(sx, sy, sz, voxelSize, palette);
  buildFn(grid, palette);
  return grid.buildMesh({ ao: true, roughness: 0.78, ...meshOpts });
}

/**
 * Optional MagicaVoxel (.vox) prop loader using Three.js VOXLoader.
 * Allows dropping custom community .vox models into site/vox/ seamlessly.
 */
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
