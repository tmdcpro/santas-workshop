"""Architectural micro-voxel builders: factories, front-right shop, skybridge, steampunk gear, and village cottage."""

from __future__ import annotations

import math
import os
import sys
from typing import Tuple

import numpy as np

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelPalette, VoxelVolume, export_volume_to_glb
from world_builders.palette import OUT_DIR
from world_builders.primitives import (
    sculpt_barrel,
    sculpt_circular_attic_window,
    sculpt_crate,
    sculpt_door,
    sculpt_double_loop_garland,
    sculpt_gift_box,
    sculpt_hanging_lantern,
    sculpt_log_cabin_story,
    sculpt_patchy_snow_gable_roof,
    sculpt_recessed_window,
    sculpt_stone_foundation,
)


def build_left_factory(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.08
    # Local meters: X [-5.2..+5.4], Y [0..16.2], Z [-5.8..+8.2]
    vol = VoxelVolume(136, 204, 178, vs, p, origin=(-5.2, 0.0, -5.8))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    x0, x1 = mx(-3.4), mx(3.4)
    z0, z1 = mz(-4.5), mz(4.5)
    y_st = my(3.4)
    y_top = my(9.8)

    # Ashlar stone foundation + 3D cedar log upper story with Lincoln-log notched corners
    sculpt_stone_foundation(vol, x0, 0, z0, x1, y_st, z1, c)
    sculpt_log_cabin_story(vol, x0 + 1, y_st, z0 + 1, x1 - 1, y_top, z1 - 1, c, log_h=4)

    # ORANGE CIRCLE #1: Stepped dark slate-shingle roof with partly melted / windblown snow!
    sculpt_patchy_snow_gable_roof(
        vol, x0, y_top, z0, x1, z1, roof_h=my(3.3), ridge_axis="x", c=c, overhang=5, seed=0.6, patchy_snow=True
    )

    # Tall brick chimney with snow-capped stone crown
    ch_x0, ch_x1 = mx(-2.05), mx(-0.70)
    ch_z0, ch_z1 = mz(1.55), mz(2.90)
    ch_y0, ch_y1 = my(10.5), my(14.7)
    for y in range(ch_y0, ch_y1):
        for x in range(ch_x0, ch_x1):
            for z in range(ch_z0, ch_z1):
                if x in (ch_x0, ch_x1 - 1) or z in (ch_z0, ch_z1 - 1):
                    bid = c["brick_1"] if (((x + z) // 2 + y) % 2 == 0) else c["brick_2"]
                    vol.set_voxel(x, y, z, bid)
    vol.fill_box(ch_x0 - 1, ch_y1, ch_z0 - 1, ch_x1 + 1, ch_y1 + 3, ch_z1 + 1, c["stone_2"])
    vol.fill_box(ch_x0 + 2, ch_y1, ch_z0 + 2, ch_x1 - 2, ch_y1 + 4, ch_z1 - 2, c["tunnel_dark"])
    vol.fill_box(ch_x0 - 1, ch_y1 + 3, ch_z0 - 1, ch_x1 + 1, ch_y1 + 4, ch_z0 + 1, c["snow"])

    # Warm glowing recessed multi-pane upper front (+Z), rear (-Z), and west (-X) windows (360° Tripo-verified!)
    for wx_m in (-1.55, 1.15):
        sculpt_recessed_window(vol, "+z", z1 - 1, mx(wx_m), my(8.15), 7, 9, c, shutters=False, panes_x=2, panes_y=2)
        sculpt_recessed_window(vol, "-z", z0, mx(wx_m), my(8.15), 7, 9, c, shutters=False, panes_x=2, panes_y=2)
    for wz_m in (-2.0, 1.8):
        sculpt_recessed_window(vol, "-x", x0, mz(wz_m), my(8.15), 7, 9, c, shutters=False, panes_x=2, panes_y=2)
    sculpt_recessed_window(vol, "-z", z0, mx(0.0), my(2.0), 7, 8, c, shutters=False, panes_x=2, panes_y=2)

    # Circular attic window facing street canyon (+X wall)
    sculpt_circular_attic_window(vol, "+x", x1 - 1, mz(0.0), my(11.15), 7.5, c)

    # Street-facing (+X) DOUBLE-LEAF paneled doorway atop 4 STONE STEPS, window, wall lantern & double-loop garland!
    sculpt_door(vol, "+x", x1 - 1, mz(1.9), my(0.56), 9, my(2.25), c)
    vol.fill_box(x1 - 1, my(0.56), mz(1.9), x1 + 1, my(2.81), mz(1.9) + 1, c["dark_timber"])
    for s in range(4):
        st_x0 = x1
        st_x1 = mx(3.75 + s * 0.34)
        st_y0 = my(0.42 - s * 0.14) if s < 3 else 0
        st_y1 = my(0.56 - s * 0.14)
        vol.fill_box(st_x0, st_y0, mz(0.9 - s * 0.08), st_x1, st_y1, mz(2.9 + s * 0.08), c["stone_1"] if s % 2 == 0 else c["stone_2"])
    sculpt_recessed_window(vol, "+x", x1 - 1, mz(-0.85), my(1.85), 6, 7, c, shutters=False, panes_x=2, panes_y=2)
    sculpt_hanging_lantern(vol, x1 + 4, my(3.0), mz(2.95), c)
    sculpt_double_loop_garland(vol, x1 + 1, my(3.5), mz(4.1), x1 + 1, my(3.5), mz(-1.5), c, sag=5, loops=2, out_dir=(1, 0))

    # CAST-IRON INDUSTRIAL SMELTING FURNACE STOVE ON STONE PLINTH + RIVETED COPPER PIPES (A10, A11)!
    fx0, fx1 = mx(-1.0), mx(1.35)
    fz0, fz1 = mz(4.4), mz(6.8)
    fy_top = my(2.95)
    # Heavy stone plinth base + dark riveted cast-iron boiler stove body (matches ref_q_bl.png!)
    vol.fill_box(fx0 - 1, 0, fz0 - 1, fx1 + 1, my(0.42), fz1 + 1, c["stone_2"])
    vol.fill_box(fx0, my(0.42), fz0, fx1, fy_top, fz1, c["iron"])
    # Subtle stone-gray side rivets & corner trim + snow-dusted iron shoulder
    vol.fill_box(fx0 - 1, fy_top, fz0 - 1, fx1 + 1, fy_top + 3, fz1 + 1, c["iron"])
    vol.fill_box(fx0 - 1, fy_top + 3, fz0 - 1, fx1 + 1, fy_top + 4, fz0 + 4, c["snow"])
    vol.fill_box(fx0 + 2, fy_top + 3, fz0 + 2, fx1 - 2, fy_top + 7, fz1 - 2, c["iron"])
    # Small hanging wooden workshop sign bracket on upper-left of furnace!
    vol.fill_box(fx0 - 7, my(3.35), fz1 - 5, fx0, my(3.50), fz1 - 3, c["dark_timber"])
    vol.fill_box(fx0 - 6, my(2.82), fz1 - 5, fx0 - 1, my(3.32), fz1 - 3, c["crate_wood"])

    # Arched dark-iron smelting firebox with layered roaring 3D orange-gold voxel flames!
    fb_x0, fb_x1 = mx(-0.55), mx(0.88)
    fb_y0, fb_y1 = my(1.05), my(2.25)
    vol.fill_box(fb_x0, fb_y0, fz1 - 5, fb_x1, fb_y1, fz1 + 2, 0)
    vol.fill_box(fb_x0, fb_y0, fz1 - 6, fb_x1, fb_y1, fz1 - 4, c["tunnel_dark"])
    fcx = (fb_x0 + fb_x1) // 2
    for ix in range(fb_x0, fb_x1):
        dist_c = abs(ix - fcx) / max(1.0, (fb_x1 - fb_x0) * 0.5)
        flame_h = int((fb_y1 - fb_y0) * (0.85 - dist_c * 0.40 + 0.14 * math.sin(ix * 1.4)))
        vol.fill_box(ix, fb_y0, fz1 - 4, ix + 1, fb_y0 + max(3, flame_h), fz1 - 1, c["fire_orange"])
        core_h = int(flame_h * 0.58)
        if core_h > 2:
            vol.fill_box(ix, fb_y0, fz1 - 3, ix + 1, fb_y0 + core_h, fz1 - 1, c["fire_core"])
    # Arched iron corners + surround
    vol.fill_box(fb_x0, fb_y1 - 3, fz1 - 1, fb_x0 + 3, fb_y1, fz1 + 2, c["iron"])
    vol.fill_box(fb_x1 - 3, fb_y1 - 3, fz1 - 1, fb_x1, fb_y1, fz1 + 2, c["iron"])
    vol.fill_box(fb_x0 - 2, fb_y0 - 2, fz1 - 1, fb_x1 + 2, fb_y0, fz1 + 2, c["iron"])
    vol.fill_box(fb_x0 - 2, fb_y1, fz1 - 1, fb_x1 + 2, fb_y1 + 2, fz1 + 2, c["iron"])
    vol.fill_box(fb_x0 - 2, fb_y0, fz1 - 1, fb_x0, fb_y1, fz1 + 2, c["iron"])
    vol.fill_box(fb_x1, fb_y0, fz1 - 1, fb_x1 + 2, fb_y1, fz1 + 2, c["iron"])
    # Vertical glowing slotted ash-grate clearly visible below the firebox (exact ref_q_bl.png detail!)
    vol.fill_box(fb_x0 + 1, my(0.45), fz1 - 2, fb_x1 - 1, my(0.88), fz1, c["fire_orange"])
    vol.fill_box(fb_x0 + 3, my(0.50), fz1 - 2, fb_x1 - 3, my(0.82), fz1, c["fire_core"])
    for gx in range(fb_x0 + 1, fb_x1, 3):
        vol.fill_box(gx, my(0.45), fz1, gx + 2, my(0.90), fz1 + 1, c["iron"])

    # Main vertical riveted copper boiler pipe rising straight from furnace -> 90° curved elbow into log wall!
    pcx, pcz = mx(0.15), mz(5.6)
    vol.fill_cylinder(pcx, fy_top + 6, pcz, 5.2, my(3.45), "y", c["copper"])
    for fy_m in (3.9, 4.95, 5.85):
        vol.fill_cylinder(pcx, my(fy_m), pcz, 6.4, 2, "y", c["brass"])
    vol.fill_sphere(pcx, my(6.45), pcz, 5.6, c["copper"])
    vol.fill_cylinder(pcx, my(6.45), mz(4.1), 4.9, mz(5.65) - mz(4.1), "z", c["copper"])
    vol.fill_cylinder(pcx, my(6.45), mz(4.45), 6.2, 2, "z", c["brass"])

    # Small round brass pressure gauge mounted on log wall between main copper elbow & front gear!
    vol.fill_cylinder(mx(1.12), my(6.85), z1, 3.2, 2, "z", c["brass"])
    vol.fill_cylinder(mx(1.12), my(6.85), z1 + 1, 2.0, 1, "z", c["elf_cream"])

    # Secondary copper feeder pipe loop on right side of furnace curving into front cogwheel hub!
    scx, scz = mx(1.85), mz(5.25)
    vol.fill_cylinder(scx, my(1.65), scz, 3.2, my(4.15), "y", c["copper"])
    for fy_m in (2.5, 3.85, 4.95):
        vol.fill_cylinder(scx, my(fy_m), scz, 4.2, 2, "y", c["brass"])
    vol.fill_sphere(scx, my(5.8), scz, 3.5, c["copper"])
    vol.fill_cylinder(scx, my(5.8), mz(4.2), 3.1, scz - mz(4.2), "z", c["copper"])
    vol.fill_sphere(scx, my(1.65), scz, 3.5, c["copper"])
    vol.fill_cylinder(mx(0.9), my(1.65), scz, 3.1, scx - mx(0.9), "x", c["copper"])
    vol.fill_cylinder(mx(1.35), my(1.65), scz, 4.0, 2, "x", c["brass"])

    # Wooden barrels flanking furnace + street barrel beside Left Factory steps
    for bx_m, bz_m in ((-1.45, 6.1), (-2.25, 6.45), (3.85, 3.35)):
        sculpt_barrel(vol, mx(bx_m), 0, mz(bz_m), 4.2, my(0.92), c)

    return export_volume_to_glb(vol, os.path.join(out_dir, "left_factory.glb"), mesh_name="LeftFactory")


def build_right_factory(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.08
    # Local meters: X [-5.2..+4.6], Y [0..16.6], Z [-5.4..+5.8]
    vol = VoxelVolume(124, 210, 142, vs, p, origin=(-5.2, 0.0, -5.4))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    x0, x1 = mx(-3.4), mx(3.4)
    z0, z1 = mz(-4.5), mz(4.5)
    y_st = my(3.4)
    y_top = my(10.2)

    sculpt_stone_foundation(vol, x0, 0, z0, x1, y_st, z1, c)
    sculpt_log_cabin_story(vol, x0 + 1, y_st, z0 + 1, x1 - 1, y_top, z1 - 1, c, log_h=4)

    # ORANGE CIRCLE #2: Stepped dark weathered slate shingles with partly melted snow!
    sculpt_patchy_snow_gable_roof(
        vol, x0, y_top, z0, x1, z1, roof_h=my(3.35), ridge_axis="x", c=c, overhang=5, seed=2.2, patchy_snow=True
    )

    # Brick Chimney + Twin Iron Smokestacks
    ch_x0, ch_x1 = mx(-0.35), mx(1.0)
    ch_z0, ch_z1 = mz(1.05), mz(2.40)
    ch_y0, ch_y1 = my(11.0), my(15.2)
    for y in range(ch_y0, ch_y1):
        for x in range(ch_x0, ch_x1):
            for z in range(ch_z0, ch_z1):
                if x in (ch_x0, ch_x1 - 1) or z in (ch_z0, ch_z1 - 1):
                    bid = c["brick_1"] if (((x + z) // 2 + y) % 2 == 0) else c["brick_2"]
                    vol.set_voxel(x, y, z, bid)
    vol.fill_box(ch_x0 - 1, ch_y1, ch_z0 - 1, ch_x1 + 1, ch_y1 + 3, ch_z1 + 1, c["stone_2"])
    vol.fill_box(ch_x0 + 2, ch_y1, ch_z0 + 2, ch_x1 - 2, ch_y1 + 4, ch_z1 - 2, c["tunnel_dark"])

    # Twin collared dark-iron industrial smokestacks right of brick chimney (matches ref_q_tr.png!)
    for sx_m, sz_m, h_m in ((2.15, 1.2, 3.6), (2.82, 1.45, 3.3)):
        sx, sz = mx(sx_m), mz(sz_m)
        vol.fill_box(sx - 2, my(11.4), sz - 2, sx + 3, my(11.4 + h_m), sz + 3, c["iron"])
        vol.fill_box(sx - 3, my(11.4 + h_m - 0.35), sz - 3, sx + 4, my(11.4 + h_m), sz + 4, c["iron"])
        vol.fill_box(sx - 1, my(11.4 + h_m - 0.1), sz - 1, sx + 2, my(11.4 + h_m + 0.15), sz + 2, c["tunnel_dark"])

    # Street-facing (-X) circular attic window + Tripo-verified rear (-Z) & east (+X) glowing windows!
    sculpt_circular_attic_window(vol, "-x", x0, mz(0.2), my(11.4), 7.5, c)
    for wx_m in (-1.4, 1.4):
        sculpt_recessed_window(vol, "-z", z0, mx(wx_m), my(7.8), 7, 9, c, shutters=False, panes_x=2, panes_y=2)
        sculpt_recessed_window(vol, "-z", z0, mx(wx_m), my(2.0), 6, 7, c, shutters=False, panes_x=2, panes_y=2)
    for wz_m in (-2.0, 1.5):
        sculpt_recessed_window(vol, "+x", x1 - 1, mz(wz_m), my(7.8), 7, 9, c, shutters=False, panes_x=2, panes_y=2)
    sculpt_double_loop_garland(vol, x0 + 2, my(3.5), z0 - 1, x1 - 2, my(3.5), z0 - 1, c, sag=5, loops=2, out_dir=(0, -1))

    # PINK CIRCLE: Recessed DOUBLE-LEAF doorway + 4 stepped stone entryway stairs + 2 flanking wall lanterns!
    sculpt_door(vol, "-x", x0, mz(0.9), my(0.60), 9, my(2.25), c)
    vol.fill_box(x0 - 1, my(0.60), mz(0.9), x0 + 1, my(2.85), mz(0.9) + 1, c["dark_timber"])
    for s in range(4):
        st_x0 = mx(-3.82 - s * 0.34)
        st_x1 = mx(-3.35)
        st_y0 = my(0.45 - s * 0.15) if s < 3 else 0
        st_y1 = my(0.60 - s * 0.15)
        st_z0 = mz(-0.15 - s * 0.10)
        st_z1 = mz(1.95 + s * 0.10)
        vol.fill_box(st_x0, st_y0, st_z0, st_x1, st_y1, st_z1, c["stone_1"] if s % 2 == 0 else c["stone_2"])
        vol.fill_box(st_x0, st_y1, st_z0, st_x0 + 2, st_y1 + 1, st_z0 + 4, c["snow"])
        vol.fill_box(st_x0, st_y1, st_z1 - 4, st_x0 + 2, st_y1 + 1, st_z1, c["snow"])

    for lz_m in (-0.12, 1.92):
        sculpt_hanging_lantern(vol, x0 - 4, my(2.95), mz(lz_m), c)

    # PINK CIRCLE: Intricate Copper Boiler Tank, Brass Girth Bands, Curved Pipes & Red Valve Wheel!
    bx, bz = mx(-3.95), mz(3.6)
    vol.fill_cylinder(bx, 0, bz, 5.4, my(2.35), "y", c["copper"])
    vol.fill_sphere(bx, my(2.35), bz, 5.2, c["copper"])
    for fy_m in (0.4, 1.25, 2.2):
        vol.fill_cylinder(bx, my(fy_m), bz, 6.1, 2, "y", c["brass"])
    # Vertical side pipes & cross-connecting curved manifold
    vol.fill_cylinder(mx(-3.75), 0, mz(2.85), 2.4, my(3.25), "y", c["copper"])
    vol.fill_cylinder(mx(-3.82), 0, mz(4.35), 2.1, my(2.8), "y", c["copper"])
    vol.fill_cylinder(mx(-3.78), my(2.5), mz(2.85), 2.0, mz(4.35) - mz(2.85), "z", c["copper"])
    vol.fill_cylinder(mx(-3.75), my(3.2), mz(2.85), 2.2, x0 - mx(-3.75) + 2, "x", c["copper"])
    # Red valve hand-wheel facing street!
    vol.fill_cylinder(bx - 7, my(1.55), bz, 3.2, 2, "x", c["valve_red"], hollow_r=1.8)
    vol.fill_box(bx - 7, my(1.55) - 3, bz, bx - 5, my(1.55) + 4, bz + 1, c["valve_red"])
    vol.fill_box(bx - 7, my(1.55), bz - 3, bx - 5, my(1.55) + 1, bz + 4, c["valve_red"])
    vol.fill_box(bx - 8, my(1.55), bz, bx - 4, my(1.55) + 1, bz + 1, c["brass"])

    # Street-side double-loop festive garland
    sculpt_double_loop_garland(vol, x0 - 1, my(3.5), mz(3.2), x0 - 1, my(3.5), mz(-1.8), c, sag=5, loops=2, out_dir=(-1, 0))

    return export_volume_to_glb(vol, os.path.join(out_dir, "right_factory.glb"), mesh_name="RightFactory")


def build_front_right_shop(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.08
    # Local meters: X [-5.2..+4.4], Y [0..12.2], Z [-6.4..+7.6] (extended -Z back to meet Right Factory seamlessly!)
    vol = VoxelVolume(122, 154, 176, vs, p, origin=(-5.2, 0.0, -6.4))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    x0, x1 = mx(-3.1), mx(3.1)
    # Seamless Tripo L-junction: rear wall reaches local z=-5.65 (world z=+2.95, flush against Right Factory z=+2.9!)
    z0, z1 = mz(-5.65), mz(3.6)
    y_st = my(3.1)
    y_top = my(6.95)

    sculpt_stone_foundation(vol, x0, 0, z0, x1, y_st, z1, c)
    sculpt_log_cabin_story(vol, x0 + 1, y_st, z0 + 1, x1 - 1, y_top, z1 - 1, c, log_h=4)

    # Patchy snow weathered slate-shingle main gable roof w/ frosted snow transitions!
    sculpt_patchy_snow_gable_roof(
        vol, x0, y_top, z0, x1, z1, roof_h=my(3.35), ridge_axis="z", c=c, overhang=5, seed=1.35, patchy_snow=True
    )

    # Slender iron stovepipe chimney on the right (+X) roof slope (clearly visible in Tripo right-3/4 view!)
    vol.fill_cylinder(mx(2.05), my(8.2), mz(0.45), 2.1, my(3.3), "y", c["iron"])
    vol.fill_cylinder(mx(2.05), my(11.3), mz(0.45), 2.8, 2, "y", c["iron"])

    # RED CIRCLE: Prominent Pitched Snowy Roof Dormer jutting out of the street-facing (-X) roof slope!
    dm_x0, dm_x1 = mx(-2.85), mx(-0.55)
    dm_z0, dm_z1 = mz(-1.35), mz(0.65)
    dm_y0, dm_y1 = my(7.25), my(8.75)
    sculpt_log_cabin_story(vol, dm_x0, dm_y0, dm_z0, dm_x1, dm_y1, dm_z1, c, log_h=3, notched_corners=False)
    sculpt_recessed_window(vol, "-x", dm_x0, mz(-0.35), my(8.0), 5, 6, c, shutters=False, panes_x=2, panes_y=2)
    sculpt_patchy_snow_gable_roof(
        vol, dm_x0, dm_y1, dm_z0, dm_x1, dm_z1, roof_h=my(1.1), ridge_axis="x", c=c, overhang=3, seed=4.2, with_icicles=False, patchy_snow=True
    )

    # BLUE CIRCLE: True Circular Wooden-Framed Glowing Quatrefoil Attic Window!
    sculpt_circular_attic_window(vol, "+z", z1 - 1, mx(0.0), my(8.35), 8.5, c)

    # Warm glowing recessed 6-PANE (2x3) front window with louvered wooden shutters + street (-X) windows
    sculpt_recessed_window(vol, "+z", z1 - 1, mx(0.0), my(5.05), 8, 10, c, shutters=True, panes_x=2, panes_y=3)
    for wz_m in (-1.65, 1.35):
        sculpt_recessed_window(vol, "-x", x0, mz(wz_m), my(5.05), 7, 8, c, shutters=False, panes_x=2, panes_y=3)
    sculpt_recessed_window(vol, "-x", x0, mz(0.95), my(1.75), 7, 8, c, shutters=False, panes_x=2, panes_y=2)

    # TRIPO RIGHT-3/4 VERIFIED EAST (+X) FACADE: 3 glowing upper windows, 2 lower windows, side wooden door & wrapping garlands!
    for wz_m in (-3.2, -0.5, 1.85):
        sculpt_recessed_window(vol, "+x", x1 - 1, mz(wz_m), my(5.05), 7, 8, c, shutters=False, panes_x=2, panes_y=3)
    for wz_m in (-2.6, 1.75):
        sculpt_recessed_window(vol, "+x", x1 - 1, mz(wz_m), my(1.75), 7, 8, c, shutters=False, panes_x=2, panes_y=2)
    sculpt_door(vol, "+x", x1 - 1, mz(-0.4), 0, 7, my(2.2), c)
    sculpt_double_loop_garland(vol, x1 + 1, my(6.75), z0 + 4, x1 + 1, my(6.75), z1 - 2, c, sag=6, loops=3, out_dir=(1, 0))
    sculpt_double_loop_garland(vol, x1 + 1, my(3.32), z0 + 4, x1 + 1, my(3.32), z1 - 2, c, sag=5, loops=3, out_dir=(1, 0))

    # BLUE CIRCLE: Crisp Double-Loop (loops=2) Evergreen Garlands with Prominent Center Crimson Bows!
    sculpt_double_loop_garland(vol, x0 + 1, my(6.75), z1 + 1, x1 - 1, my(6.75), z1 + 1, c, sag=7, loops=2, out_dir=(0, 1))
    sculpt_double_loop_garland(vol, x0 - 1, my(6.75), mz(-3.4), x0 - 1, my(6.75), z1 - 1, c, sag=6, loops=2, out_dir=(-1, 0))
    sculpt_double_loop_garland(vol, x0 - 1, my(3.32), mz(-3.4), x0 - 1, my(3.32), z1 - 1, c, sag=5, loops=2, out_dir=(-1, 0))

    # FRONT TIMBER PORCH + 4 WIDE STONE STEPS W/ CHEEK WALLS + DOUBLE-LEAF DOOR + ORANGE #3 AWNING!
    px0, px1 = mx(-2.85), mx(2.85)
    pz0, pz1 = mz(3.55), mz(5.85)
    sculpt_stone_foundation(vol, px0, 0, pz0, px1, my(0.60), pz1, c, wall_t=4)
    vol.fill_box(px0, my(0.48), pz0, px1, my(0.60), pz1, c["stone_1"])
    for s in range(4):
        sh = my(0.56 - s * 0.14)
        sz0 = pz1 + s * 4
        sz1 = sz0 + 5
        vol.fill_box(mx(-1.55), 0, sz0, mx(1.55), sh, sz1, c["stone_2"] if s % 2 == 0 else c["stone_1"])
    for cx_w in (mx(-1.75), mx(1.55)):
        vol.fill_box(cx_w, 0, pz1, cx_w + 3, my(0.58), pz1 + 14, c["stone_2"])
        vol.fill_box(cx_w, my(0.58), pz1, cx_w + 3, my(0.66), pz1 + 14, c["snow"])
    vol.fill_box(mx(-1.55), my(0.14), pz1 + 12, mx(-0.90), my(0.24), pz1 + 17, c["snow"])
    vol.fill_box(mx(1.00), my(0.14), pz1 + 12, mx(1.55), my(0.24), pz1 + 17, c["snow"])

    # 4 Carved Timber Porch Columns + Front, Left & Right Balustrade Railings (Tripo verified!)
    for col_x in (-2.58, -1.18, 1.18, 2.58):
        cx = mx(col_x)
        vol.fill_box(cx - 1, my(0.60), mz(5.58), cx + 2, my(3.15), mz(5.82), c["dark_timber"])
    for rx0_m, rx1_m in ((-2.58, -1.18), (1.18, 2.58)):
        vol.fill_box(mx(rx0_m), my(1.32), mz(5.62), mx(rx1_m), my(1.46), mz(5.78), c["dark_timber"])
        for bx in range(mx(rx0_m) + 3, mx(rx1_m) - 1, 3):
            vol.fill_box(bx, my(0.60), mz(5.65), bx + 1, my(1.32), mz(5.75), c["dark_timber"])
    for side_x in (-2.55, 2.55):
        vol.fill_box(mx(side_x) - 1, my(1.32), pz0, mx(side_x) + 1, my(1.46), mz(5.68), c["dark_timber"])
        for bz in range(pz0 + 3, mz(5.6), 3):
            vol.fill_box(mx(side_x), my(0.60), bz, mx(side_x) + 1, my(1.32), bz + 1, c["dark_timber"])

    # Double-Leaf Paneled Timber Porch Door & Wall-Mounted Lantern
    sculpt_door(vol, "+z", z1 - 1, mx(0.0), my(0.60), 10, my(2.35), c)
    vol.fill_box(mx(0.0), my(0.60), z1 - 1, mx(0.0) + 1, my(2.95), z1 + 1, c["dark_timber"])
    vol.fill_box(mx(-0.18), my(1.65), z1, mx(-0.08), my(1.82), z1 + 2, c["brass"])
    vol.fill_box(mx(0.12), my(1.65), z1, mx(0.22), my(1.82), z1 + 2, c["brass"])
    sculpt_hanging_lantern(vol, mx(1.10), my(3.02), mz(5.45), c)

    # ORANGE CIRCLE #3: Sloped Weathered Dark Slate-Shingle Porch Awning w/ Frosted Windblown Snow!
    aw_x0, aw_x1 = mx(-3.15), mx(3.15)
    aw_z0, aw_z1 = mz(3.55), mz(6.25)
    for iz in range(aw_z0, aw_z1):
        t = (iz - aw_z0) / max(1.0, float(aw_z1 - aw_z0 - 1))
        ay = int(round(my(3.68) - t * my(0.72)))
        for ix in range(aw_x0, aw_x1):
            u = (ix - aw_x0) / max(1.0, float(aw_x1 - aw_x0 - 1)) - 0.5
            wv = math.sin(u * 12.0 + t * 5.2) * 0.14 + math.cos(u * 19.0 - t * 8.0) * 0.08
            is_sn = t > 0.72 - wv * 0.65 or t < 0.22 + wv * 0.55 or u < -0.26 + wv * 0.45 or wv > 0.16
            is_fr = (not is_sn) and (t > 0.64 - wv * 0.65 or t < 0.30 + wv * 0.55 or u < -0.18 + wv * 0.45)
            sh_id = c["frost_slate"] if is_fr else (c["slate_1"] if ((iz + ix // 3) % 2 == 0) else c["slate_2"])
            vol.set_voxel(ix, ay - 1, iz, c["dark_timber"])
            vol.set_voxel(ix, ay, iz, sh_id)
            vol.set_voxel(ix, ay + 1, iz, sh_id)
            if is_sn:
                vol.set_voxel(ix, ay + 2, iz, c["snow"])
                if t > 0.84 or u < -0.35:
                    vol.set_voxel(ix, ay + 3, iz, c["snow"])
    for ix in range(aw_x0 + 2, aw_x1 - 2, 4):
        for k in range(2 + ((ix * 11) % 3)):
            vol.set_voxel(ix, my(2.90) - k, aw_z1 - 1, c["icicle"])
    sculpt_double_loop_garland(vol, mx(-2.55), my(2.96), mz(5.85), mx(2.55), my(2.96), mz(5.85), c, sag=4, loops=2, out_dir=(0, 1))

    # P6 FOREGROUND RIGHT CURB PROPS:
    for ly in (0, 2):
        for lx_o in (0, 3):
            vol.fill_box(mx(-3.55) + lx_o, ly, mz(3.65), mx(-3.55) + lx_o + 2, ly + 2, mz(5.20), c["log_main"] if ly == 0 else c["log_hi"])
            vol.fill_box(mx(-3.55) + lx_o, ly, mz(5.20), mx(-3.55) + lx_o + 2, ly + 2, mz(5.28), c["log_end"])
    sculpt_crate(vol, mx(-4.35), 0, mz(2.45), my(1.04), c)
    sculpt_gift_box(vol, mx(-4.15), my(1.04), mz(2.65), 7, 5, 7, c["elf_red"], c["gift_gold"])
    vol.fill_box(mx(-4.25), 0, mz(0.90), mx(-3.30), my(0.75), mz(2.05), c["dark_timber"])
    vol.fill_box(mx(-4.20), my(0.75), mz(1.00), mx(-3.35), my(1.32), mz(1.95), c["log_dark"])
    vol.fill_box(mx(-4.28), my(0.70), mz(0.92), mx(-3.28), my(0.78), mz(2.03), c["iron"])
    sculpt_crate(vol, mx(-4.25), 0, mz(-0.65), my(0.92), c)
    sculpt_crate(vol, mx(-4.25), 0, mz(-1.60), my(0.88), c)
    sculpt_gift_box(vol, mx(-4.05), my(0.92), mz(-0.45), 7, 6, 7, c["elf_green"], c["gift_gold"])
    sculpt_gift_box(vol, mx(1.45), my(0.60), mz(4.55), 9, 7, 9, c["elf_red"], c["gift_gold"])
    sculpt_gift_box(vol, mx(1.95), my(0.60), mz(3.85), 6, 6, 6, c["gift_gold"], c["elf_red"])

    return export_volume_to_glb(vol, os.path.join(out_dir, "front_right_shop.glb"), mesh_name="FrontRightShop")


def build_skybridge(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.075
    # Local meters: X [-5.8..+5.8], Y [-2.6..+4.2], Z [-1.8..+1.8]
    vol = VoxelVolume(156, 92, 50, vs, p, origin=(-5.8, -2.6, -1.8))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    x0, x1 = mx(-5.4), mx(5.4)
    z0, z1 = mz(-1.45), mz(1.45)

    # Heavy timber bridge deck + decorative pierced parapet fascia w/ miniature brass rosettes (matches ref_q_tr.png!)
    vol.fill_box(x0, my(-0.22), z0, x1, my(0.24), z1, c["dark_timber"])
    vol.fill_box(x0, my(0.18), z0 + 2, x1, my(0.26), z1 - 2, c["log_main"])
    for ix in range(x0 + 4, x1 - 4, 6):
        vol.fill_box(ix, my(-0.14), z1, ix + 3, my(0.12), z1 + 1, c["brass"])
        vol.set_voxel(ix + 1, my(-0.02), z1, c["dark_timber"])

    # Sleek flat-bottomed center span + slender curved timber knee-brace corbel struts ONLY at outer ends (Tripo-verified!)
    for ix in range(x0, x1):
        u = ((ix - x0) / max(1.0, float(x1 - x0 - 1))) * 2.0 - 1.0  # -1..1
        au = abs(u)
        if au < 0.62:
            vol.fill_box(ix, my(-0.42), z0, ix + 1, my(-0.22), z0 + 3, c["dark_timber"])
            vol.fill_box(ix, my(-0.42), z1 - 3, ix + 1, my(-0.22), z1, c["dark_timber"])
            continue
        t_c = (au - 0.62) / 0.38
        drop_m = (t_c * t_c) * 2.25
        ay_bot = my(-0.42 - drop_m)
        # Slender curved corbel brace ribs on front & rear faces (open airy space underneath!)
        vol.fill_box(ix, ay_bot, z0, ix + 1, ay_bot + 3, z0 + 3, c["dark_timber"])
        vol.fill_box(ix, ay_bot, z1 - 3, ix + 1, ay_bot + 3, z1, c["dark_timber"])
        if ix % 8 == 0:
            vol.fill_box(ix, ay_bot, z0 + 3, ix + 2, ay_bot + 2, z1 - 3, c["log_dark"])

    # Open gallery colonnade posts, diagonal knee-braces, handrails & fine balusters
    for px_m in (-4.6, -2.75, -0.92, 0.92, 2.75, 4.6):
        px = mx(px_m)
        for pz in (z0 + 1, z1 - 3):
            vol.fill_box(px - 1, my(0.22), pz, px + 2, my(2.45), pz + 2, c["dark_timber"])
            # Diagonal upper knee braces!
            for k in range(1, 6):
                vol.fill_box(px - 1 - k, my(2.45) - 6 + k, pz, px - k, my(2.45) - 4 + k, pz + 2, c["dark_timber"])
                vol.fill_box(px + 1 + k, my(2.45) - 6 + k, pz, px + 2 + k, my(2.45) - 4 + k, pz + 2, c["dark_timber"])

    for pz in (z0 + 1, z1 - 3):
        vol.fill_box(x0, my(0.75), pz, x1, my(0.90), pz + 2, c["dark_timber"])
        vol.fill_box(x0, my(2.35), pz, x1, my(2.55), pz + 2, c["dark_timber"])
        for sx in range(x0 + 2, x1 - 2, 4):
            vol.fill_box(sx, my(0.22), pz, sx + 1, my(0.78), pz + 2, c["log_dark"])

    # Patchy snow-on-shingle pitched gallery roof!
    sculpt_patchy_snow_gable_roof(
        vol, x0, my(2.50), z0, x1, z1, roof_h=my(1.15) - my(0.0), ridge_axis="x", c=c, overhang=3, seed=3.4, with_icicles=True, patchy_snow=True
    )

    return export_volume_to_glb(vol, os.path.join(out_dir, "skybridge.glb"), mesh_name="Skybridge")


def build_steampunk_gear(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.045
    # Centered at (0,0,0), radius ~ 1.20m -> 27 voxels
    dim = 62
    vol = VoxelVolume(dim, dim, 10, vs, p, origin=(-dim * vs * 0.5, -dim * vs * 0.5, -5 * vs))
    mid = dim * 0.5
    xs = np.arange(dim, dtype=np.float32)[:, None] - mid + 0.5
    ys = np.arange(dim, dtype=np.float32)[None, :] - mid + 0.5
    r = np.hypot(xs, ys)
    ang = np.arctan2(ys, xs)

    # Outer rim + inner concentric ring
    outer_rim = (r >= 20.0) & (r <= 24.5)
    inner_rim = (r >= 11.5) & (r <= 14.0)
    # 18 crisp gear teeth
    tooth_wave = np.cos(ang * 18.0) > 0.25
    teeth = (r > 24.5) & (r <= 28.0) & tooth_wave
    # 6 spokes
    spoke_mask = np.zeros_like(outer_rim)
    for k in range(6):
        a = k * math.pi / 3.0
        dist_line = np.abs(xs * math.sin(a) - ys * math.cos(a))
        spoke_mask |= (dist_line <= 1.4) & (r <= 21.5)

    gear_mask = outer_rim | inner_rim | teeth | spoke_mask
    vol.grid[gear_mask, 3:7] = c["brass"]
    # Central iron hub protruding slightly
    hub = r <= 5.2
    vol.grid[hub, 2:8] = c["iron"]
    axle = r <= 2.4
    vol.grid[axle, 1:9] = c["brass"]

    return export_volume_to_glb(vol, os.path.join(out_dir, "steampunk_gear.glb"), mesh_name="SteampunkGear")


def build_village_cottage(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    vs = 0.10
    # Local meters: X [-3.6..+3.6], Y [0..9.8], Z [-3.8..+3.8]
    vol = VoxelVolume(74, 100, 78, vs, p, origin=(-3.6, 0.0, -3.8))
    mx = lambda m: int(round((m - vol.origin[0]) / vs))
    my = lambda m: int(round((m - vol.origin[1]) / vs))
    mz = lambda m: int(round((m - vol.origin[2]) / vs))

    x0, x1 = mx(-2.7), mx(2.7)
    z0, z1 = mz(-3.1), mz(3.1)
    y_st = my(2.6)
    y_top = my(5.6)

    sculpt_stone_foundation(vol, x0, 0, z0, x1, y_st, z1, c, wall_t=3)
    sculpt_log_cabin_story(vol, x0 + 1, y_st, z0 + 1, x1 - 1, y_top, z1 - 1, c, log_h=3)
    sculpt_patchy_snow_gable_roof(
        vol, x0, y_top, z0, x1, z1, roof_h=my(2.6), ridge_axis="z", c=c, overhang=4, seed=2.7, patchy_snow=True
    )

    # Brick chimney
    vol.fill_box(mx(0.9), my(6.2), mz(-0.45), mx(1.8), my(8.9), mz(0.45), c["brick_1"])
    vol.fill_box(mx(0.8), my(8.9), mz(-0.55), mx(1.9), my(9.15), mz(0.55), c["stone_2"])

    # Warm glowing windows on front (+Z) and both sides (+X and -X so it works on either side of street!)
    sculpt_recessed_window(vol, "+z", z1 - 1, mx(0.0), my(4.0), 5, 6, c, panes_x=2, panes_y=2)
    sculpt_recessed_window(vol, "+x", x1 - 1, mz(0.9), my(4.0), 5, 5, c, panes_x=2, panes_y=2)
    sculpt_recessed_window(vol, "+x", x1 - 1, mz(-0.8), my(1.5), 5, 5, c, panes_x=2, panes_y=2)
    sculpt_recessed_window(vol, "-x", x0, mz(0.9), my(4.0), 5, 5, c, panes_x=2, panes_y=2)
    sculpt_recessed_window(vol, "-x", x0, mz(-0.8), my(1.5), 5, 5, c, panes_x=2, panes_y=2)

    sculpt_double_loop_garland(vol, x0 - 1, my(2.85), z0 + 2, x0 - 1, my(2.85), z1 - 2, c, sag=4, loops=2, out_dir=(-1, 0))
    sculpt_double_loop_garland(vol, x1 + 1, my(2.85), z0 + 2, x1 + 1, my(2.85), z1 - 2, c, sag=4, loops=2, out_dir=(1, 0))

    return export_volume_to_glb(vol, os.path.join(out_dir, "village_cottage.glb"), mesh_name="VillageCottage")
