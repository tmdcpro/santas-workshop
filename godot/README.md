# Santa Claws — Native Godot 4 Desktop Micro-Voxel Engine

High-density true tiny-cube **3D Micro-Voxel Steampunk North Pole Street Vista** powered by **Godot 4 (`Forward+` Vulkan)**.

## Visual & Technical Highlights

- **1.56 Million+ Micro-Voxel Triangles across 21 Procedural `.glb` Chunks:** Compiled via [`tools/voxel_compiler.py`](../tools/voxel_compiler.py) & [`tools/build_godot_voxel_world.py`](../tools/build_godot_voxel_world.py) using AO-preserving 2D greedy rectangle meshing, exact 4-corner MagicaVoxel ambient occlusion, sRGB→Linear color pipelines, and multi-material PBR (`matte_voxel`, metallic `metal_voxel`, HDR `emissive_warm`, `emissive_fire`, `emissive_red`, and `ice_voxel`).
- **World-Space Micro-Voxel Grain & Bevel Shader ([`shaders/voxel_micrograin.gdshader`](shaders/voxel_micrograin.gdshader)):** Restores deterministic 4.5–5.5 cm tiny-cube tone grain and crisp micro-bevel edges across 2D greedy-meshed quads at zero extra triangle cost, with distance-attenuated anti-moiré fading.
- **Godot 4 `Forward+` Cinematic Stack:** Real-time **SDFGI** (Signed Distance Field Global Illumination), **SSAO**, **SSIL**, **ACES Filmic** tonemapping, **HDR Glow/Bloom**, 4K directional moonlight shadows, warm flickering furnace/lantern `OmniLight3D` pools, and Arctic exponential aerial haze.
- **Custom Procedural Sky Shader ([`shaders/arctic_aurora_sky.gdshader`](shaders/arctic_aurora_sky.gdshader)):** Deep starry midnight-blue twilight sky, cratered Full Moon with concentric lunar halo, and animated emerald-cyan-violet **Aurora Borealis** curtains.
- **360° Multi-Angle Architecture (Tripo-Verified):**
  1. **Seamless Stepped L-Complex:** Right Factory and Front-Right Workshop join flush with no alley gap, complete with Front-Right's east facade (3 upper + 2 lower glowing windows, side wooden door, double-row wrapping garlands, right porch railing, slender roof iron stovepipe) and the extra snow-roofed right-side cottage behind it.
  2. **All-Four-Sides Building Detailing:** Glowing multi-pane windows on both rear (`-Z`) and outer factory walls, double-leaf paneled street doors, and sleek flat-bottomed overhead Skybridge with curved end-only timber knee-braces.
  3. **Frosted Snow-on-Slate Roofs & All 5 Architectural Callouts:** Soft frosted snow-to-slate halo transitions around melted dark slate patches on Left Factory, Right Factory, and Front-Right Porch awning; pitched cedar-log street dormer; circular wooden quatrefoil attic window with `loops=2` garlands; Right Factory 4-step stone stairs & copper pipe manifold; and organic snow-drifted cobblestone avenue with curving steel minecart tracks.

## Quick Start (Windows / macOS / Linux)

1. **Install Godot 4.4–4.8+ (Standard Desktop Edition):**
   Download from [godotengine.org](https://godotengine.org/download).
2. **Generate the Micro-Voxel `.glb` World Assets (~20 seconds, requires Python 3 + NumPy):**
   ```bash
   pip install numpy
   python3 tools/build_godot_voxel_world.py
   ```
   This compiles all 21 micro-voxel `.glb` chunks into `godot/assets/voxels/`.
3. **Open & Play:**
   - Open Godot 4 → **Import** → select `godot/project.godot` → press **F5** (Play)!
   - Or run directly from terminal:
     ```bash
     godot4 --path godot
     ```

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` / Arrow Keys | Walk the **Hero Explorer Elf** down the North Pole Street Canyon (3rd-Person RPG mode) |
| Mouse Drag (Left or Right) | Orbit camera around the Hero Elf |
| Scroll Wheel | Zoom in / out |
| `1` / `R` | Iconic **Hero Vista** framing |
| `2` | **Top-Down Aerial** 360° complex overview |
| `3` | **Right-Side 3/4** view (Front-Right east facade, L-junction & side cottage) |
| `4` | **Rear 3/4** view (rear factory windows, Skybridge & canyon) |
| `H` | Toggle HUD overlay |

## Automated Headless QA Screenshot Capture

You can render deterministic 1080p frames from any angle (`hero`, `aerial`, `right`, `rear`) directly from CLI:

```bash
godot4 --audio-driver Dummy --path godot --resolution 1920x1080 --windowed -- --cam hero --capture-qa ./snapshots/vista.png --frames 6
```
