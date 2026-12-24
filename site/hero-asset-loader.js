/* Santa Claws — Option B2 Image-to-3D (.GLB / .VOX) Hero Asset Loader
   Connects Three.js GLTFLoader + DRACOLoader + VOXLoader directly to our North Pole Complex:
   - Reads site/assets/models/manifest.json on startup and automatically mounts sculpted
     TRELLIS.2 / Hunyuan3D-2 / MagicaVoxel hero models into matching building slots.
   - Supports live in-browser .GLB / .VOX upload & instant placement onto any Complex slot
     or directly into City-Builder Mode!
*/

import * as THREE from "https://esm.sh/three@0.170.0";
import { GLTFLoader } from "https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "https://esm.sh/three@0.170.0/examples/jsm/loaders/DRACOLoader.js";
import { loadMagicaVoxelProp } from "./voxel-engine.js";

const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
gltfLoader.setDRACOLoader(dracoLoader);

/**
 * Normalizes any imported .GLB or .VOX hero model so its base sits cleanly at Y=0,
 * X/Z centered at 0, scaled to targetHeight, with shadows enabled.
 */
function normalizeHeroModel(root, targetHeight = 6.5) {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(0.001, size.y || Math.max(size.x, size.z));
  const scale = targetHeight / maxDim;
  root.scale.multiplyScalar(scale);

  // Recompute bounds after scaling to plant feet squarely on Y = 0
  const scaledBox = new THREE.Box3().setFromObject(root);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  root.position.x -= scaledCenter.x;
  root.position.z -= scaledCenter.z;
  root.position.y -= scaledBox.min.y;

  root.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        if (!m) return;
        // Hunyuan3D-2.1 / TRELLIS.2 glTF exports often set metallicFactor=1.0, which renders black without an IBL envMap
        if ("metalness" in m) m.metalness = 0.06;
        if ("metalnessMap" in m && m.metalnessMap) m.metalnessMap = null;
        if ("roughness" in m) m.roughness = Math.max(0.78, m.roughness ?? 0.86);
        if (node.geometry && node.geometry.attributes && node.geometry.attributes.color && !m.map) {
          m.vertexColors = true;
        }
        m.needsUpdate = true;
      });
    }
  });

  wrapper.add(root);
  return wrapper;
}

export async function loadHeroAssetFromUrl(url, targetHeight = 6.5) {
  const lower = url.toLowerCase();
  if (lower.endsWith(".vox")) {
    const voxGroup = await loadMagicaVoxelProp(url, 0.1);
    return normalizeHeroModel(voxGroup, targetHeight);
  }
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(normalizeHeroModel(gltf.scene, targetHeight)),
      undefined,
      reject
    );
  });
}

export async function loadHeroAssetFromFile(file, targetHeight = 6.5) {
  const objUrl = URL.createObjectURL(file);
  try {
    const lower = (file.name || "").toLowerCase();
    if (lower.endsWith(".vox")) {
      const voxGroup = await loadMagicaVoxelProp(objUrl, 0.1);
      return normalizeHeroModel(voxGroup, targetHeight);
    }
    return await new Promise((resolve, reject) => {
      gltfLoader.load(
        objUrl,
        (gltf) => resolve(normalizeHeroModel(gltf.scene, targetHeight)),
        undefined,
        reject
      );
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Reads site/assets/models/manifest.json and swaps any configured .glb / .vox hero models
 * into registered complex building slots (gracefully keeping procedural fallback when file is null).
 */
export async function hydrateManifestHeroModels(slotRegistry) {
  let loadedCount = 0;
  try {
    const params = new URLSearchParams(window.location.search);
    const styleOverride = params.get("heroStyle"); // e.g. ?heroStyle=voxel96 or ?heroStyle=direct
    const res = await fetch("./assets/models/manifest.json", { cache: "no-store" });
    if (!res.ok) return 0;
    const manifest = await res.json();
    const slots = manifest.slots || {};
    for (const [slotId, cfg] of Object.entries(slots)) {
      if (!cfg) continue;
      let file = cfg.file;
      if (styleOverride && cfg.variants && cfg.variants[styleOverride]) {
        file = cfg.variants[styleOverride];
      }
      if (!file) continue;
      const slot = slotRegistry.get(slotId);
      if (!slot) continue;
      try {
        const hero = await loadHeroAssetFromUrl(`./assets/models/${file}`, cfg.targetHeight || 6.5);
        if (typeof cfg.modelRotY === "number") hero.rotation.y = cfg.modelRotY;
        if (typeof cfg.offsetY === "number") hero.position.y += cfg.offsetY;
        slot.swapMesh(hero);
        loadedCount++;
      } catch (err) {
        console.warn(`[HeroAssetLoader] Could not load ${file} for ${slotId}:`, err);
      }
    }
  } catch (_) {}
  return loadedCount;
}
