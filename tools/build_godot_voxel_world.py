#!/usr/bin/env python3
"""
Santa Claws — High-Density Micro-Voxel North Pole Street Vista World Compiler.

Builds every architectural structure, cliff, cobblestone road, snow drift, railway,
pine tree, Alpine peak, character, and prop as TRUE ultra-fine 3D micro-voxel GLB
assets (millions of real tiny cubes with MagicaVoxel 4-corner AO & multi-material PBR)
for the native Godot 4 Forward+ desktop engine.

Matches every visual detail of the target concept art & user marked-up callouts:
  - ORANGE CIRCLES (x3): Dark weathered slate-shingle roofs with partly melted /
    windblown snow drifts (Left Factory, Right Factory, Front-Right Porch awning).
  - RED CIRCLE: Pitched snowy Roof Dormer with glowing window on Front-Right Workshop.
  - BLUE CIRCLE: Double-loop swooping garlands + prominent center crimson bows +
    golden/ruby fairy lights + true circular wooden quatrefoil attic window.
  - PINK CIRCLE: 3 stepped stone entryway stairs + flanking lanterns + riveted
    copper boiler pressure tank, curved pipe manifold & valve wheel.
  - YELLOW CIRCLE: True 3D micro-voxel cobblestone street with organic windblown
    snow drifts encroaching over both curbs, crates & porch steps.
"""

from __future__ import annotations

import math
import os
import time
from typing import List, Tuple

import numpy as np

from voxel_compiler import (
    MAT_EMISSIVE_FIRE,
    MAT_EMISSIVE_RED,
    MAT_EMISSIVE_WARM,
    MAT_ICE,
    MAT_MATTE,
    MAT_METAL,
    VoxelPalette,
    VoxelVolume,
    export_volume_to_glb,
)

OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "godot",
    "assets",
    "voxels",
)


def make_master_palette() -> Tuple[VoxelPalette, dict]:
    p = VoxelPalette()
    c = {}
    # Snow & Ice
    c["snow"] = p.add("snow", 0xEDF4FC, MAT_MATTE, jitter=0.014)
    c["snow_shade"] = p.add("snow_shade", 0xC6DAF0, MAT_MATTE, jitter=0.016)
    c["snow_deep"] = p.add("snow_deep", 0x9CB9D8, MAT_MATTE, jitter=0.018)
    c["icicle"] = p.add("icicle", 0xD2ECFF, MAT_ICE, jitter=0.015)

    # Cedar Logs & Timber (rich warm North Pole wood tones)
    c["log_main"] = p.add("log_main", 0x7A4F2B, MAT_MATTE, jitter=0.035)
    c["log_hi"] = p.add("log_hi", 0x926138, MAT_MATTE, jitter=0.032)
    c["log_dark"] = p.add("log_dark", 0x4E3019, MAT_MATTE, jitter=0.028)
    c["log_chink"] = p.add("log_chink", 0x331E10, MAT_MATTE, jitter=0.020)
    c["log_end"] = p.add("log_end", 0xB88554, MAT_MATTE, jitter=0.035)
    c["dark_timber"] = p.add("dark_timber", 0x3F2715, MAT_MATTE, jitter=0.025)
    c["door_wood"] = p.add("door_wood", 0x5B361B, MAT_MATTE, jitter=0.025)
    c["crate_wood"] = p.add("crate_wood", 0x9B6A3A, MAT_MATTE, jitter=0.032)
    c["crate_trim"] = p.add("crate_trim", 0x623E1E, MAT_MATTE, jitter=0.025)

    # Stone Masonry, Slate Shingles, Brick, Basalt & Cobblestones
    c["stone_1"] = p.add("stone_1", 0x7D848C, MAT_MATTE, jitter=0.035)
    c["stone_2"] = p.add("stone_2", 0x646B74, MAT_MATTE, jitter=0.035)
    c["stone_3"] = p.add("stone_3", 0x8F8A82, MAT_MATTE, jitter=0.032)
    c["mortar"] = p.add("mortar", 0x3F444C, MAT_MATTE, jitter=0.020)
    c["slate_1"] = p.add("slate_1", 0x3A434E, MAT_MATTE, jitter=0.032)
    c["slate_2"] = p.add("slate_2", 0x2D353F, MAT_MATTE, jitter=0.028)
    c["slate_warm"] = p.add("slate_warm", 0x4A4745, MAT_MATTE, jitter=0.030)
    c["frost_slate"] = p.add("frost_slate", 0x7A8EA3, MAT_MATTE, jitter=0.024)
    c["frost_snow"] = p.add("frost_snow", 0xB8CCE0, MAT_MATTE, jitter=0.020)
    c["brick_1"] = p.add("brick_1", 0x8E4234, MAT_MATTE, jitter=0.038)
    c["brick_2"] = p.add("brick_2", 0x733227, MAT_MATTE, jitter=0.035)
    c["basalt_1"] = p.add("basalt_1", 0x4E5763, MAT_MATTE, jitter=0.038)
    c["basalt_2"] = p.add("basalt_2", 0x39414C, MAT_MATTE, jitter=0.035)
    c["basalt_brown"] = p.add("basalt_brown", 0x4A4C52, MAT_MATTE, jitter=0.035)
    c["cobble_1"] = p.add("cobble_1", 0x6E7682, MAT_MATTE, jitter=0.036)
    c["cobble_2"] = p.add("cobble_2", 0x565F6B, MAT_MATTE, jitter=0.035)
    c["cobble_3"] = p.add("cobble_3", 0x7E848C, MAT_MATTE, jitter=0.032)
    c["cobble_gap"] = p.add("cobble_gap", 0x3A424E, MAT_MATTE, jitter=0.022)
    c["tunnel_dark"] = p.add("tunnel_dark", 0x120D0A, MAT_MATTE, jitter=0.008)

    # Dirt & Earth (bottom-left foreground ledge)
    c["dirt_1"] = p.add("dirt_1", 0x5C3D24, MAT_MATTE, jitter=0.045)
    c["dirt_2"] = p.add("dirt_2", 0x472E1A, MAT_MATTE, jitter=0.040)
    c["dirt_3"] = p.add("dirt_3", 0x734E30, MAT_MATTE, jitter=0.042)
    c["dirt_stone"] = p.add("dirt_stone", 0x625B55, MAT_MATTE, jitter=0.035)

    # Alpine Mountains
    c["mtn_rock"] = p.add("mtn_rock", 0x465F7A, MAT_MATTE, jitter=0.028)
    c["mtn_rock_dark"] = p.add("mtn_rock_dark", 0x2B4058, MAT_MATTE, jitter=0.026)

    # Pines & Garlands
    c["pine_dark"] = p.add("pine_dark", 0x193B2A, MAT_MATTE, jitter=0.028)
    c["pine_mid"] = p.add("pine_mid", 0x25533A, MAT_MATTE, jitter=0.030)
    c["garland"] = p.add("garland", 0x1F5C35, MAT_MATTE, jitter=0.030)
    c["bow_red"] = p.add("bow_red", 0xC82028, MAT_MATTE, jitter=0.022)
    c["bow_dark"] = p.add("bow_dark", 0x8F141A, MAT_MATTE, jitter=0.020)

    # Metallic Steampunk Copper, Brass, Iron
    c["copper"] = p.add("copper", 0xC87342, MAT_METAL, jitter=0.030)
    c["copper_dark"] = p.add("copper_dark", 0x9B512A, MAT_METAL, jitter=0.028)
    c["brass"] = p.add("brass", 0xD6A448, MAT_METAL, jitter=0.025)
    c["iron"] = p.add("iron", 0x3B4048, MAT_METAL, jitter=0.025)
    c["steel_rail"] = p.add("steel_rail", 0x6D7784, MAT_METAL, jitter=0.022)
    c["valve_red"] = p.add("valve_red", 0xB82626, MAT_METAL, jitter=0.020)

    # HDR Emissives (cozy warm candlelight golden-amber & roaring molten fire)
    c["win_core"] = p.add("win_core", 0xFFE28A, MAT_EMISSIVE_WARM, jitter=0.015)
    c["win_warm"] = p.add("win_warm", 0xFFA43B, MAT_EMISSIVE_WARM, jitter=0.020)
    c["lantern_glow"] = p.add("lantern_glow", 0xFFD972, MAT_EMISSIVE_WARM, jitter=0.012)
    c["fairy_gold"] = p.add("fairy_gold", 0xFFE57F, MAT_EMISSIVE_WARM, jitter=0.010)
    c["fairy_red"] = p.add("fairy_red", 0xFF3E34, MAT_EMISSIVE_RED, jitter=0.010)
    c["fire_core"] = p.add("fire_core", 0xFFE99A, MAT_EMISSIVE_FIRE, jitter=0.020)
    c["fire_orange"] = p.add("fire_orange", 0xFF5A12, MAT_EMISSIVE_FIRE, jitter=0.030)

    # Elf Characters & Gift Boxes
    c["elf_red"] = p.add("elf_red", 0xBA242B, MAT_MATTE, jitter=0.024)
    c["elf_red_dark"] = p.add("elf_red_dark", 0x8A171D, MAT_MATTE, jitter=0.020)
    c["elf_green"] = p.add("elf_green", 0x1F5E38, MAT_MATTE, jitter=0.024)
    c["elf_green_hi"] = p.add("elf_green_hi", 0x2E7A4B, MAT_MATTE, jitter=0.024)
    c["elf_cream"] = p.add("elf_cream", 0xECE5D8, MAT_MATTE, jitter=0.018)
    c["elf_skin"] = p.add("elf_skin", 0xEAB792, MAT_MATTE, jitter=0.016)
    c["elf_hair"] = p.add("elf_hair", 0x58331B, MAT_MATTE, jitter=0.025)
    c["leather"] = p.add("leather", 0x6D4525, MAT_MATTE, jitter=0.028)
    c["leather_dark"] = p.add("leather_dark", 0x472B16, MAT_MATTE, jitter=0.024)
    c["leather_hi"] = p.add("leather_hi", 0x8C5D34, MAT_MATTE, jitter=0.025)
    c["gift_blue"] = p.add("gift_blue", 0x2669CC, MAT_MATTE, jitter=0.022)
    c["gift_gold"] = p.add("gift_gold", 0xF0C43C, MAT_MATTE, jitter=0.020)
    c["gift_purple"] = p.add("gift_purple", 0x8E34B8, MAT_MATTE, jitter=0.022)
    c["gift_teal"] = p.add("gift_teal", 0x1E8F78, MAT_MATTE, jitter=0.022)
    return p, c


# =============================================================================
# ARCHITECTURAL MICRO-VOXEL SCULPTING PRIMITIVES
# =============================================================================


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
    shingle_course = ((vy + ((vx + vz) // 3)) % 3)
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


# =============================================================================
# 1. LEFT STEAMPUNK BOILER & GEAR FACTORY (x = -8.4, z = -1.6)
# =============================================================================


def build_left_factory(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "left_factory.glb"), mesh_name="LeftFactory")


# =============================================================================
# 2. RIGHT GRAND FACTORY HALL + PINK CIRCLE STAIRS & COPPER BOILER MANIFOLD
# =============================================================================


def build_right_factory(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "right_factory.glb"), mesh_name="RightFactory")


# =============================================================================
# 3. FRONT-RIGHT GABLED WORKSHOP (RED DORMER + BLUE DOUBLE-LOOP + ORANGE PORCH!)
# =============================================================================


def build_front_right_shop(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "front_right_shop.glb"), mesh_name="FrontRightShop")


# =============================================================================
# 4. OVERHEAD GIFT CONVEYOR SKYBRIDGE (x = 0, y = 7.4, z = -1.6)
# =============================================================================


def build_skybridge(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "skybridge.glb"), mesh_name="Skybridge")


# =============================================================================
# 5. SPINNING TOOTHED METALLIC BRASS COGWHEEL (animated in Godot!)
# =============================================================================


def build_steampunk_gear(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "steampunk_gear.glb"), mesh_name="SteampunkGear")


# =============================================================================
# 6. ULTRA-FINE 3D COBBLESTONE STREET, ORGANIC SNOW DRIFTS, FOREGROUND DIRT-SNOW
#    TERRACE & CURVING RAILWAY (YELLOW CIRCLE!)
# =============================================================================


def build_street_and_terrace(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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
    road_hw = 4.65 + np.where(ZZ > 8.0, (ZZ - 8.0) * 0.16, 0.0) - np.where(ZZ < -10.0, np.minimum(1.3, (-10.0 - ZZ) * 0.03), 0.0)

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

    # Sculpt finer individual 3D rounded cobblestone grid (offset ashlar rows with dark snowy mortar gaps!)
    row_i = np.floor(ZZ / 0.40).astype(np.int32)
    row_f = (ZZ / 0.40) - row_i
    col_x = (XX + (row_i % 2) * 0.23) / 0.46
    col_i = np.floor(col_x).astype(np.int32)
    col_f = col_x - col_i

    # Cobble stone interior vs mortar groove
    in_stone = (row_f > 0.16) & (row_f < 0.87) & (col_f > 0.15) & (col_f < 0.87)
    stone_hash = ((row_i * 73856093) ^ (col_i * 19349663)) & 0xFF
    cob_id = np.where(
        in_stone,
        np.where(stone_hash % 3 == 0, c["cobble_1"], np.where(stone_hash % 3 == 1, c["cobble_2"], c["cobble_3"])),
        np.where((stone_hash % 4 == 0) & (dist_from_road > road_hw - 2.0), c["snow_shade"], c["cobble_gap"]),
    )

    # Apply cobblestones at y=2 (flush), with subtle raised snow banks outside road curbs
    vol.grid[:, 2, :] = np.where(is_cobble, cob_id, c["snow"])
    bank_1 = (~is_cobble) & (dist_from_road > road_hw + 0.28)
    bank_2 = (~is_cobble) & (dist_from_road > road_hw + 1.20) & (drift_noise > -0.25)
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
                        h = ((ix * 23 + iy * 13 + iz * 37) & 3)
                        vol.grid[ix, iy, iz] = c["basalt_1"] if h < 2 else (c["basalt_2"] if h == 2 else c["stone_2"])
            elif wz >= 20.6:
                # T2: Lower-front speckled brown earth ledge w/ jagged overhanging snow rim!
                snow_drape = 2 + int(abs(math.sin(ix * 0.72 + iz * 0.58)) * 2.4)
                for iy in range(ly_base, ly_t2):
                    if iy >= ly_t2 - snow_drape:
                        vol.grid[ix, iy, iz] = c["snow"]
                    else:
                        h = ((ix * 31 + iy * 17 + iz * 47) & 7)
                        vol.grid[ix, iy, iz] = c["dirt_1"] if h < 3 else (c["dirt_2"] if h < 6 else (c["dirt_3"] if h == 6 else c["dirt_stone"]))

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
            rx = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            rz = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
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
        vol, os.path.join(OUT_DIR, "street_and_terrace.glb"), cull_bottom_y=True, mesh_name="StreetAndTerrace"
    )


# =============================================================================
# 7. LEFT CRAGGY BASALT MINE CLIFF, TIMBER PORTAL, MINECART & LACY SNOWY PINES
# =============================================================================


def build_mine_cliff_and_portal(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "mine_cliff.glb"), cull_bottom_y=True, mesh_name="MineCliff")


def build_lacy_snowy_pine(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "snowy_pine.glb"), mesh_name="SnowyPine")


# =============================================================================
# 8. RECEDING VILLAGE COTTAGE (instanced 8x down the winding canyon!)
# =============================================================================


def build_village_cottage(p: VoxelPalette, c: dict) -> Tuple[int, int]:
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
    sculpt_patchy_snow_gable_roof(vol, x0, y_top, z0, x1, z1, roof_h=my(2.6), ridge_axis="z", c=c, overhang=4, seed=2.7, patchy_snow=True)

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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "village_cottage.glb"), mesh_name="VillageCottage")


# =============================================================================
# 9. ULTRA-FINE MICRO-VOXEL ALPINE MOUNTAIN PEAKS (Left, Center, Right Massifs!)
# =============================================================================


def build_alpine_peak(
    p: VoxelPalette,
    c: dict,
    filename: str,
    rad_v: int,
    height_v: int,
    vs: float,
    seed: float,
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

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, filename), ao_strength=0.14, cull_bottom_y=True, mesh_name=filename[:-4])


# =============================================================================
# 10. ULTRA-FINE 0.025m HERO EXPLORER ELF (2.5cm TINY CUBES — HERO FOREGROUND!)
# =============================================================================


def build_hero_explorer_elf(p: VoxelPalette, c: dict) -> Tuple[int, int]:
    """
    Ultra-high-resolution 0.025m micro-voxel Hero Explorer Elf (~54x82x42 tiny cubes!):
      - Cuffed crimson/forest-green/cream knit Santa-Elf cap with fluffy white pom-pom
      - Tousled chestnut curls & pointed elf ears
      - Detailed stitched leather explorer backpack with brass buckles, side pockets & bedroll
      - Belted emerald-green winter tunic with crimson hem & gold belt buckle
      - Sturdy cuffed leather boots
      - Wireframe-caged glowing brass lantern held in right hand!
    Facing -Z (looking down the North Pole Street Canyon so camera sees his iconic back + backpack + lantern!).
    """
    vs = 0.025
    nx, ny, nz = 56, 86, 44
    vol = VoxelVolume(nx, ny, nz, vs, p, origin=(-nx * vs * 0.5, 0.0, -nz * vs * 0.5))
    cx, cz = nx // 2, nz // 2

    # 1. Sturdy Cuffed Leather Boots + Crimson Socks (y = 0..15)
    for sx in (-1, 1):
        lx0 = cx + (sx * 6) - 4
        lx1 = lx0 + 9
        # Boot soles & leather uppers
        vol.fill_box(lx0, 0, cz - 7, lx1, 3, cz + 6, c["leather_dark"])
        vol.fill_box(lx0, 3, cz - 6, lx1, 10, cz + 5, c["leather"])
        vol.fill_box(lx0 - 1, 9, cz - 6, lx1 + 1, 12, cz + 6, c["leather_hi"])  # boot cuff
        # Crimson tights / socks peeking above boots
        vol.fill_box(lx0 + 1, 12, cz - 4, lx1 - 1, 17, cz + 4, c["elf_red"])

    # 2. Belted Forest-Green Winter Tunic Coat with Crimson Trim & Gold Belt Buckle (y = 16..42)
    vol.fill_box(cx - 11, 16, cz - 7, cx + 11, 19, cz + 7, c["elf_red"])       # crimson bottom trim
    vol.fill_box(cx - 10, 19, cz - 6, cx + 10, 42, cz + 6, c["elf_green"])     # main tunic body
    vol.fill_box(cx - 11, 19, cz - 7, cx + 11, 22, cz + 7, c["elf_green_hi"])  # flared hem
    # Leather belt + brass buckle + pouches
    vol.fill_box(cx - 11, 24, cz - 7, cx + 11, 27, cz + 7, c["leather_dark"])
    vol.fill_box(cx - 2, 24, cz - 8, cx + 2, 27, cz - 7, c["brass"])
    # Crimson scarf/collar around neck
    vol.fill_box(cx - 9, 41, cz - 6, cx + 9, 44, cz + 6, c["elf_red"])

    # 3. Arms: Left arm relaxed, Right arm extended slightly outward holding the glowing brass lantern!
    # Left arm (-X)
    vol.fill_box(cx - 15, 25, cz - 4, cx - 10, 41, cz + 4, c["elf_green"])
    vol.fill_box(cx - 16, 23, cz - 4, cx - 10, 26, cz + 4, c["elf_red"])       # cuff
    vol.fill_box(cx - 15, 20, cz - 3, cx - 11, 23, cz + 3, c["elf_skin"])      # hand

    # Right arm (+X) angled slightly forward & out to hold the lantern clearly visible!
    vol.fill_box(cx + 10, 31, cz - 4, cx + 16, 41, cz + 4, c["elf_green"])
    vol.fill_box(cx + 12, 25, cz - 5, cx + 18, 33, cz + 3, c["elf_green_hi"])
    vol.fill_box(cx + 14, 23, cz - 5, cx + 19, 26, cz + 2, c["elf_red"])       # cuff
    vol.fill_box(cx + 15, 20, cz - 4, cx + 19, 23, cz + 1, c["elf_skin"])      # gloved/bare hand

    # Glowing Wireframe-Caged Brass Explorer Lantern hanging right from right hand!
    lx, lz = cx + 17, cz - 2
    vol.fill_box(lx - 1, 17, lz - 1, lx + 1, 21, lz + 1, c["brass"])           # handle ring
    vol.fill_box(lx - 4, 15, lz - 4, lx + 4, 17, lz + 4, c["iron"])            # lantern cap
    vol.fill_box(lx - 2, 16, lz - 2, lx + 2, 18, lz + 2, c["brass"])           # cap dome
    vol.fill_box(lx - 3, 7, lz - 3, lx + 3, 15, lz + 3, c["lantern_glow"])     # blazing HDR lantern core!
    for dx in (-4, 3):
        for dz in (-4, 3):
            vol.fill_box(lx + dx, 7, lz + dz, lx + dx + 1, 15, lz + dz + 1, c["iron"])
    vol.fill_box(lx - 4, 5, lz - 4, lx + 4, 7, lz + 4, c["iron"])              # lantern base

    # 4. Detailed Stitched Leather Explorer Backpack (exact ref_q_bl.png match: TOP rolled bedroll + 2 lower buttoned pockets!)
    vol.fill_box(cx - 9, 20, cz + 6, cx + 9, 39, cz + 14, c["leather"])
    # Side gear pouches
    vol.fill_box(cx - 12, 22, cz + 7, cx - 9, 32, cz + 13, c["leather_dark"])
    vol.fill_box(cx + 9, 22, cz + 7, cx + 12, 32, cz + 13, c["leather_dark"])
    # Two prominent square buttoned lower pockets on back face!
    vol.fill_box(cx - 8, 21, cz + 14, cx - 1, 29, cz + 16, c["leather_hi"])
    vol.fill_box(cx + 1, 21, cz + 14, cx + 8, 29, cz + 16, c["leather_hi"])
    vol.fill_box(cx - 5, 25, cz + 16, cx - 3, 27, cz + 17, c["brass"])
    vol.fill_box(cx + 3, 25, cz + 16, cx + 5, 27, cz + 17, c["brass"])
    # Rolled tan/cream canvas bedroll strapped cleanly across the TOP flap of the backpack!
    vol.fill_cylinder(cx - 9, 40, cz + 11, 3.2, 18, "x", c["leather_hi"])
    vol.fill_cylinder(cx - 8, 40, cz + 11, 2.2, 16, "x", c["log_end"])
    # Twin vertical dark leather straps wrapping over top bedroll & down across backpack w/ brass buckles!
    for sx in (-5, 4):
        vol.fill_box(cx + sx, 20, cz + 14, cx + sx + 2, 43, cz + 16, c["leather_dark"])
        vol.fill_box(cx + sx, 37, cz + 8, cx + sx + 2, 44, cz + 16, c["leather_dark"])
        vol.fill_box(cx + sx, 31, cz + 15, cx + sx + 2, 34, cz + 17, c["brass"])

    # 5. Head, Tousled Chestnut Hair Curls & Pointed Elf Ears (y = 44..60)
    vol.fill_box(cx - 8, 44, cz - 7, cx + 8, 59, cz + 7, c["elf_skin"])
    # Thick chestnut hair across back (+Z), sides, and tousled curls hanging over collar!
    vol.fill_box(cx - 9, 44, cz - 4, cx + 9, 60, cz + 8, c["elf_hair"])
    vol.fill_box(cx - 8, 42, cz + 3, cx + 8, 46, cz + 9, c["elf_hair"])
    for hx in range(cx - 8, cx + 8, 3):
        vol.fill_box(hx, 41, cz + 7, hx + 2, 45, cz + 9, c["elf_hair"])
    # Pointed Elf Ears peeking out on both sides!
    for sx in (-1, 1):
        ex = cx + sx * 9
        vol.fill_box(ex, 49, cz - 1, ex + sx * 3 if sx > 0 else ex, 53, cz + 2, c["elf_skin"])
        vol.set_voxel(cx + sx * 11, 52, cz, c["elf_skin"])
        vol.set_voxel(cx + sx * 12, 53, cz, c["elf_skin"])

    # 6. Iconic Knit Striped Crimson / Forest-Green / Cream Cuffed Elf Hat with White Pom-Pom!
    vol.fill_box(cx - 10, 56, cz - 9, cx + 10, 62, cz + 9, c["elf_cream"])      # plush knit cream cuff
    vol.fill_box(cx - 9, 62, cz - 8, cx + 9, 67, cz + 8, c["elf_green"])       # forest green band
    vol.fill_box(cx - 8, 67, cz - 7, cx + 8, 72, cz + 7, c["elf_red"])         # crimson knit dome
    # Slouching curved hat tail tilting stylishly slightly back-left!
    vol.fill_box(cx - 7, 72, cz - 5, cx + 5, 76, cz + 6, c["elf_red"])
    vol.fill_box(cx - 8, 75, cz - 2, cx + 1, 79, cz + 7, c["elf_red_dark"])
    vol.fill_box(cx - 10, 74, cz + 2, cx - 3, 78, cz + 9, c["elf_red"])
    # Fluffy white knit pom-pom!
    vol.fill_sphere(cx - 9, 75, cz + 9, 3.2, c["elf_cream"])

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "hero_explorer_elf.glb"), mesh_name="HeroExplorerElf")


# =============================================================================
# 11. STREET WORKER ELF + SPOKED WOODEN GIFT CART (instanced down the street!)
# =============================================================================


def build_street_elf(p: VoxelPalette, c: dict, filename: str, hat_id: int, coat_id: int) -> Tuple[int, int]:
    vs = 0.036
    nx, ny, nz = 28, 44, 24
    vol = VoxelVolume(nx, ny, nz, vs, p, origin=(-nx * vs * 0.5, 0.0, -nz * vs * 0.5))
    cx, cz = nx // 2, nz // 2

    # Boots & legs
    for sx in (-3, 2):
        vol.fill_box(cx + sx, 0, cz - 3, cx + sx + 3, 5, cz + 3, c["leather_dark"])
        vol.fill_box(cx + sx, 5, cz - 2, cx + sx + 3, 10, cz + 2, c["elf_red"])
    # Tunic coat + belt
    vol.fill_box(cx - 5, 10, cz - 4, cx + 5, 22, cz + 4, coat_id)
    vol.fill_box(cx - 5, 13, cz - 4, cx + 5, 15, cz + 4, c["leather_dark"])
    vol.fill_box(cx - 1, 13, cz - 5, cx + 1, 15, cz - 4, c["brass"])
    # Extended arms (ready to push/pull cart)
    for sx in (-8, 5):
        vol.fill_box(cx + sx, 14, cz - 4, cx + sx + 3, 21, cz + 2, coat_id)
        vol.fill_box(cx + sx, 13, cz - 5, cx + sx + 3, 15, cz - 2, c["elf_skin"])
    # Head & hair
    vol.fill_box(cx - 4, 22, cz - 4, cx + 4, 30, cz + 4, c["elf_skin"])
    vol.fill_box(cx - 4, 23, cz - 1, cx + 4, 30, cz + 5, c["elf_hair"])
    # Knit cuffed pointed Elf cap
    vol.fill_box(cx - 5, 29, cz - 5, cx + 5, 32, cz + 5, c["elf_cream"])
    vol.fill_box(cx - 4, 32, cz - 4, cx + 4, 36, cz + 4, hat_id)
    vol.fill_box(cx - 3, 36, cz - 2, cx + 3, 39, cz + 4, hat_id)
    vol.fill_box(cx - 2, 38, cz + 2, cx + 2, 41, cz + 6, hat_id)
    vol.fill_sphere(cx, 39, cz + 7, 1.8, c["elf_cream"])

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, filename), mesh_name=filename[:-4])


def build_wooden_gift_cart(p: VoxelPalette, c: dict) -> Tuple[int, int]:
    vs = 0.04
    nx, ny, nz = 38, 36, 56
    vol = VoxelVolume(nx, ny, nz, vs, p, origin=(-nx * vs * 0.5, 0.0, -nz * vs * 0.5))
    cx, cz = nx // 2, nz // 2

    # Wooden cart bed & slatted side rails
    vol.fill_box(cx - 11, 7, cz - 14, cx + 11, 9, cz + 14, c["crate_wood"])
    vol.fill_box(cx - 11, 9, cz - 14, cx - 9, 17, cz + 14, c["crate_trim"])
    vol.fill_box(cx + 9, 9, cz - 14, cx + 11, 17, cz + 14, c["crate_trim"])
    vol.fill_box(cx - 11, 9, cz - 14, cx + 11, 17, cz - 12, c["crate_trim"])
    vol.fill_box(cx - 11, 9, cz + 12, cx + 11, 17, cz + 14, c["crate_trim"])
    # Twin front & rear push/pull handles
    for sx in (-10, 8):
        vol.fill_box(cx + sx, 13, cz - 24, cx + sx + 2, 15, cz + 24, c["dark_timber"])

    # Large spoked wooden wagon wheels on both sides!
    for sx in (-13, 12):
        for dy in range(-7, 8):
            for dz in range(-7, 8):
                r = math.hypot(dy, dz)
                if 5.2 <= r <= 7.2:
                    vol.set_voxel(cx + sx, 7 + dy, cz + dz, c["dark_timber"])
                    vol.set_voxel(cx + sx + 1, 7 + dy, cz + dz, c["iron"] if r > 6.3 else c["dark_timber"])
                elif r < 5.2 and (abs(dy) <= 0 or abs(dz) <= 0 or abs(abs(dy) - abs(dz)) <= 0):
                    vol.set_voxel(cx + sx, 7 + dy, cz + dz, c["crate_trim"])
        vol.fill_box(cx + sx - 1, 6, cz - 1, cx + sx + 2, 9, cz + 2, c["iron"])
    # Axle
    vol.fill_box(cx - 13, 7, cz, cx + 14, 8, cz + 1, c["iron"])

    # Overflowing colorful ribbon-wrapped Christmas presents piled high!
    sculpt_gift_box(vol, cx - 8, 9, cz - 10, 9, 10, 9, c["gift_blue"], c["gift_gold"])
    sculpt_gift_box(vol, cx + 1, 9, cz - 9, 8, 11, 9, c["elf_red"], c["gift_gold"])
    sculpt_gift_box(vol, cx - 7, 9, cz + 1, 8, 9, 10, c["elf_green"], c["elf_red"])
    sculpt_gift_box(vol, cx + 1, 9, cz + 2, 7, 8, 9, c["gift_gold"], c["elf_red"])
    sculpt_gift_box(vol, cx - 4, 19, cz - 5, 8, 7, 8, c["gift_purple"], c["gift_gold"])

    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "wooden_gift_cart.glb"), mesh_name="WoodenGiftCart")


def build_conveyor_gifts(p: VoxelPalette, c: dict) -> Tuple[int, int]:
    """Single compact colorful wrapped gift prop for animated skybridge conveyor belt."""
    vs = 0.045
    vol = VoxelVolume(18, 20, 18, vs, p, origin=(-9 * vs, 0.0, -9 * vs))
    sculpt_gift_box(vol, 2, 0, 2, 14, 15, 14, c["elf_red"], c["gift_gold"])
    return export_volume_to_glb(vol, os.path.join(OUT_DIR, "gift_red.glb"), mesh_name="GiftRed")


def build_conveyor_gift_variants(p: VoxelPalette, c: dict) -> List[Tuple[str, int, int]]:
    vs = 0.045
    out = []
    for name, body, rib in (
        ("gift_red.glb", c["elf_red"], c["gift_gold"]),
        ("gift_blue.glb", c["gift_blue"], c["gift_gold"]),
        ("gift_green.glb", c["elf_green"], c["elf_red"]),
        ("gift_purple.glb", c["gift_purple"], c["gift_gold"]),
        ("gift_gold.glb", c["gift_gold"], c["elf_red"]),
    ):
        vol = VoxelVolume(18, 20, 18, vs, p, origin=(-9 * vs, 0.0, -9 * vs))
        sculpt_gift_box(vol, 2, 0, 2, 14, 14, 14, body, rib)
        q, b = export_volume_to_glb(vol, os.path.join(OUT_DIR, name), mesh_name=name[:-4])
        out.append((name, q, b))
    return out


def main() -> None:
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)
    p, c = make_master_palette()

    tasks = [
        ("left_factory.glb", lambda: build_left_factory(p, c)),
        ("right_factory.glb", lambda: build_right_factory(p, c)),
        ("front_right_shop.glb", lambda: build_front_right_shop(p, c)),
        ("skybridge.glb", lambda: build_skybridge(p, c)),
        ("steampunk_gear.glb", lambda: build_steampunk_gear(p, c)),
        ("street_and_terrace.glb", lambda: build_street_and_terrace(p, c)),
        ("mine_cliff.glb", lambda: build_mine_cliff_and_portal(p, c)),
        ("snowy_pine.glb", lambda: build_lacy_snowy_pine(p, c)),
        ("village_cottage.glb", lambda: build_village_cottage(p, c)),
        ("peak_left.glb", lambda: build_alpine_peak(p, c, "peak_left.glb", 76, 172, 0.23, 3.1)),
        ("peak_center.glb", lambda: build_alpine_peak(p, c, "peak_center.glb", 66, 148, 0.23, 1.9)),
        ("peak_right.glb", lambda: build_alpine_peak(p, c, "peak_right.glb", 72, 160, 0.23, 0.4)),
        ("hero_explorer_elf.glb", lambda: build_hero_explorer_elf(p, c)),
        ("street_elf_red.glb", lambda: build_street_elf(p, c, "street_elf_red.glb", c["elf_red"], c["elf_green"])),
        ("street_elf_green.glb", lambda: build_street_elf(p, c, "street_elf_green.glb", c["elf_green"], c["elf_green_hi"])),
        ("wooden_gift_cart.glb", lambda: build_wooden_gift_cart(p, c)),
    ]

    total_quads = 0
    total_bytes = 0
    print(f"Compiling Santa Claws High-Density Micro-Voxel World -> {OUT_DIR}")
    for name, fn in tasks:
        ts = time.time()
        quads, nbytes = fn()
        total_quads += quads
        total_bytes += nbytes
        print(f"  [OK] {name:<24s}  {quads:>8,d} voxel faces  ({nbytes / (1024*1024):5.2f} MB)  {time.time()-ts:4.2f}s")

    for name, quads, nbytes in build_conveyor_gift_variants(p, c):
        total_quads += quads
        total_bytes += nbytes
        print(f"  [OK] {name:<24s}  {quads:>8,d} voxel faces  ({nbytes / (1024*1024):5.2f} MB)")

    print(
        f"DONE in {time.time() - t0:.2f}s — Total: {total_quads:,d} micro-voxel faces ({total_quads * 2:,d} tris), "
        f"{total_bytes / (1024*1024):.2f} MB across {len(tasks) + 5} GLB assets."
    )


if __name__ == "__main__":
    main()
