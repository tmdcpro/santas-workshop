# Santa Claws — Native Godot 4 Desktop Micro-Voxel Engine

High-density true tiny-cube **3D Micro-Voxel Steampunk North Pole Street Vista** powered by **Godot 4 (`Forward+` Vulkan)**.

## Visual & Technical Highlights

- **1.54 Million+ Micro-Voxel Triangles across 21 Procedural `.glb` Chunks:** Compiled via [`tools/voxel_compiler.py`](../tools/voxel_compiler.py) & [`tools/build_godot_voxel_world.py`](../tools/build_godot_voxel_world.py) using AO-preserving 2D greedy rectangle meshing, exact 4-corner MagicaVoxel ambient occlusion, sRGB→Linear color pipelines, and multi-material PBR (`matte_voxel`, metallic `metal_voxel`, HDR `emissive_warm`, `emissive_fire`, `emissive_red`, and `ice_voxel`).
- **Godot 4 `Forward+` Cinematic Stack:** Real-time **SDFGI** (Signed Distance Field Global Illumination), **SSAO**, **SSIL**, **ACES Filmic** tonemapping, **HDR Glow/Bloom**, 4K directional moonlight shadows, warm flickering furnace/lantern `OmniLight3D` pools, and Arctic exponential aerial haze.
- **Custom Procedural Sky Shader ([`shaders/arctic_aurora_sky.gdshader`](shaders/arctic_aurora_sky.gdshader)):** Deep starry midnight-blue twilight sky, cratered Full Moon with concentric lunar halo, and animated emerald-cyan-violet **Aurora Borealis** curtains.
- **All 5 Architectural Callouts Sculpted in True 3D Micro-Voxels:**
  1. **Partially Melted Slate Roofs:** Dark weathered slate shingles peeking through organic windblown snow drifts on Left Factory, Right Factory, and Front-Right Porch awning.
  2. **Front-Right Roof Dormer:** Pitched snowy cedar-log dormer with recessed glowing multi-pane window.
  3. **Circular Quatrefoil Window & Double-Loop Garlands:** Carved 3D wooden bezel + `loops=2` swooping evergreen garlands meeting at sculpted crimson bows with HDR golden & ruby fairy lights.
  4. **Right Factory Entryway & Copper Manifold:** 3 stepped stone stairs, flanking hanging lanterns, riveted copper boiler pressure tank, brass flanges, curved pipes, and red hand-valve wheel.
  5. **Snow-Drifted Cobblestone Avenue & Curving Railway:** True 3D individual cobblestones with organic windblown snow banks pooling around porch steps, crates, and steel tracks.

## Quick Start (Windows / macOS / Linux)

1. **Install Godot 4.4–4.8+ (Standard Desktop Edition):**
   Download from [godotengine.org](https://godotengine.org/download).
2. **Generate the Micro-Voxel `.glb` World Assets (~15 seconds, requires Python 3 + NumPy):**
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
| `R` | Reset to the iconic **Concept #3 Hero Vista** framing |
| `H` | Toggle HUD overlay |

## Automated Headless QA Screenshot Capture

You can render deterministic 1080p frames directly from CLI (used for iterative visual verification against concept art):

```bash
godot4 --audio-driver Dummy --path godot --resolution 1920x1080 --windowed -- --capture-qa ./snapshots/vista.png --frames 5
```
