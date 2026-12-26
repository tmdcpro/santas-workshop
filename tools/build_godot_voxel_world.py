#!/usr/bin/env python3
"""
Santa Claws — High-Density Micro-Voxel North Pole Street Vista World Compiler CLI.

Thin backwards-compatible CLI delegating to modular builders in `tools/world_builders/`:
  - Default (no flags): compiles all 21 micro-voxel `.glb` assets into `godot/assets/voxels/`.
  - `--list`: prints all registered asset names, `.glb` filenames, and voxel sizes (`vs`).
  - `--only <name1,name2,...>`: compiles only the selected subset (accepts comma-separated
    and/or repeated flags, with optional `.glb` suffix stripped).
  - `--out-dir <path>`: overrides the output directory (useful for isolated builds & tests).
"""

from __future__ import annotations

import argparse
import os
import sys
from typing import Optional, Sequence

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from world_builders import (
    ASSET_REGISTRY,
    OUT_DIR,
    AssetSpec,
    build_alpine_peak,
    build_assets,
    build_conveyor_gift,
    build_conveyor_gift_variants,
    build_front_right_shop,
    build_hero_explorer_elf,
    build_lacy_snowy_pine,
    build_left_factory,
    build_mine_cliff_and_portal,
    build_right_factory,
    build_skybridge,
    build_steampunk_gear,
    build_street_and_terrace,
    build_street_elf,
    build_village_cottage,
    build_wooden_gift_cart,
    make_master_palette,
    resolve_asset_names,
)


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Compile Santa's Workshop micro-voxel GLB assets for Godot 4.8 Forward+."
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="List all registered voxel assets, filenames, and voxel sizes (meters), then exit.",
    )
    parser.add_argument(
        "--only",
        action="append",
        default=None,
        metavar="ASSET[,ASSET...]",
        help="Build only the specified asset name(s). Accepts comma-separated values and/or repeated flags.",
    )
    parser.add_argument(
        "--out-dir",
        default=OUT_DIR,
        help=f"Output directory for compiled .glb files (default: {OUT_DIR}).",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = _build_arg_parser()
    args = parser.parse_args(argv)

    if args.list:
        print(f"{'ASSET':<22s} {'FILENAME':<26s} {'VS (m)':>8s}  {'MODULE'}")
        print("-" * 72)
        for spec in ASSET_REGISTRY.values():
            print(f"{spec.name:<22s} {spec.filename:<26s} {spec.vs:>8.3f}  {spec.module}")
        print(f"\nTotal registered assets: {len(ASSET_REGISTRY)}")
        return 0

    try:
        selected = resolve_asset_names(args.only) if args.only is not None else None
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    build_assets(asset_names=selected, out_dir=args.out_dir, stage2_materials=False, verbose=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
