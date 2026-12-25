#!/usr/bin/env python3
"""
Santa Claws — Master Hierarchical Semantic Scene Graph & Annotated Concept Art Mapper.

Generates:
  1. godot/scene_graph/north_pole_street_vista.json
     Complete hierarchical semantic graph of EVERY zone, building, architectural sub-part,
     terrain block, railway, prop, character, cart, tree, Alpine mountain, sky feature,
     and light source depicted in the target concept art (image.png).
  2. concept_art_semantic_map.png (in snapshots/ and artifacts dir)
     Original concept art overlaid with crisp color-coded semantic pin codes matching
     the 3D Godot Greybox Cardboard Model 1-to-1!
"""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF_IMG = "/home/antigravity/upload/696d8d2c-de93-43f2-9b9a-1891387f4cd3/image.png"
OUT_JSON = os.path.join(REPO_ROOT, "godot", "scene_graph", "north_pole_street_vista.json")
OUT_ANNOTATED = os.path.join(REPO_ROOT, "snapshots", "concept_art_semantic_map.png")


def node(
    code: str,
    sid: str,
    name: str,
    category: str,
    dynamic: str,
    pin: Optional[Tuple[float, float]],
    bbox: Optional[Tuple[float, float, float, float]],
    pos: Tuple[float, float, float],
    size: Tuple[float, float, float],
    rot_deg: Tuple[float, float, float],
    cardboard_shape: str,
    grey_tone: float,
    appearance: Dict[str, Any],
    children: Optional[List[Dict[str, Any]]] = None,
    label_in_overview: bool = True,
    shape_params: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    return {
        "code": code,
        "id": sid,
        "name": name,
        "category": category,
        "dynamic": dynamic,
        "image_pin": list(pin) if pin else None,
        "image_bbox": list(bbox) if bbox else None,
        "label_in_overview": label_in_overview,
        "transform": {
            "pos": list(pos),
            "size": list(size),
            "rot_deg": list(rot_deg),
        },
        "cardboard": {
            "shape": cardboard_shape,
            "grey_tone": grey_tone,
            "params": shape_params or {},
        },
        "appearance": appearance,
        "children": children or [],
    }


def build_semantic_scene_graph() -> Dict[str, Any]:
    """Full forensic hierarchical semantic graph mapped from all 4 quadrants of image.png."""

    zones = [
        # =====================================================================
        # ZONE Z1: FOREGROUND TERRACE & HERO EXPLORER ELF
        # =====================================================================
        node(
            "Z1", "zone.foreground_terrace", "Foreground Left Snow Terrace & Hero Vantage",
            "zone", "static", (0.20, 0.88), (0.00, 0.68, 0.54, 1.00),
            (-4.5, 0.0, 20.0), (13.0, 2.4, 11.0), (0, 0, 0),
            "group", 0.78,
            {
                "shape": "Multi-tier stepped foreground cliff and snow landing overlooking the street canyon",
                "palette_hex": ["#EDF4FC", "#C6DAF0", "#5C3D24", "#4E5763"],
                "material_texture": "Crisp matte snow blanket draped over speckled brown voxel earth & basalt",
                "lighting_shadows": "Cool moonlit top plane; warm golden pool cast from Hero Elf's handheld lantern",
                "voxel_size_m": 0.05,
            },
            label_in_overview=False,
            children=[
                node(
                    "T1", "terrain.fg_stone_block", "Upper-Left Snowy Basalt Corner Block",
                    "terrain", "static", (0.04, 0.74), (0.00, 0.68, 0.08, 0.82),
                    (-9.4, 1.35, 19.6), (3.4, 2.7, 3.2), (0, 0, 0),
                    "box", 0.56,
                    {
                        "shape": "Stepped rectilinear basalt-stone corner block with flat white snow cap",
                        "dimensions_m": "3.4W x 2.7H x 3.2D",
                        "palette_hex": ["#4E5763", "#39414C", "#EDF4FC"],
                        "material_texture": "Dark gray ashlar/basalt micro-voxels topped by 3-voxel snow crust",
                        "lighting_shadows": "Cool moonlight on top face; dark shadowed vertical cliff face",
                        "voxel_size_m": 0.06,
                    },
                ),
                node(
                    "T2", "terrain.fg_dirt_ledge", "Bottom-Left Stepped Dirt-and-Snow Ledge",
                    "terrain", "static", (0.09, 0.88), (0.00, 0.77, 0.17, 1.00),
                    (-8.2, 0.90, 22.8), (5.2, 1.8, 5.4), (0, 0, 0),
                    "box", 0.60,
                    {
                        "shape": "Chunky foreground earth ledge with jagged overhanging snow drip rim",
                        "dimensions_m": "5.2W x 1.8H x 5.4D",
                        "palette_hex": ["#5C3D24", "#472E1A", "#734E30", "#EDF4FC"],
                        "material_texture": "Rich 4-tone speckled brown earth voxels with irregular white snow cap",
                        "lighting_shadows": "Crisp cool shadow on right earth wall; soft snow rim highlights",
                        "voxel_size_m": 0.05,
                    },
                ),
                node(
                    "T3", "terrain.hero_snow_terrace", "Hero Snow Terrace & 3 Descending Snow Steps",
                    "terrain", "static", (0.45, 0.92), (0.14, 0.80, 0.54, 1.00),
                    (-4.2, 0.44, 20.4), (9.8, 0.88, 10.6), (0, 0, 0),
                    "terrace_steps", 0.84,
                    {
                        "shape": "Broad flat snowy landing stepping down via 3 crisp snow risers onto cobblestones",
                        "dimensions_m": "9.8W x 0.88H x 10.6D (+3 risers descending +X)",
                        "palette_hex": ["#EDF4FC", "#D4E5F7", "#B8CFE6"],
                        "material_texture": "Smooth matte snow micro-voxels with clean crisp step edges",
                        "lighting_shadows": "Bright moonlit white with vivid golden radial glow beside Hero Elf's lantern",
                        "voxel_size_m": 0.08,
                    },
                    shape_params={"steps": 3, "step_w": 1.15},
                ),
                node(
                    "E1", "hero.explorer_elf", "Hero Explorer Elf (3rd-Person Protagonist)",
                    "character", "dynamic: player WASD movement + idle breathing + lantern sway",
                    (0.35, 0.75), (0.28, 0.56, 0.43, 0.98),
                    (-3.12, 0.88, 18.9), (1.35, 2.45, 1.05), (0, -14, 0),
                    "elf_hero", 0.72,
                    {
                        "shape": "Chunky high-resolution 3rd-person micro-voxel Elf seen from rear-3/4 angle",
                        "dimensions_m": "1.35W x 2.45H x 1.05D (2.5cm micro-voxels)",
                        "palette_hex": ["#BA242B", "#1F5E38", "#ECE5D8", "#6D4525", "#FFDF85"],
                        "material_texture": "Matte wool knit hat & coat, stitched leather backpack, metallic brass lantern",
                        "lighting_shadows": "Warm rim light on right coat edge & backpack from lantern; long left shadow",
                        "voxel_size_m": 0.025,
                    },
                    children=[
                        node(
                            "E1a", "hero.explorer_elf.hat", "Striped Knit Elf Cap w/ Left Pom-Pom",
                            "character", "dynamic: gentle idle bob", (0.34, 0.60), (0.29, 0.56, 0.39, 0.66),
                            (-3.12, 2.75, 18.9), (0.85, 0.62, 0.82), (0, -14, 0),
                            "none", 0.74,
                            {
                                "shape": "Cuffed knit toque: white brim, forest-green band, burgundy dome, left pom-pom",
                                "palette_hex": ["#ECE5D8", "#1F5E38", "#BA242B"],
                                "material_texture": "Chunky knit micro-voxel wool",
                                "lighting_shadows": "Cool moonlit top; soft AO under folded pom-pom",
                            },
                            label_in_overview=False,
                        ),
                        node(
                            "E1b", "hero.explorer_elf.backpack", "Stitched Leather Explorer Backpack w/ Top Bedroll",
                            "prop", "dynamic: follows Hero Elf torso", (0.33, 0.79), (0.28, 0.71, 0.37, 0.86),
                            (-3.12, 1.85, 19.35), (0.86, 0.92, 0.42), (0, -14, 0),
                            "none", 0.62,
                            {
                                "shape": "Boxy explorer rucksack w/ top rolled tan bedroll, 2 straps/buckles, 2 lower pockets, side pouches",
                                "palette_hex": ["#6D4525", "#472B16", "#8C5D34", "#D6A448", "#D9C39E"],
                                "material_texture": "Matte weathered leather + metallic brass buckles",
                                "lighting_shadows": "Deep micro-voxel crevice AO between pockets and straps",
                            },
                            label_in_overview=False,
                        ),
                        node(
                            "E1c", "hero.explorer_elf.lantern", "Handheld Glowing Brass Explorer Lantern",
                            "light", "dynamic: swings gently + real warm OmniLight3D", (0.41, 0.87), (0.39, 0.81, 0.43, 0.93),
                            (-2.45, 1.35, 18.75), (0.36, 0.55, 0.36), (0, -14, 0),
                            "none", 0.92,
                            {
                                "shape": "Wireframe-caged brass lantern with handle ring, stepped cap & glowing glass core",
                                "palette_hex": ["#FFDF85", "#D6A448", "#3B4048"],
                                "material_texture": "HDR emissive warm glass inside metallic brass/iron cage",
                                "lighting_shadows": "Primary foreground warm OmniLight3D casting golden pool onto snow steps",
                            },
                            label_in_overview=True,
                        ),
                    ],
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z2: WEST BASALT MINE CLIFF, PORTAL, RAILWAY & SNOWY PINE RIDGE
        # =====================================================================
        node(
            "Z2", "zone.west_mine_and_pines", "West Basalt Mine Cliff, Tunnel & Snowy Pine Ridge",
            "zone", "static", (0.12, 0.52), (0.00, 0.18, 0.24, 0.75),
            (-14.0, 0.0, 8.0), (14.0, 12.0, 16.0), (0, 0, 0),
            "group", 0.60,
            {
                "shape": "Stepped craggy basalt rock escarpment supporting snow terraces & conifer forest",
                "palette_hex": ["#4E5763", "#39414C", "#EDF4FC", "#193B2A"],
                "material_texture": "Rough dark volcanic basalt blocks, smooth snow ridge, dark pine foliage",
                "lighting_shadows": "Cool moonlit snowy terrace above; warm amber glow inside mine tunnel mouth",
                "voxel_size_m": 0.075,
            },
            label_in_overview=False,
            children=[
                node(
                    "T4", "terrain.mine_cliff", "Craggy Basalt Mine Cliff & Snowy Upper Terrace",
                    "terrain", "static", (0.06, 0.53), (0.00, 0.41, 0.24, 0.69),
                    (-14.2, 1.9, 7.6), (11.2, 3.8, 10.6), (0, 0, 0),
                    "cliff_terrace", 0.54,
                    {
                        "shape": "Craggy vertical dark basalt cliff face capped by smooth terraced snow slope",
                        "dimensions_m": "11.2W x 3.8H x 10.6D",
                        "palette_hex": ["#4E5763", "#39414C", "#EDF4FC"],
                        "material_texture": "Stepped basalt rock micro-voxels with clean snow blanket on top plateau",
                        "lighting_shadows": "Warm spill from mine lanterns & furnace on lower rock; cool blue shadows",
                        "voxel_size_m": 0.08,
                    },
                ),
                node(
                    "A1", "mine.timber_portal", "Timber A-Frame Mine Portal w/ Corner Braces & 2 Wall Lanterns",
                    "architecture", "static (lantern glow flickers softly)", (0.13, 0.58), (0.07, 0.55, 0.19, 0.74),
                    (-11.6, 1.5, 11.7), (3.8, 3.0, 1.1), (0, 0, 0),
                    "mine_portal", 0.48,
                    {
                        "shape": "Heavy timber post-and-lintel frame w/ 45-deg diagonal braces, arched dark tunnel, 2 iron-bracket lanterns",
                        "dimensions_m": "3.8W x 3.0H x 1.1D",
                        "palette_hex": ["#3F2715", "#5B361B", "#EDF4FC", "#FFDF85", "#120D0A"],
                        "material_texture": "Weathered rough timber beams, snow-dusted lintel, dark cave interior, glowing lanterns",
                        "lighting_shadows": "Twin warm wall lanterns illuminate inner timber ribs & ore cart",
                        "voxel_size_m": 0.06,
                    },
                ),
                node(
                    "P1", "mine.ore_cart", "Loaded Wooden Ore Minecart on Tunnel Rails",
                    "prop", "dynamic-capable: can roll along T5 minecart track", (0.13, 0.69), (0.10, 0.66, 0.16, 0.74),
                    (-11.6, 0.65, 11.8), (1.35, 1.15, 1.55), (0, 12, 0),
                    "minecart", 0.66,
                    {
                        "shape": "Flared trapezoidal wooden hopper box on 4 iron wheels heaped with wooden ore blocks",
                        "dimensions_m": "1.35W x 1.15H x 1.55D",
                        "palette_hex": ["#8C5D34", "#623E1E", "#3B4048", "#C87342"],
                        "material_texture": "Planked crate wood, iron wheel rims, bronze/amber ore pile",
                        "lighting_shadows": "Top-lit by left/right mine portal lanterns; crisp cast shadow under chassis",
                        "voxel_size_m": 0.045,
                    },
                ),
                node(
                    "P2", "mine.oak_barrels", "Twin Strapped Oak Barrels (One Snow-Capped)",
                    "prop", "static", (0.20, 0.67), (0.18, 0.64, 0.22, 0.71),
                    (-9.5, 0.45, 11.7), (1.4, 0.90, 0.9), (0, 0, 0),
                    "barrel_pair", 0.58,
                    {
                        "shape": "Two bulging wooden stave barrels with iron hoops; rear barrel snow-capped",
                        "dimensions_m": "0.68D x 0.88H each",
                        "palette_hex": ["#5B361B", "#3B4048", "#EDF4FC"],
                        "material_texture": "Matte dark oak staves + metallic iron hoops",
                        "lighting_shadows": "Warm side rim light from smelting furnace",
                        "voxel_size_m": 0.05,
                    },
                ),
                node(
                    "T5", "terrain.minecart_railway", "Curving Steel-and-Timber Minecart Railway",
                    "terrain", "static", (0.50, 0.76), (0.09, 0.58, 0.58, 0.80),
                    (0.0, 0.10, 0.0), (14.0, 0.16, 58.0), (0, 0, 0),
                    "rail_curve", 0.44,
                    {
                        "shape": "Narrow-gauge twin steel rails over wooden ties sweeping 90-deg out of mine tunnel down street canyon",
                        "dimensions_m": "0.86m gauge, ~58m total run",
                        "palette_hex": ["#6D7784", "#3F2715", "#EDF4FC"],
                        "material_texture": "Metallic brushed steel rails over dark timber sleepers partially snow-dusted",
                        "lighting_shadows": "Specular moonlight glint along curved steel rails",
                        "voxel_size_m": 0.055,
                    },
                ),
                node(
                    "N1", "nature.pine_fg_left", "Snowy Spruce Tree #1 (Far-Left Foreground)",
                    "nature", "static", (0.04, 0.34), (0.00, 0.18, 0.09, 0.44),
                    (-17.4, 3.3, 8.8), (4.4, 7.2, 4.4), (0, 14, 0),
                    "pine_tiers", 0.64,
                    {
                        "shape": "7-tier lacy conical evergreen spruce with thick overhanging snow shelves on each bough",
                        "dimensions_m": "4.4W x 7.2H x 4.4D",
                        "palette_hex": ["#193B2A", "#25533A", "#EDF4FC", "#3F2715"],
                        "material_texture": "Dark spruce needle micro-voxels topped by white snow mantles, dark trunk",
                        "lighting_shadows": "Strong moonlight contrast on snow shelves; deep green shadows underneath boughs",
                        "voxel_size_m": 0.06,
                    },
                ),
                node(
                    "N2", "nature.pine_mid_left", "Snowy Spruce Trees #2–#5 (Left Hillside Cluster)",
                    "nature", "static", (0.14, 0.37), (0.07, 0.27, 0.23, 0.48),
                    (-14.6, 3.6, 3.2), (7.0, 6.4, 9.0), (0, 0, 0),
                    "pine_cluster", 0.66,
                    {
                        "shape": "4 staggered lacy snowy conifer trees receding up the left snowy ridge behind the cliff",
                        "dimensions_m": "Heights 4.8m to 6.8m",
                        "palette_hex": ["#193B2A", "#25533A", "#EDF4FC", "#B8CFE6"],
                        "material_texture": "Layered pine micro-voxels with aerial frost haze on background trees",
                        "lighting_shadows": "Soft moonlight + atmospheric depth softening on rear trees",
                        "voxel_size_m": 0.06,
                    },
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z3: LEFT HERO STEAMPUNK BOILER & GEAR FACTORY HALL (B1)
        # =====================================================================
        node(
            "B1", "bldg.left_factory", "Left Steampunk Boiler & Gear Factory Hall",
            "building", "static (gears spin, furnace flickers, chimney & pipe emit smoke)",
            (0.32, 0.35), (0.22, 0.11, 0.44, 0.72),
            (-8.4, 0.0, -1.6), (6.8, 13.0, 9.0), (0, 0, 0),
            "group", 0.68,
            {
                "shape": "Two-story steampunk log-and-stone factory hall w/ gable facing street (+X), exterior furnace & gears",
                "dimensions_m": "6.8W x 13.0H x 9.0D",
                "palette_hex": ["#7A4F2B", "#4E3019", "#7D848C", "#3A434E", "#EDF4FC", "#C87342", "#D6A448"],
                "material_texture": "Ashlar stone ground floor, rounded horizontal cedar logs + Lincoln-log corners, vertical gable siding, slate roof",
                "lighting_shadows": "Warm upward orange glow from smelting furnace; golden window light; cool moonlit snow roof",
                "voxel_size_m": 0.075,
            },
            children=[
                node(
                    "A5", "bldg.left_factory.stone_base", "Ashlar Stone Foundation",
                    "architecture", "static", (0.37, 0.59), (0.24, 0.51, 0.44, 0.70),
                    (-8.4, 1.7, -1.6), (6.8, 3.4, 9.0), (0, 0, 0),
                    "box", 0.58,
                    {
                        "shape": "Solid rectilinear ground-floor stone masonry wall with projecting corner quoins",
                        "dimensions_m": "6.8W x 3.4H x 9.0D",
                        "palette_hex": ["#7D848C", "#646B74", "#3F444C"],
                        "material_texture": "Individual protruding ashlar stone blocks with recessed dark mortar lines",
                        "lighting_shadows": "Strong furnace glow on +Z face; warm door-lantern light on +X street wall",
                    },
                    label_in_overview=False,
                ),
                node(
                    "A6", "bldg.left_factory.log_story", "Cedar Log Upper Story & Vertical Gable Pediment",
                    "architecture", "static", (0.31, 0.36), (0.24, 0.25, 0.44, 0.52),
                    (-8.4, 6.6, -1.6), (6.6, 6.4, 8.8), (0, 0, 0),
                    "box", 0.66,
                    {
                        "shape": "Stacked horizontal rounded cedar logs w/ protruding notched Lincoln-log corners",
                        "dimensions_m": "6.6W x 6.4H x 8.8D",
                        "palette_hex": ["#7A4F2B", "#926138", "#331E10", "#B88554"],
                        "material_texture": "Rounded log relief with dark horizontal chinking grooves & pale log end-grain",
                        "lighting_shadows": "Deep crevice AO between every log course; warm spill from upper windows",
                    },
                    label_in_overview=False,
                ),
                node(
                    "A7", "bldg.left_factory.roof", "Patchy-Snow Weathered Slate Gable Roof & Icicles [ORANGE #1]",
                    "architecture", "static", (0.35, 0.21), (0.22, 0.16, 0.44, 0.29),
                    (-8.4, 11.4, -1.6), (7.6, 3.2, 9.8), (0, 0, 0),
                    "gable_prism", 0.78,
                    {
                        "shape": "Pitched gable roof (ridge along X) with overhanging eaves, vertical gable siding, icicles",
                        "dimensions_m": "7.6W x 3.2H x 9.8D",
                        "palette_hex": ["#3A434E", "#2D353F", "#EDF4FC", "#D2ECFF"],
                        "material_texture": "Stepped dark weathered slate shingles clearly exposed mid-slope; snow banked on ridge, verges & eaves",
                        "lighting_shadows": "Bright moonlit white snow edges contrasting against dark charcoal-slate middle slope",
                        "callout": "ORANGE CIRCLE #1: Partially melted / windblown snow exposing weathered dark slate",
                    },
                    shape_params={"ridge_axis": "x"},
                ),
                node(
                    "A8", "bldg.left_factory.chimney", "Tall Brick Chimney w/ Stone Crown & Smoke Plume",
                    "architecture", "dynamic: billowing smoke plume rises from flue", (0.29, 0.15), (0.27, 0.11, 0.31, 0.24),
                    (-9.8, 12.9, 0.6), (1.35, 3.6, 1.35), (0, 0, 0),
                    "box", 0.54,
                    {
                        "shape": "Square red-brick stack rising through roof slope with stepped gray stone cap",
                        "dimensions_m": "1.35W x 3.6H x 1.35D",
                        "palette_hex": ["#8E4234", "#733227", "#646B74", "#EDF4FC"],
                        "material_texture": "Micro-voxel red brick courses + dark stone cap + translucent rising smoke clouds",
                        "lighting_shadows": "Backlit silhouette against moonlit sky",
                    },
                ),
                node(
                    "A9", "bldg.left_factory.windows", "2 Recessed Glowing Upper Front Windows + Circular Attic Window",
                    "architecture", "static (HDR warm emission)", (0.31, 0.32), (0.27, 0.29, 0.36, 0.36),
                    (-8.4, 8.2, 2.85), (4.2, 1.5, 0.3), (0, 0, 0),
                    "window_pair", 0.90,
                    {
                        "shape": "Two 4-pane recessed timber-framed front windows (+Z) w/ snowy sills + round attic window (+X)",
                        "dimensions_m": "1.18W x 1.42H each; round attic R=0.62m",
                        "palette_hex": ["#FFE28A", "#FFA43B", "#3F2715", "#EDF4FC"],
                        "material_texture": "HDR warm golden glass recessed inside dark timber frames & mullions",
                        "lighting_shadows": "Emits warm golden bloom & bounces soft amber glow onto adjacent logs",
                    },
                ),
                node(
                    "A10", "bldg.left_factory.furnace", "Exterior Cast-Iron & Stone Roaring Smelting Furnace",
                    "architecture", "dynamic: roaring orange-gold flames + flickering OmniLight3D",
                    (0.26, 0.65), (0.22, 0.58, 0.30, 0.72),
                    (-8.25, 1.5, 4.05), (2.4, 3.0, 2.4), (0, 0, 0),
                    "box", 0.46,
                    {
                        "shape": "Industrial riveted cast-iron boiler stove on stone plinth w/ arched firebox & vertical glowing ash grate",
                        "dimensions_m": "2.4W x 3.0H x 2.4D",
                        "palette_hex": ["#3B4048", "#646B74", "#FF5A12", "#FFE99A"],
                        "material_texture": "Riveted dark iron plates, snow-dusted top shoulder, blazing molten firebox",
                        "lighting_shadows": "Strongest warm orange-amber light source on left side of plaza",
                    },
                ),
                node(
                    "A11", "bldg.left_factory.copper_pipes", "Riveted Copper Boiler Pipes, Elbow, Flanges & Pressure Gauge",
                    "architecture", "dynamic: billowing white steam vents from elbow joint",
                    (0.28, 0.47), (0.25, 0.40, 0.33, 0.64),
                    (-7.8, 4.4, 3.85), (2.2, 4.2, 1.6), (0, 0, 0),
                    "copper_pipes", 0.62,
                    {
                        "shape": "Main vertical flanged copper stack curving 90-deg into wall + brass gauge + secondary pipe into front gear hub",
                        "dimensions_m": "Main pipe R=0.40m H=3.6m; secondary R=0.25m",
                        "palette_hex": ["#C87342", "#9B512A", "#D6A448"],
                        "material_texture": "Metallic riveted burnished copper with brass flange rings",
                        "lighting_shadows": "Catches warm upward orange reflection from smelting furnace",
                    },
                ),
                node(
                    "A12", "bldg.left_factory.gears", "3 Spinning Toothed Brass Cogwheels (1 Front + 2 Street-Side)",
                    "architecture", "dynamic: continuous counter-rotating brass gears",
                    (0.35, 0.45), (0.31, 0.41, 0.43, 0.52),
                    (-6.35, 5.8, 2.98), (2.4, 2.4, 0.35), (0, 0, 0),
                    "gear_set_left", 0.68,
                    {
                        "shape": "Finely toothed spoked brass gears: 1 large on +Z facade, 2 meshed gears on +X street facade",
                        "dimensions_m": "Front R=1.22m; Street R=1.25m & R=0.88m",
                        "palette_hex": ["#D6A448", "#9B512A", "#3B4048"],
                        "material_texture": "Metallic brass rims/teeth/spokes with dark iron central hubs",
                        "lighting_shadows": "Warm specular highlights on lower teeth; crisp wall shadow behind spokes",
                    },
                ),
                node(
                    "A13", "bldg.left_factory.entryway", "Left Street Entryway (4 Stone Steps, Door, Lantern & Garland)",
                    "architecture", "static", (0.41, 0.60), (0.38, 0.53, 0.44, 0.69),
                    (-4.7, 1.5, 0.3), (1.0, 3.2, 3.6), (0, 0, 0),
                    "entry_stairs", 0.60,
                    {
                        "shape": "Recessed wooden street door atop 4 stone steps, wall lantern on left, glowing window right, double-loop garland above",
                        "dimensions_m": "3.6m street frontage x 3.2H",
                        "palette_hex": ["#5B361B", "#7D848C", "#1F5C35", "#C82028", "#FFE57F"],
                        "material_texture": "Paneled timber door, ashlar stairs, lush holly garland w/ red bow & fairy bulbs",
                        "lighting_shadows": "Warm local glow from entry lantern",
                    },
                    shape_params={"dir": "+x"},
                ),
                node(
                    "E2", "char.furnace_elf", "Furnace Tender Elf (Beside Smelting Furnace)",
                    "character", "dynamic: tending smelting fire", (0.23, 0.70), (0.21, 0.66, 0.25, 0.75),
                    (-6.8, 0.08, 8.0), (0.62, 1.25, 0.55), (0, 140, 0),
                    "elf_worker", 0.70,
                    {
                        "shape": "Small micro-voxel worker Elf in red knit cap and green coat standing facing the furnace",
                        "dimensions_m": "0.62W x 1.25H x 0.55D",
                        "palette_hex": ["#BA242B", "#1F5E38", "#ECE5D8", "#472B16"],
                        "material_texture": "Matte wool knit & leather boots",
                        "lighting_shadows": "Strongly warm-lit on front by roaring furnace firebox",
                    },
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z4: OVERHEAD GIFT CONVEYOR SKYBRIDGE (B2)
        # =====================================================================
        node(
            "B2", "bldg.skybridge", "Elevated Overhead Gift Conveyor Skybridge",
            "building", "static structure with dynamic moving wrapped gifts",
            (0.54, 0.32), (0.40, 0.25, 0.68, 0.43),
            (0.0, 7.4, -1.6), (10.6, 3.6, 2.8), (0, 0, 0),
            "skybridge_assembly", 0.64,
            {
                "shape": "5-bay open-timber covered conveyor bridge spanning between Left & Right Factories above the street",
                "dimensions_m": "10.6W x 3.6H x 2.8D (clear height 7.4m above cobblestones)",
                "palette_hex": ["#3F2715", "#7A4F2B", "#3A434E", "#EDF4FC", "#C82028", "#2669CC", "#F0C43C"],
                "material_texture": "Dark timber posts & 45-deg knee braces, curved end corbel brackets, pierced parapet fretwork, snowy slate roof",
                "lighting_shadows": "Warm gallery light illuminates colorful wrapped presents; underside casts dramatic arch shadow",
                "voxel_size_m": 0.07,
            },
            children=[
                node(
                    "A15", "bldg.skybridge.corbel_arch", "Curved Open Timber Corbel Arch Brackets & Fretwork Fascia",
                    "architecture", "static", (0.44, 0.40), (0.40, 0.36, 0.68, 0.43),
                    (0.0, 6.6, -1.6), (10.4, 1.8, 2.6), (0, 0, 0),
                    "none", 0.50,
                    {
                        "shape": "Open curved wooden corbel brackets at both bridge ends + pierced decorative parapet fascia",
                        "palette_hex": ["#3F2715", "#4E3019"],
                        "material_texture": "Carved dark timber beams",
                        "lighting_shadows": "Dark crisp silhouette framing the receding snowy canyon cottages",
                    },
                    label_in_overview=False,
                ),
                node(
                    "A16", "bldg.skybridge.roof", "Pitched Patchy-Snow Skybridge Gallery Roof",
                    "architecture", "static", (0.54, 0.27), (0.40, 0.25, 0.68, 0.30),
                    (0.0, 10.2, -1.6), (10.8, 1.0, 3.2), (0, 0, 0),
                    "none", 0.78,
                    {
                        "shape": "Shallow-pitched slate shingle gallery roof w/ windblown patchy snow & fine icicles",
                        "palette_hex": ["#3A434E", "#EDF4FC", "#D2ECFF"],
                        "material_texture": "Stepped dark shingles partially snow-covered",
                        "lighting_shadows": "Cool moonlit ridge catching Aurora reflections",
                    },
                    label_in_overview=False,
                ),
                node(
                    "P4", "bldg.skybridge.conveyor_gifts", "6 Animated Colorful Wrapped Presents on Conveyor",
                    "prop", "dynamic: glides continuously left-to-right across skybridge",
                    (0.57, 0.34), (0.42, 0.32, 0.66, 0.37),
                    (0.0, 7.85, -1.55), (9.2, 0.85, 0.85), (0, 0, 0),
                    "none", 0.84,
                    {
                        "shape": "6 bright cube & tall rectangular ribbon-wrapped Christmas presents w/ bows",
                        "palette_hex": ["#BA242B", "#2669CC", "#F0C43C", "#8E34B8", "#1F5E38"],
                        "material_texture": "Crisp festive wrapping paper & metallic gold/red ribbons",
                        "lighting_shadows": "Warm overhead gallery light makes gifts glow vividly against twilight sky",
                    },
                    label_in_overview=True,
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z5: RIGHT GRAND FACTORY HALL (B3)
        # =====================================================================
        node(
            "B3", "bldg.right_factory", "Right Grand Factory Hall",
            "building", "static (twin gears spin, chimney & smokestacks emit smoke)",
            (0.71, 0.30), (0.64, 0.08, 0.86, 0.69),
            (8.4, 0.0, -1.6), (6.8, 13.6, 9.0), (0, 0, 0),
            "group", 0.68,
            {
                "shape": "Tall two-story log-and-stone factory hall mirroring Left Factory on east side of canyon",
                "dimensions_m": "6.8W x 13.6H x 9.0D",
                "palette_hex": ["#7A4F2B", "#7D848C", "#3A434E", "#EDF4FC", "#8E4234", "#D6A448", "#C87342"],
                "material_texture": "Ashlar stone ground story, horizontal cedar logs, vertical gable siding, patchy slate roof",
                "lighting_shadows": "Warm street entry lanterns + warm bounce from Front-Right Workshop windows",
                "voxel_size_m": 0.075,
            },
            children=[
                node(
                    "A19", "bldg.right_factory.body", "Stone Ground Story & Cedar Log Upper Hall",
                    "architecture", "static", (0.71, 0.33), (0.65, 0.22, 0.84, 0.68),
                    (8.4, 5.1, -1.6), (6.8, 10.2, 9.0), (0, 0, 0),
                    "box", 0.64,
                    {
                        "shape": "Ashlar stone base (3.4m) + horizontal cedar log hall (6.8m) w/ notched corners & round attic window",
                        "dimensions_m": "6.8W x 10.2H x 9.0D",
                        "palette_hex": ["#7D848C", "#7A4F2B", "#4E3019", "#FFE28A"],
                        "material_texture": "Bulging stone masonry below, rounded cedar logs above",
                        "lighting_shadows": "Warm glow from flanking entry lanterns & round attic window",
                    },
                    label_in_overview=False,
                ),
                node(
                    "A20", "bldg.right_factory.roof", "Patchy-Snow Slate Gable Roof & Icicles [ORANGE #2]",
                    "architecture", "static", (0.78, 0.19), (0.64, 0.13, 0.86, 0.25),
                    (8.4, 11.85, -1.6), (7.6, 3.35, 9.8), (0, 0, 0),
                    "gable_prism", 0.78,
                    {
                        "shape": "Pitched gable roof (ridge along X) w/ dark weathered slate exposed between chimneys & snow edges",
                        "dimensions_m": "7.6W x 3.35H x 9.8D",
                        "palette_hex": ["#3A434E", "#2D353F", "#EDF4FC", "#D2ECFF"],
                        "material_texture": "Stepped dark slate shingles + thick snow drifts along ridge, verges & eaves + icicles",
                        "lighting_shadows": "Bright moonlit snow border around dark slate patch",
                        "callout": "ORANGE CIRCLE #2: Exposed dark weathered slate shingles between chimneys",
                    },
                    shape_params={"ridge_axis": "x"},
                ),
                node(
                    "A21", "bldg.right_factory.chimneys", "Brick Chimney + Twin Iron Smokestacks w/ Smoke Plumes",
                    "architecture", "dynamic: twin rising smoke plumes", (0.76, 0.12), (0.71, 0.06, 0.84, 0.20),
                    (9.5, 13.4, 0.0), (3.4, 3.6, 1.5), (0, 0, 0),
                    "right_chimneys", 0.50,
                    {
                        "shape": "Large red-brick chimney w/ stone cap (left) + twin tall dark collared iron smokestacks (right)",
                        "dimensions_m": "Brick 1.35x3.6m; Iron stacks 0.45x3.2m & 0.38x2.8m",
                        "palette_hex": ["#8E4234", "#3B4048", "#646B74"],
                        "material_texture": "Red brick masonry + matte dark wrought iron pipes + billowing smoke",
                        "lighting_shadows": "Crisp twilight silhouette against Aurora sky",
                    },
                ),
                node(
                    "A22", "bldg.right_factory.gears", "Twin Meshed Spinning Brass Cogwheels (-X Street Wall)",
                    "architecture", "dynamic: counter-rotating meshed brass gears", (0.67, 0.47), (0.65, 0.42, 0.69, 0.52),
                    (4.92, 5.65, -0.7), (0.35, 2.3, 3.6), (0, 0, 0),
                    "gear_set_right", 0.68,
                    {
                        "shape": "Two intermeshed spoked metallic brass cogwheels mounted on east street facade",
                        "dimensions_m": "R=1.12m (front) & R=0.86m (rear)",
                        "palette_hex": ["#D6A448", "#9B512A", "#3B4048"],
                        "material_texture": "Metallic brass teeth & spokes",
                        "lighting_shadows": "Warm street glow glints off brass rim",
                    },
                ),
                node(
                    "A23", "bldg.right_factory.entryway", "4 Stepped Stone Stairs, Door & 2 Flanking Lanterns [PINK]",
                    "architecture", "static (lanterns flicker softly)", (0.66, 0.63), (0.63, 0.56, 0.69, 0.69),
                    (4.5, 1.4, -0.7), (1.3, 2.8, 2.4), (0, 0, 0),
                    "entry_stairs", 0.58,
                    {
                        "shape": "4 wide snow-dusted stone stairs leading to paneled timber door flanked by 2 glowing wall lanterns + garland",
                        "dimensions_m": "1.3D x 2.8H x 2.4W",
                        "palette_hex": ["#7D848C", "#5B361B", "#FFDF85", "#1F5C35", "#C82028"],
                        "material_texture": "Ashlar stone stairs, warm paneled wood door, iron-caged lanterns",
                        "lighting_shadows": "Twin warm wall lanterns cast bright golden pools onto stone steps",
                        "callout": "PINK CIRCLE: Stepped stone stairs & flanking lanterns",
                    },
                    shape_params={"dir": "-x"},
                ),
                node(
                    "A24", "bldg.right_factory.copper_manifold", "Copper Boiler Pressure Tank, Curved Pipes & Valve [PINK]",
                    "architecture", "static", (0.72, 0.65), (0.69, 0.58, 0.76, 0.72),
                    (4.45, 1.65, 2.0), (1.2, 3.2, 1.9), (0, 0, 0),
                    "copper_manifold", 0.62,
                    {
                        "shape": "Vertical riveted copper pressure tank w/ brass girth bands, curved pipe manifold & round valve wheel",
                        "dimensions_m": "1.2W x 3.2H x 1.9D",
                        "palette_hex": ["#C87342", "#9B512A", "#D6A448", "#B82626"],
                        "material_texture": "Burnished metallic copper, brass collars, red handwheel",
                        "lighting_shadows": "Warm reflections from adjacent lanterns & Front-Right lower window",
                        "callout": "PINK CIRCLE: Intricate copper steam pressure manifold at building junction",
                    },
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z6: FRONT-RIGHT GABLED WORKSHOP COTTAGE & PORCH (B4)
        # =====================================================================
        node(
            "B4", "bldg.front_right_workshop", "Front-Right Gabled Log Workshop & Timber Porch",
            "building", "static (fairy lights & porch lantern glow warmly)",
            (0.84, 0.45), (0.69, 0.17, 1.00, 0.87),
            (9.2, 0.0, 8.6), (6.4, 10.3, 10.8), (0, 0, 0),
            "group", 0.70,
            {
                "shape": "Stepped-forward 2-story gabled workshop cottage facing +Z w/ street-side dormer & front covered porch",
                "dimensions_m": "6.4W x 10.3H x 10.8D (including front porch & steps)",
                "palette_hex": ["#7A4F2B", "#7D848C", "#3A434E", "#EDF4FC", "#FFE28A", "#1F5C35", "#C82028"],
                "material_texture": "Ashlar stone ground story, rounded cedar logs w/ notched corners, vertical gable boards, patchy slate roofs",
                "lighting_shadows": "Rich golden glow from 6-pane front window, circular attic window, dormer & covered porch lantern",
                "voxel_size_m": 0.075,
            },
            children=[
                node(
                    "A26", "bldg.front_right.body", "Stone Ground Floor & Cedar Log Upper Floor",
                    "architecture", "static", (0.85, 0.46), (0.70, 0.35, 0.98, 0.82),
                    (9.2, 3.45, 8.6), (6.2, 6.9, 7.2), (0, 0, 0),
                    "box", 0.64,
                    {
                        "shape": "Ashlar stone ground story (3.1m) + rounded cedar log 2nd story (3.8m) w/ notched corners",
                        "dimensions_m": "6.2W x 6.9H x 7.2D",
                        "palette_hex": ["#7D848C", "#7A4F2B", "#4E3019", "#B88554"],
                        "material_texture": "Protruding stone blocks below, horizontal hewn logs above",
                        "lighting_shadows": "Warm window & garland fairy-light wash on both +Z and -X walls",
                    },
                    label_in_overview=False,
                ),
                node(
                    "A27", "bldg.front_right.roof", "Pitched Patchy-Snow Slate Gable Roof w/ Stepped Rafters",
                    "architecture", "static", (0.88, 0.22), (0.69, 0.17, 1.00, 0.41),
                    (9.2, 8.6, 8.6), (7.2, 3.4, 8.0), (0, 0, 0),
                    "gable_prism", 0.78,
                    {
                        "shape": "Steep pitched gable roof (ridge along Z) w/ stepped dark-timber rafter fascia & organic snow blanket",
                        "dimensions_m": "7.2W x 3.4H x 8.0D",
                        "palette_hex": ["#3A434E", "#EDF4FC", "#3F2715", "#D2ECFF"],
                        "material_texture": "Weathered slate shingles + thick snow drifts + delicate eave icicles",
                        "lighting_shadows": "Crisp cool moonlit snow slopes; vertical dark-wood gable pediment below",
                    },
                    shape_params={"ridge_axis": "z"},
                ),
                node(
                    "A28", "bldg.front_right.dormer", "Pitched Snowy Roof Dormer w/ Glowing Window [RED CIRCLE]",
                    "architecture", "static", (0.76, 0.30), (0.73, 0.24, 0.82, 0.35),
                    (7.5, 8.3, 8.2), (2.4, 2.2, 2.1), (0, 0, 0),
                    "dormer", 0.74,
                    {
                        "shape": "Cedar-log gabled dormer jutting out of -X street-facing roof slope w/ glowing 4-pane window & snowy roof",
                        "dimensions_m": "2.4D x 2.2H x 2.1W",
                        "palette_hex": ["#7A4F2B", "#FFE28A", "#EDF4FC", "#3A434E"],
                        "material_texture": "Log cheek walls, glowing golden panes, patchy-snow miniature gable roof",
                        "lighting_shadows": "Warm dormer window glow illuminates adjacent roof snow",
                        "callout": "RED CIRCLE: Pitched snowy roof dormer on street-facing roof slope",
                    },
                ),
                node(
                    "A29", "bldg.front_right.attic_window", "Circular/Octagonal Carved Wooden Attic Window [BLUE CIRCLE]",
                    "architecture", "static (HDR warm emission)", (0.89, 0.30), (0.87, 0.27, 0.91, 0.33),
                    (9.2, 8.35, 12.25), (1.45, 1.45, 0.25), (0, 0, 0),
                    "round_window", 0.90,
                    {
                        "shape": "8-sided/circular recessed wooden-bezel attic window w/ cross mullions in vertical-board gable",
                        "dimensions_m": "Diameter 1.45m",
                        "palette_hex": ["#FFE28A", "#FFA43B", "#3F2715", "#7A4F2B"],
                        "material_texture": "Carved timber circular bezel + blazing golden quatrefoil glass",
                        "lighting_shadows": "Bright golden beacon in upper-right gable triangle",
                        "callout": "BLUE CIRCLE: True circular wooden-bezel glowing attic window",
                    },
                ),
                node(
                    "A30", "bldg.front_right.shuttered_window", "6-Pane Shuttered Glowing Front Window & Side Windows",
                    "architecture", "static (HDR warm emission)", (0.89, 0.45), (0.86, 0.40, 0.93, 0.50),
                    (9.2, 5.05, 12.22), (2.2, 1.65, 0.22), (0, 0, 0),
                    "shuttered_window", 0.90,
                    {
                        "shape": "6-pane (2x3) glowing front window flanked by 2 slatted dark timber shutters + 3 glowing street-side windows",
                        "dimensions_m": "1.36W x 1.52H pane + 0.38m hinged shutters each side",
                        "palette_hex": ["#FFE28A", "#FFA43B", "#3F2715", "#4E3019"],
                        "material_texture": "HDR warm candlelight glass, dark timber mullions & louvered shutters",
                        "lighting_shadows": "Casts warm golden rectangle onto snowy porch awning roof below",
                    },
                ),
                node(
                    "A31", "bldg.front_right.garlands", "Double-Loop Garlands w/ Crimson Bows & Fairy Lights [BLUE]",
                    "architecture", "static (HDR golden & ruby fairy bulbs)", (0.89, 0.38), (0.70, 0.35, 0.98, 0.59),
                    (9.2, 6.75, 12.32), (6.0, 0.65, 0.25), (0, 0, 0),
                    "garland_arcs", 0.86,
                    {
                        "shape": "Double-loop (loops=2) swooping evergreen holly swags meeting at sculpted center crimson ribbon bows",
                        "dimensions_m": "Front gable span 6.0m; street upper/lower spans 6.8m; porch span 5.2m",
                        "palette_hex": ["#1F5C35", "#C82028", "#FFE57F", "#FF3E34"],
                        "material_texture": "Lush evergreen voxel garlands studded w/ HDR warm golden & ruby fairy bulbs",
                        "lighting_shadows": "Tiny HDR fairy blooms trace warm festive accents across dark cedar logs",
                        "callout": "BLUE CIRCLE: Exact double-loop garlands with central crimson bows",
                    },
                ),
                node(
                    "A32", "bldg.front_right.porch", "Covered Timber Porch, Double Door, Lantern & 4 Stone Steps",
                    "architecture", "static (hanging porch lantern glows warmly)", (0.91, 0.70), (0.81, 0.59, 1.00, 0.86),
                    (9.2, 1.8, 13.6), (5.8, 3.2, 3.0), (0, 0, 0),
                    "porch_assembly", 0.60,
                    {
                        "shape": "Raised stone deck + 4 wide stone steps w/ cheek walls + 4 timber posts & railings + double paneled door + wall lantern",
                        "dimensions_m": "5.8W x 3.2H x 3.0D",
                        "palette_hex": ["#7D848C", "#3F2715", "#5B361B", "#FFDF85"],
                        "material_texture": "Ashlar stone porch & steps, heavy dark timber columns/rails, paneled double door",
                        "lighting_shadows": "Cozy golden porch lantern illuminates double door, stone walls & porch gift box",
                    },
                ),
                node(
                    "A33", "bldg.front_right.porch_awning", "Sloped Patchy-Snow Weathered Slate Porch Awning [ORANGE #3]",
                    "architecture", "static", (0.91, 0.55), (0.81, 0.51, 1.00, 0.60),
                    (9.2, 3.45, 13.65), (6.4, 0.85, 2.9), (0, 0, 0),
                    "sloped_awning", 0.76,
                    {
                        "shape": "Sloped shed awning roof w/ dark weathered slate shingles exposed upper-right & snow banked front/left + icicles",
                        "dimensions_m": "6.4W x 0.85H x 2.9D",
                        "palette_hex": ["#3A434E", "#2D353F", "#EDF4FC", "#D2ECFF"],
                        "material_texture": "Stepped dark slate courses + thick white windblown snow drift on front/left edge",
                        "lighting_shadows": "Moonlit snow overhang contrasts against exposed dark charcoal shingles",
                        "callout": "ORANGE CIRCLE #3: Partially melted snow on porch awning exposing slate",
                    },
                ),
                node(
                    "P5", "prop.porch_gift", "Large Red-and-Gold Gift Box on Porch Deck",
                    "prop", "static", (0.95, 0.74), (0.92, 0.70, 0.98, 0.78),
                    (10.8, 0.90, 13.3), (0.85, 0.72, 0.85), (0, 0, 0),
                    "box", 0.82,
                    {
                        "shape": "Oversized red-wrapped present with crossing gold ribbons sitting behind right porch railing",
                        "palette_hex": ["#BA242B", "#F0C43C"],
                        "material_texture": "Matte festive wrap + satin gold ribbon",
                        "lighting_shadows": "Warmly lit directly by porch wall lantern above",
                    },
                    label_in_overview=False,
                ),
                node(
                    "P6", "prop.front_right_crates", "Braced Wooden Crates, Stacked Timber Beams & Gifts",
                    "prop", "static", (0.77, 0.76), (0.70, 0.66, 0.84, 0.83),
                    (5.5, 0.55, 10.6), (1.2, 1.1, 4.4), (0, 0, 0),
                    "crate_row", 0.62,
                    {
                        "shape": "Stacked timber beams beside porch + braced wooden crate w/ red gift + dark chests + wide packing crates w/ green gift",
                        "dimensions_m": "4.4m street-curb cluster",
                        "palette_hex": ["#9B6A3A", "#623E1E", "#BA242B", "#1F5E38", "#F0C43C"],
                        "material_texture": "Diagonally braced wooden shipping crates, rough timber logs, wrapped presents",
                        "lighting_shadows": "Warm amber top-glow from ground-floor street window; snow pools around base",
                    },
                ),
            ],
        ),

        # =====================================================================
        # ZONE Z7: STREET CANYON, SNOW DRIFTS, COTTAGES, ELVES, MOUNTAINS & SKY
        # =====================================================================
        node(
            "Z7", "zone.canyon_and_vista", "Cobblestone Canyon, Receding Village, Elves, Mountains & Arctic Sky",
            "zone", "mixed static terrain/buildings + dynamic carts/elves/sky/snow",
            (0.55, 0.55), (0.00, 0.00, 1.00, 1.00),
            (0.0, 0.0, -15.0), (80.0, 42.0, 90.0), (0, 0, 0),
            "group", 0.72,
            {
                "shape": "Central vanishing-point village canyon framed by towering snow-and-slate Alpine peaks & Aurora sky",
                "palette_hex": ["#6E7682", "#EDF4FC", "#465F7A", "#22F59E", "#8C4AE8"],
                "material_texture": "3D cobblestone avenue, windblown snow curbs, distant log cottages, craggy mountains",
                "lighting_shadows": "Receding warm streetlight glow dissolving into cool Arctic valley mist",
                "voxel_size_m": 0.10,
            },
            label_in_overview=False,
            children=[
                node(
                    "T6", "terrain.cobblestone_avenue", "Individual 3D Cobblestone Avenue & Foreground Plaza",
                    "terrain", "static", (0.58, 0.86), (0.38, 0.56, 0.98, 1.00),
                    (0.7, 0.0, -8.0), (14.5, 0.12, 74.0), (0, 0, 0),
                    "road_plane", 0.56,
                    {
                        "shape": "Winding cobblestone avenue flaring wide in foreground plaza, narrowing into receding village canyon",
                        "dimensions_m": "9.5m canyon width -> 15m foreground plaza",
                        "palette_hex": ["#6E7682", "#565F6B", "#7E848C", "#3A424E"],
                        "material_texture": "Offset rows of rounded blue-gray cobbles with frosty recessed mortar joints",
                        "lighting_shadows": "Catches cool moonlight sheen & warm pools from carts, porch & canyon lamps",
                        "voxel_size_m": 0.09,
                    },
                ),
                node(
                    "T7", "terrain.curb_snow_drifts", "Organic Windblown Road-Edge Snow Drifts [YELLOW CIRCLE]",
                    "terrain", "static", (0.83, 0.84), (0.64, 0.72, 0.90, 0.90),
                    (6.4, 0.10, 13.8), (4.2, 0.22, 6.2), (0, 0, 0),
                    "snow_drifts", 0.86,
                    {
                        "shape": "Irregular windblown snow banks encroaching organically over BOTH road curbs, around crates & porch steps",
                        "dimensions_m": "Organic tongues 1.5m–3.5m deep, 0.15–0.30m high",
                        "palette_hex": ["#EDF4FC", "#C6DAF0"],
                        "material_texture": "Soft stepped micro-voxel snow aprons feathering onto exposed cobblestones",
                        "lighting_shadows": "Bright moonlit white contrasting sharply against dark blue-gray cobbles",
                        "callout": "YELLOW CIRCLE: Partly snow-covered cobblestone road edges & porch-step drift",
                    },
                ),
                node(
                    "B5", "bldg.canyon_left_row", "Receding Left Canyon Cottages (3 Gabled Snowy Cottages)",
                    "building", "static", (0.48, 0.47), (0.43, 0.40, 0.56, 0.61),
                    (-6.2, 0.0, -22.5), (5.6, 8.2, 26.0), (0, 0, 0),
                    "cottage_row_left", 0.64,
                    {
                        "shape": "3 diminishing snowy gabled log-and-stone cottages w/ brick chimneys, porch awnings & fairy eaves",
                        "dimensions_m": "5.4W x 7.8H x 6.2D each (scaled 0.98 -> 0.78)",
                        "palette_hex": ["#7A4F2B", "#7D848C", "#EDF4FC", "#FFE28A"],
                        "material_texture": "Log & stone facades, glowing warm windows, snowy patchy roofs",
                        "lighting_shadows": "Warm window & sidewalk lamp glow softening into cool valley fog",
                    },
                ),
                node(
                    "B6", "bldg.canyon_right_row", "Receding Right Canyon Cottages (3 Gabled Snowy Cottages)",
                    "building", "static", (0.62, 0.48), (0.56, 0.40, 0.66, 0.61),
                    (6.2, 0.0, -23.5), (5.6, 8.2, 26.0), (0, 0, 0),
                    "cottage_row_right", 0.64,
                    {
                        "shape": "3 diminishing snowy gabled cottages mirroring left canyon row w/ warm lit windows & lamps",
                        "dimensions_m": "5.4W x 7.8H x 6.2D each (scaled 0.98 -> 0.80)",
                        "palette_hex": ["#7A4F2B", "#7D848C", "#EDF4FC", "#FFE28A"],
                        "material_texture": "Log & stone facades, glowing warm windows, snowy patchy roofs",
                        "lighting_shadows": "Warm golden window beacons receding toward misty Alpine pass",
                    },
                ),
                node(
                    "E3", "char.fg_cart_team", "Foreground-Right Gift Cart Team (2 Elves + Spoked Cart)",
                    "character", "dynamic: rolls & patrols across foreground plaza",
                    (0.70, 0.82), (0.63, 0.72, 0.77, 0.91),
                    (4.0, 0.08, 15.6), (2.4, 1.35, 1.4), (0, -64, 0),
                    "cart_team", 0.74,
                    {
                        "shape": "Green-hat Elf pulling left + Red-hat Elf pushing right of spoked wooden cart w/ 2 large blue & red gifts",
                        "dimensions_m": "Cart 1.4m + 2 Elves 1.25m tall",
                        "palette_hex": ["#1F5E38", "#BA242B", "#9B6A3A", "#2669CC", "#F0C43C"],
                        "material_texture": "Matte wool elf uniforms, slatted crate cart w/ spoked wheels, bright gift boxes",
                        "lighting_shadows": "Crisp moonlight shadows cast across cobblestones",
                    },
                ),
                node(
                    "E4", "char.mid_left_cart_team", "Mid-Left Gift Cart Team (2 Elves + Loaded Cart)",
                    "character", "dynamic: patrols beside Left Factory & railway bend",
                    (0.47, 0.68), (0.43, 0.63, 0.51, 0.74),
                    (-1.5, 0.08, 6.4), (2.2, 1.3, 1.3), (0, 66, 0),
                    "cart_team", 0.74,
                    {
                        "shape": "Two worker Elves pushing/pulling wooden spoked handcart heaped with colorful Christmas gifts",
                        "dimensions_m": "Cart 1.3m + 2 Elves 1.22m tall",
                        "palette_hex": ["#1F5E38", "#BA242B", "#9B6A3A", "#F0C43C"],
                        "material_texture": "Micro-voxel wool, crate timber & colorful presents",
                        "lighting_shadows": "Soft shadows over snow-dusted cobblestones",
                    },
                ),
                node(
                    "E5", "char.street_worker_elves", "Midground & Canyon Street Elves (6 Elves + 2 Small Carts)",
                    "character", "dynamic: bustling village foot traffic",
                    (0.60, 0.69), (0.50, 0.58, 0.71, 0.76),
                    (2.8, 0.08, 4.0), (5.0, 1.3, 18.0), (0, 0, 0),
                    "elf_crowd", 0.72,
                    {
                        "shape": "Handcart Elf (mid-right), standing center Elf, crate-inspecting red-hat Elf, sleigh-cart Elf & distant canyon Elves",
                        "dimensions_m": "1.20m tall each",
                        "palette_hex": ["#BA242B", "#1F5E38", "#ECE5D8", "#9B6A3A"],
                        "material_texture": "Micro-voxel worker elves & handcarts",
                        "lighting_shadows": "Soft ambient occlusion contact shadows on street",
                    },
                ),
                node(
                    "N6", "nature.alpine_left", "Towering Twin-Summit Left Alpine Mountain Massif",
                    "nature", "static", (0.16, 0.14), (0.00, 0.02, 0.27, 0.38),
                    (-26.5, 0.0, -48.0), (36.0, 38.0, 32.0), (0, 12, 0),
                    "mountain_massif", 0.76,
                    {
                        "shape": "Broad jagged twin-summit snow-and-slate Alpine massif rising steeply behind the pine forest",
                        "dimensions_m": "36W x 38H x 32D",
                        "palette_hex": ["#EDF4FC", "#C6DAF0", "#465F7A", "#2B4058"],
                        "material_texture": "Craggy faceted snow ridges & steep dark blue-slate cliff faces",
                        "lighting_shadows": "Moonlit snowy west faces; deep cool twilight shadow on east faces",
                        "voxel_size_m": 0.22,
                    },
                ),
                node(
                    "N7", "nature.alpine_center", "Center Pyramidal Alpine Peak (Framed Above Skybridge)",
                    "nature", "static", (0.59, 0.20), (0.43, 0.14, 0.65, 0.28),
                    (2.8, 0.0, -58.0), (30.0, 34.0, 28.0), (0, -15, 0),
                    "mountain_massif", 0.78,
                    {
                        "shape": "Iconic snow-capped pyramidal mountain peak centered cleanly between Left & Right Factories above Skybridge",
                        "dimensions_m": "30W x 34H x 28D",
                        "palette_hex": ["#EDF4FC", "#C6DAF0", "#465F7A"],
                        "material_texture": "Faceted snow ridges with frosty aerial haze at base",
                        "lighting_shadows": "Crowned directly by flowing emerald Aurora ribbon",
                        "voxel_size_m": 0.22,
                    },
                ),
                node(
                    "N8", "nature.alpine_right", "Right Alpine Mountain Massif & Far-Right Pines",
                    "nature", "static", (0.93, 0.15), (0.83, 0.06, 1.00, 0.44),
                    (31.0, 0.0, -46.0), (34.0, 36.0, 30.0), (0, -8, 0),
                    "mountain_massif", 0.76,
                    {
                        "shape": "Towering snow-draped right mountain peak + rocky shoulder + distant spruce silhouettes behind Workshop",
                        "dimensions_m": "34W x 36H x 30D",
                        "palette_hex": ["#EDF4FC", "#C6DAF0", "#465F7A", "#193B2A"],
                        "material_texture": "Stepped snow-and-slate Alpine crags + conifer silhouettes",
                        "lighting_shadows": "Cool moonlit snow ridges fading softly into night sky",
                        "voxel_size_m": 0.22,
                    },
                ),
                node(
                    "S1", "sky.full_moon", "Cratered Full Moon & Concentric Lunar Halo",
                    "sky", "static (subtle atmospheric shimmer)", (0.37, 0.09), (0.34, 0.05, 0.39, 0.13),
                    (-14.0, 34.0, -78.0), (4.0, 4.0, 4.0), (0, 0, 0),
                    "sky_marker", 0.94,
                    {
                        "shape": "Crisp glowing full moon disc w/ subtle lunar maria craters right of Left Factory chimney",
                        "palette_hex": ["#FFFFFF", "#DCEBFF", "#9FBCE0"],
                        "material_texture": "Procedural Godot 4 sky shader disc + concentric halo",
                        "lighting_shadows": "Primary directional cool moonlight source (elevation 42-deg, azimuth -28-deg)",
                    },
                ),
                node(
                    "S2", "sky.aurora_borealis", "Flowing Emerald-Cyan-Violet Aurora Borealis Ribbon",
                    "sky", "dynamic: gentle shimmering curtains in sky shader", (0.55, 0.09), (0.42, 0.00, 0.73, 0.24),
                    (5.0, 36.0, -80.0), (32.0, 12.0, 2.0), (0, 0, 0),
                    "sky_marker", 0.88,
                    {
                        "shape": "Graceful S-curved vertical-ray aurora curtain sweeping above Center Peak + faint far-left veil",
                        "palette_hex": ["#33F59E", "#28C8DC", "#904CF2"],
                        "material_texture": "Procedural FBM vertical-curtain shader over starry midnight navy zenith",
                        "lighting_shadows": "Provides subtle cool teal ambient fill to shadows",
                    },
                ),
                node(
                    "S3", "fx.smoke_and_snow", "Billowing Chimney/Boiler Smoke Plumes & Arctic Snowfall",
                    "fx", "dynamic: 4 rising smoke plumes + drifting snowflakes", (0.24, 0.37), (0.18, 0.00, 0.88, 0.45),
                    (-8.6, 15.0, 0.6), (2.2, 4.5, 2.2), (0, 0, 0),
                    "none", 0.86,
                    {
                        "shape": "4 irregular billowing voxel-cloud plumes (Left Chimney, Left Copper Pipe, Right Chimney, Right Stacks) + snowfall",
                        "palette_hex": ["#DCE6F2", "#C0D0E4", "#FFFFFF"],
                        "material_texture": "Soft translucent billowing micro-voxel puffs & drifting snow specks",
                        "lighting_shadows": "Moonlit silver-blue puffs against dark sky",
                    },
                ),
            ],
        ),
    ]

    lights = [
        {"code": "L1", "id": "light.moon_dir", "name": "Primary Cool Silver Moonlight (Directional)", "type": "DirectionalLight3D", "color_hex": "#C2DEFF", "energy": 1.35, "casts_shadow": True, "dynamic": "static", "role": "Global cool blue-white key light casting soft shadows down-right across snow & cobbles"},
        {"code": "L2", "id": "light.aurora_fill", "name": "Aurora Sky Rim Fill (Directional)", "type": "DirectionalLight3D", "color_hex": "#73C7D9", "energy": 0.34, "casts_shadow": False, "dynamic": "static", "role": "Subtle teal-blue shadow fill preventing crushed blacks"},
        {"code": "L3", "id": "light.hero_lantern", "name": "Hero Explorer Elf Handheld Lantern", "type": "OmniLight3D", "pos": [-2.55, 1.35, 18.75], "color_hex": "#FFC757", "energy": 6.2, "range_m": 8.5, "casts_shadow": True, "dynamic": "dynamic (follows Hero Elf)", "role": "Casts signature warm golden glow pool & crisp Elf shadow onto foreground snow steps"},
        {"code": "L4", "id": "light.furnace", "name": "Left Factory Smelting Furnace Fire", "type": "OmniLight3D", "pos": [-8.25, 1.75, 6.25], "color_hex": "#FF7A24", "energy": 10.5, "range_m": 16.5, "casts_shadow": True, "dynamic": "dynamic (fire flicker)", "role": "Strong orange-amber fire glow on snow, copper pipes & Furnace Tender Elf"},
        {"code": "L5", "id": "light.mine_portal", "name": "West Mine Portal Twin Wall Lanterns", "type": "OmniLight3D", "pos": [-11.6, 2.0, 12.1], "color_hex": "#FFAD47", "energy": 6.2, "range_m": 13.5, "casts_shadow": True, "dynamic": "dynamic (subtle flicker)", "role": "Illuminates timber mine portal, ore minecart & barrels"},
        {"code": "L6", "id": "light.front_right_porch", "name": "Front-Right Workshop Porch Lantern & Windows", "type": "OmniLight3D", "pos": [9.4, 2.6, 14.1], "color_hex": "#FFB852", "energy": 7.2, "range_m": 14.5, "casts_shadow": True, "dynamic": "static", "role": "Bathes double door, porch stone deck, porch gift & stairs in warm gold"},
        {"code": "L7", "id": "light.entryways", "name": "Left & Right Factory Street Entry Lanterns", "type": "OmniLight3D (x2)", "pos": [4.2, 2.4, -0.4], "color_hex": "#FFB352", "energy": 5.6, "range_m": 12.5, "casts_shadow": False, "dynamic": "static", "role": "Highlights Pink Circle stairs, copper manifold & Left Factory doorway"},
        {"code": "L8", "id": "light.skybridge_and_canyon", "name": "Skybridge Gallery & Receding Canyon Streetlamps", "type": "OmniLight3D (x3)", "pos": [0.0, 9.2, -0.7], "color_hex": "#FFC261", "energy": 7.0, "range_m": 28.0, "casts_shadow": False, "dynamic": "static", "role": "Lights conveyor gifts and creates warm golden vanishing-point village glow"},
    ]

    return {
        "schema_version": "1.0.0",
        "title": "Santa Claws — North Pole Steampunk Street Vista (Master Semantic Scene Graph)",
        "reference_image": REF_IMG,
        "reference_resolution_px": [1344, 756],
        "hd2d_world_builder_compatible": {
            "world_json": "res://scene_graph/hd2d_world.json",
            "routes_json": "res://scene_graph/hd2d_routes.json",
            "plan_svg": "res://scene_graph/hd2d_blockout/plan.svg",
        },
        "camera": {
            "code": "CAM0",
            "id": "camera.hero_vista",
            "pos": [-1.72, 4.55, 27.6],
            "target": [0.55, 5.18, -4.5],
            "fov_deg": 52.0,
            "aspect": "16:9",
            "description": "3rd-person RPG hero vista positioned behind/above Hero Explorer Elf looking north (-Z) down the cobblestone street canyon.",
        },
        "hierarchy": zones,
        "lights": lights,
    }


def flatten_nodes(nodes: List[Dict[str, Any]], parent_id: Optional[str] = None, depth: int = 0) -> List[Tuple[Dict[str, Any], Optional[str], int]]:
    out = []
    for n in nodes:
        out.append((n, parent_id, depth))
        out.extend(flatten_nodes(n.get("children", []), n["id"], depth + 1))
    return out


CATEGORY_COLORS = {
    "building": (245, 166, 35),      # Warm Gold
    "architecture": (235, 87, 87),   # Coral Red
    "terrain": (86, 204, 242),       # Sky Cyan
    "character": (111, 207, 151),    # Emerald Green
    "prop": (187, 107, 217),         # Orchid Purple
    "nature": (39, 174, 96),         # Forest Green
    "sky": (155, 195, 255),          # Ice Blue
    "light": (255, 232, 105),        # Lantern Yellow
    "fx": (210, 224, 240),           # Mist Silver
}


def render_annotated_concept_map(graph: Dict[str, Any], out_path: str) -> int:
    im = Image.open(REF_IMG).convert("RGBA")
    w, h = im.size
    # Add bottom legend bar
    LEGEND_H = 74
    canvas = Image.new("RGBA", (w, h + LEGEND_H), (14, 20, 32, 255))
    canvas.paste(im, (0, 0))
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    try:
        font_pin = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
        font_leg = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14)
        font_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
    except Exception:
        font_pin = ImageFont.load_default()
        font_leg = font_pin
        font_sub = font_pin

    flat = flatten_nodes(graph["hierarchy"])
    drawn = 0
    for n, _, _ in flat:
        if not n.get("label_in_overview", True):
            continue
        pin = n.get("image_pin")
        if not pin:
            continue
        col = CATEGORY_COLORS.get(n["category"], (240, 240, 240))
        px = int(pin[0] * w)
        py = int(pin[1] * h)

        # Subtle bounding box outline for hero buildings & callout features
        bbox = n.get("image_bbox")
        if bbox and n["category"] in ("building",):
            bx0, by0, bx1, by1 = int(bbox[0] * w), int(bbox[1] * h), int(bbox[2] * w), int(bbox[3] * h)
            draw.rectangle([bx0, by0, bx1, by1], outline=(*col, 140), width=2)

        code = n["code"]
        tw = len(code) * 9 + 10
        th = 20
        x0 = max(2, min(w - tw - 2, px - tw // 2))
        y0 = max(2, min(h - th - 2, py - th // 2))
        # High-contrast pill badge with crisp category border
        draw.rounded_rectangle([x0, y0, x0 + tw, y0 + th], radius=5, fill=(10, 15, 25, 220), outline=(*col, 255), width=2)
        draw.text((x0 + 5, y0 + 2), code, fill=(*col, 255), font=font_pin)
        drawn += 1

    # Bottom Legend Bar
    draw.rectangle([0, h, w, h + LEGEND_H], fill=(12, 18, 30, 255))
    draw.line([(0, h), (w, h)], fill=(70, 95, 130, 255), width=2)
    draw.text((16, h + 10), "SEMANTIC GRAPH PIN LEGEND (Mapped 1-to-1 to north_pole_street_vista.json & Godot 4 Greybox Cardboard Model):", fill=(235, 244, 255, 255), font=font_leg)

    legend_items = [
        ("B1-B6  Buildings", CATEGORY_COLORS["building"]),
        ("A1-A33 Architecture & Sub-Parts", CATEGORY_COLORS["architecture"]),
        ("T1-T7  Terrain / Road / Rail", CATEGORY_COLORS["terrain"]),
        ("E1-E5  Characters / Cart Teams", CATEGORY_COLORS["character"]),
        ("P1-P6  Props / Gifts / Crates", CATEGORY_COLORS["prop"]),
        ("N1-N8  Pines & Alpine Peaks", CATEGORY_COLORS["nature"]),
        ("S1-S3  Sky / Moon / Aurora / FX", CATEGORY_COLORS["sky"]),
    ]
    lx = 16
    ly = h + 38
    for text, col in legend_items:
        draw.rounded_rectangle([lx, ly, lx + 14, ly + 14], radius=3, fill=(*col, 255))
        draw.text((lx + 20, ly), text, fill=(220, 232, 245, 255), font=font_sub)
        lx += len(text) * 7 + 34

    final = Image.alpha_composite(canvas, overlay).convert("RGB")
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    final.save(out_path, optimize=True)
    return drawn


def main() -> None:
    graph = build_semantic_scene_graph()
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(graph, f, indent=2)

    flat = flatten_nodes(graph["hierarchy"])
    drawn = render_annotated_concept_map(graph, OUT_ANNOTATED)
    print(f"Wrote Semantic Scene Graph -> {OUT_JSON}")
    print(f"  Total hierarchical nodes: {len(flat)} (+ {len(graph['lights'])} lights + 1 camera)")
    print(f"  Annotated concept map pins drawn: {drawn} -> {OUT_ANNOTATED}")


if __name__ == "__main__":
    main()
