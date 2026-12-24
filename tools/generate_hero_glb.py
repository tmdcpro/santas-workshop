#!/usr/bin/env python3
"""Option B2 Automated Hero Asset Generator: Image -> TRELLIS.2 / Hunyuan3D-2 -> Direct + Voxelized GLB.

Generates both:
  1. Direct TRELLIS.2 / Hunyuan3D-2 Textured .glb (highest detail, PBR textures)
  2. Pure Re-Voxelized Micro-Cube .glb (crisp MagicaVoxel cubes + 4-level baked AO via voxelize_glb.py)

Usage:
    python3 tools/generate_hero_glb.py \
        --image path/to/isolated_building.jpg \
        --out-direct site/assets/models/craft_shop_direct.glb \
        --out-voxel site/assets/models/craft_shop_voxel96.glb \
        --resolution 96
"""

from __future__ import annotations

import argparse
import os
import shutil
import sys
import time
from pathlib import Path

from gradio_client import Client, handle_file

sys.path.insert(0, str(Path(__file__).resolve().parent))
from voxelize_glb import voxelize_glb


def _hf_token() -> str | None:
    tok = os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACE_HUB_TOKEN")
    return tok.strip() if tok and tok.strip() else None


SPACE_URLS = {
    "microsoft/TRELLIS.2": "https://microsoft-trellis-2.hf.space",
    "tencent/Hunyuan3D-2.1": "https://tencent-hunyuan3d-2-1.hf.space",
    "tencent/Hunyuan3D-2": "https://tencent-hunyuan3d-2.hf.space",
}


def _hf_client(space_id: str) -> Client:
    tok = _hf_token()
    url = SPACE_URLS.get(space_id, space_id)
    if tok:
        # Use standard Authorization Bearer header (token=False avoids gradio_client duplicating x-hf-authorization)
        return Client(url, token=False, headers={"Authorization": f"Bearer {tok}"}, verbose=False)
    return Client(url, verbose=False)


def generate_via_trellis2(
    image_path: Path,
    resolution: str = "1024",
    decimation_target: int = 100000,
    texture_size: int = 1024,
    seed: int = 42,
) -> Path:
    print(f"[TRELLIS.2] Connecting to microsoft/TRELLIS.2 for {image_path.name}...", flush=True)
    client = _hf_client("microsoft/TRELLIS.2")
    try:
        client.predict(api_name="/start_session")
    except Exception as exc:
        print(f"[TRELLIS.2] /start_session note: {exc}", flush=True)

    print("[TRELLIS.2] Preprocessing image (background removal)...", flush=True)
    pre = client.predict(input=handle_file(str(image_path)), api_name="/preprocess_image")
    pre_path = pre["path"] if isinstance(pre, dict) and pre.get("path") else str(pre)
    print(f"[TRELLIS.2] Preprocessed image ready: {pre_path}", flush=True)

    print(
        f"[TRELLIS.2] Running /generate_glb (res={resolution}, tris={decimation_target}, tex={texture_size})...",
        flush=True,
    )
    t0 = time.time()
    glb_out = client.predict(
        image=handle_file(pre_path),
        seed=seed,
        resolution=resolution,
        ss_guidance_strength=7.5,
        ss_guidance_rescale=0.7,
        ss_sampling_steps=12,
        ss_rescale_t=5.0,
        shape_slat_guidance_strength=7.5,
        shape_slat_guidance_rescale=0.5,
        shape_slat_sampling_steps=12,
        shape_slat_rescale_t=3.0,
        tex_slat_guidance_strength=1.0,
        tex_slat_guidance_rescale=0.0,
        tex_slat_sampling_steps=12,
        tex_slat_rescale_t=3.0,
        decimation_target=decimation_target,
        texture_size=texture_size,
        api_name="/generate_glb",
    )
    elapsed = time.time() - t0
    out_path = Path(glb_out["path"] if isinstance(glb_out, dict) else str(glb_out))
    print(f"[TRELLIS.2] Done in {elapsed:.1f}s -> {out_path} ({out_path.stat().st_size / 1e6:.2f} MB)", flush=True)
    return out_path


def generate_via_hunyuan3d(image_path: Path, seed: int = 42) -> Path:
    print(f"[Hunyuan3D-2.1] Connecting to tencent/Hunyuan3D-2.1 for {image_path.name}...", flush=True)
    client = _hf_client("tencent/Hunyuan3D-2.1")
    t0 = time.time()
    res = client.predict(
        image=handle_file(str(image_path)),
        mv_image_front=None,
        mv_image_back=None,
        mv_image_left=None,
        mv_image_right=None,
        steps=25,
        guidance_scale=5.5,
        seed=seed,
        octree_resolution=256,
        check_box_rembg=True,
        num_chunks=8000,
        randomize_seed=False,
        api_name="/generation_all",
    )
    elapsed = time.time() - t0
    # /generation_all returns (white_mesh_file, textured_mesh_file, html, stats, seed)
    textured = res[1] if isinstance(res, (list, tuple)) and len(res) > 1 and res[1] else res[0]
    if isinstance(textured, dict):
        raw_p = textured.get("value") or textured.get("path") or textured.get("name")
    else:
        raw_p = str(textured)
    out_path = Path(raw_p)
    print(f"[Hunyuan3D-2.1] Done in {elapsed:.1f}s -> {out_path} ({out_path.stat().st_size / 1e6:.2f} MB)", flush=True)
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Direct & Micro-Voxelized Hero .GLB via TRELLIS.2 / Hunyuan3D-2")
    parser.add_argument("--image", type=Path, required=True)
    parser.add_argument("--out-direct", type=Path, required=True)
    parser.add_argument("--out-voxel", type=Path, required=True)
    parser.add_argument("--resolution", type=int, default=96)
    parser.add_argument("--samples", type=int, default=180000)
    parser.add_argument("--decimation", type=int, default=100000)
    parser.add_argument("--texture-size", type=int, default=1024)
    parser.add_argument("--trellis-res", choices=["512", "1024", "1536"], default="512")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--provider", choices=["auto", "trellis2", "hunyuan"], default="auto")
    args = parser.parse_args()

    raw_glb: Path | None = None
    if args.provider in ("auto", "trellis2"):
        try:
            raw_glb = generate_via_trellis2(
                args.image,
                resolution=args.trellis_res,
                decimation_target=args.decimation,
                texture_size=args.texture_size,
                seed=args.seed,
            )
        except Exception as exc:
            print(f"[TRELLIS.2] Failed: {type(exc).__name__}: {exc}", flush=True)
            if args.provider == "trellis2":
                raise
    if raw_glb is None:
        raw_glb = generate_via_hunyuan3d(args.image, seed=args.seed)

    args.out_direct.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(raw_glb, args.out_direct)
    print(f"[DIRECT] Saved {args.out_direct} ({args.out_direct.stat().st_size / 1e6:.2f} MB)", flush=True)

    print(f"[VOXEL] Voxelizing at resolution={args.resolution}, samples={args.samples}...", flush=True)
    t1 = time.time()
    n_vox, n_tris = voxelize_glb(args.out_direct, args.out_voxel, resolution=args.resolution, samples=args.samples)
    print(
        f"[VOXEL] Saved {args.out_voxel} ({args.out_voxel.stat().st_size / 1e6:.2f} MB, "
        f"{n_vox:,} micro-voxels, {n_tris:,} AO-baked tris) in {time.time() - t1:.1f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()
