"""Unit and contract tests for the Santa's Workshop micro-voxel compiler and modular world builders."""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
from typing import Dict, Tuple

import numpy as np
import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
TOOLS_DIR = REPO_ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import voxel_compiler as vc
import world_builders as wb


# ---------------------------------------------------------------------------
# Binary GLB v2 Parsing Helpers
# ---------------------------------------------------------------------------


def parse_glb(path: Path) -> Tuple[dict, bytes]:
    """Parse and structurally validate a binary GLTF 2.0 (.glb) file."""
    raw = path.read_bytes()
    assert len(raw) >= 28, f"GLB too short: {len(raw)} bytes"
    magic, version, total_len = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF", f"Invalid GLB magic: {magic!r}"
    assert version == 2, f"Unexpected GLB version: {version}"
    assert total_len == len(raw), f"Header total_len {total_len} != file size {len(raw)}"

    jlen, jtype = struct.unpack_from("<I4s", raw, 12)
    assert jtype == b"JSON", f"Expected JSON chunk, got {jtype!r}"
    assert jlen % 4 == 0, f"JSON chunk length {jlen} not 4-byte aligned"
    gltf = json.loads(raw[20 : 20 + jlen].decode("utf-8"))

    bin_off = 20 + jlen
    blen, btype = struct.unpack_from("<I4s", raw, bin_off)
    assert btype == b"BIN\x00", f"Expected BIN chunk, got {btype!r}"
    assert blen % 4 == 0, f"BIN chunk length {blen} not 4-byte aligned"
    assert bin_off + 8 + blen == len(raw), "Trailing bytes after BIN chunk"
    bin_bytes = raw[bin_off + 8 : bin_off + 8 + blen]
    assert gltf["buffers"][0]["byteLength"] == len(bin_bytes)
    return gltf, bin_bytes


_COMPONENT_DTYPE = {
    5121: np.uint8,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
_TYPE_COMPONENTS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
}


def read_accessor(gltf: dict, bin_bytes: bytes, acc_idx: int) -> np.ndarray:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    dtype = _COMPONENT_DTYPE[acc["componentType"]]
    n_comp = _TYPE_COMPONENTS[acc["type"]]
    count = acc["count"]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    n_bytes = count * n_comp * np.dtype(dtype).itemsize
    arr = np.frombuffer(bin_bytes[offset : offset + n_bytes], dtype=dtype)
    return arr.reshape((count, n_comp)) if n_comp > 1 else arr


def get_mesh_bounds(gltf: dict) -> Tuple[np.ndarray, np.ndarray]:
    mins, maxs = [], []
    for prim in gltf["meshes"][0]["primitives"]:
        acc = gltf["accessors"][prim["attributes"]["POSITION"]]
        mins.append(acc["min"])
        maxs.append(acc["max"])
    return np.min(np.array(mins, dtype=np.float64), axis=0), np.max(np.array(maxs, dtype=np.float64), axis=0)


# ---------------------------------------------------------------------------
# 1. VoxelPalette & VoxelVolume Basics
# ---------------------------------------------------------------------------


class TestPaletteAndVolume:
    def test_palette_dedup_and_uint16_over_255(self) -> None:
        pal = vc.VoxelPalette()
        assert len(pal.colors) == 1
        assert pal.colors[0] == (0.0, 0.0, 0.0)
        assert pal.materials[0] == vc.MAT_MATTE

        id_a = pal.add("alpha", 0x112233, vc.MAT_SNOW)
        id_a_dup = pal.add("alpha", 0xFFFFFF, vc.MAT_STEEL)
        assert id_a == 1
        assert id_a_dup == 1  # deduplicated by name

        # Add > 255 entries to verify uint16 capacity
        last_id = id_a
        for i in range(300):
            last_id = pal.add(f"c_{i}", (i * 997) & 0xFFFFFF, vc.MAT_MATTE)
        assert last_id == 301

        vol = vc.VoxelVolume(4, 4, 4, 0.1, pal)
        assert vol.grid.dtype == np.uint16
        vol.set_voxel(1, 2, 3, last_id)
        assert int(vol.grid[1, 2, 3]) == 301

    def test_volume_primitives_and_bounds_clamping(self) -> None:
        pal = vc.VoxelPalette()
        v1 = pal.add("solid", 0xCC8844, vc.MAT_TIMBER)
        vol = vc.VoxelVolume(10, 10, 10, 0.1, pal)

        # Bounds clamping on fill_box and set_voxel
        vol.fill_box(-5, -2, 0, 3, 2, 4, v1)
        assert int(np.count_nonzero(vol.grid == v1)) == 3 * 2 * 4
        vol.set_voxel(-1, 0, 0, v1)
        vol.set_voxel(10, 0, 0, v1)
        assert int(np.count_nonzero(vol.grid == v1)) == 24

        # clear() resets grid to zero
        vol.clear()
        assert int(np.count_nonzero(vol.grid)) == 0

        # fill_cylinder across x, y, z and hollow annulus
        for axis in ("x", "y", "z"):
            vol.clear()
            vol.fill_cylinder(5.0, 5.0, 5.0, 3.0, 4.0, axis, v1)
            solid_cnt = int(np.count_nonzero(vol.grid == v1))
            assert solid_cnt > 0
            vol.clear()
            vol.fill_cylinder(5.0, 5.0, 5.0, 3.0, 4.0, axis, v1, hollow_r=1.5)
            hollow_cnt = int(np.count_nonzero(vol.grid == v1))
            assert 0 < hollow_cnt < solid_cnt

        # fill_sphere
        vol.clear()
        vol.fill_sphere(5.0, 5.0, 5.0, 2.5, v1)
        assert int(vol.grid[5, 5, 5]) == v1
        assert int(vol.grid[0, 0, 0]) == 0


# ---------------------------------------------------------------------------
# 2. Greedy Meshing & MagicaVoxel AO Preservation
# ---------------------------------------------------------------------------


class TestGreedyMeshingAndAO:
    def test_single_cube_geometry_and_normals(self, tmp_path: Path) -> None:
        pal = vc.VoxelPalette()
        v1 = pal.add("white", 0xFFFFFF, vc.MAT_MATTE)
        vol = vc.VoxelVolume(3, 3, 3, 0.5, pal, origin=(1.0, 2.0, 3.0))
        vol.set_voxel(1, 1, 1, v1)

        out = tmp_path / "cube.glb"
        quads, _ = vc.export_volume_to_glb(vol, str(out), mesh_name="UnitCube")
        assert quads == 6

        gltf, bin_bytes = parse_glb(out)
        prim = gltf["meshes"][0]["primitives"][0]
        pos = read_accessor(gltf, bin_bytes, prim["attributes"]["POSITION"])
        nrm = read_accessor(gltf, bin_bytes, prim["attributes"]["NORMAL"])
        idx = read_accessor(gltf, bin_bytes, prim["indices"])

        assert len(pos) == 24
        assert len(idx) == 36
        # Unit normals on all 6 axes
        norms = np.linalg.norm(nrm, axis=1)
        np.testing.assert_allclose(norms, 1.0, atol=1e-6)
        unique_nrms = {tuple(np.round(row).astype(int)) for row in nrm}
        assert unique_nrms == {(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)}

        # Metric position bounds: origin + [1..2] * 0.5
        bmin, bmax = get_mesh_bounds(gltf)
        np.testing.assert_allclose(bmin, [1.5, 2.5, 3.5], atol=1e-6)
        np.testing.assert_allclose(bmax, [2.0, 3.0, 4.0], atol=1e-6)

    def test_slab_2d_greedy_merge_and_cull_bottom_y(self, tmp_path: Path) -> None:
        pal = vc.VoxelPalette()
        v1 = pal.add("slab", 0xAAAAAA, vc.MAT_STONE)
        vol = vc.VoxelVolume(6, 3, 6, 0.25, pal)
        vol.fill_box(1, 1, 1, 5, 2, 5, v1)  # 4x1x4 slab = 16 voxels (96 naive faces, 48 exposed faces)

        out_full = tmp_path / "slab_full.glb"
        quads_full, _ = vc.export_volume_to_glb(vol, str(out_full))
        assert quads_full == 6  # Compressed down to 1 quad per face!

        out_cull = tmp_path / "slab_cull.glb"
        quads_cull, _ = vc.export_volume_to_glb(vol, str(out_cull), cull_bottom_y=True)
        assert quads_cull == 5

        gltf, bin_bytes = parse_glb(out_cull)
        nrm = read_accessor(gltf, bin_bytes, gltf["meshes"][0]["primitives"][0]["attributes"]["NORMAL"])
        assert not np.any(nrm[:, 1] < -0.5), "-Y face should be culled when cull_bottom_y=True"

    def test_l_crevice_ao_non_uniform_and_diagonal_flip(self, tmp_path: Path) -> None:
        pal = vc.VoxelPalette()
        v1 = pal.add("stone", 0xFFFFFF, vc.MAT_MATTE)
        # L-shape: base (0,0,0), (1,0,0), (2,0,0) plus riser (0,1,0)
        # On +Y face of base: (1,0,0) has non-uniform AO (darkened along -X edge next to (0,1,0)),
        # while (2,0,0) has uniform AO=1.0 -> must NOT merge (1,0,0) and (2,0,0) together.
        vol = vc.VoxelVolume(4, 3, 3, 1.0, pal)
        vol.set_voxel(0, 0, 1, v1)
        vol.set_voxel(1, 0, 1, v1)
        vol.set_voxel(2, 0, 1, v1)
        vol.set_voxel(0, 1, 1, v1)

        out = tmp_path / "crevice.glb"
        vc.export_volume_to_glb(vol, str(out), ao_strength=0.2)
        gltf, bin_bytes = parse_glb(out)
        prim = gltf["meshes"][0]["primitives"][0]
        pos = read_accessor(gltf, bin_bytes, prim["attributes"]["POSITION"])
        nrm = read_accessor(gltf, bin_bytes, prim["attributes"]["NORMAL"])
        col = read_accessor(gltf, bin_bytes, prim["attributes"]["COLOR_0"])
        idx = read_accessor(gltf, bin_bytes, prim["indices"]).reshape(-1, 6)

        # Find +Y quads at y=1.0 (top of base row x in [1,2] and [2,3])
        n_quads = len(pos) // 4
        crevice_quads = []
        for q in range(n_quads):
            q_nrm = nrm[q * 4]
            q_pos = pos[q * 4 : q * 4 + 4]
            if q_nrm[1] > 0.5 and abs(q_pos[0, 1] - 1.0) < 1e-4:
                crevice_quads.append((q, q_pos, col[q * 4 : q * 4 + 4], idx[q]))

        assert len(crevice_quads) == 2, "Crevice cell (1,0,1) must not merge with uniform cell (2,0,1)"

        # Locate the gradient-AO quad at x in [1, 2]
        grad_quad = [item for item in crevice_quads if item[1][:, 0].min() < 1.5][0]
        q_idx, q_pos, q_col, q_tri = grad_quad
        ao_corners = q_col[:, 0].astype(np.float64) / 255.0
        # Corners touching x=1 (adjacent to riser at x=0,y=1) must be darker than corners at x=2
        dark_corners = ao_corners[q_pos[:, 0] < 1.5]
        bright_corners = ao_corners[q_pos[:, 0] > 1.5]
        assert np.all(dark_corners < bright_corners - 0.15)

        # Verify diagonal flip rule matches compiler logic on an asymmetric 1-corner occluder
        vol2 = vc.VoxelVolume(3, 3, 3, 1.0, pal)
        vol2.set_voxel(1, 0, 1, v1)
        vol2.set_voxel(0, 1, 0, v1)  # single diagonal corner occluder at (-X, -Z) of (1,0,1)
        out2 = tmp_path / "diag_flip.glb"
        vc.export_volume_to_glb(vol2, str(out2), ao_strength=0.25)
        g2, b2 = parse_glb(out2)
        p2 = g2["meshes"][0]["primitives"][0]
        pos2 = read_accessor(g2, b2, p2["attributes"]["POSITION"])
        nrm2 = read_accessor(g2, b2, p2["attributes"]["NORMAL"])
        col2 = read_accessor(g2, b2, p2["attributes"]["COLOR_0"])
        tri2 = read_accessor(g2, b2, p2["indices"]).reshape(-1, 6)
        found_flip_check = False
        for q in range(len(pos2) // 4):
            if nrm2[q * 4, 1] > 0.5 and abs(pos2[q * 4, 1] - 1.0) < 1e-4:
                c_vals = col2[q * 4 : q * 4 + 4, 0].astype(np.float64)
                local_tri = tri2[q] - (q * 4)
                expect_flip = (c_vals[0] + c_vals[2]) < (c_vals[1] + c_vals[3])
                expected_tri = np.array([1, 2, 3, 1, 3, 0]) if expect_flip else np.array([0, 1, 2, 0, 2, 3])
                np.testing.assert_array_equal(local_tri, expected_tri)
                found_flip_check = True
        assert found_flip_check


# ---------------------------------------------------------------------------
# 3. IEC 61966-2-1 sRGB -> Linear COLOR_0 & Emissive AO Attenuation
# ---------------------------------------------------------------------------


class TestLinearColorAndEmissiveAO:
    def test_srgb_to_linear_exact_iec(self) -> None:
        vals = np.array([0.0, 0.04045, 0.5, 1.0], dtype=np.float64)
        lin = vc.srgb_to_linear(vals)
        expected = np.array(
            [
                0.0,
                0.04045 / 12.92,
                ((0.5 + 0.055) / 1.055) ** 2.4,
                1.0,
            ],
            dtype=np.float64,
        )
        np.testing.assert_allclose(lin, expected, atol=1e-7)
        assert abs(float(lin[2]) - 0.21404114) < 1e-6

    def test_glb_color0_linear_quantization(self, tmp_path: Path) -> None:
        pal = vc.VoxelPalette()
        vid = pal.add("midgray", 0x808080, vc.MAT_MATTE)
        vol = vc.VoxelVolume(3, 3, 3, 0.1, pal)
        vol.set_voxel(1, 1, 1, vid)

        out = tmp_path / "lin_color.glb"
        vc.export_volume_to_glb(vol, str(out), ao_strength=0.0)
        gltf, bin_bytes = parse_glb(out)
        prim = gltf["meshes"][0]["primitives"][0]
        acc = gltf["accessors"][prim["attributes"]["COLOR_0"]]
        assert acc["componentType"] == 5121
        assert acc["normalized"] is True
        assert acc["type"] == "VEC4"

        col = read_accessor(gltf, bin_bytes, prim["attributes"]["COLOR_0"])
        srgb_val = 128.0 / 255.0
        expected_u8 = round(float(vc.srgb_to_linear(np.array([srgb_val]))[0]) * 255.0)
        assert np.all(np.abs(col[:, :3].astype(int) - expected_u8) <= 1)
        assert np.all(col[:, 3] == 255)

    @pytest.mark.parametrize("emissive_mat", sorted(vc.EMISSIVE_MATERIALS))
    def test_emissive_reduced_ao_attenuation(self, tmp_path: Path, emissive_mat: int) -> None:
        pal = vc.VoxelPalette()
        v_em = pal.add("em", 0xFFFFFF, emissive_mat)
        v_oc = pal.add("oc", 0xFFFFFF, vc.MAT_MATTE)
        # Place occluder at (0,1,1) beside emissive at (1,0,1)
        vol = vc.VoxelVolume(3, 3, 3, 1.0, pal)
        vol.set_voxel(1, 0, 1, v_em)
        vol.set_voxel(0, 1, 1, v_oc)

        out = tmp_path / f"em_{emissive_mat}.glb"
        vc.export_volume_to_glb(vol, str(out), ao_strength=0.25)
        gltf, bin_bytes = parse_glb(out)

        # Find the emissive primitive
        em_prims = [p for p in gltf["meshes"][0]["primitives"] if p["material"] == emissive_mat]
        assert len(em_prims) == 1
        col = read_accessor(gltf, bin_bytes, em_prims[0]["attributes"]["COLOR_0"])
        # Even at maximum AO oc=3 (ao = 0.25), emissive scale = 0.88 + 0.12*0.25 = 0.91 -> >= 232/255
        assert int(col[:, 0].min()) >= 230, f"Emissive mat {emissive_mat} was over-darkened by AO: {col[:, 0].min()}"


# ---------------------------------------------------------------------------
# 4. Stage-2 Material Contract & Legacy Compatibility
# ---------------------------------------------------------------------------


class TestStage2MaterialsContract:
    def test_all_14_material_constants_and_definitions(self) -> None:
        assert vc.MAT_MATTE == 0
        assert vc.MAT_METAL == 1
        assert vc.MAT_EMISSIVE_WARM == 2
        assert vc.MAT_EMISSIVE_FIRE == 3
        assert vc.MAT_EMISSIVE_RED == 4
        assert vc.MAT_ICE == 5
        assert vc.MAT_SNOW == 6
        assert vc.MAT_TIMBER == 7
        assert vc.MAT_STONE == 8
        assert vc.MAT_COBBLE == 9
        assert vc.MAT_COPPER == 10
        assert vc.MAT_STEEL == 11
        assert vc.MAT_EMISSIVE_WINDOW == 12
        assert vc.MAT_EMISSIVE_FAIRY == 13

        defs = vc._build_material_defs()
        assert len(defs) == 14
        names = tuple(d["name"] for d in defs)
        assert names == vc.MATERIAL_NAMES
        for s2_name in vc.STAGE2_MATERIAL_NAMES:
            assert s2_name in names

        # Iter #7 street_vista_controller.gd:_tune_materials() branch compatibility checks:
        for idx in vc.EMISSIVE_MATERIALS:
            d = defs[idx]
            assert "emissiveFactor" in d and any(v > 0 for v in d["emissiveFactor"])
            assert d["extensions"]["KHR_materials_emissive_strength"]["emissiveStrength"] > 0

        ice_pbr = defs[vc.MAT_ICE]["pbrMetallicRoughness"]
        assert ice_pbr["roughnessFactor"] < 0.22 and ice_pbr["metallicFactor"] < 0.2

        for idx in (vc.MAT_METAL, vc.MAT_COPPER, vc.MAT_STEEL):
            pbr = defs[idx]["pbrMetallicRoughness"]
            assert pbr["metallicFactor"] >= 0.45
            assert "emissiveFactor" not in defs[idx]

        for idx in (vc.MAT_MATTE, vc.MAT_SNOW, vc.MAT_TIMBER, vc.MAT_STONE, vc.MAT_COBBLE):
            pbr = defs[idx]["pbrMetallicRoughness"]
            assert pbr["metallicFactor"] < 0.45
            assert pbr["roughnessFactor"] >= 0.22
            assert "emissiveFactor" not in defs[idx]

    def test_multi_material_glb_all_14_ids_and_extras(self, tmp_path: Path) -> None:
        pal = vc.VoxelPalette()
        vol = vc.VoxelVolume(30, 3, 3, 0.05, pal)
        for mat_id in range(14):
            vid = pal.add(f"m_{mat_id}", 0x88AA66 + mat_id * 11, mat_id)
            vol.set_voxel(mat_id * 2, 1, 1, vid)

        out = tmp_path / "all_14_mats.glb"
        quads, _ = vc.export_volume_to_glb(vol, str(out), mesh_name="All14Mats")
        assert quads == 14 * 6

        gltf, _ = parse_glb(out)
        assert gltf["extensionsUsed"] == ["KHR_materials_emissive_strength"]
        assert gltf["nodes"][0]["extras"]["voxel_size"] == pytest.approx(0.05)
        assert gltf["meshes"][0]["extras"]["voxel_size"] == pytest.approx(0.05)
        prims = gltf["meshes"][0]["primitives"]
        assert len(prims) == 14
        prim_mat_names = [gltf["materials"][p["material"]]["name"] for p in prims]
        assert tuple(prim_mat_names) == vc.MATERIAL_NAMES

    def test_master_palette_legacy_and_stage2_modes(self) -> None:
        p_leg, c_leg = wb.make_master_palette(stage2_materials=False)
        p_s2, c_s2 = wb.make_master_palette(stage2_materials=True)

        assert len(c_leg) == 70
        assert len(c_s2) == 70
        assert c_leg == c_s2
        assert list(c_leg.values()) == list(range(1, 71))

        # Colors are identical between legacy and Stage-2 palettes
        assert p_leg.colors == p_s2.colors
        # Legacy mode uses only IDs 0..5
        assert set(p_leg.materials[1:]).issubset({0, 1, 2, 3, 4, 5})
        # Stage-2 mode maps entries onto all 12 semantic Stage-2 classes!
        s2_used_names = {vc.MATERIAL_NAMES[m] for m in p_s2.materials[1:]}
        assert s2_used_names == set(vc.STAGE2_MATERIAL_NAMES)


# ---------------------------------------------------------------------------
# 5. Modular Builder CLI & Registry Tests
# ---------------------------------------------------------------------------


class TestWorldBuilderCLIAndRegistry:
    def test_registry_matches_godot_controller_21_glbs(self) -> None:
        assert len(wb.ASSET_REGISTRY) == 21
        assert Path(wb.OUT_DIR).resolve() == (REPO_ROOT / "godot" / "assets" / "voxels").resolve()

        gd_text = (REPO_ROOT / "godot" / "scripts" / "street_vista_controller.gd").read_text(encoding="utf-8")
        gd_glbs = set(re.findall(r"([a-z0-9_]+\.glb)", gd_text))
        reg_glbs = {spec.filename for spec in wb.ASSET_REGISTRY.values()}
        assert reg_glbs == gd_glbs

    def test_cli_list_flag(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(TOOLS_DIR / "build_godot_voxel_world.py"), "--list"],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0, proc.stderr
        for name, spec in wb.ASSET_REGISTRY.items():
            assert name in proc.stdout
            assert spec.filename in proc.stdout
            assert f"{spec.vs:.3f}" in proc.stdout

    def test_cli_only_subset_and_glb_suffix_to_tmp_dir(self, tmp_path: Path) -> None:
        proc = subprocess.run(
            [
                sys.executable,
                str(TOOLS_DIR / "build_godot_voxel_world.py"),
                "--only",
                "gift_red,steampunk_gear.glb",
                "--only",
                "street_elf_red",
                "--out-dir",
                str(tmp_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0, proc.stderr
        built = sorted(p.name for p in tmp_path.glob("*.glb"))
        assert built == ["gift_red.glb", "steampunk_gear.glb", "street_elf_red.glb"]
        for fname in built:
            gltf, _ = parse_glb(tmp_path / fname)
            assert len(gltf["meshes"][0]["primitives"]) >= 1

    def test_cli_unknown_asset_fails_cleanly(self, tmp_path: Path) -> None:
        proc = subprocess.run(
            [
                sys.executable,
                str(TOOLS_DIR / "build_godot_voxel_world.py"),
                "--only",
                "nonexistent_sleigh_999",
                "--out-dir",
                str(tmp_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode != 0
        assert "nonexistent_sleigh_999" in proc.stderr
        assert "left_factory" in proc.stderr
        assert list(tmp_path.glob("*.glb")) == []


# ---------------------------------------------------------------------------
# 6. Full 21-GLB Structural, Pivot & Spatial Landmark Contracts
# ---------------------------------------------------------------------------


GROUNDED_ASSETS = {
    "left_factory",
    "right_factory",
    "front_right_shop",
    "mine_cliff",
    "snowy_pine",
    "village_cottage",
    "hero_explorer_elf",
    "street_elf_red",
    "street_elf_green",
    "wooden_gift_cart",
    "gift_red",
    "gift_blue",
    "gift_green",
    "gift_purple",
    "gift_gold",
}


class TestAll21GLBContracts:
    def test_all_21_glbs_valid_and_within_spatial_contracts(self) -> None:
        out_dir = Path(wb.OUT_DIR)
        bounds_map: Dict[str, Tuple[np.ndarray, np.ndarray]] = {}

        for name, spec in wb.ASSET_REGISTRY.items():
            glb_path = out_dir / spec.filename
            assert glb_path.is_file(), f"Missing built GLB: {glb_path}"
            gltf, bin_bytes = parse_glb(glb_path)

            assert len(gltf["materials"]) == 14
            assert gltf.get("extensionsUsed") == ["KHR_materials_emissive_strength"]
            assert gltf["nodes"][0]["extras"]["voxel_size"] == pytest.approx(spec.vs)
            assert gltf["meshes"][0]["extras"]["voxel_size"] == pytest.approx(spec.vs)

            prims = gltf["meshes"][0]["primitives"]
            assert len(prims) >= 1
            total_tris = 0
            for prim in prims:
                pos = read_accessor(gltf, bin_bytes, prim["attributes"]["POSITION"])
                idx = read_accessor(gltf, bin_bytes, prim["indices"])
                assert np.all(np.isfinite(pos))
                assert len(idx) > 0 and len(idx) % 3 == 0
                assert int(idx.max()) < len(pos)
                total_tris += len(idx) // 3
            assert total_tris > 0

            bmin, bmax = get_mesh_bounds(gltf)
            assert np.all(np.isfinite(bmin)) and np.all(np.isfinite(bmax))
            assert np.all(bmax > bmin)
            bounds_map[name] = (bmin, bmax)

            if name in GROUNDED_ASSETS:
                assert bmin[1] == pytest.approx(0.0, abs=1e-4), f"{name} min_y={bmin[1]}"

        # Street & terrace bounds
        st_min, st_max = bounds_map["street_and_terrace"]
        assert st_min[1] == pytest.approx(-0.22, abs=1e-4)
        assert 2.3 <= st_max[1] <= 2.75
        assert st_min[0] <= -21.9 and st_max[0] >= 23.8
        assert st_min[2] <= -53.9 and st_max[2] >= 26.8

        # Skybridge spans Left Factory (+X wall at world x=-5.0) to Right Factory (-X wall at world x=+5.0)
        sb_min, sb_max = bounds_map["skybridge"]
        assert sb_min[1] < -2.0 and sb_max[1] > 3.5
        assert sb_min[0] <= -5.4 and sb_max[0] >= 5.4

        # Center-pivoted steampunk gear
        g_min, g_max = bounds_map["steampunk_gear"]
        assert abs(g_min[0] + g_max[0]) < 0.05
        assert abs(g_min[1] + g_max[1]) < 0.05
        assert 1.15 <= g_max[0] <= 1.35

        # Shell-meshed alpine peaks
        for pk in ("peak_left", "peak_center", "peak_right"):
            assert bounds_map[pk][0][1] == pytest.approx(0.23, abs=1e-4)
        assert bounds_map["peak_left"][1][1] > bounds_map["peak_right"][1][1] > bounds_map["peak_center"][1][1]

        # Hero Explorer Elf stature
        elf_min, elf_max = bounds_map["hero_explorer_elf"]
        assert 1.90 <= (elf_max[1] - elf_min[1]) <= 2.15

        # Front-Right Shop rear L-junction reaches local z <= -5.65m (meets Right Factory in world space)
        assert bounds_map["front_right_shop"][0][2] <= -5.65


# ---------------------------------------------------------------------------
# 7. HD-2D World Spatial Graph Validator Check
# ---------------------------------------------------------------------------


class TestWorldGraphValidator:
    def test_check_world_mjs_passes(self) -> None:
        proc = subprocess.run(
            [
                "node",
                str(REPO_ROOT / "tools" / "hd2d-world-builder" / "scripts" / "check-world.mjs"),
                str(REPO_ROOT / "godot" / "scene_graph" / "hd2d_world.json"),
                str(REPO_ROOT / "godot" / "scene_graph" / "hd2d_routes.json"),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0, proc.stderr
        assert "spots: 7" in proc.stdout
        assert "routes: 5" in proc.stdout
        assert "passedSegments: 13" in proc.stdout
        assert "blockedAsExpected: 1" in proc.stdout
        assert "samples: 2030" in proc.stdout
