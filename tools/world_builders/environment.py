"""Environmental micro-voxel builders: mine cliff & portal, lacy snowy pines, and alpine mountain peaks."""

from __future__ import annotations

import os
import sys
from typing import Tuple

import numpy as np

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelPalette, VoxelVolume, export_volume_to_glb
from world_builders.palette import OUT_DIR
from world_builders.primitives import sculpt_barrel, sculpt_hanging_lantern


def build_mine_cliff_and_portal(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.085
    # Local meters around world origin (-14.6, 0.0, 7.6): X [-8..+6.5], Y [0..6.6], Z [-9..+5.4]
    vol = VoxelVolume(172, 78, 170, vs, p, origin=(-8.0, 0.0, -9.0))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    # Vectorized sculpted craggy basalt cliff with smooth stepped snowy upper hillside!
    xs = vol.origin[0] + (np.arange(vol.nx, dtype=np.float32) + 0.5) * vs
    zs = vol.origin[2] + (np.arange(vol.nz, dtype=np.float32) + 0.5) * vs
    XX, ZZ = np.meshgrid(xs, zs, indexing="ij")

    # Cliff face along Z ~ +3.6 (world z ~ +11.2), tapering organically down on the right beside the furnace!
    cliff_front = 3.55 + np.sin(XX * 0.65) * 0.55 + np.cos(XX * 1.4) * 0.25
    cliff_right = 4.25 + np.sin(ZZ * 0.55) * 0.45
    in_cliff = (ZZ < cliff_front) & (XX < cliff_right)

    # Organic stepped right-side dropoff so basalt rock tapers naturally down to snow right next to the furnace!
    right_taper = np.clip((cliff_right - XX) / 1.55, 0.0, 1.0)
    elev_m = (
        (
            3.05
            + np.clip((cliff_front - ZZ) * 0.20, 0.0, 2.0)
            + np.clip((-XX) * 0.13, 0.0, 1.2)
            + np.sin(XX * 0.9 + ZZ * 0.7) * 0.25
        )
        * (0.28 + 0.72 * np.sqrt(right_taper))
    )
    elev_v = np.clip(np.round(elev_m / vs).astype(np.int32), 0, vol.ny - 1)
    snow_cap_v = np.where((cliff_front - ZZ) > 0.5, 5, 3)

    # Fill irregular craggy basalt rock body + thick snowy hilltop terrace
    ys_idx = np.arange(vol.ny, dtype=np.int32)[None, :, None]
    ev = elev_v[:, None, :]
    sc = snow_cap_v[:, None, :]
    solid = in_cliff[:, None, :] & (ys_idx < ev)

    # Irregular natural basalt stone hash (no repeating checker stripes!)
    rx = np.arange(vol.nx, dtype=np.int32)[:, None, None] // 4
    ry = ys_idx // 3
    rz = np.arange(vol.nz, dtype=np.int32)[None, None, :] // 4
    rock_hash = ((rx * 73856093) ^ (ry * 19349663) ^ (rz * 83492791)) & 7
    rock_col = np.where(
        rock_hash < 3,
        c["basalt_1"],
        np.where(rock_hash < 6, c["basalt_2"], np.where(rock_hash == 6, c["stone_2"], c["basalt_brown"])),
    )
    is_snow_top = (ys_idx >= (ev - sc)) & (ev >= my(2.65))
    vol.grid[solid] = np.where(is_snow_top, c["snow"], rock_col)[solid]

    # Carve deep dark Mine Tunnel mouth at local x=+2.4 (world -12.2), z=+1.2..+4.4
    tx0, tx1 = mx(0.8), mx(4.0)
    ty0, ty1 = 0, my(2.65)
    tz0, tz1 = mz(1.2), mz(4.6)
    vol.fill_box(tx0, ty0, tz0, tx1, ty1, tz1, 0)
    vol.fill_box(tx0, ty0, tz0, tx1, ty1, tz0 + 4, c["tunnel_dark"])

    # Heavy weathered Timber A-Frame Mine Portal framing the cave mouth w/ 45° diagonal top corner braces!
    pz_p = mz(3.75)
    for px_m in (0.75, 3.85):
        vol.fill_box(mx(px_m), 0, pz_p - 2, mx(px_m) + 4, my(2.75), pz_p + 3, c["dark_timber"])
    # Heavy snow-capped lintel beam
    vol.fill_box(mx(0.35), my(2.65), pz_p - 3, mx(4.35), my(3.05), pz_p + 4, c["dark_timber"])
    vol.fill_box(mx(0.35), my(3.05), pz_p - 3, mx(4.35), my(3.25), pz_p + 4, c["snow"])
    # 45° diagonal timber knee braces inside top corners of mine portal (exact ref_q_bl.png detail!)
    for k in range(10):
        vol.fill_box(mx(1.05) + k, my(2.65) - 10 + k, pz_p - 1, mx(1.05) + k + 3, my(2.65) - 7 + k, pz_p + 2, c["dark_timber"])
        vol.fill_box(mx(3.85) - k - 3, my(2.65) - 10 + k, pz_p - 1, mx(3.85) - k, my(2.65) - 7 + k, pz_p + 2, c["dark_timber"])
    # Inner tunnel timber ribs
    for tz_m in (2.3, 3.05):
        vol.fill_box(mx(0.85), 0, mz(tz_m), mx(1.15), my(2.65), mz(tz_m) + 2, c["log_dark"])
        vol.fill_box(mx(3.55), 0, mz(tz_m), mx(3.85), my(2.65), mz(tz_m) + 2, c["log_dark"])
        vol.fill_box(mx(0.85), my(2.5), mz(tz_m), mx(3.85), my(2.75), mz(tz_m) + 2, c["log_dark"])

    # Two warm glowing iron wall-bracket lanterns flanking the mine entrance!
    for lx_m, arm_dir in ((1.15, 1), (3.65, -1)):
        lx = mx(lx_m)
        vol.fill_box(lx - 1, my(2.48), pz_p + 2, lx + 2, my(2.60), pz_p + 5, c["iron"])
        sculpt_hanging_lantern(vol, lx, my(2.55), pz_p + 4, c)

    # Flared Trapezoidal Wooden Hopper Ore Minecart sitting right at the portal mouth (P1)!
    mc_x0, mc_x1 = mx(1.75), mx(3.05)
    mc_z0, mc_z1 = mz(3.25), mz(4.65)
    # Tapered bottom -> wider flared top hopper!
    vol.fill_box(mc_x0 + 2, my(0.28), mc_z0 + 2, mc_x1 - 2, my(0.58), mc_z1 - 2, c["crate_trim"])
    vol.fill_box(mc_x0 + 1, my(0.55), mc_z0 + 1, mc_x1 - 1, my(0.82), mc_z1 - 1, c["crate_wood"])
    vol.fill_box(mc_x0, my(0.78), mc_z0, mc_x1, my(1.02), mc_z1, c["crate_wood"])
    vol.fill_box(mc_x0 - 1, my(0.95), mc_z0 - 1, mc_x1 + 1, my(1.04), mc_z1 + 1, c["iron"])
    # Heaped wooden/bronze ore blocks inside flared hopper
    vol.fill_box(mc_x0 + 2, my(0.95), mc_z0 + 2, mc_x1 - 2, my(1.26), mc_z1 - 2, c["copper"])
    vol.fill_box(mc_x0 + 4, my(1.18), mc_z0 + 4, mc_x1 - 4, my(1.42), mc_z1 - 4, c["brass"])
    for wx in (mc_x0 + 1, mc_x1 - 3):
        for wz in (mc_z0 + 2, mc_z1 - 4):
            vol.fill_box(wx, 0, wz, wx + 2, my(0.35), wz + 3, c["iron"])

    # Two strapped oak barrels beside mine entrance — rear barrel topped with snow cap (P2)!
    sculpt_barrel(vol, mx(4.6), 0, mz(4.0), 4.0, my(0.88), c)
    sculpt_barrel(vol, mx(5.35), 0, mz(4.3), 3.6, my(0.78), c)
    vol.fill_cylinder(mx(5.35), my(0.78), mz(4.3), 3.5, 2, "y", c["snow"])

    return export_volume_to_glb(vol, os.path.join(out_dir, "mine_cliff.glb"), cull_bottom_y=True, mesh_name="MineCliff")


def build_lacy_snowy_pine(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    """
    Ultra-fine 0.065m lacy tiered snowy North Pole conifer pine tree with drooping
    snow-laden evergreen boughs and dark green needles peeking underneath!
    """
    vs = 0.065
    dim = 66
    ny = 104
    vol = VoxelVolume(dim, ny, dim, vs, p, origin=(-dim * vs * 0.5, 0.0, -dim * vs * 0.5))
    mid = dim * 0.5

    # Tapered cedar trunk
    vol.fill_cylinder(mid, 0, mid, 3.8, 22, "y", c["dark_timber"])
    vol.fill_cylinder(mid, 20, mid, 2.2, 65, "y", c["dark_timber"])

    xs = np.arange(dim, dtype=np.float32)[:, None] - mid + 0.5
    zs = np.arange(dim, dtype=np.float32)[None, :] - mid + 0.5
    rad = np.hypot(xs, zs)
    ang = np.arctan2(zs, xs)

    # 8 cascading lacy bough tiers with star-frond lobes & thick white snow mantles on top!
    tiers = [
        (16, 26.0, 9),
        (26, 23.0, 8),
        (36, 20.0, 8),
        (46, 17.0, 7),
        (56, 14.0, 7),
        (65, 11.2, 6),
        (74, 8.2, 6),
        (82, 5.2, 5),
        (89, 2.8, 5),
    ]
    for ti, (y0, max_r, th) in enumerate(tiers):
        n_branches = 7 + (ti % 2) * 2
        phase = ti * 0.9
        lobe = 0.78 + 0.24 * np.cos(ang * n_branches + phase) + 0.08 * np.sin(ang * (n_branches * 2) - phase)
        for dy in range(th):
            t = dy / max(1, th - 1)
            r_lim = max_r * (1.0 - t * 0.78) * lobe
            mask = rad <= r_lim
            y = y0 + dy
            if y >= ny:
                continue
            # Top 2 layers of each tier are lush white snow; lower layers are dark pine needles!
            if dy >= th - 2 or (dy >= th - 3 and t > 0.45):
                # Keep outer dark green needle tips peeking underneath snow
                snow_here = rad <= (r_lim - 1.1)
                col = np.where(snow_here, c["snow"], c["pine_mid"])
            else:
                col = np.where(((xs.astype(int) + zs.astype(int) + dy) & 1) == 0, c["pine_dark"], c["pine_mid"])
            vol.grid[:, y, :][mask] = col[mask]

    # Pointed snow spire tip
    for dy in range(94, 102):
        vol.fill_cylinder(mid, dy, mid, max(0.8, 2.2 - (dy - 94) * 0.22), 1, "y", c["snow"])

    return export_volume_to_glb(vol, os.path.join(out_dir, "snowy_pine.glb"), mesh_name="SnowyPine")


def build_alpine_peak(
    p: VoxelPalette,
    c: dict,
    filename: str,
    rad_v: int,
    height_v: int,
    vs: float,
    seed: float,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    """
    Sculpts a massive high-resolution micro-voxel craggy Alpine mountain massif with
    dramatic multi-spurred ridges, flanking secondary sub-peaks, sunlit snow couloirs,
    and steep dark slate-blue cliff faces (solid foothills so zero hollow dark gaps!).
    """
    dim = rad_v * 2 + 2
    vol = VoxelVolume(dim, height_v + 2, dim, vs, p, origin=(-dim * vs * 0.5, 0.0, -dim * vs * 0.5))
    mid = rad_v + 1.0

    xs = (np.arange(dim, dtype=np.float32) - mid)[:, None]
    zs = (np.arange(dim, dtype=np.float32) - mid)[None, :]

    def peak_h(cx_o: float, cz_o: float, r_s: float, h_s: float, ph: float) -> np.ndarray:
        dx = xs - cx_o
        dz = zs - cz_o
        ang = np.arctan2(dz, dx)
        spur = (
            np.cos(ang * 3.0 + ph) * 0.24
            + np.sin(ang * 5.0 - ph * 1.4) * 0.13
            + np.cos(ang * 8.0 + ph * 0.6) * 0.06
        )
        d = (np.hypot(dx, dz) * 0.54 + (np.abs(dx) + np.abs(dz)) * 0.42) * (1.0 - spur)
        crag = (
            np.sin(dx * 0.15 + ph) * 3.2
            + np.cos(dz * 0.14 - ph) * 2.8
            + np.sin((dx + dz) * 0.27 + ph * 0.8) * 1.6
        )
        denom = np.maximum(1.0, r_s + crag)
        t = np.clip(1.0 - (d / denom), 0.0, 1.0)
        return np.power(t, 1.12) * h_s

    # Main summit + 2 jagged flanking Alpine shoulders!
    h_main = peak_h(0.0, 0.0, float(rad_v), float(height_v), seed)
    h_sh1 = peak_h(-rad_v * 0.42, rad_v * 0.12, rad_v * 0.68, height_v * 0.68, seed + 1.7)
    h_sh2 = peak_h(rad_v * 0.38, rad_v * 0.18, rad_v * 0.64, height_v * 0.62, seed + 3.4)
    surf_y = np.round(np.maximum(h_main, np.maximum(h_sh1, h_sh2))).astype(np.int32)

    # Compute local slope magnitude to place crisp snow on gentle ledges/ridges and dark slate on sheer cliffs!
    gx = np.abs(np.diff(surf_y, axis=0, prepend=surf_y[:1, :]))
    gz = np.abs(np.diff(surf_y, axis=1, prepend=surf_y[:, :1]))
    slope = np.hypot(gx.astype(np.float32), gz.astype(np.float32))

    # Fill 4-voxel thick watertight surface shell so no interior holes ever appear!
    for dy_off in range(4):
        ys = surf_y - dy_off
        valid = ys > 0
        ix, iz = np.nonzero(valid)
        iy = ys[ix, iz]
        t_v = iy / float(height_v)
        dx_v = xs[ix, 0]
        dz_v = zs[0, iz]
        sl_v = slope[ix, iz]

        # Organic multi-scale rocky outcrop noise (not regular stripes!)
        rock_n = (
            np.sin(dx_v * 0.13 + seed) * np.cos(dz_v * 0.11 - seed) * 0.32
            + np.sin(iy * 0.09 + dx_v * 0.08) * 0.18
        )
        sunlit = np.where(dx_v < 4.0, 0.14, -0.14)
        # Steep cliffs expose dark alpine rock; gentler ridges, ledges & upper summits hold crisp white snow!
        snow_score = t_v * 0.72 + rock_n + sunlit - sl_v * 0.13

        col = np.where(
            (snow_score > 0.38) | (t_v > 0.86),
            c["snow"],
            np.where(
                snow_score > 0.22,
                c["snow_shade"],
                np.where((dx_v > 2.0) | (sl_v > 2.4), c["mtn_rock_dark"], c["mtn_rock"]),
            ),
        )
        vol.grid[ix, iy, iz] = col

    return export_volume_to_glb(
        vol, os.path.join(out_dir, filename), ao_strength=0.14, cull_bottom_y=True, mesh_name=filename[:-4]
    )
