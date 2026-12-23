# SOP 04 — Option B2: AI Image-to-3D (`.glb`) → Micro-Voxel Asset Pipeline

This reproducible workflow turns any concept-art image (or isolated building render) into a **high-detail micro-voxel hero `.glb`** running at 60 FPS inside Santa Claws' 3D North Pole Complex (and ready for future Godot 4 import as well!).

---

## Step 1 — Generate a Hero `.glb` from Concept Art (Free Open-Source Models)

Pick one of the top free open-weight Image-to-3D Spaces on Hugging Face:
1. **Microsoft TRELLIS.2-4B** *(MIT License · Native O-Voxels, sharpest geometry)*:
   - `https://huggingface.co/spaces/microsoft/TRELLIS.2`
2. **Tencent Hunyuan3D-2.0 / 2.1** *(Best PBR texture fidelity)*:
   - `https://huggingface.co/spaces/tencent/Hunyuan3D-2`

Upload a single isolated building/prop image (e.g., a log-cabin Craft Shop, Steampunk Foundry, Coal Minehead, or Express Locomotive) and download the generated `.glb`.

---

## Step 2 — Instant Live Preview Right in Your Browser (Zero CLI Needed!)

1. Open the live **Santa Claws 3D North Pole Complex** (`https://tmdcpro.github.io/santas-workshop/#workshop-3d`).
2. In the right-hand **Complex & Plots** panel, click **Import `.GLB` / `.VOX` Hero Model**, choose a Complex slot (e.g., `Elves' Craft & Tools Shop`, `Steampunk Foundry`, `Coal & Crystal Mine`, `Timber Sawmill`, `Sleigh Hangar`, or `Santa's Sleigh`), and select your downloaded `.glb` or MagicaVoxel `.vox`.
3. [`hero-asset-loader.js`](../site/hero-asset-loader.js) auto-centers, grounds, scales, and swaps the sculpted hero asset live in the 3D scene!

---

## Step 3 — Auto-Voxelize & Bake Micro-Voxel AO for Permanent GitHub Pages Deployment

To give any smooth AI `.glb` our signature crisp **tiny-cube micro-voxel + 4-level MagicaVoxel Ambient Occlusion** finish and commit it permanently to the repo:

```bash
pip install trimesh numpy pillow scipy
python3 tools/voxelize_glb.py path/to/raw_craft_shop.glb \
  site/assets/models/craft_shop.glb \
  --resolution 60 \
  --slot holiday-craft-shop \
  --target-height 7.5
```

This automatically:
- Samples the original PBR texture colors onto a `60`-voxel micro-cube grid,
- Culls all hidden interior faces and bakes 4-level per-vertex Ambient Occlusion,
- Exports a compact `.glb` into `site/assets/models/`, and
- Registers the slot in `site/assets/models/manifest.json` so every visitor on GitHub Pages loads it automatically (with seamless procedural fallback if a slot is unset).

> **Godot 4 Future-Proofing:** Every `.glb` produced by this pipeline imports natively into Godot 4 with vertex colors & AO intact whenever you decide to graduate to a full Godot 4 client.
