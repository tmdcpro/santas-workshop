#!/usr/bin/env python3
"""
Reusable headless Godot 4.8 Forward+ QA renderer & visual diff evaluator.

Usage:
  python3 tools/qa_render_and_diff.py \
      --out snapshots/iter08_hero.png \
      --compare snapshots/iter08_vs_target.png \
      --render \
      --frames 6 \
      --cam hero
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.color import deltaE_cie76, deltaE_ciede2000, rgb2lab
from skimage.metrics import structural_similarity

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET_PATH = os.path.join(REPO_ROOT, "docs", "visual_qa", "concept_art_target_960x540.png")
GODOT_BIN = os.path.expanduser("~/.local/bin/godot4")
ICD_PATH = "/usr/share/vulkan/icd.d/lvp_icd.json"

ZONES = {
    "sky_roofs": (0.0, 0.0, 1.0, 0.42),
    "left_mine_furnace": (0.0, 0.25, 0.48, 0.85),
    "bridge_alley": (0.28, 0.22, 0.78, 0.82),
    "right_workshop": (0.55, 0.15, 1.0, 0.90),
    "foreground_street": (0.0, 0.55, 1.0, 1.0),
}


def run_godot_capture(out_path: str, cam: str, frames: int, res: str) -> float:
    abs_out = os.path.abspath(out_path)
    os.makedirs(os.path.dirname(abs_out), exist_ok=True)
    env = os.environ.copy()
    env["VK_ICD_FILENAMES"] = ICD_PATH
    cmd = [
        "xvfb-run",
        "-a",
        "-s",
        "-screen 0 1920x1080x24",
        GODOT_BIN,
        "--audio-driver",
        "Dummy",
        "--path",
        os.path.join(REPO_ROOT, "godot"),
        "--resolution",
        res,
        "--windowed",
        "--",
        "--cam",
        cam,
        "--capture-qa",
        abs_out,
        "--frames",
        str(frames),
    ]
    t0 = time.time()
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True)
    elapsed = time.time() - t0
    if proc.returncode != 0 or "GODOT_QA_CAPTURED" not in proc.stdout:
        print("=== GODOT STDOUT ===", file=sys.stderr)
        print(proc.stdout[-2000:], file=sys.stderr)
        print("=== GODOT STDERR ===", file=sys.stderr)
        print(proc.stderr[-2000:], file=sys.stderr)
        raise RuntimeError(f"Godot capture failed (rc={proc.returncode})")
    print(f"[QA] Rendered {abs_out} in {elapsed:.1f}s")
    return elapsed


def compute_metrics(render_path: str, target_path: str) -> dict:
    a = np.asarray(Image.open(target_path).convert("RGB"))
    b_im = Image.open(render_path).convert("RGB")
    if b_im.size != (a.shape[1], a.shape[0]):
        b_im = b_im.resize((a.shape[1], a.shape[0]), Image.Resampling.LANCZOS)
    b = np.asarray(b_im)

    lab_a = rgb2lab(a.astype(np.float64) / 255.0)
    lab_b = rgb2lab(b.astype(np.float64) / 255.0)

    ssim = float(structural_similarity(a, b, channel_axis=2, data_range=255))
    de76 = float(deltaE_cie76(lab_a, lab_b).mean())
    de2000 = float(deltaE_ciede2000(lab_a, lab_b).mean())

    def lum_stats(arr: np.ndarray) -> dict:
        f = arr.astype(np.float64) / 255.0
        y = 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
        return {
            "mean_rgb": [round(float(arr[..., c].mean()), 2) for c in range(3)],
            "lum_mean": round(float(y.mean()), 4),
            "lum_p95": round(float(np.percentile(y, 95)), 4),
            "clip_maxrgb_250_pct": round(float((arr.max(axis=2) >= 250).mean() * 100.0), 3),
            "clip_lum_095_pct": round(float((y > 0.95).mean() * 100.0), 3),
        }

    h, w, _ = a.shape
    zone_metrics = {}
    for name, (x0, y0, x1, y1) in ZONES.items():
        xa, xb = int(w * x0), int(w * x1)
        ya, yb = int(h * y0), int(h * y1)
        za = a[ya:yb, xa:xb]
        zb = b[ya:yb, xa:xb]
        z_ssim = float(structural_similarity(za, zb, channel_axis=2, data_range=255))
        z_de = float(deltaE_ciede2000(lab_a[ya:yb, xa:xb], lab_b[ya:yb, xa:xb]).mean())
        zone_metrics[name] = {"ssim": round(z_ssim, 4), "ciede2000": round(z_de, 2)}

    return {
        "ssim": round(ssim, 4),
        "cie76": round(de76, 3),
        "ciede2000": round(de2000, 3),
        "mean_abs_rgb": round(float(np.abs(a.astype(np.float64) - b.astype(np.float64)).mean()), 2),
        "target": lum_stats(a),
        "render": lum_stats(b),
        "zones": zone_metrics,
    }


def save_comparison(render_path: str, target_path: str, compare_path: str, metrics: dict, label: str) -> None:
    tgt = Image.open(target_path).convert("RGB")
    rnd = Image.open(render_path).convert("RGB").resize(tgt.size, Image.Resampling.LANCZOS)
    w, h = tgt.size
    header_h = 46
    canvas = Image.new("RGB", (w * 2 + 4, h + header_h), (16, 20, 30))
    canvas.paste(tgt, (0, header_h))
    canvas.paste(rnd, (w + 4, header_h))

    draw = ImageDraw.Draw(canvas)
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    font = ImageFont.truetype(font_path, 16) if os.path.exists(font_path) else ImageFont.load_default()
    draw.text((14, 13), "TARGET CONCEPT ART (960x540)", fill=(235, 240, 250), font=font)
    rs = metrics["render"]
    stats = (
        f"{label}  |  SSIM={metrics['ssim']:.3f}  dE00={metrics['ciede2000']:.1f}  "
        f"Lum={rs['lum_mean']:.3f}  p95={rs['lum_p95']:.3f}  Clip={rs['clip_lum_095_pct']:.2f}%"
    )
    draw.text((w + 16, 13), stats, fill=(140, 225, 255), font=font)

    os.makedirs(os.path.dirname(os.path.abspath(compare_path)), exist_ok=True)
    canvas.save(compare_path)
    print(f"[QA] Saved comparison: {compare_path}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="Output rendered PNG path")
    ap.add_argument("--compare", default="", help="Optional side-by-side PNG path")
    ap.add_argument("--label", default="GODOT 4.8 RENDER", help="Header label for right panel")
    ap.add_argument("--target", default=TARGET_PATH)
    ap.add_argument("--render", action="store_true", help="Invoke headless Godot capture")
    ap.add_argument("--cam", default="hero")
    ap.add_argument("--frames", type=int, default=6)
    ap.add_argument("--res", default="960x540")
    ap.add_argument("--json", default="", help="Optional JSON metrics dump path")
    args = ap.parse_args()

    if args.render:
        run_godot_capture(args.out, args.cam, args.frames, args.res)

    metrics = compute_metrics(args.out, args.target)
    print(json.dumps(metrics, indent=2))
    if args.json:
        os.makedirs(os.path.dirname(os.path.abspath(args.json)), exist_ok=True)
        with open(args.json, "w") as f:
            json.dump(metrics, f, indent=2)
    if args.compare:
        save_comparison(args.out, args.target, args.compare, metrics, args.label)


if __name__ == "__main__":
    main()
