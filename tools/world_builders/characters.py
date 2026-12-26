"""Character and prop micro-voxel builders: Hero Explorer Elf, street elves, gift cart, and conveyor gifts."""

from __future__ import annotations

import math
import os
import sys
from typing import List, Tuple

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelPalette, VoxelVolume, export_volume_to_glb
from world_builders.palette import OUT_DIR
from world_builders.primitives import sculpt_gift_box


def build_hero_explorer_elf(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(out_dir, "hero_explorer_elf.glb"), mesh_name="HeroExplorerElf")


def build_street_elf(
    p: VoxelPalette,
    c: dict,
    filename: str,
    hat_id: int,
    coat_id: int,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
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
    # Head, hair, rosy cheeks, eyes & pointed elf ears
    vol.fill_box(cx - 4, 22, cz - 4, cx + 4, 30, cz + 4, c["elf_skin"])
    vol.fill_box(cx - 4, 23, cz - 1, cx + 4, 30, cz + 5, c["elf_hair"])
    # Eyes & subtle rosy cheeks on front (-Z) face
    vol.set_voxel(cx - 2, 26, cz - 4, c["tunnel_dark"])
    vol.set_voxel(cx + 2, 26, cz - 4, c["tunnel_dark"])
    vol.set_voxel(cx - 3, 24, cz - 4, c["bow_red"])
    vol.set_voxel(cx + 3, 24, cz - 4, c["bow_red"])
    # Pointed elf ears on both sides
    vol.fill_box(cx - 6, 25, cz - 1, cx - 4, 27, cz + 1, c["elf_skin"])
    vol.fill_box(cx + 4, 25, cz - 1, cx + 6, 27, cz + 1, c["elf_skin"])
    # Knit cuffed pointed Elf cap
    vol.fill_box(cx - 5, 29, cz - 5, cx + 5, 32, cz + 5, c["elf_cream"])
    vol.fill_box(cx - 4, 32, cz - 4, cx + 4, 36, cz + 4, hat_id)
    vol.fill_box(cx - 3, 36, cz - 2, cx + 3, 39, cz + 4, hat_id)
    vol.fill_box(cx - 2, 38, cz + 2, cx + 2, 41, cz + 6, hat_id)
    vol.fill_sphere(cx, 39, cz + 7, 1.8, c["elf_cream"])

    return export_volume_to_glb(vol, os.path.join(out_dir, filename), mesh_name=filename[:-4])


def build_wooden_gift_cart(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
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

    return export_volume_to_glb(vol, os.path.join(out_dir, "wooden_gift_cart.glb"), mesh_name="WoodenGiftCart")


def build_conveyor_gift(
    p: VoxelPalette,
    c: dict,
    filename: str,
    body_id: int,
    ribbon_id: int,
    out_dir: str = OUT_DIR,
) -> Tuple[int, int]:
    """Single compact colorful wrapped gift prop for animated skybridge conveyor belt."""
    vs = 0.045
    vol = VoxelVolume(18, 20, 18, vs, p, origin=(-9 * vs, 0.0, -9 * vs))
    sculpt_gift_box(vol, 2, 0, 2, 14, 14, 14, body_id, ribbon_id)
    return export_volume_to_glb(vol, os.path.join(out_dir, filename), mesh_name=filename[:-4])


def build_conveyor_gift_variants(
    p: VoxelPalette,
    c: dict,
    out_dir: str = OUT_DIR,
) -> List[Tuple[str, int, int]]:
    out = []
    for name, body, rib in (
        ("gift_red.glb", c["elf_red"], c["gift_gold"]),
        ("gift_blue.glb", c["gift_blue"], c["gift_gold"]),
        ("gift_green.glb", c["elf_green"], c["elf_red"]),
        ("gift_purple.glb", c["gift_purple"], c["gift_gold"]),
        ("gift_gold.glb", c["gift_gold"], c["elf_red"]),
    ):
        q, b = build_conveyor_gift(p, c, name, body, rib, out_dir=out_dir)
        out.append((name, q, b))
    return out
