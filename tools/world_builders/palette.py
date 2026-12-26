"""Master micro-voxel palette and canonical voxel output path for Santa's Workshop."""

from __future__ import annotations

import os
import sys
from typing import Tuple

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import (
    MAT_COBBLE,
    MAT_COPPER,
    MAT_EMISSIVE_FAIRY,
    MAT_EMISSIVE_FIRE,
    MAT_EMISSIVE_RED,
    MAT_EMISSIVE_WARM,
    MAT_EMISSIVE_WINDOW,
    MAT_ICE,
    MAT_MATTE,
    MAT_METAL,
    MAT_SNOW,
    MAT_STEEL,
    MAT_STONE,
    MAT_TIMBER,
    VoxelPalette,
)

# Resolves to <repo_root>/godot/assets/voxels (3 dirname levels up from tools/world_builders/palette.py)
OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "godot",
    "assets",
    "voxels",
)


def make_master_palette(stage2_materials: bool = False) -> Tuple[VoxelPalette, dict]:
    """
    Create the canonical 70-entry North Pole micro-voxel palette (IDs 1..70; 0 = empty).

    Args:
        stage2_materials: When False (M1 Iter #7 compatibility default), emits legacy material
            IDs 0..5 so unmodified Godot Iter #7 rendering is bit-for-bit equivalent.
            When True (M2+ Stage-2 shader pipeline), assigns semantic material classes
            (snow_voxel, timber_voxel, stone_voxel, cobble_voxel, copper_voxel, steel_voxel,
            emissive_window, emissive_fairy, emissive_fire, emissive_red, ice_voxel, matte_voxel).
    """
    m_snow = MAT_SNOW if stage2_materials else MAT_MATTE
    m_timber = MAT_TIMBER if stage2_materials else MAT_MATTE
    m_stone = MAT_STONE if stage2_materials else MAT_MATTE
    m_cobble = MAT_COBBLE if stage2_materials else MAT_MATTE
    m_copper = MAT_COPPER if stage2_materials else MAT_METAL
    m_steel = MAT_STEEL if stage2_materials else MAT_METAL
    m_window = MAT_EMISSIVE_WINDOW if stage2_materials else MAT_EMISSIVE_WARM
    m_fairy = MAT_EMISSIVE_FAIRY if stage2_materials else MAT_EMISSIVE_WARM

    p = VoxelPalette()
    c = {}

    # Snow & Ice
    c["snow"] = p.add("snow", 0xEDF4FC, m_snow, jitter=0.014)
    c["snow_shade"] = p.add("snow_shade", 0xC6DAF0, m_snow, jitter=0.016)
    c["snow_deep"] = p.add("snow_deep", 0x9CB9D8, m_snow, jitter=0.018)
    c["icicle"] = p.add("icicle", 0xD2ECFF, MAT_ICE, jitter=0.015)

    # Cedar Logs & Timber (rich warm North Pole wood tones)
    c["log_main"] = p.add("log_main", 0x7A4F2B, m_timber, jitter=0.035)
    c["log_hi"] = p.add("log_hi", 0x926138, m_timber, jitter=0.032)
    c["log_dark"] = p.add("log_dark", 0x4E3019, m_timber, jitter=0.028)
    c["log_chink"] = p.add("log_chink", 0x331E10, m_timber, jitter=0.020)
    c["log_end"] = p.add("log_end", 0xB88554, m_timber, jitter=0.035)
    c["dark_timber"] = p.add("dark_timber", 0x3F2715, m_timber, jitter=0.025)
    c["door_wood"] = p.add("door_wood", 0x5B361B, m_timber, jitter=0.025)
    c["crate_wood"] = p.add("crate_wood", 0x9B6A3A, m_timber, jitter=0.032)
    c["crate_trim"] = p.add("crate_trim", 0x623E1E, m_timber, jitter=0.025)

    # Stone Masonry, Slate Shingles, Brick, Basalt & Cobblestones
    c["stone_1"] = p.add("stone_1", 0x7D848C, m_stone, jitter=0.035)
    c["stone_2"] = p.add("stone_2", 0x646B74, m_stone, jitter=0.035)
    c["stone_3"] = p.add("stone_3", 0x8F8A82, m_stone, jitter=0.032)
    c["mortar"] = p.add("mortar", 0x3F444C, m_stone, jitter=0.020)
    c["slate_1"] = p.add("slate_1", 0x3A434E, m_stone, jitter=0.032)
    c["slate_2"] = p.add("slate_2", 0x2D353F, m_stone, jitter=0.028)
    c["slate_warm"] = p.add("slate_warm", 0x4A4745, m_stone, jitter=0.030)
    c["frost_slate"] = p.add("frost_slate", 0x7A8EA3, m_stone, jitter=0.024)
    c["frost_snow"] = p.add("frost_snow", 0xB8CCE0, m_snow, jitter=0.020)
    c["brick_1"] = p.add("brick_1", 0x8E4234, m_stone, jitter=0.038)
    c["brick_2"] = p.add("brick_2", 0x733227, m_stone, jitter=0.035)
    c["basalt_1"] = p.add("basalt_1", 0x4E5763, m_stone, jitter=0.038)
    c["basalt_2"] = p.add("basalt_2", 0x39414C, m_stone, jitter=0.035)
    c["basalt_brown"] = p.add("basalt_brown", 0x4A4C52, m_stone, jitter=0.035)
    c["cobble_1"] = p.add("cobble_1", 0x6E7682, m_cobble, jitter=0.036)
    c["cobble_2"] = p.add("cobble_2", 0x565F6B, m_cobble, jitter=0.035)
    c["cobble_3"] = p.add("cobble_3", 0x7E848C, m_cobble, jitter=0.032)
    c["cobble_gap"] = p.add("cobble_gap", 0x3A424E, m_cobble, jitter=0.022)
    c["tunnel_dark"] = p.add("tunnel_dark", 0x120D0A, MAT_MATTE, jitter=0.008)

    # Dirt & Earth (bottom-left foreground ledge)
    c["dirt_1"] = p.add("dirt_1", 0x5C3D24, MAT_MATTE, jitter=0.045)
    c["dirt_2"] = p.add("dirt_2", 0x472E1A, MAT_MATTE, jitter=0.040)
    c["dirt_3"] = p.add("dirt_3", 0x734E30, MAT_MATTE, jitter=0.042)
    c["dirt_stone"] = p.add("dirt_stone", 0x625B55, m_stone, jitter=0.035)

    # Alpine Mountains
    c["mtn_rock"] = p.add("mtn_rock", 0x465F7A, m_stone, jitter=0.028)
    c["mtn_rock_dark"] = p.add("mtn_rock_dark", 0x2B4058, m_stone, jitter=0.026)

    # Pines & Garlands
    c["pine_dark"] = p.add("pine_dark", 0x193B2A, MAT_MATTE, jitter=0.028)
    c["pine_mid"] = p.add("pine_mid", 0x25533A, MAT_MATTE, jitter=0.030)
    c["garland"] = p.add("garland", 0x1F5C35, MAT_MATTE, jitter=0.030)
    c["bow_red"] = p.add("bow_red", 0xC82028, MAT_MATTE, jitter=0.022)
    c["bow_dark"] = p.add("bow_dark", 0x8F141A, MAT_MATTE, jitter=0.020)

    # Metallic Steampunk Copper, Brass, Iron
    c["copper"] = p.add("copper", 0xC87342, m_copper, jitter=0.030)
    c["copper_dark"] = p.add("copper_dark", 0x9B512A, m_copper, jitter=0.028)
    c["brass"] = p.add("brass", 0xD6A448, m_copper, jitter=0.025)
    c["iron"] = p.add("iron", 0x3B4048, m_steel, jitter=0.025)
    c["steel_rail"] = p.add("steel_rail", 0x6D7784, m_steel, jitter=0.022)
    c["valve_red"] = p.add("valve_red", 0xB82626, m_steel, jitter=0.020)

    # HDR Emissives (cozy warm candlelight golden-amber & roaring molten fire)
    c["win_core"] = p.add("win_core", 0xFFE28A, m_window, jitter=0.015)
    c["win_warm"] = p.add("win_warm", 0xFFA43B, m_window, jitter=0.020)
    c["lantern_glow"] = p.add("lantern_glow", 0xFFD972, m_window, jitter=0.012)
    c["fairy_gold"] = p.add("fairy_gold", 0xFFE57F, m_fairy, jitter=0.010)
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
