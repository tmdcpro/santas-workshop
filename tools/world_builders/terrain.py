"""Cobblestone street, organic snow drifts, foreground dirt-snow terrace, and curving railway builder."""

from __future__ import annotations

import math
import os
import sys
from typing import List, Tuple

import numpy as np

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelPalette, VoxelVolume, export_volume_to_glb
from world_builders.palette import OUT_DIR


def build_street_and_terrace(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    """
    True 3D micro-voxel cobblestone avenue with organic windblown snow drifts encroaching
    over BOTH curbs & pooling around porch steps and crates (Yellow Circle!), plus the
    extreme bottom-left stepped dirt-and-snow foreground ledge & Hero Elf terrace!
    """
    vs = 0.11
    # World region: X [-22..+24], Y [-0.2..+2.6], Z [-54..+27]
    nx = int(round(46.0 / vs))   # 418
    ny = int(round(2.8 / vs))    # 26
    nz = int(round(81.0 / vs))   # 736
    vol = VoxelVolume(nx, ny, nz, vs, p, origin=(-22.0, -0.22, -54.0))

    xs = vol.origin[0] + (np.arange(nx, dtype=np.float32) + 0.5) * vs
    zs = vol.origin[2] + (np.arange(nz, dtype=np.float32) + 0.5) * vs
    XX, ZZ = np.meshgrid(xs, zs, indexing="ij")  # (nx, nz)

    # Base snow ground at y=0..2 (y_idx=2 is world y=0.0m!)
    vol.grid[:, 0:3, :] = c["snow"]

    # Organic winding cobblestone avenue centerline (keeps right curb cleanly inside crates & porch steps!)
    road_cx = 0.55 + np.where(ZZ > 8.0, (ZZ - 8.0) * 0.14, 0.0)
    road_hw = (
        4.65
        + np.where(ZZ > 8.0, (ZZ - 8.0) * 0.16, 0.0)
        - np.where(ZZ < -10.0, np.minimum(1.3, (-10.0 - ZZ) * 0.03), 0.0)
    )

    # Multi-frequency windblown snow drift encroachment along BOTH road edges (YELLOW CIRCLE!)
    drift_noise = (
        np.sin(ZZ * 0.44 + XX * 0.38) * 0.85
        + np.cos(ZZ * 0.98 - XX * 0.65) * 0.50
        + np.sin(ZZ * 1.90 + XX * 1.40) * 0.24
    )
    # Unmistakable organic windblown snow drift pooling right in front of porch steps & crates (exact Yellow Circle!)
    porch_drift = np.exp(-(((XX - 6.8) / 2.8) ** 2 + ((ZZ - 13.8) / 3.2) ** 2)) * 3.8
    right_curb_drift = np.exp(-(((XX - 5.4) / 2.2) ** 2 + ((ZZ - 9.8) / 3.4) ** 2)) * 2.2
    left_drift = np.exp(-(((XX + 4.2) / 2.6) ** 2 + ((ZZ - 9.0) / 4.4) ** 2)) * 2.1
    dist_from_road = np.abs(XX - road_cx) + drift_noise + porch_drift + right_curb_drift + left_drift

    is_cobble = dist_from_road < road_hw

    # Sculpt irregular jittered cobblestone rows with dark mortar & feathered snow edges!
    row_i = np.floor(ZZ / 0.42).astype(np.int32)
    row_f = (ZZ / 0.42) - row_i
    jitter_x = ((row_i * 37) % 11) * 0.032 - 0.16
    col_x = (XX + (row_i % 2) * 0.24 + jitter_x) / 0.48
    col_i = np.floor(col_x).astype(np.int32)
    col_f = col_x - col_i

    in_stone = (row_f > 0.15) & (row_f < 0.87) & (col_f > 0.14) & (col_f < 0.87)
    stone_hash = ((row_i * 73856093) ^ (col_i * 19349663)) & 0xFF
    px_hash = ((np.arange(nx, dtype=np.int32)[:, None] * 19349663) ^ (np.arange(nz, dtype=np.int32)[None, :] * 83492791)) & 0xFF

    # Feathered snow scatter creeping into cobble edge joints instead of razor-sharp stair cut!
    edge_t = np.clip((dist_from_road - (road_hw - 1.55)) / 1.55, 0.0, 1.0)
    snow_dust = (px_hash.astype(np.float32) / 255.0) < (edge_t * edge_t * 0.88)

    cob_id = np.where(
        in_stone,
        np.where(
            snow_dust,
            c["snow_shade"],
            np.where(stone_hash % 3 == 0, c["cobble_1"], np.where(stone_hash % 3 == 1, c["cobble_2"], c["cobble_3"])),
        ),
        np.where(
            snow_dust | ((stone_hash % 4 == 0) & (dist_from_road > road_hw - 2.2)),
            c["snow_shade"],
            c["cobble_gap"],
        ),
    )

    vol.grid[:, 2, :] = np.where(is_cobble, cob_id, c["snow"])
    bank_1 = (~is_cobble) & (dist_from_road > road_hw + 0.36)
    bank_2 = (~is_cobble) & (dist_from_road > road_hw + 1.35) & (drift_noise > -0.25)
    vol.grid[:, 3, :] = np.where(bank_1, c["snow"], vol.grid[:, 3, :])
    vol.grid[:, 4, :] = np.where(bank_2, c["snow"], vol.grid[:, 4, :])

    # Smooth Stepped Snow Terrace & Stairs for the Hero Explorer Elf (x: -11.5..-0.4, z: 15.2..26.5)
    def set_snow_step(xa: float, xb: float, za: float, zb: float, h_m: float) -> None:
        ix0, ix1 = int(round((xa - vol.origin[0]) / vs)), int(round((xb - vol.origin[0]) / vs))
        iz0, iz1 = int(round((za - vol.origin[2]) / vs)), int(round((zb - vol.origin[2]) / vs))
        iy1 = int(round((h_m - vol.origin[1]) / vs))
        vol.fill_box(ix0, 2, iz0, ix1, iy1, iz1, c["snow"])

    # Main Hero Elf Snow Terrace (y = 0.88m) + 3 clean descending snow steps to the right!
    set_snow_step(-11.5, -0.4, 15.2, 26.5, 0.88)
    set_snow_step(-0.4, 1.0, 16.8, 26.5, 0.56)
    set_snow_step(1.0, 2.2, 17.8, 26.5, 0.32)
    set_snow_step(2.2, 3.2, 18.8, 26.5, 0.14)

    # EXTREME BOTTOM-LEFT FOREGROUND TWO-TIER CORNER (exact ref_q_bl.png match: T1 stone block + T2 dirt ledge!):
    # T1: Upper-back dark gray basalt stone block capped with thick white snow (x: -12.2..-7.7, z: 18.0..21.3, y: 0.88..2.62m)
    # T2: Lower-front speckled brown-earth ledge draped with jagged white snow (x: -12.2..-5.8, z: 20.6..26.5, y: 0.88..1.98m)
    ly_base = int(round((0.88 - vol.origin[1]) / vs))
    ly_t1 = min(ny, int(round((2.58 - vol.origin[1]) / vs)))
    ly_t2 = min(ny, int(round((1.96 - vol.origin[1]) / vs)))
    lx0, lx1 = int(round((-12.2 - vol.origin[0]) / vs)), int(round((-5.7 - vol.origin[0]) / vs))
    lz0, lz1 = int(round((18.0 - vol.origin[2]) / vs)), int(round((26.5 - vol.origin[2]) / vs))
    for ix in range(max(0, lx0), min(nx, lx1)):
        for iz in range(max(0, lz0), min(nz, lz1)):
            wx = vol.origin[0] + ix * vs
            wz = vol.origin[2] + iz * vs
            if wx < -7.7 and wz < 21.3:
                # T1: Upper-back gray stone block w/ crisp flat snow cap
                snow_h = 3 + int(abs(math.sin(ix * 0.4 + iz * 0.5)) * 1.4)
                for iy in range(ly_base, ly_t1):
                    if iy >= ly_t1 - snow_h:
                        vol.grid[ix, iy, iz] = c["snow"]
                    else:
                        h = (ix * 23 + iy * 13 + iz * 37) & 3
                        vol.grid[ix, iy, iz] = c["basalt_1"] if h < 2 else (c["basalt_2"] if h == 2 else c["stone_2"])
            elif wz >= 20.6:
                # T2: Lower-front speckled brown earth ledge w/ jagged overhanging snow rim!
                snow_drape = 2 + int(abs(math.sin(ix * 0.72 + iz * 0.58)) * 2.4)
                for iy in range(ly_base, ly_t2):
                    if iy >= ly_t2 - snow_drape:
                        vol.grid[ix, iy, iz] = c["snow"]
                    else:
                        h = (ix * 31 + iy * 17 + iz * 47) & 7
                        vol.grid[ix, iy, iz] = (
                            c["dirt_1"]
                            if h < 3
                            else (c["dirt_2"] if h < 6 else (c["dirt_3"] if h == 6 else c["dirt_stone"]))
                        )

    # CURVING STEEL-AND-TIMBER MINECART RAILWAY emerging from Mine Tunnel -> curving 90° down street!
    pts = [
        (-12.2, 11.45),
        (-8.6, 11.4),
        (-4.6, 11.15),
        (-1.4, 10.55),
        (0.35, 8.75),
        (0.75, 4.5),
        (0.75, -10.0),
        (0.75, -28.0),
        (0.65, -48.0),
    ]
    dense: List[Tuple[float, float]] = []
    for i in range(len(pts) - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(len(pts) - 1, i + 2)]
        segs = 32
        for s in range(segs):
            t = s / segs
            t2, t3 = t * t, t * t * t
            rx = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            rz = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            dense.append((rx, rz))

    y_tie = 3
    y_rail = 4
    dist_acc = 0.0
    for i in range(1, len(dense)):
        x_a, z_a = dense[i - 1]
        x_b, z_b = dense[i]
        dx, dz = x_b - x_a, z_b - z_a
        seg_l = math.hypot(dx, dz)
        if seg_l < 1e-4:
            continue
        tx, tz = dx / seg_l, dz / seg_l
        rx_n, rz_n = -tz, tx
        dist_acc += seg_l

        if dist_acc >= 0.36:
            dist_acc = 0.0
            for k in range(-6, 7):
                px = x_b + rx_n * (k * 0.10)
                pz = z_b + rz_n * (k * 0.10)
                ix = int(round((px - vol.origin[0]) / vs))
                iz = int(round((pz - vol.origin[2]) / vs))
                vol.set_voxel(ix, y_tie, iz, c["dark_timber"])

        for side in (-0.42, 0.42):
            px = x_b + rx_n * side
            pz = z_b + rz_n * side
            ix = int(round((px - vol.origin[0]) / vs))
            iz = int(round((pz - vol.origin[2]) / vs))
            vol.set_voxel(ix, y_rail, iz, c["steel_rail"])

    return export_volume_to_glb(
        vol, os.path.join(out_dir, "street_and_terrace.glb"), cull_bottom_y=True, mesh_name="StreetAndTerrace"
    )
