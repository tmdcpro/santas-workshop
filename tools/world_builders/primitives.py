"""Shared architectural micro-voxel sculpting primitives."""

from __future__ import annotations

import math
import os
import sys
from typing import Tuple

import numpy as np

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelVolume


def sculpt_stone_foundation(
    vol: VoxelVolume,
    x0: int,
    y0: int,
    z0: int,
    x1: int,
    y1: int,
    z1: int,
    c: dict,
    wall_t: int = 4,
) -> None:
    """Sculpts a 3D ashlar stone foundation with individually bulging stone blocks & dark mortar grooves."""
    # Mortar core shell (hollow inside for speed & smaller GLB)
    vol.fill_box(x0, y0, z0, x1, y1, z1, c["mortar"])
    if (x1 - x0) > wall_t * 2 + 2 and (z1 - z0) > wall_t * 2 + 2:
        vol.fill_box(x0 + wall_t, y0, z0 + wall_t, x1 - wall_t, y1 - 1, z1 - wall_t, 0)

    stones = [c["stone_1"], c["stone_2"], c["stone_3"], c["stone_1"]]
    course_h = 4
    # Carve protruding ashlar stone blocks on all 4 exterior walls
    for row_i, y in enumerate(range(y0, y1, course_h)):
        bh = min(course_h - 1, y1 - y)
        if bh <= 0:
            continue
        off = (row_i % 2) * 3
        # +Z and -Z walls
        for z_face in (z0, z1 - 1):
            x = x0 + off
            if off > 0:
                sid = stones[(row_i * 7 + z_face) % len(stones)]
                vol.fill_box(x0, y, z_face, min(x0 + off - 1, x1), y + bh, z_face + 1, sid)
            bi = 0
            while x < x1:
                bw = 5 + ((row_i * 11 + bi * 5 + z_face) % 4)
                xb = min(x + bw - 1, x1)
                sid = stones[(row_i * 5 + bi * 3 + z_face) % len(stones)]
                vol.fill_box(x, y, z_face, xb, y + bh, z_face + 1, sid)
                # Subtle 1-voxel proud stone relief on alternating blocks
                if (row_i + bi) % 3 == 0:
                    zf_out = z_face - 1 if z_face == z0 else z_face + 1
                    vol.fill_box(x + 1, y, zf_out, max(x + 1, xb - 1), y + bh, zf_out + 1, sid)
                x += bw
                bi += 1
        # +X and -X walls
        for x_face in (x0, x1 - 1):
            z = z0 + off
            if off > 0:
                sid = stones[(row_i * 5 + x_face) % len(stones)]
                vol.fill_box(x_face, y, z0, x_face + 1, y + bh, min(z0 + off - 1, z1), sid)
            bi = 0
            while z < z1:
                bw = 5 + ((row_i * 7 + bi * 3 + x_face) % 4)
                zb = min(z + bw - 1, z1)
                sid = stones[(row_i * 3 + bi * 7 + x_face) % len(stones)]
                vol.fill_box(x_face, y, z, x_face + 1, y + bh, zb, sid)
                if (row_i + bi) % 3 == 1:
                    xf_out = x_face - 1 if x_face == x0 else x_face + 1
                    vol.fill_box(xf_out, y, z + 1, xf_out + 1, y + bh, max(z + 1, zb - 1), sid)
                z += bw
                bi += 1

    # Stone water-table cap ledge between stone ground floor and cedar log upper floor
    vol.fill_box(x0 - 1, y1 - 1, z0 - 1, x1 + 1, y1, z1 + 1, c["stone_2"])
    vol.fill_box(x0 + 2, y1 - 1, z0 + 2, x1 - 2, y1, z1 - 2, 0)


def sculpt_log_cabin_story(
    vol: VoxelVolume,
    x0: int,
    y0: int,
    z0: int,
    x1: int,
    y1: int,
    z1: int,
    c: dict,
    log_h: int = 4,
    notched_corners: bool = True,
) -> None:
    """
    Sculpts authentic 3D horizontal hewn cedar log walls with rounded log relief,
    recessed dark chinking grooves, and protruding interlocking Lincoln-log corners!
    """
    # Inner chinking core shell
    vol.fill_box(x0, y0, z0, x1, y1, z1, c["log_chink"])
    vol.fill_box(x0 + 3, y0, z0 + 3, x1 - 3, y1, z1 - 3, 0)

    ext = 3 if notched_corners else 0
    for course_i, y in enumerate(range(y0, y1, log_h)):
        lh = min(log_h, y1 - y)
        if lh < 2:
            break
        col_top = c["log_hi"] if (course_i % 2 == 0) else c["log_main"]
        col_mid = c["log_main"] if (course_i % 3 != 0) else c["log_hi"]
        col_bot = c["log_dark"]

        # X-running logs (front +Z and back -Z walls), offset vertically by half-log from Z-logs!
        # Main log body flush at z0/z1-1, belly protruding 1 voxel outward!
        for z_wall, z_out in ((z0, z0 - 1), (z1 - 1, z1)):
            vol.fill_box(x0 - ext, y + 1, z_wall, x1 + ext, y + lh, z_wall + 1, col_bot)
            if lh >= 3:
                vol.fill_box(x0 - ext, y + 1, z_out, x1 + ext, y + lh - 1, z_out + 1, col_mid)
                vol.fill_box(x0 - ext, y + lh - 1, z_wall, x1 + ext, y + lh, z_wall + 1, col_top)
            else:
                vol.fill_box(x0 - ext, y + 1, z_out, x1 + ext, y + lh, z_out + 1, col_mid)
            if notched_corners:
                # Bright pale end-grain rings on both protruding Lincoln-log ends!
                vol.fill_box(x0 - ext, y + 1, z_wall, x0 - ext + 1, y + lh, z_wall + 1, c["log_end"])
                vol.fill_box(x1 + ext - 1, y + 1, z_wall, x1 + ext, y + lh, z_wall + 1, c["log_end"])
                if lh >= 3:
                    vol.fill_box(x0 - ext, y + 1, z_out, x0 - ext + 1, y + lh - 1, z_out + 1, c["log_end"])
                    vol.fill_box(x1 + ext - 1, y + 1, z_out, x1 + ext, y + lh - 1, z_out + 1, c["log_end"])

        # Z-running logs (left -X and right +X walls), staggered up by log_h // 2!
        yz = y + (log_h // 2)
        if yz < y1 - 1:
            lhz = min(log_h, y1 - yz)
            for x_wall, x_out in ((x0, x0 - 1), (x1 - 1, x1)):
                vol.fill_box(x_wall, yz + 1, z0 - ext, x_wall + 1, yz + lhz, z1 + ext, col_bot)
                if lhz >= 3:
                    vol.fill_box(x_out, yz + 1, z0 - ext, x_out + 1, yz + lhz - 1, z1 + ext, col_mid)
                    vol.fill_box(x_wall, yz + lhz - 1, z0 - ext, x_wall + 1, yz + lhz, z1 + ext, col_top)
                else:
                    vol.fill_box(x_out, yz + 1, z0 - ext, x_out + 1, yz + lhz, z1 + ext, col_mid)
                if notched_corners:
                    vol.fill_box(x_wall, yz + 1, z0 - ext, x_wall + 1, yz + lhz, z0 - ext + 1, c["log_end"])
                    vol.fill_box(x_wall, yz + 1, z1 + ext - 1, x_wall + 1, yz + lhz, z1 + ext, c["log_end"])
                    if lhz >= 3:
                        vol.fill_box(x_out, yz + 1, z0 - ext, x_out + 1, yz + lhz - 1, z0 - ext + 1, c["log_end"])
                        vol.fill_box(x_out, yz + 1, z1 + ext - 1, x_out + 1, yz + lhz - 1, z1 + ext, c["log_end"])


def sculpt_recessed_window(
    vol: VoxelVolume,
    face: str,
    wall_coord: int,
    u_center: int,
    y_center: int,
    half_w: int,
    half_h: int,
    c: dict,
    shutters: bool = False,
    panes_x: int = 2,
    panes_y: int = 2,
) -> None:
    """
    Carves a TRUE 3D recessed glowing multi-pane window into a wall along face '+z', '-z', '+x', or '-x',
    with dark-timber outer frame, protruding sill & lintel, mullions, optional shutters, and HDR warm glass!
    """
    u0, u1 = u_center - half_w, u_center + half_w
    y0, y1 = y_center - half_h, y_center + half_h

    def set_uvd(u_a: int, u_b: int, y_a: int, y_b: int, d_a: int, d_b: int, vid: int) -> None:
        # d=0 is wall outer face; d>0 protrudes outward; d<0 recedes inward
        if face == "+z":
            vol.fill_box(u_a, y_a, wall_coord + d_a, u_b, y_b, wall_coord + d_b, vid)
        elif face == "-z":
            vol.fill_box(u_a, y_a, wall_coord - d_b + 1, u_b, y_b, wall_coord - d_a + 1, vid)
        elif face == "+x":
            vol.fill_box(wall_coord + d_a, y_a, u_a, wall_coord + d_b, y_b, u_b, vid)
        elif face == "-x":
            vol.fill_box(wall_coord - d_b + 1, y_a, u_a, wall_coord - d_a + 1, y_b, u_b, vid)

    # 1. Clear window recess cavity
    set_uvd(u0 - 1, u1 + 1, y0 - 1, y1 + 1, -2, 3, 0)
    # 2. Glowing HDR warm glass recessed 1 voxel inward
    set_uvd(u0, u1, y0, y1, -2, 0, c["win_warm"])
    # Brighter golden center core
    set_uvd(u0 + 2, u1 - 2, y0 + 2, y1 - 2, -2, 0, c["win_core"])
    # 3. Outer dark timber frame
    set_uvd(u0 - 2, u0, y0 - 1, y1 + 1, -1, 2, c["dark_timber"])
    set_uvd(u1, u1 + 2, y0 - 1, y1 + 1, -1, 2, c["dark_timber"])
    set_uvd(u0 - 2, u1 + 2, y1, y1 + 2, -1, 2, c["dark_timber"])
    # Protruding sill & header lintel
    set_uvd(u0 - 3, u1 + 3, y0 - 2, y0, -1, 3, c["dark_timber"])
    set_uvd(u0 - 3, u1 + 3, y1 + 1, y1 + 3, 0, 3, c["dark_timber"])
    # Snow cap on window sill!
    set_uvd(u0 - 2, u1 + 2, y0, y0 + 1, 1, 3, c["snow"])

    # 4. Crisp 3D wooden mullions
    for ix in range(1, panes_x):
        mu = u0 + round((u1 - u0) * ix / panes_x)
        set_uvd(mu, mu + 1, y0, y1, 0, 1, c["dark_timber"])
    for iy in range(1, panes_y):
        my = y0 + round((y1 - y0) * iy / panes_y)
        set_uvd(u0, u1, my, my + 1, 0, 1, c["dark_timber"])

    # 5. Optional louvered wooden shutters
    if shutters:
        sh_w = max(3, half_w // 2)
        for su0, su1 in ((u0 - 2 - sh_w, u0 - 2), (u1 + 2, u1 + 2 + sh_w)):
            set_uvd(su0, su1, y0 - 1, y1 + 1, 1, 2, c["log_dark"])
            set_uvd(su0, su1, y0 - 1, y0, 1, 3, c["dark_timber"])
            set_uvd(su0, su1, y1, y1 + 1, 1, 3, c["dark_timber"])


def sculpt_circular_attic_window(
    vol: VoxelVolume,
    face: str,
    wall_coord: int,
    u_center: int,
    y_center: int,
    radius: float,
    c: dict,
) -> None:
    """
    Sculpts a TRUE 3D circular wooden-framed glowing quatrefoil attic window (Blue Circle!).
    """
    r_out = radius + 2.0
    r_ceil = int(math.ceil(r_out)) + 1
    for du in range(-r_ceil, r_ceil + 1):
        for dy in range(-r_ceil, r_ceil + 1):
            dist = math.hypot(du, dy)
            if dist > r_out:
                continue
            u = u_center + du
            y = y_center + dy
            if dist > radius:
                # Carved circular wooden bezel protruding 2 voxels!
                d_range = (-1, 3)
                vid = c["dark_timber"]
            else:
                # Glowing circular glass with wooden cross mullions
                is_mullion = (abs(du) <= 0) or (abs(dy) <= 0)
                if is_mullion:
                    d_range = (-1, 2)
                    vid = c["dark_timber"]
                else:
                    d_range = (-2, 0)
                    vid = c["win_core"] if dist < radius * 0.65 else c["win_warm"]
            for d in range(d_range[0], d_range[1]):
                if face == "+z":
                    vol.set_voxel(u, y, wall_coord + d, vid)
                elif face == "-z":
                    vol.set_voxel(u, y, wall_coord - d, vid)
                elif face == "+x":
                    vol.set_voxel(wall_coord + d, y, u, vid)
                elif face == "-x":
                    vol.set_voxel(wall_coord - d, y, u, vid)
            # Clear protruding log belly in front of glass so it never occludes
            if dist <= radius and not ((abs(du) <= 0) or (abs(dy) <= 0)):
                for d in range(0, 3):
                    if face == "+z":
                        vol.set_voxel(u, y, wall_coord + d, 0)
                    elif face == "-z":
                        vol.set_voxel(u, y, wall_coord - d, 0)
                    elif face == "+x":
                        vol.set_voxel(wall_coord + d, y, u, 0)
                    elif face == "-x":
                        vol.set_voxel(wall_coord - d, y, u, 0)


def sculpt_door(
    vol: VoxelVolume,
    face: str,
    wall_coord: int,
    u_center: int,
    y_base: int,
    half_w: int,
    height: int,
    c: dict,
) -> None:
    """Sculpts a recessed paneled timber door with iron handle & heavy timber surround."""
    u0, u1 = u_center - half_w, u_center + half_w
    y0, y1 = y_base, y_base + height

    def set_uvd(u_a: int, u_b: int, y_a: int, y_b: int, d_a: int, d_b: int, vid: int) -> None:
        if face == "+z":
            vol.fill_box(u_a, y_a, wall_coord + d_a, u_b, y_b, wall_coord + d_b, vid)
        elif face == "+x":
            vol.fill_box(wall_coord + d_a, y_a, u_a, wall_coord + d_b, y_b, u_b, vid)
        elif face == "-x":
            vol.fill_box(wall_coord - d_b + 1, y_a, u_a, wall_coord - d_a + 1, y_b, u_b, vid)

    set_uvd(u0 - 1, u1 + 1, y0, y1 + 1, -2, 3, 0)
    # Recessed wooden door planks
    set_uvd(u0, u1, y0, y1, -2, 0, c["door_wood"])
    # Vertical plank seams & cross-braces
    for u in range(u0 + 2, u1, 3):
        set_uvd(u, u + 1, y0, y1, -1, 0, c["dark_timber"])
    set_uvd(u0 + 1, u1 - 1, y0 + 3, y0 + 5, 0, 1, c["dark_timber"])
    set_uvd(u0 + 1, u1 - 1, y1 - 6, y1 - 4, 0, 1, c["dark_timber"])
    # Brass doorknob
    set_uvd(u1 - 3, u1 - 1, y0 + height // 2, y0 + height // 2 + 2, 0, 2, c["brass"])
    # Heavy outer frame
    set_uvd(u0 - 2, u0, y0, y1 + 2, -1, 2, c["dark_timber"])
    set_uvd(u1, u1 + 2, y0, y1 + 2, -1, 2, c["dark_timber"])
    set_uvd(u0 - 3, u1 + 3, y1, y1 + 2, -1, 3, c["dark_timber"])


def sculpt_patchy_snow_gable_roof(
    vol: VoxelVolume,
    x0: int,
    y_base: int,
    z0: int,
    x1: int,
    z1: int,
    roof_h: int,
    ridge_axis: str,
    c: dict,
    overhang: int = 4,
    seed: float = 0.0,
    with_icicles: bool = True,
    patchy_snow: bool = True,
) -> None:
    """
    Sculpts a high-resolution stepped dark weathered slate-shingle gable roof with:
      - Log gable end triangles matching the cabin walls
      - Fine stepped dark slate shingles with scalloped courses
      - ORANGE CIRCLE FIX: Organic partially melted / windblown snow patches clinging
        to ridge, gable verges, and lower eaves while clearly exposing weathered slate!
      - Delicate hanging frosty icicles along the eaves.
    """
    cx = (x0 + x1) * 0.5
    cz = (z0 + z1) * 0.5
    half_span = ((z1 - z0) * 0.5 if ridge_axis == "x" else (x1 - x0) * 0.5) + overhang

    # 1. Fill VERTICAL board-and-batten dark cedar timber siding inside roof gable triangles (matches ref_q_tl & ref_q_tr!)
    for dy in range(0, roof_h):
        frac = dy / max(1.0, float(roof_h))
        if ridge_axis == "x":
            hz = int(round((z1 - z0) * 0.5 * (1.0 - frac)))
            if hz <= 0:
                continue
            za, zb = int(round(cz - hz)), int(round(cz + hz))
            for iz in range(za, zb):
                bcol = c["log_chink"] if (iz % 3 == 0) else (c["log_main"] if ((iz // 3) % 2 == 0) else c["log_dark"])
                vol.fill_box(x0, y_base + dy, iz, x0 + 2, y_base + dy + 1, iz + 1, bcol)
                vol.fill_box(x1 - 2, y_base + dy, iz, x1, y_base + dy + 1, iz + 1, bcol)
        else:
            hx = int(round((x1 - x0) * 0.5 * (1.0 - frac)))
            if hx <= 0:
                continue
            xa, xb = int(round(cx - hx)), int(round(cx + hx))
            for ix in range(xa, xb):
                bcol = c["log_chink"] if (ix % 3 == 0) else (c["log_main"] if ((ix // 3) % 2 == 0) else c["log_dark"])
                vol.fill_box(ix, y_base + dy, z0, ix + 1, y_base + dy + 1, z0 + 2, bcol)
                vol.fill_box(ix, y_base + dy, z1 - 2, ix + 1, y_base + dy + 1, z1, bcol)

    # 2. Vectorized stepped slate shingles + organic partially melted snow drifts!
    rx0, rx1 = max(1, x0 - overhang), min(vol.nx - 1, x1 + overhang)
    rz0, rz1 = max(1, z0 - overhang), min(vol.nz - 1, z1 + overhang)
    xs = np.arange(rx0, rx1, dtype=np.float32)
    zs = np.arange(rz0, rz1, dtype=np.float32)
    XX, ZZ = np.meshgrid(xs, zs, indexing="ij")

    if ridge_axis == "x":
        # Slope runs along Z, ridge runs along X
        dist_from_ridge = np.abs(ZZ - cz) / max(1.0, half_span)
        along = (XX - rx0) / max(1.0, float(rx1 - rx0))
    else:
        # Slope runs along X, ridge runs along Z
        dist_from_ridge = np.abs(XX - cx) / max(1.0, half_span)
        along = (ZZ - rz0) / max(1.0, float(rz1 - rz0))

    # Height profile of roof deck
    y_surf = y_base + np.round((1.0 - dist_from_ridge) * (roof_h + 2)).astype(np.int32) - 2
    valid = (y_surf >= 1) & (y_surf < vol.ny - 6) & (dist_from_ridge <= 1.02)

    # Organic windblown wave field (determines where snow melted/blew off vs clung!)
    wave = (
        np.sin(along * 11.5 + dist_from_ridge * 6.2 + seed) * 0.24
        + np.cos(along * 19.0 - dist_from_ridge * 9.5 + seed * 1.7) * 0.14
        + np.sin((along + dist_from_ridge) * 28.0 + seed * 0.6) * 0.08
    )

    if patchy_snow:
        snow_mask = (
            (dist_from_ridge < 0.22 + wave * 0.28)
            | (dist_from_ridge > 0.76 - wave * 0.34)
            | (along < 0.13 + wave * 0.16)
            | (along > 0.87 - wave * 0.16)
            | (wave > 0.25)
        )
        frost_mask = (~snow_mask) & (
            (dist_from_ridge < 0.29 + wave * 0.28)
            | (dist_from_ridge > 0.69 - wave * 0.34)
            | (along < 0.19 + wave * 0.16)
            | (along > 0.81 - wave * 0.16)
            | (wave > 0.15)
        )
    else:
        snow_mask = (dist_from_ridge < 0.38 + wave * 0.25) | (dist_from_ridge > 0.68 - wave * 0.25)
        frost_mask = (~snow_mask) & ((dist_from_ridge < 0.46 + wave * 0.25) | (dist_from_ridge > 0.60 - wave * 0.25))

    # Paint roof structure (dark timber fascia underside + stepped slate shingles + frosted transition + chunky snow!)
    i_idx, j_idx = np.nonzero(valid)
    vx = rx0 + i_idx
    vz = rz0 + j_idx
    vy = y_surf[i_idx, j_idx]
    al_v = along[i_idx, j_idx]
    dr_v = dist_from_ridge[i_idx, j_idx]
    sn_v = snow_mask[i_idx, j_idx]
    fr_v = frost_mask[i_idx, j_idx]
    wv_v = wave[i_idx, j_idx]

    is_verge = (al_v < 0.045) | (al_v > 0.955)
    shingle_course = (vy + ((vx + vz) // 3)) % 3
    shingle_id = np.where(
        is_verge,
        c["dark_timber"],
        np.where(
            fr_v,
            np.where(((vx + vz) & 1) == 0, c["frost_slate"], c["frost_snow"]),
            np.where(shingle_course == 0, c["slate_1"], np.where(shingle_course == 1, c["slate_2"], c["slate_warm"])),
        ),
    )

    vol.grid[vx, np.clip(vy - 1, 0, vol.ny - 1), vz] = c["dark_timber"]
    vol.grid[vx, vy, vz] = shingle_id
    vol.grid[vx, np.clip(vy + 1, 0, vol.ny - 1), vz] = shingle_id

    # Chunky 2-3 voxel snow blanket on snowy patches!
    sx, sy, sz = vx[sn_v], vy[sn_v], vz[sn_v]
    sd = dr_v[sn_v]
    sw = wv_v[sn_v]
    vol.grid[sx, np.clip(sy + 2, 0, vol.ny - 1), sz] = c["snow"]
    thick = (sd < 0.16) | (sd > 0.82) | (sw > 0.18)
    vol.grid[sx[thick], np.clip(sy[thick] + 3, 0, vol.ny - 1), sz[thick]] = c["snow"]
    # Slight icy shadow under eave snow lip
    eave_lip = sd > 0.92
    vol.grid[sx[eave_lip], np.clip(sy[eave_lip] + 1, 0, vol.ny - 1), sz[eave_lip]] = c["snow_shade"]

    # 3. Delicate Hanging Frosty Icicles along both eaves!
    if with_icicles:
        if ridge_axis == "x":
            for ez in (rz0, rz1 - 1):
                for ix in range(rx0 + 2, rx1 - 2, 4):
                    ic_len = 2 + ((ix * 13 + ez * 7) % 5)
                    for k in range(ic_len):
                        vol.set_voxel(ix, y_base - 2 - k, ez, c["icicle"])
        else:
            for ex in (rx0, rx1 - 1):
                for iz in range(rz0 + 2, rz1 - 2, 4):
                    ic_len = 2 + ((iz * 13 + ex * 7) % 5)
                    for k in range(ic_len):
                        vol.set_voxel(ex, y_base - 2 - k, iz, c["icicle"])


def sculpt_double_loop_garland(
    vol: VoxelVolume,
    x0: int,
    y0: int,
    z0: int,
    x1: int,
    y1: int,
    z1: int,
    c: dict,
    sag: int = 7,
    loops: int = 2,
    out_dir: Tuple[int, int] = (0, 1),
) -> None:
    """
    Sculpts a rich 3D evergreen holly garland with exact double-loop (loops=2) catenary swags,
    prominent sculpted central crimson ribbon bow + hanging tails, and blazing HDR golden & ruby
    fairy lights (Blue Circle!).
    """
    ox, oz = out_dir
    steps = max(40, int(math.hypot(x1 - x0, z1 - z0) * 3))
    for i in range(steps + 1):
        t = i / steps
        drop = abs(math.sin(t * math.pi * loops)) * sag
        gx = int(round(x0 + (x1 - x0) * t))
        gy = int(round(y0 + (y1 - y0) * t - drop))
        gz = int(round(z0 + (z1 - z0) * t))
        # Thick lush 2-voxel pine bough garland
        vol.set_voxel(gx, gy, gz, c["garland"])
        vol.set_voxel(gx, gy - 1, gz, c["garland"])
        if i % 2 == 0:
            vol.set_voxel(gx + ox, gy, gz + oz, c["garland"])
        # Glowing HDR fairy light bulbs hanging slightly proud underneath!
        if i % 5 == 2:
            bulb = c["fairy_red"] if (i % 15 == 7) else c["fairy_gold"]
            vol.set_voxel(gx + ox, gy - 1, gz + oz, bulb)

    # Prominent sculpted 3D crimson ribbon bow(s) at every swag crest!
    is_z_wall = abs(z1 - z0) <= 2
    for k in range(1, loops):
        t = k / loops
        bx = int(round(x0 + (x1 - x0) * t)) + ox
        by = int(round(y0 + (y1 - y0) * t))
        bz = int(round(z0 + (z1 - z0) * t)) + oz
        # Center knot + twin puffy bow loops + twin draped ribbon tails!
        if is_z_wall:
            vol.fill_box(bx - 1, by - 1, bz, bx + 2, by + 2, bz + 2, c["bow_red"])
            vol.fill_box(bx - 4, by, bz, bx - 1, by + 3, bz + 2, c["bow_red"])
            vol.fill_box(bx + 2, by, bz, bx + 5, by + 3, bz + 2, c["bow_red"])
            vol.fill_box(bx - 3, by - 4, bz, bx - 1, by - 1, bz + 1, c["bow_dark"])
            vol.fill_box(bx + 2, by - 4, bz, bx + 4, by - 1, bz + 1, c["bow_dark"])
        else:
            vol.fill_box(bx, by - 1, bz - 1, bx + 2, by + 2, bz + 2, c["bow_red"])
            vol.fill_box(bx, by, bz - 4, bx + 2, by + 3, bz - 1, c["bow_red"])
            vol.fill_box(bx, by, bz + 2, bx + 2, by + 3, bz + 5, c["bow_red"])
            vol.fill_box(bx, by - 4, bz - 3, bx + 1, by - 1, bz - 1, c["bow_dark"])
            vol.fill_box(bx, by - 4, bz + 2, bx + 1, by - 1, bz + 4, c["bow_dark"])


def sculpt_hanging_lantern(
    vol: VoxelVolume,
    cx: int,
    cy: int,
    cz: int,
    c: dict,
) -> None:
    """Sculpts a hanging wrought-iron caged glowing warm brass lantern hanging down from (cx, cy, cz)."""
    # Chain
    vol.fill_box(cx, cy - 3, cz, cx + 1, cy + 1, cz + 1, c["iron"])
    # Cap
    vol.fill_box(cx - 2, cy - 4, cz - 2, cx + 3, cy - 3, cz + 3, c["iron"])
    vol.fill_box(cx - 1, cy - 3, cz - 1, cx + 2, cy - 2, cz + 2, c["iron"])
    # Glowing HDR glass core
    vol.fill_box(cx - 1, cy - 8, cz - 1, cx + 2, cy - 4, cz + 2, c["lantern_glow"])
    # Corner iron cage bars
    for dx in (-2, 2):
        for dz in (-2, 2):
            vol.fill_box(cx + dx, cy - 8, cz + dz, cx + dx + 1, cy - 4, cz + dz + 1, c["iron"])
    # Base
    vol.fill_box(cx - 2, cy - 9, cz - 2, cx + 3, cy - 8, cz + 3, c["iron"])


def sculpt_gift_box(
    vol: VoxelVolume,
    x0: int,
    y0: int,
    z0: int,
    w: int,
    h: int,
    d: int,
    body_id: int,
    ribbon_id: int,
) -> None:
    vol.fill_box(x0, y0, z0, x0 + w, y0 + h, z0 + d, body_id)
    # Crossed ribbons
    mx = x0 + w // 2
    mz = z0 + d // 2
    vol.fill_box(mx, y0, z0, mx + max(1, w // 5), y0 + h + 1, z0 + d, ribbon_id)
    vol.fill_box(x0, y0, mz, x0 + w, y0 + h + 1, mz + max(1, d // 5), ribbon_id)
    # Bow loops on top
    vol.fill_box(mx - 2, y0 + h + 1, mz, mx + 3, y0 + h + 2, mz + 1, ribbon_id)
    vol.fill_box(mx, y0 + h + 1, mz - 2, mx + 1, y0 + h + 2, mz + 3, ribbon_id)


def sculpt_crate(
    vol: VoxelVolume,
    x0: int,
    y0: int,
    z0: int,
    s: int,
    c: dict,
) -> None:
    vol.fill_box(x0, y0, z0, x0 + s, y0 + s, z0 + s, c["crate_wood"])
    # Outer dark wooden frame rails
    for t in (0, s - 1):
        vol.fill_box(x0, y0 + t, z0, x0 + s, y0 + t + 1, z0 + s, c["crate_trim"])
        vol.fill_box(x0 + t, y0, z0, x0 + t + 1, y0 + s, z0 + 1, c["crate_trim"])
        vol.fill_box(x0 + t, y0, z0 + s - 1, x0 + t + 1, y0 + s, z0 + s, c["crate_trim"])
        vol.fill_box(x0, y0, z0 + t, x0 + 1, y0 + s, z0 + t + 1, c["crate_trim"])
        vol.fill_box(x0 + s - 1, y0, z0 + t, x0 + s, y0 + s, z0 + t + 1, c["crate_trim"])
    # Diagonal brace on front (+Z) & left (-X)
    for k in range(1, s - 1):
        vol.set_voxel(x0 + k, y0 + k, z0 + s - 1, c["crate_trim"])
        vol.set_voxel(x0, y0 + k, z0 + k, c["crate_trim"])


def sculpt_barrel(vol: VoxelVolume, cx: int, y0: int, cz: int, r: float, h: int, c: dict) -> None:
    for dy in range(h):
        bulge = math.sin((dy / max(1, h - 1)) * math.pi) * 0.65
        rr = r + bulge
        is_band = dy in (2, h - 3)
        vid = c["iron"] if is_band else c["dark_timber"]
        vol.fill_cylinder(cx, y0 + dy, cz, rr, 1, "y", vid)
    vol.fill_cylinder(cx, y0 + h - 1, cz, r - 0.5, 1, "y", c["log_end"])
