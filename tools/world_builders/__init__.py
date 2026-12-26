"""Modular procedural micro-voxel world builders for Santa's Workshop (Godot 4.8 Forward+)."""

from __future__ import annotations

from dataclasses import dataclass
import os
import sys
import time
from typing import Callable, Dict, Iterable, List, Optional, Sequence, Tuple, Union

_TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from voxel_compiler import VoxelPalette
from world_builders.architecture import (
    build_front_right_shop,
    build_left_factory,
    build_right_factory,
    build_skybridge,
    build_steampunk_gear,
    build_village_cottage,
)
from world_builders.characters import (
    build_conveyor_gift,
    build_conveyor_gift_variants,
    build_hero_explorer_elf,
    build_street_elf,
    build_wooden_gift_cart,
)
from world_builders.environment import (
    build_alpine_peak,
    build_lacy_snowy_pine,
    build_mine_cliff_and_portal,
)
from world_builders.palette import OUT_DIR, make_master_palette
from world_builders.terrain import build_street_and_terrace


@dataclass(frozen=True)
class AssetSpec:
    """Declarative specification for a single buildable micro-voxel GLB asset."""

    name: str
    filename: str
    vs: float
    builder: Callable[[VoxelPalette, dict, str], Tuple[int, int]]
    module: str


ASSET_REGISTRY: Dict[str, AssetSpec] = {
    "left_factory": AssetSpec(
        name="left_factory",
        filename="left_factory.glb",
        vs=0.08,
        builder=lambda p, c, out_dir: build_left_factory(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "right_factory": AssetSpec(
        name="right_factory",
        filename="right_factory.glb",
        vs=0.08,
        builder=lambda p, c, out_dir: build_right_factory(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "front_right_shop": AssetSpec(
        name="front_right_shop",
        filename="front_right_shop.glb",
        vs=0.08,
        builder=lambda p, c, out_dir: build_front_right_shop(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "skybridge": AssetSpec(
        name="skybridge",
        filename="skybridge.glb",
        vs=0.075,
        builder=lambda p, c, out_dir: build_skybridge(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "steampunk_gear": AssetSpec(
        name="steampunk_gear",
        filename="steampunk_gear.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_steampunk_gear(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "street_and_terrace": AssetSpec(
        name="street_and_terrace",
        filename="street_and_terrace.glb",
        vs=0.11,
        builder=lambda p, c, out_dir: build_street_and_terrace(p, c, out_dir=out_dir),
        module="terrain",
    ),
    "mine_cliff": AssetSpec(
        name="mine_cliff",
        filename="mine_cliff.glb",
        vs=0.085,
        builder=lambda p, c, out_dir: build_mine_cliff_and_portal(p, c, out_dir=out_dir),
        module="environment",
    ),
    "snowy_pine": AssetSpec(
        name="snowy_pine",
        filename="snowy_pine.glb",
        vs=0.065,
        builder=lambda p, c, out_dir: build_lacy_snowy_pine(p, c, out_dir=out_dir),
        module="environment",
    ),
    "village_cottage": AssetSpec(
        name="village_cottage",
        filename="village_cottage.glb",
        vs=0.10,
        builder=lambda p, c, out_dir: build_village_cottage(p, c, out_dir=out_dir),
        module="architecture",
    ),
    "peak_left": AssetSpec(
        name="peak_left",
        filename="peak_left.glb",
        vs=0.23,
        builder=lambda p, c, out_dir: build_alpine_peak(p, c, "peak_left.glb", 76, 172, 0.23, 3.1, out_dir=out_dir),
        module="environment",
    ),
    "peak_center": AssetSpec(
        name="peak_center",
        filename="peak_center.glb",
        vs=0.23,
        builder=lambda p, c, out_dir: build_alpine_peak(p, c, "peak_center.glb", 66, 148, 0.23, 1.9, out_dir=out_dir),
        module="environment",
    ),
    "peak_right": AssetSpec(
        name="peak_right",
        filename="peak_right.glb",
        vs=0.23,
        builder=lambda p, c, out_dir: build_alpine_peak(p, c, "peak_right.glb", 72, 160, 0.23, 0.4, out_dir=out_dir),
        module="environment",
    ),
    "hero_explorer_elf": AssetSpec(
        name="hero_explorer_elf",
        filename="hero_explorer_elf.glb",
        vs=0.025,
        builder=lambda p, c, out_dir: build_hero_explorer_elf(p, c, out_dir=out_dir),
        module="characters",
    ),
    "street_elf_red": AssetSpec(
        name="street_elf_red",
        filename="street_elf_red.glb",
        vs=0.036,
        builder=lambda p, c, out_dir: build_street_elf(
            p, c, "street_elf_red.glb", c["elf_red"], c["elf_green"], out_dir=out_dir
        ),
        module="characters",
    ),
    "street_elf_green": AssetSpec(
        name="street_elf_green",
        filename="street_elf_green.glb",
        vs=0.036,
        builder=lambda p, c, out_dir: build_street_elf(
            p, c, "street_elf_green.glb", c["elf_green"], c["elf_green_hi"], out_dir=out_dir
        ),
        module="characters",
    ),
    "wooden_gift_cart": AssetSpec(
        name="wooden_gift_cart",
        filename="wooden_gift_cart.glb",
        vs=0.04,
        builder=lambda p, c, out_dir: build_wooden_gift_cart(p, c, out_dir=out_dir),
        module="characters",
    ),
    "gift_red": AssetSpec(
        name="gift_red",
        filename="gift_red.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_conveyor_gift(
            p, c, "gift_red.glb", c["elf_red"], c["gift_gold"], out_dir=out_dir
        ),
        module="characters",
    ),
    "gift_blue": AssetSpec(
        name="gift_blue",
        filename="gift_blue.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_conveyor_gift(
            p, c, "gift_blue.glb", c["gift_blue"], c["gift_gold"], out_dir=out_dir
        ),
        module="characters",
    ),
    "gift_green": AssetSpec(
        name="gift_green",
        filename="gift_green.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_conveyor_gift(
            p, c, "gift_green.glb", c["elf_green"], c["elf_red"], out_dir=out_dir
        ),
        module="characters",
    ),
    "gift_purple": AssetSpec(
        name="gift_purple",
        filename="gift_purple.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_conveyor_gift(
            p, c, "gift_purple.glb", c["gift_purple"], c["gift_gold"], out_dir=out_dir
        ),
        module="characters",
    ),
    "gift_gold": AssetSpec(
        name="gift_gold",
        filename="gift_gold.glb",
        vs=0.045,
        builder=lambda p, c, out_dir: build_conveyor_gift(
            p, c, "gift_gold.glb", c["gift_gold"], c["elf_red"], out_dir=out_dir
        ),
        module="characters",
    ),
}


def resolve_asset_names(only: Optional[Union[str, Iterable[str]]] = None) -> List[str]:
    """
    Resolve an optional `--only` filter into an ordered, deduplicated list of registered asset keys.

    Accepts a comma-separated string, an iterable of strings (each optionally comma-separated),
    and strips an optional `.glb` suffix. Raises ValueError listing valid asset names if any
    requested name is unknown or if the filter yields zero asset names.
    """
    if only is None:
        return list(ASSET_REGISTRY.keys())

    raw_items: List[str] = []
    if isinstance(only, str):
        raw_items.extend(only.split(","))
    else:
        for entry in only:
            raw_items.extend(str(entry).split(","))

    selected: List[str] = []
    unknown: List[str] = []
    seen = set()

    for raw in raw_items:
        token = raw.strip()
        if not token:
            continue
        if token.endswith(".glb"):
            token = token[:-4]
        if token not in ASSET_REGISTRY:
            unknown.append(token)
            continue
        if token not in seen:
            seen.add(token)
            selected.append(token)

    if unknown:
        valid_str = ", ".join(ASSET_REGISTRY.keys())
        raise ValueError(f"Unknown asset name(s): {', '.join(unknown)}. Valid assets: {valid_str}")

    if not selected:
        valid_str = ", ".join(ASSET_REGISTRY.keys())
        raise ValueError(f"No asset names provided in --only filter. Valid assets: {valid_str}")

    return selected


def build_assets(
    asset_names: Optional[Sequence[str]] = None,
    out_dir: str = OUT_DIR,
    stage2_materials: bool = False,
    verbose: bool = True,
) -> List[Tuple[str, int, int, float]]:
    """Compile the requested subset (or all 21 assets) into binary GLB files under `out_dir`."""
    names = list(ASSET_REGISTRY.keys()) if asset_names is None else resolve_asset_names(asset_names)
    t0 = time.time()
    os.makedirs(out_dir, exist_ok=True)
    p, c = make_master_palette(stage2_materials=stage2_materials)

    results: List[Tuple[str, int, int, float]] = []
    total_quads = 0
    total_bytes = 0
    if verbose:
        print(f"Compiling Santa Claws High-Density Micro-Voxel World -> {out_dir}")

    for name in names:
        spec = ASSET_REGISTRY[name]
        ts = time.time()
        quads, nbytes = spec.builder(p, c, out_dir)
        dt = time.time() - ts
        total_quads += quads
        total_bytes += nbytes
        results.append((spec.filename, quads, nbytes, dt))
        if verbose:
            print(
                f"  [OK] {spec.filename:<24s}  {quads:>8,d} voxel faces  ({nbytes / (1024 * 1024):5.2f} MB)  {dt:4.2f}s"
            )

    if verbose:
        print(
            f"DONE in {time.time() - t0:.2f}s — Total: {total_quads:,d} micro-voxel faces ({total_quads * 2:,d} tris), "
            f"{total_bytes / (1024 * 1024):.2f} MB across {len(results)} GLB asset(s)."
        )
    return results


__all__ = [
    "ASSET_REGISTRY",
    "AssetSpec",
    "OUT_DIR",
    "build_alpine_peak",
    "build_assets",
    "build_conveyor_gift",
    "build_conveyor_gift_variants",
    "build_front_right_shop",
    "build_hero_explorer_elf",
    "build_lacy_snowy_pine",
    "build_left_factory",
    "build_mine_cliff_and_portal",
    "build_right_factory",
    "build_skybridge",
    "build_steampunk_gear",
    "build_street_and_terrace",
    "build_street_elf",
    "build_village_cottage",
    "build_wooden_gift_cart",
    "make_master_palette",
    "resolve_asset_names",
]
