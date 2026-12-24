#!/usr/bin/env python3
"""Option B2 Asset Pipeline: Auto-Voxelize Image-to-3D (.glb/.obj) Hero Models for Santa Claws.

Takes any textured .glb produced by Microsoft TRELLIS.2, Tencent Hunyuan3D-2, Tripo,
or Meshy, converts its surface into crisp MagicaVoxel-scale micro-voxel cubes preserving
real sampled PBR texture/vertex colors, bakes 4-level Voxel Ambient Occlusion, culls
interior hidden faces, exports an optimized web-ready .glb, and optionally registers
the model in site/assets/models/manifest.json.

Usage:
    pip install trimesh numpy pillow scipy
    python3 tools/voxelize_glb.py raw_craft_shop.glb site/assets/models/craft_shop.glb \
        --resolution 56 --slot holiday-craft-shop --target-height 7.5
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def _bake_ao_and_export(voxels: dict[tuple[int, int, int], tuple[int, int, int]], out_path: Path) -> tuple[int, int]:
    """Culls interior faces, bakes 4-level MagicaVoxel AO into vertex colors, and exports a clean .glb."""
    import numpy as np
    import trimesh

    ao_curve = [0.48, 0.70, 0.86, 1.0]
    faces_spec = [
        ((1, 0, 0), 0.90, [((1, 0, 1), (1, -1, 0), (1, 0, 1), (1, -1, 1)),
                           ((1, 0, 0), (1, -1, 0), (1, 0, -1), (1, -1, -1)),
                           ((1, 1, 0), (1, 1, 0), (1, 0, -1), (1, 1, -1)),
                           ((1, 1, 1), (1, 1, 0), (1, 0, 1), (1, 1, 1))]),
        ((-1, 0, 0), 0.84, [((0, 0, 0), (-1, -1, 0), (-1, 0, -1), (-1, -1, -1)),
                            ((0, 0, 1), (-1, -1, 0), (-1, 0, 1), (-1, -1, 1)),
                            ((0, 1, 1), (-1, 1, 0), (-1, 0, 1), (-1, 1, 1)),
                            ((0, 1, 0), (-1, 1, 0), (-1, 0, -1), (-1, 1, -1))]),
        ((0, 1, 0), 1.00, [((0, 1, 1), (-1, 1, 0), (0, 1, 1), (-1, 1, 1)),
                           ((1, 1, 1), (1, 1, 0), (0, 1, 1), (1, 1, 1)),
                           ((1, 1, 0), (1, 1, 0), (0, 1, -1), (1, 1, -1)),
                           ((0, 1, 0), (-1, 1, 0), (0, 1, -1), (-1, 1, -1))]),
        ((0, -1, 0), 0.65, [((0, 0, 0), (-1, -1, 0), (0, -1, -1), (-1, -1, -1)),
                            ((1, 0, 0), (1, -1, 0), (0, -1, -1), (1, -1, -1)),
                            ((1, 0, 1), (1, -1, 0), (0, -1, 1), (1, -1, 1)),
                            ((0, 0, 1), (-1, -1, 0), (0, -1, 1), (-1, -1, 1))]),
        ((0, 0, 1), 0.94, [((0, 0, 1), (-1, 0, 1), (0, -1, 1), (-1, -1, 1)),
                           ((1, 0, 1), (1, 0, 1), (0, -1, 1), (1, -1, 1)),
                           ((1, 1, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)),
                           ((0, 1, 1), (-1, 0, 1), (0, 1, 1), (-1, 1, 1))]),
        ((0, 0, -1), 0.80, [((1, 0, 0), (1, 0, -1), (0, -1, -1), (1, -1, -1)),
                            ((0, 0, 0), (-1, 0, -1), (0, -1, -1), (-1, -1, -1)),
                            ((0, 1, 0), (-1, 0, -1), (0, 1, -1), (-1, 1, -1)),
                            ((1, 1, 0), (1, 0, -1), (0, 1, -1), (1, 1, -1))]),
    ]

    solid = set(voxels.keys())
    verts: list[tuple[float, float, float]] = []
    colors: list[tuple[int, int, int, int]] = []
    tris: list[tuple[int, int, int]] = []

    for (x, y, z), (r, g, b) in voxels.items():
        for (dx, dy, dz), shade, corners in faces_spec:
            if (x + dx, y + dy, z + dz) in solid:
                continue
            base = len(verts)
            aos: list[int] = []
            for (cx, cy, cz), s1, s2, co in corners:
                o1 = 1 if (x + s1[0], y + s1[1], z + s1[2]) in solid else 0
                o2 = 1 if (x + s2[0], y + s2[1], z + s2[2]) in solid else 0
                ao = 0 if (o1 and o2) else 3 - (o1 + o2 + (1 if (x + co[0], y + co[1], z + co[2]) in solid else 0))
                aos.append(ao)
                lf = ao_curve[ao] * shade
                verts.append((float(x + cx), float(y + cy), float(z + cz)))
                colors.append((int(r * lf), int(g * lf), int(b * lf), 255))
            if aos[0] + aos[2] > aos[1] + aos[3]:
                tris.append((base, base + 1, base + 2))
                tris.append((base, base + 2, base + 3))
            else:
                tris.append((base + 1, base + 2, base + 3))
                tris.append((base + 1, base + 3, base))

    mesh = trimesh.Trimesh(
        vertices=np.asarray(verts, dtype=np.float32),
        faces=np.asarray(tris, dtype=np.int32),
        vertex_colors=np.asarray(colors, dtype=np.uint8),
        process=False,
    )
    # Center X/Z and plant base at Y=0
    bounds = mesh.bounds
    cx = (bounds[0][0] + bounds[1][0]) / 2.0
    cz = (bounds[0][2] + bounds[1][2]) / 2.0
    mesh.apply_translation([-cx, -bounds[0][1], -cz])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(str(out_path))
    return len(voxels), len(tris)


def voxelize_glb(input_path: Path, output_path: Path, resolution: int = 56, samples: int = 60_000) -> tuple[int, int]:
    """Samples colored surface points from an Image-to-3D GLB and compiles an AO-baked micro-voxel GLB."""
    import numpy as np
    import trimesh

    loaded = trimesh.load(str(input_path), force="mesh")
    if isinstance(loaded, trimesh.Scene):
        loaded = loaded.dump(concatenate=True)

    bounds = loaded.bounds
    extents = bounds[1] - bounds[0]
    pitch = float(np.max(extents)) / float(max(12, resolution))

    mat = getattr(loaded.visual, "material", None)
    if mat is not None and not hasattr(mat, "image") and hasattr(mat, "to_simple"):
        loaded.visual.material = mat.to_simple()

    try:
        pts, face_idx, sampled_colors = trimesh.sample.sample_surface(loaded, samples, sample_color=True)
    except Exception:
        pts, face_idx = trimesh.sample.sample_surface(loaded, samples)
        sampled_colors = None

    if sampled_colors is not None and len(sampled_colors) == len(pts):
        pt_colors = sampled_colors
    else:
        if hasattr(loaded.visual, "to_color"):
            loaded.visual = loaded.visual.to_color()
        if getattr(loaded.visual, "face_colors", None) is not None and len(loaded.visual.face_colors) > 0:
            pt_colors = loaded.visual.face_colors[face_idx]
        else:
            pt_colors = np.full((len(pts), 4), 200, dtype=np.uint8)

    accum: dict[tuple[int, int, int], list[int]] = {}
    origin = bounds[0]
    for p, col in zip(pts, pt_colors):
        key = (
            int(np.floor((p[0] - origin[0]) / pitch)),
            int(np.floor((p[1] - origin[1]) / pitch)),
            int(np.floor((p[2] - origin[2]) / pitch)),
        )
        bucket = accum.get(key)
        if bucket is None:
            accum[key] = [int(col[0]), int(col[1]), int(col[2]), 1]
        else:
            bucket[0] += int(col[0])
            bucket[1] += int(col[1])
            bucket[2] += int(col[2])
            bucket[3] += 1

    voxels = {k: (v[0] // v[3], v[1] // v[3], v[2] // v[3]) for k, v in accum.items()}
    return _bake_ao_and_export(voxels, output_path)


def register_in_manifest(manifest_path: Path, slot: str, filename: str, target_height: float) -> None:
    data = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"version": 1, "slots": {}}
    slots = data.setdefault("slots", {})
    existing = slots.get(slot, {})
    existing["file"] = filename
    existing["targetHeight"] = target_height
    slots[slot] = existing
    manifest_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Auto-voxelize Image-to-3D .glb hero assets into AO-baked micro-voxel .glb files.")
    parser.add_argument("input_glb", type=Path, help="Input .glb/.obj generated by TRELLIS.2, Hunyuan3D-2, Tripo, or Meshy")
    parser.add_argument("output_glb", type=Path, help="Output micro-voxel .glb path (e.g. site/assets/models/craft_shop.glb)")
    parser.add_argument("--resolution", type=int, default=56, help="Micro-voxel grid resolution along longest axis (default: 56)")
    parser.add_argument("--samples", type=int, default=65000, help="Surface color sample count (default: 65000)")
    parser.add_argument("--slot", type=str, default=None, help="Optional Complex slot ID to auto-register in manifest.json")
    parser.add_argument("--target-height", type=float, default=7.0, help="Target world height in Santa Claws Complex units")
    args = parser.parse_args()

    n_vox, n_tris = voxelize_glb(args.input_glb, args.output_glb, resolution=args.resolution, samples=args.samples)
    print(f"Exported micro-voxel GLB -> {args.output_glb} ({n_vox:,} colored voxels, {n_tris:,} AO-baked triangles)")

    if args.slot:
        manifest = Path(__file__).resolve().parents[1] / "site" / "assets" / "models" / "manifest.json"
        register_in_manifest(manifest, args.slot, args.output_glb.name, args.target_height)
        print(f"Registered slot '{args.slot}' -> {args.output_glb.name} in {manifest}")


if __name__ == "__main__":
    main()
