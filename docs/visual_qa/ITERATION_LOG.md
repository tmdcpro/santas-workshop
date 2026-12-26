# Santa's Workshop — Visual Fidelity Parity Iteration Log

> **Cross-Conversation Bridge (`3418e516-ad53-46f0-a6ef-4951ca6c5dc6`):**
> This directory (`docs/visual_qa/`) is the canonical shared visual QA record for the Santa-Claws / Santa's Workshop Godot 4.8 Forward+ parity effort, sharing the complete 22-point forensic visual audit ([`iter07_forensic_audit.md`](./iter07_forensic_audit.md)), annotated visual diff map ([`iter07_diff_annotated.png`](./iter07_diff_annotated.png)), pixel-exact `960×540` concept art target ([`concept_art_target_960x540.png`](./concept_art_target_960x540.png)), and Iter #7 reference crop ([`iter07_reference_960x540.png`](./iter07_reference_960x540.png)) across isolated environments and conversations (including conversation `3418e516-ad53-46f0-a6ef-4951ca6c5dc6`).

---

## 1. Reproducible Headless Godot 4.8 Forward+ Render Command

### Verified Environment (Milestone M1)
- **Godot Engine:** `4.8.stable.official.6b1d9928d` installed at `~/.local/bin/godot4` (`Forward Plus` renderer per `godot/project.godot`)
- **CPU Vulkan Driver:** Mesa Lavapipe `25.2.8-0ubuntu0.24.04.5` (`llvmpipe`, LLVM `20.1.2`, Vulkan `1.4.318`)
- **Lavapipe ICD Path (Ubuntu 24.04 Noble / Mesa 25.2.8):** `/usr/share/vulkan/icd.d/lvp_icd.json` *(note: Mesa 25.2.8 on Noble installs `lvp_icd.json` without the legacy `.x86_64` suffix)*
- **Python Scientific/QA Stack:** `Python 3.12.16`, `numpy 2.5.5`, `scipy 1.18.1`, `scikit-image 0.26.0`, `pytest 9.2.0`, `trimesh 5.2.6`, `matplotlib 3.11.2`, `Pillow 13.0.0`

### Exact Capture Command
> **Important `--path godot` Rule:** Passing `--path godot` causes Godot 4 to `chdir` into `<repo>/godot/`, and `Image.save_png()` does not create missing parent directories. Always `mkdir -p <repo>/snapshots` first and pass an **absolute path** to `--capture-qa`, then assert `GODOT_QA_CAPTURED ... 960x540 err=0` in stdout.

```bash
# 1. Compile all 21 micro-voxel GLBs (or pass --only asset1,asset2 for fast iteration)
python3 tools/build_godot_voxel_world.py

# 2. Capture headless 960x540 Forward+ hero frame via Mesa Lavapipe + Xvfb
mkdir -p /home/antigravity/tmdcpro/santas-workshop/snapshots
VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json \
xvfb-run -a -s "-screen 0 1920x1080x24" \
~/.local/bin/godot4 --audio-driver Dummy --path godot --resolution 960x540 --windowed -- \
  --cam hero --capture-qa /home/antigravity/tmdcpro/santas-workshop/snapshots/iter07_post_refactor_hero.png --frames 6
```

### Measured Wall-Clock Timings
| Operation | Measured Wall-Clock Time | Notes |
| :--- | ---: | :--- |
| Full 21-GLB Voxel World Build (`tools/build_godot_voxel_world.py`) | `16.37s` (pre) / `17.14s` (post) | 784,072 micro-voxel faces (`1,568,144` tris), `101.78 MB` |
| Selective 2-Asset Build (`--only gift_red,steampunk_gear`) | `0.08s` | 2,961 faces (`5,922` tris), `0.39 MB` |
| Godot 4.8 Lavapipe Hero Render (`--frames 6`, cold shader cache) | `95.862s` | `GODOT_QA_CAPTURED ... 960x540 err=0` |
| Godot 4.8 Lavapipe Hero Render (`--frames 6`, warm shader cache) | `57.556s` | `GODOT_QA_CAPTURED ... 960x540 err=0` |
| Unit & Contract Test Suite (`pytest tests/test_voxel_pipeline.py -v`) | `2.28s` (`3.677s` total) | 21 passed, including `check-world.mjs` |

---

## 2. Quantitative Visual Metrics Methodology & Iter #7 Baseline

### Exact Metric Definitions (Computed on `960×540` 8-bit sRGB PNGs)
- **SSIM:** `skimage.metrics.structural_similarity(a, b, channel_axis=2, data_range=255)`
- **CIE76 Mean Lab ΔE:** `skimage.color.deltaE_cie76(rgb2lab(a/255), rgb2lab(b/255)).mean()`
- **CIEDE2000 Mean Lab ΔE:** `skimage.color.deltaE_ciede2000(rgb2lab(a/255), rgb2lab(b/255)).mean()`
- **Rec.709 Relative Luminance:** $Y = 0.2126 R + 0.7152 G + 0.0722 B$ with $R, G, B \in [0, 1]$ (`uint8 / 255.0`)
- **Highlight Clipping (`max RGB >= 250`):** percentage of pixels where $\max(R_{8}, G_{8}, B_{8}) \ge 250$
- **Luminance Clipping (`Y > 0.95`):** percentage of pixels where Rec.709 $Y > 0.95$

### Single-Image Exposure & Color Distribution Stats (Iter #7)
| Image (`960×540` RGB) | Mean RGB `(R, G, B)` | Lum Mean | Lum p95 | Clip (`max RGB >= 250`) | Clip (`Lum > 0.95`) |
| :--- | :--- | ---: | ---: | ---: | ---: |
| **Target Concept Art** (`concept_art_target_960x540.png`) | `(100.16, 102.22, 107.83)` | `0.4007` | `0.7360` | `0.267%` | `0.050%` |
| **Uploaded Iter #7 Reference** (`iter07_reference_960x540.png`) | `(112.98, 119.07, 130.34)` | `0.4650` | `0.9051` | `1.083%` | `1.020%` |
| **Live Lavapipe Iter #7 Baseline** (`snapshots/iter07_baseline_hero.png`) | `(115.98, 122.20, 132.80)` | `0.4770` | `0.9058` | `0.964%` | `0.977%` |
| **Live Lavapipe Iter #7 Post-Refactor** (`snapshots/iter07_post_refactor_hero.png`) | `(115.60, 121.75, 132.41)` | `0.4753` | `0.9054` | `0.964%` | `0.985%` |

> **Baseline Diagnosis Confirmed Quantitatively:** Target Concept Art maintains restrained highlights (`Lum p95 = 0.7360`, `0.050%` pixels with `Lum > 0.95`), whereas Iter #7 runs ~`+19%` brighter in mean luminance (`0.4770`) with `~20×` more blown-out highlights (`0.977%–1.020%` pixels with `Lum > 0.95`, `Lum p95 = 0.9058`), directly confirming Audit `#21` (over-exposed snow/moon/aurora).

### Pairwise Comparison Metrics (Iter #7 Baseline & M1 Refactor Parity)
| Comparison Pair | SSIM | Mean Lab ΔE (CIE76) | Mean Lab ΔE (CIEDE2000) | Mean Abs RGB Diff | Max Abs RGB Diff |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Uploaded Iter #7 Ref vs. Target Concept Art | `0.177122` | `31.8906` | `25.9664` | `62.120` | `248` |
| Live Lavapipe Iter #7 Baseline vs. Target Concept Art | `0.176963` | `32.0535` | `26.1610` | `62.610` | `241` |
| Live Lavapipe Iter #7 Post-Refactor vs. Target Concept Art | `0.177671` | `31.9731` | `26.0733` | `62.380` | `241` |
| Live Lavapipe Iter #7 Baseline vs. Uploaded Iter #7 Ref | `0.946010` | `3.4480` | `2.7130` | `6.239` | — |
| **Live Lavapipe Post-Refactor vs. Pre-Refactor Baseline (M1 Parity Gate)** | **`0.993576`** | **`0.6560`** | **`0.5226`** | **`1.292`** | **`83` (sky `TIME` only)** |

### M1 Refactor Zero-Regression Verification Note
- **Geometry & Binary Equivalence:** All **21 / 21** compiled `.glb` files produced by the modular `tools/world_builders/` package match the pre-refactor monolith with **exact 100% bit-for-bit identical `BIN\x00` chunk SHA-256 hashes** (`784,072` faces, `1,568,144` tris).
- **Spatial Decomposition of Post-Refactor vs. Baseline Diff:**
  - Across the entire 3D voxel geometry region (`y >= 200`, `326,400` pixels): **`0` pixels with `diff > 5`**, **`max_abs_diff = 1`** (single 8-bit dither LSB), **`mean_abs_diff = 0.0019`**.
  - `100.0%` of pixels with `diff > 5` (`48,830` pixels, `9.42%`) lie exclusively in the upper sky band (`y < 200`), where unmodified Iter #7 `arctic_aurora_sky.gdshader` animates aurora waves using wall-clock `TIME` (which differed between the `95.86s` cold-cache baseline run and the `57.56s` warm-cache post-refactor run). Freezing sky `TIME` in `--capture-qa` mode is tracked for Milestone M2 (F05/F06/F10).

---

## 3. Iteration History

| Iter | Milestone | Date | Branch / Commit | Summary of Changes | Hero SSIM vs. Target | Hero CIEDE2000 vs. Target | Lum p95 (Target `0.736`) | Clip `Lum > 0.95` (Target `0.05%`) |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |
| **#7 (Baseline)** | M1 (Pre-Refactor) | 2026-12-26 | `main` (`709f3ef`) | Unmodified Iter #7 baseline built & captured on Godot 4.8 Forward+ Lavapipe | `0.17696` | `26.161` | `0.9058` | `0.977%` |
| **#7 (M1 Modular)** | M1 (Post-Refactor) | 2026-12-26 | `feat/godot-visual-parity` | Modular `tools/world_builders/` (`--list`, `--only`), 14 Stage-2 GLTF materials, `extras.voxel_size`, 21-test suite (`tests/test_voxel_pipeline.py`); zero geometry regression (`y>=200 max_diff=1`) | `0.17767` | `26.073` | `0.9054` | `0.985%` |
| **#8 (Pass A)** | Direct | 2026-12-26 | `feat/godot-visual-parity` | AgX tonemapping, misty blue-hour sky/aurora/moon + `qa_frozen_time`, atmospheric exponential haze, soft billboard smoke plumes (all chimneys + twin iron stacks + village wisps), blue-hour snow shading, softer lantern/furnace lights, camera/backdrop framing | `0.23700` | `18.663` | `0.6031` | `0.000%` |
| **#9 (Pass B+C+D)** | Direct | 2026-12-26 | `feat/godot-visual-parity` | Ridged multifractal alpine massifs, lush snow-laden pines, craggy basalt mine cliff, jittered cobbles w/ feathered snow scatter, softer gable siding, sparse icicles (no awning/bridge combs), thicker golden garlands, smaller quatrefoil window, street elf faces/ears, AgX warmth & emissive pop | `0.21390` | `19.964` | `0.7356` | `0.403%` |
| **#10 (Balance)** | Direct | 2026-12-26 | `feat/godot-visual-parity` | Neutralized blue-cyan bias (`mean_rgb=(99.5, 98.6, 104.9)` vs target `(100.2, 102.2, 107.8)`), silver-ivory moonlight, balanced AgX exposure (`1.06`) & fog color; `21/21` pytest passing | `0.21320` | `19.204` | `0.6998` | `0.273%` |

---

## 4. 22-Point Visual Fidelity Audit Checklist

All 22 localized and global items from [`iter07_forensic_audit.md`](./iter07_forensic_audit.md) mapped to Milestones M2–M5:

| # | Audit Item | Audit Link | Feature | Milestone | Status |
|---:|---|---|---|---|---|
| 1 | Deep Sky Tone, Stars, Right Backdrop & Aerial Haze | [`[1]`](./iter07_forensic_audit.md#1-deep-sky-tone-stars-right-backdrop--aerial-haze) | F05 | M2 | `OPEN` |
| 2 | Aurora Borealis Shape, Hue & Over-Exposure | [`[2]`](./iter07_forensic_audit.md#2-aurora-borealis-shape-hue--over-exposure) | F06 | M2 | `OPEN` |
| 3 | Full Moon Size, Placement & Surface Detail | [`[3]`](./iter07_forensic_audit.md#3-full-moon-size-placement--surface-detail) | F07 | M2 | `OPEN` |
| 4 | Chimney Smoke & Boiler Steam Plumes | [`[4]`](./iter07_forensic_audit.md#4-chimney-smoke--boiler-steam-plumes) | F08 | M2 | `OPEN` |
| 5 | Alpine Mountain Peaks & Snow-Laden Pine Trees | [`[5]`](./iter07_forensic_audit.md#5-alpine-mountain-peaks--snow-laden-pine-trees) | F12 | M3 | `OPEN` |
| 6 | Mine Tunnel Portal & Craggy Basalt Cliffside | [`[6]`](./iter07_forensic_audit.md#6-mine-tunnel-portal--craggy-basalt-cliffside) | F13 | M3 | `OPEN` |
| 7 | Bottom-Left Foreground Dirt/Earth Voxel Snow Ledge | [`[7]`](./iter07_forensic_audit.md#7-bottom-left-foreground-dirtearth-voxel-snow-ledge) | F14 | M3 | `OPEN` |
| 8 | Minecart Rail Track Geometry & Metallic Finish | [`[8]`](./iter07_forensic_audit.md#8-minecart-rail-track-geometry--metallic-finish) | F15 | M3 | `OPEN` |
| 9 | Smelting Furnace / Boiler Hearth & Firebox | [`[9]`](./iter07_forensic_audit.md#9-smelting-furnace--boiler-hearth--firebox) | F17 | M4 | `OPEN` |
| 10 | Steampunk Copper Pipes, Flanges & Interlocking Gears | [`[10]`](./iter07_forensic_audit.md#10-steampunk-copper-pipes-flanges--interlocking-gears) | F18 | M4 | `OPEN` |
| 11 | Left Factory Log Walls, Corner Joints, Windows, Roof Snow & Icicles | [`[11]`](./iter07_forensic_audit.md#11-left-factory-log-walls-corner-joints-windows-roof-snow--icicles) | F19 | M4 | `OPEN` |
| 12 | Overhead Covered Timber Skybridge & Conveyor Gifts | [`[12]`](./iter07_forensic_audit.md#12-overhead-covered-timber-skybridge--conveyor-gifts) | F20 | M4 | `OPEN` |
| 13 | Background Alleyway / Receding Village Street | [`[13]`](./iter07_forensic_audit.md#13-background-alleyway--receding-village-street) | F21 | M4 | `OPEN` |
| 14 | Oversized Front-Right Gable, Quatrefoil Window & Missing Shutters | [`[14]`](./iter07_forensic_audit.md#14-oversized-front-right-gable-quatrefoil-window--missing-shutters) | F22 | M4 | `OPEN` |
| 15 | Missing Right-Factory Copper Boiler Manifold & Stepped Stone Stairs | [`[15]`](./iter07_forensic_audit.md#15-missing-right-factory-copper-boiler-manifold--stepped-stone-stairs) | F23 | M4 | `OPEN` |
| 16 | Garlands, Crimson Bows & Warm Fairy Lights | [`[16]`](./iter07_forensic_audit.md#16-garlands-crimson-bows--warm-fairy-lights) | F24 | M4 | `OPEN` |
| 17 | Front-Right Porch, Steps, Stone Masonry & Awning Roof | [`[17]`](./iter07_forensic_audit.md#17-front-right-porch-steps-stone-masonry--awning-roof) | F25 | M4 | `OPEN` |
| 18 | Foreground Hero Explorer Elf | [`[18]`](./iter07_forensic_audit.md#18-foreground-hero-explorer-elf) | F26 | M5 | `OPEN` |
| 19 | Village Worker Elves & Wooden Handcarts | [`[19]`](./iter07_forensic_audit.md#19-village-worker-elves--wooden-handcarts) | F27 | M5 | `OPEN` |
| 20 | Cobblestone Street & Feathered Snow Drifts | [`[20]`](./iter07_forensic_audit.md#20-cobblestone-street--feathered-snow-drifts) | F16 | M3 | `OPEN` |
| 21 | Global Lighting, Exposure & Color Grading Calibration | [`[21]`](./iter07_forensic_audit.md#21-global-lighting-exposure--color-grading-calibration) | F09 | M2 | `OPEN` |
| 22 | Camera Focal Length, Height & Composition Lock | [`[22]`](./iter07_forensic_audit.md#22-camera-focal-length-height--composition-lock) | F10 | M2 | `OPEN` |
