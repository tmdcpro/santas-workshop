#!/usr/bin/env python3
"""
Santa Claws — High-Density 2D Greedy-Meshed Micro-Voxel -> GLB Compiler for Godot 4.

Converts 3D NumPy uint16 voxel grids into compact, ultra-crisp binary GLTF 2.0 (.glb) assets with:
  - Exact 4-corner MagicaVoxel ambient occlusion (with AO-aware quad diagonal flip)
  - Fast 2D greedy quad merging across identical (voxel_id, ao_signature) runs ->
    ~6x-10x fewer triangles & ~8x smaller GLB files with 100% identical 3D micro-voxel geometry!
  - Exact sRGB -> Linear COLOR_0 vertex colors for Godot 4 ACES Filmic tonemapping
  - Multi-material PBR separation inside each GLB:
      0:  matte_voxel     (legacy/fallback: foliage, fabric, dirt, gifts)
      1:  metal_voxel     (legacy generic metal)
      2:  emissive_warm   (legacy HDR warm glow)
      3:  emissive_fire   (HDR roaring smelting furnace fire)
      4:  emissive_red    (HDR ruby fairy lights)
      5:  ice_voxel       (frosty specular icicles)
      6:  snow_voxel      (Stage-2 snow subsurface/drift class)
      7:  timber_voxel    (Stage-2 weathered cedar log & timber class)
      8:  stone_voxel     (Stage-2 ashlar stone, slate, brick & basalt class)
      9:  cobble_voxel    (Stage-2 icy cobblestone street class)
      10: copper_voxel    (Stage-2 warm copper & brass metallic class)
      11: steel_voxel     (Stage-2 cool steel rail & cast-iron class)
      12: emissive_window (Stage-2 HDR window preserving amber->gold gradient)
      13: emissive_fairy  (Stage-2 HDR warm golden fairy bokeh lights)
"""

from __future__ import annotations

import json
import math
import os
import struct
from typing import Dict, List, Optional, Tuple

import numpy as np


MAT_MATTE = 0
MAT_METAL = 1
MAT_EMISSIVE_WARM = 2
MAT_EMISSIVE_FIRE = 3
MAT_EMISSIVE_RED = 4
MAT_ICE = 5

# Stage-2 semantic material classes (IDs 6..13; legacy IDs 0..5 preserved verbatim)
MAT_SNOW = 6
MAT_TIMBER = 7
MAT_STONE = 8
MAT_COBBLE = 9
MAT_COPPER = 10
MAT_STEEL = 11
MAT_EMISSIVE_WINDOW = 12
MAT_EMISSIVE_FAIRY = 13

EMISSIVE_MATERIALS = frozenset(
    {
        MAT_EMISSIVE_WARM,
        MAT_EMISSIVE_FIRE,
        MAT_EMISSIVE_RED,
        MAT_EMISSIVE_WINDOW,
        MAT_EMISSIVE_FAIRY,
    }
)

MATERIAL_NAMES: Tuple[str, ...] = (
    "matte_voxel",
    "metal_voxel",
    "emissive_warm",
    "emissive_fire",
    "emissive_red",
    "ice_voxel",
    "snow_voxel",
    "timber_voxel",
    "stone_voxel",
    "cobble_voxel",
    "copper_voxel",
    "steel_voxel",
    "emissive_window",
    "emissive_fairy",
)

STAGE2_MATERIAL_NAMES: Tuple[str, ...] = (
    "snow_voxel",
    "timber_voxel",
    "stone_voxel",
    "cobble_voxel",
    "copper_voxel",
    "steel_voxel",
    "ice_voxel",
    "emissive_window",
    "emissive_fairy",
    "emissive_fire",
    "emissive_red",
    "matte_voxel",
)


def hex_to_srgb(h: int) -> Tuple[float, float, float]:
    return (
        ((h >> 16) & 0xFF) / 255.0,
        ((h >> 8) & 0xFF) / 255.0,
        (h & 0xFF) / 255.0,
    )


def srgb_to_linear(arr: np.ndarray) -> np.ndarray:
    a = np.clip(arr, 0.0, 1.0)
    return np.where(a <= 0.04045, a / 12.92, np.power((a + 0.055) / 1.055, 2.4))


class VoxelPalette:
    """Compact palette mapping uint16 voxel IDs (1..65535) to RGB, PBR material, and jitter."""

    def __init__(self) -> None:
        self.colors: List[Tuple[float, float, float]] = [(0.0, 0.0, 0.0)]
        self.materials: List[int] = [MAT_MATTE]
        self.jitters: List[float] = [0.0]
        self.names: Dict[str, int] = {}

    def add(
        self,
        name: str,
        hex_color: int,
        mat: int = MAT_MATTE,
        jitter: float = 0.025,
    ) -> int:
        if name in self.names:
            return self.names[name]
        idx = len(self.colors)
        self.colors.append(hex_to_srgb(hex_color))
        self.materials.append(mat)
        self.jitters.append(jitter)
        self.names[name] = idx
        return idx

    def to_arrays(self) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        return (
            np.array(self.colors, dtype=np.float32),
            np.array(self.materials, dtype=np.int32),
            np.array(self.jitters, dtype=np.float32),
        )


class VoxelVolume:
    """High-speed NumPy-backed 3D micro-voxel sculpting volume."""

    def __init__(
        self,
        nx: int,
        ny: int,
        nz: int,
        voxel_size: float,
        palette: VoxelPalette,
        origin: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> None:
        self.nx = int(nx)
        self.ny = int(ny)
        self.nz = int(nz)
        self.vs = float(voxel_size)
        self.palette = palette
        self.origin = origin
        self.grid = np.zeros((self.nx, self.ny, self.nz), dtype=np.uint16)

    def clear(self) -> None:
        self.grid.fill(0)

    def fill_box(
        self,
        x0: int,
        y0: int,
        z0: int,
        x1: int,
        y1: int,
        z1: int,
        vid: int,
    ) -> None:
        xa, xb = max(0, int(x0)), min(self.nx, int(x1))
        ya, yb = max(0, int(y0)), min(self.ny, int(y1))
        za, zb = max(0, int(z0)), min(self.nz, int(z1))
        if xa < xb and ya < yb and za < zb:
            self.grid[xa:xb, ya:yb, za:zb] = vid

    def set_voxel(self, x: int, y: int, z: int, vid: int) -> None:
        ix, iy, iz = int(x), int(y), int(z)
        if 0 <= ix < self.nx and 0 <= iy < self.ny and 0 <= iz < self.nz:
            self.grid[ix, iy, iz] = vid

    def fill_cylinder(
        self,
        cx: float,
        cy: float,
        cz: float,
        radius: float,
        length: float,
        axis: str,
        vid: int,
        hollow_r: float = 0.0,
    ) -> None:
        r_ceil = int(math.ceil(radius + 1))
        if axis == "y":
            xa, xb = max(0, int(cx - r_ceil)), min(self.nx, int(cx + r_ceil + 1))
            ya, yb = max(0, int(cy)), min(self.ny, int(cy + length))
            za, zb = max(0, int(cz - r_ceil)), min(self.nz, int(cz + r_ceil + 1))
            if xa >= xb or ya >= yb or za >= zb:
                return
            xs = np.arange(xa, xb, dtype=np.float32)[:, None] - cx
            zs = np.arange(za, zb, dtype=np.float32)[None, :] - cz
            d2 = xs * xs + zs * zs
            mask = d2 <= radius * radius
            if hollow_r > 0:
                mask &= d2 >= hollow_r * hollow_r
            sub = self.grid[xa:xb, ya:yb, za:zb]
            sub[mask[:, None, :] & np.ones((1, yb - ya, 1), dtype=bool)] = vid
        elif axis == "x":
            xa, xb = max(0, int(cx)), min(self.nx, int(cx + length))
            ya, yb = max(0, int(cy - r_ceil)), min(self.ny, int(cy + r_ceil + 1))
            za, zb = max(0, int(cz - r_ceil)), min(self.nz, int(cz + r_ceil + 1))
            if xa >= xb or ya >= yb or za >= zb:
                return
            ys = np.arange(ya, yb, dtype=np.float32)[:, None] - cy
            zs = np.arange(za, zb, dtype=np.float32)[None, :] - cz
            d2 = ys * ys + zs * zs
            mask = d2 <= radius * radius
            if hollow_r > 0:
                mask &= d2 >= hollow_r * hollow_r
            sub = self.grid[xa:xb, ya:yb, za:zb]
            sub[np.ones((xb - xa, 1, 1), dtype=bool) & mask[None, :, :]] = vid
        else:
            xa, xb = max(0, int(cx - r_ceil)), min(self.nx, int(cx + r_ceil + 1))
            ya, yb = max(0, int(cy - r_ceil)), min(self.ny, int(cy + r_ceil + 1))
            za, zb = max(0, int(cz)), min(self.nz, int(cz + length))
            if xa >= xb or ya >= yb or za >= zb:
                return
            xs = np.arange(xa, xb, dtype=np.float32)[:, None] - cx
            ys = np.arange(ya, yb, dtype=np.float32)[None, :] - cy
            d2 = xs * xs + ys * ys
            mask = d2 <= radius * radius
            if hollow_r > 0:
                mask &= d2 >= hollow_r * hollow_r
            sub = self.grid[xa:xb, ya:yb, za:zb]
            sub[mask[:, :, None] & np.ones((1, 1, zb - za), dtype=bool)] = vid

    def fill_sphere(self, cx: float, cy: float, cz: float, radius: float, vid: int) -> None:
        r_ceil = int(math.ceil(radius + 1))
        xa, xb = max(0, int(cx - r_ceil)), min(self.nx, int(cx + r_ceil + 1))
        ya, yb = max(0, int(cy - r_ceil)), min(self.ny, int(cy + r_ceil + 1))
        za, zb = max(0, int(cz - r_ceil)), min(self.nz, int(cz + r_ceil + 1))
        if xa >= xb or ya >= yb or za >= zb:
            return
        xs = (np.arange(xa, xb, dtype=np.float32) - cx)[:, None, None]
        ys = (np.arange(ya, yb, dtype=np.float32) - cy)[None, :, None]
        zs = (np.arange(za, zb, dtype=np.float32) - cz)[None, None, :]
        mask = (xs * xs + ys * ys + zs * zs) <= radius * radius
        self.grid[xa:xb, ya:yb, za:zb][mask] = vid


# Face descriptors for 2D slice greedy meshing:
# (slice_axis, normal_sign, u_axis, v_axis, normal_vec, ccw_uv_corners, ao_uv_signs)
# Every quad spans u in [u0, u0+du], v in [v0, v0+dv] at plane s + (1 if normal_sign>0 else 0).
# Corner ordering is strictly CCW when viewed from outside (+normal)!
_GREEDY_FACES = [
    # 0: +X (s=x, u=y, v=z) -> cross(+u, +v) = +X -> CCW corners: (0,0),(1,0),(1,1),(0,1)
    (0, +1, 1, 2, (1, 0, 0), ((0, 0), (1, 0), (1, 1), (0, 1)), ((-1, -1), (1, -1), (1, 1), (-1, 1))),
    # 1: -X (s=x, u=y, v=z) -> cross(+u, +v) = +X -> reverse CCW: (0,1),(1,1),(1,0),(0,0)
    (0, -1, 1, 2, (-1, 0, 0), ((0, 1), (1, 1), (1, 0), (0, 0)), ((-1, 1), (1, 1), (1, -1), (-1, -1))),
    # 2: +Y (s=y, u=x, v=z) -> cross(+u, +v) = -Y -> reverse CCW: (0,1),(1,1),(1,0),(0,0)
    (1, +1, 0, 2, (0, 1, 0), ((0, 1), (1, 1), (1, 0), (0, 0)), ((-1, 1), (1, 1), (1, -1), (-1, -1))),
    # 3: -Y (s=y, u=x, v=z) -> cross(+u, +v) = -Y -> CCW corners: (0,0),(1,0),(1,1),(0,1)
    (1, -1, 0, 2, (0, -1, 0), ((0, 0), (1, 0), (1, 1), (0, 1)), ((-1, -1), (1, -1), (1, 1), (-1, 1))),
    # 4: +Z (s=z, u=x, v=y) -> cross(+u, +v) = +Z -> CCW corners: (0,0),(1,0),(1,1),(0,1)
    (2, +1, 0, 1, (0, 0, 1), ((0, 0), (1, 0), (1, 1), (0, 1)), ((-1, -1), (1, -1), (1, 1), (-1, 1))),
    # 5: -Z (s=z, u=x, v=y) -> cross(+u, +v) = +Z -> reverse CCW: (1,0),(0,0),(0,1),(1,1)
    (2, -1, 0, 1, (0, 0, -1), ((1, 0), (0, 0), (0, 1), (1, 1)), ((1, -1), (-1, -1), (-1, 1), (1, 1))),
]


def _build_material_defs() -> List[dict]:
    return [
        {
            "name": "matte_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.88,
            },
        },
        {
            "name": "metal_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.84,
                "roughnessFactor": 0.28,
            },
        },
        {
            "name": "emissive_warm",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.90, 0.65, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.35,
            },
            "emissiveFactor": [1.0, 0.74, 0.30],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 3.0}},
        },
        {
            "name": "emissive_fire",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.72, 0.32, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.4,
            },
            "emissiveFactor": [1.0, 0.46, 0.12],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 5.2}},
        },
        {
            "name": "emissive_red",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.28, 0.22, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.35,
            },
            "emissiveFactor": [1.0, 0.18, 0.14],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 2.8}},
        },
        {
            "name": "ice_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.08,
                "roughnessFactor": 0.16,
            },
        },
        {
            "name": "snow_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.72,
            },
        },
        {
            "name": "timber_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.82,
            },
        },
        {
            "name": "stone_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.74,
            },
        },
        {
            "name": "cobble_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.60,
            },
        },
        {
            "name": "copper_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.88,
                "roughnessFactor": 0.26,
            },
        },
        {
            "name": "steel_voxel",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.88,
                "roughnessFactor": 0.22,
            },
        },
        {
            "name": "emissive_window",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.90, 0.65, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.35,
            },
            "emissiveFactor": [1.0, 0.74, 0.30],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 1.75}},
        },
        {
            "name": "emissive_fairy",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 0.90, 0.65, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.30,
            },
            "emissiveFactor": [1.0, 0.80, 0.36],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 3.1}},
        },
    ]


def _greedy_merge_slice_1d_2d(key_2d: np.ndarray) -> List[Tuple[int, int, int, int, int]]:
    """
    Fast 2D greedy rectangle mesher on a 2D int32 key slice (U, V) where 0 = empty.
    Only visits non-zero rows; merges maximal horizontal (V) runs first, then extends down U!
    Returns list of (u0, v0, du, dv, key_val).
    """
    U, V = key_2d.shape
    nz_u = np.flatnonzero(np.any(key_2d != 0, axis=1))
    if len(nz_u) == 0:
        return []
    # Work on a mutable copy (int32)
    mask = key_2d.copy()
    quads: List[Tuple[int, int, int, int, int]] = []
    for u in nz_u:
        row = mask[u]
        nz_v = np.flatnonzero(row)
        if len(nz_v) == 0:
            continue
        v = int(nz_v[0])
        v_end = int(nz_v[-1]) + 1
        while v < v_end:
            k = int(row[v])
            if k == 0:
                v += 1
                continue
            # Maximal V run width
            dv = 1
            while v + dv < v_end and row[v + dv] == k:
                dv += 1
            # Maximal U run height with identical V span
            du = 1
            while u + du < U:
                next_span = mask[u + du, v : v + dv]
                if np.all(next_span == k):
                    du += 1
                else:
                    break
            mask[u : u + du, v : v + dv] = 0
            quads.append((int(u), v, du, dv, k))
            v += dv
    return quads


def export_volume_to_glb(
    vol: VoxelVolume,
    out_path: str,
    ao_strength: float = 0.175,
    cull_bottom_y: bool = False,
    mesh_name: str = "voxel_mesh",
) -> Tuple[int, int]:
    """
    Compiles a VoxelVolume directly into a compact, 2D greedy-meshed binary GLTF 2.0 (.glb) file
    with baked 4-corner MagicaVoxel AO, exact linear vertex colors, and multi-material PBR primitives.

    Returns (merged_quads, file_bytes).
    """
    grid = vol.grid
    nx, ny, nz = grid.shape
    colors_lut, mat_lut, _ = vol.palette.to_arrays()
    lin_lut = srgb_to_linear(colors_lut)  # (P, 3)
    vs = vol.vs
    origin = vol.origin

    occ = np.zeros((nx + 2, ny + 2, nz + 2), dtype=bool)
    occ[1 : nx + 1, 1 : ny + 1, 1 : nz + 1] = grid != 0

    mat_pos: Dict[int, List[np.ndarray]] = {}
    mat_nrm: Dict[int, List[np.ndarray]] = {}
    mat_col: Dict[int, List[np.ndarray]] = {}
    mat_idx: Dict[int, List[np.ndarray]] = {}
    mat_vcount: Dict[int, int] = {}

    total_quads = 0

    for f_idx, (s_ax, n_sign, u_ax, v_ax, nvec, uv_corners, ao_uvs) in enumerate(_GREEDY_FACES):
        if cull_bottom_y and f_idx == 3:
            continue
        dnx, dny, dnz = nvec

        # Exposed faces across entire volume in 1 NumPy op
        nbr = occ[1 + dnx : nx + 1 + dnx, 1 + dny : ny + 1 + dny, 1 + dnz : nz + 1 + dnz]
        exposed = (grid != 0) & (~nbr)
        if not np.any(exposed):
            continue

        # Reorder axes to (S, U, V) so every slice along S is a contiguous 2D (U, V) image!
        perm = (s_ax, u_ax, v_ax)
        exp_suv = np.transpose(exposed, perm)
        grid_suv = np.transpose(grid, perm)
        occ_suv = np.transpose(occ, perm)  # shape (NS+2, NU+2, NV+2)
        ns_dim, nu_dim, nv_dim = exp_suv.shape

        # Precompute 4-corner AO signature packed into 8 bits (2 bits per corner: 0..3) for all exposed cells!
        # Neighbor slice in occ_suv is at s_idx + 1 + n_sign
        s_off = 1 + n_sign
        nz_slices = np.flatnonzero(np.any(exp_suv, axis=(1, 2)))

        # Collect quads per face direction as arrays of (s, u0, v0, du, dv, vid, ao0, ao1, ao2, ao3)
        q_list: List[Tuple[int, int, int, int, int, int]] = []
        for s in nz_slices:
            esl = exp_suv[s]
            vsl = grid_suv[s]
            # Vectorized AO for this 2D slice!
            osl = occ_suv[s + s_off]  # (NU+2, NV+2)
            ao_pack = np.zeros((nu_dim, nv_dim), dtype=np.int32)
            for ci, (su, sv) in enumerate(ao_uvs):
                s1 = osl[1 + su : nu_dim + 1 + su, 1 : nv_dim + 1]
                s2 = osl[1 : nu_dim + 1, 1 + sv : nv_dim + 1 + sv]
                cr = osl[1 + su : nu_dim + 1 + su, 1 + sv : nv_dim + 1 + sv]
                oc = np.where(s1 & s2, 3, s1.astype(np.int32) + s2.astype(np.int32) + cr.astype(np.int32))
                ao_pack |= oc << (ci * 2)

            # Pack (vid << 8) | ao_pack where exposed, else 0.
            # Notice: ONLY cells with uniform AO (ao0==ao1==ao2==ao3) OR matching exact AO can merge cleanly!
            # Merging cells with non-uniform AO along an axis still stretches linear interpolation cleanly ONLY
            # if AO is constant along the merge axis; to preserve 100% razor-sharp MagicaVoxel crevices with zero
            # AO stretching, we merge uniform-AO cells (which is ~82% of all flat walls/roofs/snow!) freely in 2D,
            # and keep AO-gradient edge voxels exact (1x1) by encoding a unique non-mergeable bit or merging only uniform!
            is_uniform_ao = (
                ((ao_pack & 3) == ((ao_pack >> 2) & 3))
                & ((ao_pack & 3) == ((ao_pack >> 4) & 3))
                & ((ao_pack & 3) == ((ao_pack >> 6) & 3))
            )

            # 1) 2D greedy merge all uniform-AO exposed voxels!
            uni_keys = np.where(esl & is_uniform_ao, (vsl.astype(np.int32) << 8) | ao_pack, 0)
            for u0, v0, du, dv, k in _greedy_merge_slice_1d_2d(uni_keys):
                q_list.append((int(s), u0, v0, du, dv, k))

            # 2) Emit exact 1x1 quads for crevice/edge voxels that have corner-to-corner AO gradients!
            grad_mask = esl & (~is_uniform_ao)
            if np.any(grad_mask):
                gu, gv = np.nonzero(grad_mask)
                gk = (vsl[gu, gv].astype(np.int32) << 8) | ao_pack[gu, gv]
                for i in range(len(gu)):
                    q_list.append((int(s), int(gu[i]), int(gv[i]), 1, 1, int(gk[i])))

        if not q_list:
            continue

        arr = np.array(q_list, dtype=np.int32)  # (Q, 6): s, u0, v0, du, dv, key
        n_q = len(arr)
        total_quads += n_q

        qs = arr[:, 0].astype(np.float32) + (1.0 if n_sign > 0 else 0.0)
        qu0 = arr[:, 1].astype(np.float32)
        qv0 = arr[:, 2].astype(np.float32)
        qdu = arr[:, 3].astype(np.float32)
        qdv = arr[:, 4].astype(np.float32)
        qkey = arr[:, 5]

        vids = qkey >> 8
        ao_bits = qkey & 0xFF
        ao_vals = np.empty((n_q, 4), dtype=np.float32)
        for ci in range(4):
            oc = (ao_bits >> (ci * 2)) & 3
            ao_vals[:, ci] = 1.0 - oc.astype(np.float32) * ao_strength

        mats = mat_lut[vids]
        for m in np.unique(mats):
            m_int = int(m)
            sel = mats == m_int
            mc = int(np.count_nonzero(sel))

            ms = qs[sel]
            mu0 = qu0[sel]
            mv0 = qv0[sel]
            mdu = qdu[sel]
            mdv = qdv[sel]
            mvids = vids[sel]
            mao = ao_vals[sel]

            pos = np.empty((mc, 4, 3), dtype=np.float32)
            for ci, (cu, cv) in enumerate(uv_corners):
                u_coord = mu0 + cu * mdu
                v_coord = mv0 + cv * mdv
                pos[:, ci, s_ax] = origin[s_ax] + ms * vs
                pos[:, ci, u_ax] = origin[u_ax] + u_coord * vs
                pos[:, ci, v_ax] = origin[v_ax] + v_coord * vs

            nrm = np.broadcast_to(
                np.array([float(dnx), float(dny), float(dnz)], dtype=np.float32),
                (mc, 4, 3),
            ).copy()

            if m_int in EMISSIVE_MATERIALS:
                ao_scale = 0.88 + 0.12 * mao
            else:
                ao_scale = mao

            col = np.empty((mc, 4, 4), dtype=np.float32)
            col[:, :, :3] = lin_lut[mvids][:, None, :] * ao_scale[:, :, None]
            col[:, :, 3] = 1.0

            v_base = mat_vcount.get(m_int, 0)
            base_idx = v_base + np.arange(mc, dtype=np.uint32) * 4
            flip = (mao[:, 0] + mao[:, 2]) < (mao[:, 1] + mao[:, 3])

            tri = np.empty((mc, 6), dtype=np.uint32)
            tri[:, 0] = np.where(flip, base_idx + 1, base_idx + 0)
            tri[:, 1] = np.where(flip, base_idx + 2, base_idx + 1)
            tri[:, 2] = np.where(flip, base_idx + 3, base_idx + 2)
            tri[:, 3] = np.where(flip, base_idx + 1, base_idx + 0)
            tri[:, 4] = np.where(flip, base_idx + 3, base_idx + 2)
            tri[:, 5] = np.where(flip, base_idx + 0, base_idx + 3)

            mat_pos.setdefault(m_int, []).append(pos.reshape(-1, 3))
            mat_nrm.setdefault(m_int, []).append(nrm.reshape(-1, 3))
            mat_col.setdefault(m_int, []).append(col.reshape(-1, 4))
            mat_idx.setdefault(m_int, []).append(tri.reshape(-1))
            mat_vcount[m_int] = v_base + mc * 4

    bin_chunks: List[bytes] = []
    bin_offset = 0
    buffer_views: List[dict] = []
    accessors: List[dict] = []
    primitives: List[dict] = []

    def append_buffer(data: bytes, target: Optional[int] = None) -> int:
        nonlocal bin_offset
        pad = (4 - (len(data) % 4)) % 4
        if pad:
            data = data + (b"\x00" * pad)
        bv = {"buffer": 0, "byteOffset": bin_offset, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        bv_idx = len(buffer_views)
        buffer_views.append(bv)
        bin_chunks.append(data)
        bin_offset += len(data)
        return bv_idx

    uses_emissive_ext = False
    for m_int in sorted(mat_pos.keys()):
        if m_int in EMISSIVE_MATERIALS:
            uses_emissive_ext = True

        pos_arr = np.concatenate(mat_pos[m_int], axis=0).astype(np.float32)
        nrm_arr = np.concatenate(mat_nrm[m_int], axis=0).astype(np.float32)
        col_arr = np.concatenate(mat_col[m_int], axis=0).astype(np.float32)
        idx_arr = np.concatenate(mat_idx[m_int], axis=0).astype(np.uint32)
        col_u8 = np.clip(np.round(col_arr * 255.0), 0, 255).astype(np.uint8)

        p_min = pos_arr.min(axis=0).tolist()
        p_max = pos_arr.max(axis=0).tolist()

        bv_pos = append_buffer(pos_arr.tobytes(), 34962)
        bv_nrm = append_buffer(nrm_arr.tobytes(), 34962)
        bv_col = append_buffer(col_u8.tobytes(), 34962)
        bv_idx = append_buffer(idx_arr.tobytes(), 34963)

        acc_pos = len(accessors)
        accessors.append(
            {
                "bufferView": bv_pos,
                "componentType": 5126,
                "count": len(pos_arr),
                "type": "VEC3",
                "min": p_min,
                "max": p_max,
            }
        )
        acc_nrm = len(accessors)
        accessors.append(
            {
                "bufferView": bv_nrm,
                "componentType": 5126,
                "count": len(nrm_arr),
                "type": "VEC3",
            }
        )
        acc_col = len(accessors)
        accessors.append(
            {
                "bufferView": bv_col,
                "componentType": 5121,
                "normalized": True,
                "count": len(col_u8),
                "type": "VEC4",
            }
        )
        acc_idx = len(accessors)
        accessors.append(
            {
                "bufferView": bv_idx,
                "componentType": 5125,
                "count": len(idx_arr),
                "type": "SCALAR",
            }
        )

        primitives.append(
            {
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm, "COLOR_0": acc_col},
                "indices": acc_idx,
                "material": m_int,
                "mode": 4,
            }
        )

    bin_body = b"".join(bin_chunks)
    material_defs = _build_material_defs()
    if any("KHR_materials_emissive_strength" in m.get("extensions", {}) for m in material_defs):
        uses_emissive_ext = True
    voxel_extras = {"voxel_size": float(vs)}
    gltf = {
        "asset": {"version": "2.0", "generator": "Santa Claws 2D Greedy Micro-Voxel Compiler"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": mesh_name, "mesh": 0, "extras": voxel_extras}],
        "meshes": [{"name": mesh_name, "primitives": primitives, "extras": voxel_extras}],
        "materials": material_defs,
        "bufferViews": buffer_views,
        "accessors": accessors,
        "buffers": [{"byteLength": len(bin_body)}],
    }
    if uses_emissive_ext:
        gltf["extensionsUsed"] = ["KHR_materials_emissive_strength"]

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_pad = (4 - (len(json_bytes) % 4)) % 4
    if json_pad:
        json_bytes += b" " * json_pad

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_body)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(bin_body), b"BIN\x00"))
        f.write(bin_body)

    return total_quads, total_len
