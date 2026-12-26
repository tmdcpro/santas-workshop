extends Node3D

## Santa Claws — Native Godot 4 Forward+ Micro-Voxel North Pole Street Vista Controller
##
## Features:
##   - High-density true tiny-cube micro-voxel GLB world (1.35M+ voxel faces, MagicaVoxel AO)
##   - Godot 4 Forward+ SDFGI, SSAO, SSIL, ACES Filmic Tonemapping, HDR Glow & Fog
##   - Custom procedural Arctic Aurora Borealis & Cratered Full Moon sky shader
##   - Real-time animated spinning brass cogwheels, skybridge conveyor gifts, cart-pushing Elves,
##     billowing voxel smoke plumes & gentle snowfall
##   - Playable 3rd-Person WASD Hero Explorer Elf + Mouse-Drag Orbit Camera
##   - Automated headless/Xvfb QA screenshot hook: `-- --capture-qa /path/to/out.png`

const VOXEL_DIR := "res://assets/voxels/"

# Exact Concept Art #3 Hero Vista + Tripo 360° Multi-Angle Inspection Camera Presets!
const CAM_PRESETS := {
	"hero": {
		"pos": Vector3(-1.42, 3.85, 28.4),
		"target": Vector3(0.45, 5.25, -4.5),
		"fov": 46.5,
	},
	"aerial": {
		"pos": Vector3(-1.0, 29.0, 21.0),
		"target": Vector3(0.5, 2.0, -3.5),
		"fov": 50.0,
	},
	"right": {
		"pos": Vector3(23.5, 6.4, 20.0),
		"target": Vector3(5.2, 4.2, 4.2),
		"fov": 50.0,
	},
	"rear": {
		"pos": Vector3(-8.0, 12.5, -24.0),
		"target": Vector3(2.0, 5.2, 2.0),
		"fov": 52.0,
	},
}
const HERO_CAM_POS := Vector3(-1.42, 3.85, 28.4)
const HERO_CAM_TARGET := Vector3(0.45, 5.25, -4.5)
const HERO_CAM_FOV := 46.5

var _mesh_cache: Dictionary = {}
var _voxel_matte_mat: ShaderMaterial
var _voxel_metal_mat: ShaderMaterial
var _camera: Camera3D
var _hero_elf: Node3D
var _furnace_light: OmniLight3D
var _hero_lantern_light: OmniLight3D
var _spinning_gears: Array = []
var _conveyor_gifts: Array = []
var _animated_elves: Array = []
var _smoke_puffs: Array = []
var _snow_flakes: Array = []
var _hud_layer: CanvasLayer

# Orbit & 3rd-person controls
var _cam_yaw := 0.0
var _cam_pitch := 0.0
var _cam_dist := 6.8
var _is_orbiting := false
var _free_orbit_mode := false
var _elapsed := 0.0

# Automated QA capture state
var _qa_capture_path := ""
var _qa_cam_preset := "hero"
var _qa_frames := 0
var _qa_wait_frames := 6


func _ready() -> void:
	_parse_cmdline()
	_setup_voxel_shaders()
	_setup_environment()
	_setup_lights()
	_setup_camera()
	_build_world()
	_setup_smoke_and_snow()
	if _qa_capture_path == "":
		_setup_hud()


func _exit_tree() -> void:
	for k in _mesh_cache.keys():
		var n: Node = _mesh_cache[k]
		if is_instance_valid(n):
			n.free()
	_mesh_cache.clear()


func _parse_cmdline() -> void:
	var args := OS.get_cmdline_user_args()
	for i in range(args.size()):
		if args[i] == "--capture-qa" and i + 1 < args.size():
			_qa_capture_path = args[i + 1]
		elif args[i] == "--frames" and i + 1 < args.size():
			_qa_wait_frames = max(3, int(args[i + 1]))
		elif args[i] == "--cam" and i + 1 < args.size():
			var preset := args[i + 1].to_lower()
			if CAM_PRESETS.has(preset):
				_qa_cam_preset = preset


func _setup_voxel_shaders() -> void:
	var sh := load("res://shaders/voxel_micrograin.gdshader") as Shader
	if sh == null:
		push_warning("Could not load res://shaders/voxel_micrograin.gdshader; falling back to StandardMaterial3D")
		return
	_voxel_matte_mat = ShaderMaterial.new()
	_voxel_matte_mat.shader = sh
	_voxel_matte_mat.set_shader_parameter("roughness_val", 0.88)
	_voxel_matte_mat.set_shader_parameter("metallic_val", 0.0)
	_voxel_matte_mat.set_shader_parameter("voxel_step", 0.055)
	_voxel_matte_mat.set_shader_parameter("grain_strength", 0.052)
	_voxel_matte_mat.set_shader_parameter("bevel_strength", 0.038)

	_voxel_metal_mat = ShaderMaterial.new()
	_voxel_metal_mat.shader = sh
	_voxel_metal_mat.set_shader_parameter("roughness_val", 0.28)
	_voxel_metal_mat.set_shader_parameter("metallic_val", 0.84)
	_voxel_metal_mat.set_shader_parameter("voxel_step", 0.045)
	_voxel_metal_mat.set_shader_parameter("grain_strength", 0.042)
	_voxel_metal_mat.set_shader_parameter("bevel_strength", 0.032)


func _setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY

	var sky := Sky.new()
	var sky_mat := ShaderMaterial.new()
	sky_mat.shader = load("res://shaders/arctic_aurora_sky.gdshader")
	if _qa_capture_path != "":
		sky_mat.set_shader_parameter("qa_frozen_time", 0.0)
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	env.sky = sky

	# AgX Filmic Tonemapping prevents bright warm lights/snow/aurora from clipping white/magenta
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.06
	env.tonemap_white = 7.5

	# Neutral slate blue-hour arctic twilight fill matching target mean RGB (100, 102, 108)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color(0.46, 0.48, 0.56)
	env.ambient_light_sky_contribution = 0.72
	env.ambient_light_energy = 0.68

	# Warm golden highlight vs cool misty slate-blue balance matching concept art histogram
	env.adjustment_enabled = true
	env.adjustment_brightness = 1.00
	env.adjustment_contrast = 1.10
	env.adjustment_saturation = 1.02

	# Real-time Godot 4 Forward+ Global Illumination & Contact Shadowing
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.sdfgi_bounce_feedback = 0.48
	env.sdfgi_cascades = 3
	env.sdfgi_min_cell_size = 0.35
	env.sdfgi_energy = 0.94

	env.ssao_enabled = true
	env.ssao_radius = 0.95
	env.ssao_intensity = 1.60
	env.ssao_power = 1.40

	env.ssil_enabled = true
	env.ssil_radius = 3.2
	env.ssil_intensity = 1.0

	# Controlled HDR Bloom strictly for emissive windows, furnace embers, lanterns & fairy bulbs
	env.glow_enabled = true
	env.glow_normalized = false
	env.glow_intensity = 0.52
	env.glow_strength = 0.82
	env.glow_bloom = 0.14
	env.glow_hdr_threshold = 1.20
	env.glow_hdr_scale = 1.85
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN

	# Frosty slate-blue Arctic aerial perspective haze fading mountains & deep village alley
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_light_color = Color(0.42, 0.46, 0.55)
	env.fog_light_energy = 0.82
	env.fog_density = 0.0080
	env.fog_sky_affect = 0.24

	var we := WorldEnvironment.new()
	we.name = "WorldEnvironment"
	we.environment = env
	add_child(we)


func _setup_lights() -> void:
	# Soft silver-ivory moonlight casting gentle twilight shadows (balanced RGB & p95)
	var moon := DirectionalLight3D.new()
	moon.name = "MoonLight"
	moon.light_color = Color(0.84, 0.86, 0.93)
	moon.light_energy = 0.90
	moon.light_angular_distance = 4.2
	moon.shadow_enabled = true
	moon.shadow_bias = 0.04
	moon.shadow_normal_bias = 1.2
	moon.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	moon.directional_shadow_max_distance = 120.0
	moon.rotation_degrees = Vector3(-40.0, -26.0, 0.0)
	add_child(moon)

	# Subtle cool rim fill from right/aurora sky without washing warm wood cyan
	var aurora_fill := DirectionalLight3D.new()
	aurora_fill.name = "AuroraFill"
	aurora_fill.light_color = Color(0.56, 0.68, 0.78)
	aurora_fill.light_energy = 0.18
	aurora_fill.shadow_enabled = false
	aurora_fill.rotation_degrees = Vector3(-28.0, 145.0, 0.0)
	add_child(aurora_fill)

	# 1. Left Factory Smelting Furnace Glow (rich amber warmth without blowing snow white)
	_furnace_light = _add_omni(
		"FurnaceLight", Vector3(-8.25, 1.65, 6.25), Color(1.0, 0.50, 0.14), 6.4, 12.0, true
	)
	_furnace_light.omni_attenuation = 1.75
	# 2. Mine Tunnel Entrance Warm Lantern Pool
	_add_omni("MineLight", Vector3(-12.2, 2.0, 12.1), Color(1.0, 0.68, 0.26), 5.8, 12.5, true)
	# 3. Front-Right Workshop Porch & Street-Window Warmth
	_add_omni("PorchLight", Vector3(8.5, 2.6, 14.3), Color(1.0, 0.72, 0.32), 6.2, 13.5, true)
	_add_omni("FrontRightSideLight", Vector3(5.3, 4.6, 8.6), Color(1.0, 0.74, 0.34), 4.6, 12.0, false)
	# 4. Right Factory Entryway Stairs & Copper Manifold Warmth
	_add_omni("RightEntryLight", Vector3(4.2, 2.4, -0.4), Color(1.0, 0.70, 0.30), 5.2, 12.0, false)
	# 5. Left Factory Street Door & Lower Warmth
	_add_omni("LeftDoorLight", Vector3(-4.4, 2.5, 0.6), Color(1.0, 0.70, 0.30), 4.6, 11.0, false)
	# 6. Overhead Skybridge Warm Gift Gallery Lights (3-point golden interior glow!)
	_add_omni("SkybridgeLightL", Vector3(-2.6, 9.0, -1.5), Color(1.0, 0.74, 0.32), 5.4, 10.5, false)
	_add_omni("SkybridgeLightC", Vector3(0.0, 9.0, -1.5), Color(1.0, 0.76, 0.34), 6.0, 10.5, false)
	_add_omni("SkybridgeLightR", Vector3(2.6, 9.0, -1.5), Color(1.0, 0.74, 0.32), 5.4, 10.5, false)
	# 7. Receding Snowy Village Canyon Warm Streetlight Glow
	_add_omni("CanyonWarmth1", Vector3(0.0, 4.2, -16.0), Color(1.0, 0.72, 0.36), 5.6, 26.0, false)
	_add_omni("CanyonWarmth2", Vector3(0.0, 4.0, -32.0), Color(1.0, 0.74, 0.40), 4.8, 26.0, false)
	# 8. Tripo 360° Orbit Warmth for Front-Right East Facade & Rear Complex Facades
	_add_omni("FrontRightEastLight", Vector3(14.8, 4.2, 8.2), Color(1.0, 0.74, 0.36), 4.0, 14.0, false)
	_add_omni("RearComplexLight", Vector3(0.0, 5.2, -9.2), Color(1.0, 0.74, 0.38), 4.2, 16.0, false)


func _add_omni(
	node_name: String,
	pos: Vector3,
	col: Color,
	energy: float,
	rng: float,
	cast_shadow: bool,
) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.name = node_name
	l.position = pos
	l.light_color = col
	l.light_energy = energy
	l.omni_range = rng
	l.omni_attenuation = 1.45
	l.shadow_enabled = cast_shadow
	if cast_shadow:
		l.shadow_bias = 0.05
	add_child(l)
	return l


func _setup_camera() -> void:
	_camera = Camera3D.new()
	_camera.name = "HeroVistaCamera"
	_camera.fov = HERO_CAM_FOV
	_camera.near = 0.1
	_camera.far = 260.0
	_camera.current = true
	add_child(_camera)
	_apply_cam_preset(_qa_cam_preset)


func _apply_cam_preset(preset_name: String) -> void:
	if not CAM_PRESETS.has(preset_name):
		return
	var p: Dictionary = CAM_PRESETS[preset_name]
	_free_orbit_mode = false
	_camera.fov = float(p["fov"])
	_camera.position = p["pos"] as Vector3
	_camera.look_at(p["target"] as Vector3, Vector3.UP)


func _load_glb_template(filename: String) -> Node3D:
	if _mesh_cache.has(filename):
		return _mesh_cache[filename]
	var abs_path := ProjectSettings.globalize_path(VOXEL_DIR + filename)
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	var err := doc.append_from_file(abs_path, state)
	if err != OK:
		push_error("Failed to load voxel GLB: %s (err %d)" % [abs_path, err])
		return Node3D.new()
	var root := doc.generate_scene(state) as Node3D
	_tune_materials(root)
	_mesh_cache[filename] = root
	return root


func _tune_materials(node: Node) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		if mi.mesh != null:
			for s in range(mi.mesh.get_surface_count()):
				var mat := mi.mesh.surface_get_material(s)
				if mat is StandardMaterial3D:
					var sm := mat as StandardMaterial3D
					sm.vertex_color_use_as_albedo = true
					if sm.emission_enabled:
						# Rich warm HDR emissive glow that pops warmly under AgX without washing out
						sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
						sm.emission_operator = BaseMaterial3D.EMISSION_OP_MULTIPLY
						sm.emission_energy_multiplier *= 1.85
						sm.albedo_color = Color(1.0, 0.96, 0.88)
					elif sm.roughness < 0.22 and sm.metallic < 0.2:
						# Keep glossy translucent-feel ice_voxel on StandardMaterial3D
						pass
					elif sm.metallic >= 0.45 and _voxel_metal_mat != null:
						mi.mesh.surface_set_material(s, _voxel_metal_mat)
					elif _voxel_matte_mat != null:
						mi.mesh.surface_set_material(s, _voxel_matte_mat)
	for child in node.get_children():
		_tune_materials(child)


func _spawn_voxel(
	filename: String,
	pos: Vector3,
	rot_deg: Vector3 = Vector3.ZERO,
	scl: Vector3 = Vector3.ONE,
	parent: Node = null,
) -> Node3D:
	var tmpl := _load_glb_template(filename)
	var inst := tmpl.duplicate() as Node3D
	inst.position = pos
	inst.rotation_degrees = rot_deg
	inst.scale = scl
	if parent != null:
		parent.add_child(inst)
	else:
		add_child(inst)
	return inst


func _build_world() -> void:
	# 1. Ground: True 3D Micro-Voxel Cobblestone Street, Organic Windblown Snow Drifts (Yellow Circle!),
	#    Extreme Bottom-Left Stepped Dirt-and-Snow Ledge, Hero Terrace & Curving Steel Railway!
	_spawn_voxel("street_and_terrace.glb", Vector3.ZERO)

	# 2. Far-Left Craggy Basalt Mine Cliff, A-Frame Timber Portal, Loaded Minecart & Barrels
	_spawn_voxel("mine_cliff.glb", Vector3(-13.9, 0.0, 8.0))

	# 6 Ultra-Fine Lacy Tiered Snowy Pine Trees cascading up the left snowy hillside!
	var pine_specs := [
		[Vector3(-17.0, 3.25, 9.0), Vector3(0, 14, 0), 1.16],
		[Vector3(-14.0, 3.65, 5.4), Vector3(0, 68, 0), 0.96],
		[Vector3(-17.8, 4.45, 2.4), Vector3(0, 132, 0), 1.06],
		[Vector3(-12.2, 3.20, 3.0), Vector3(0, 42, 0), 0.86],
		[Vector3(-19.5, 4.80, -3.0), Vector3(0, 105, 0), 1.20],
		[Vector3(-15.0, 4.10, -1.6), Vector3(0, 165, 0), 0.92],
		# Far-right background conifer accents peeking behind Front-Right Workshop
		[Vector3(16.2, 0.2, 6.2), Vector3(0, 25, 0), 1.08],
		[Vector3(18.5, 0.4, 1.5), Vector3(0, 95, 0), 1.15],
	]
	for sp in pine_specs:
		_spawn_voxel("snowy_pine.glb", sp[0], sp[1], Vector3.ONE * sp[2])

	# 3. Left Steampunk Boiler & Gear Factory (Orange Circle #1 + Cast-Iron Furnace + Riveted Copper Pipes + Gauge!)
	_spawn_voxel("left_factory.glb", Vector3(-8.4, 0.0, -1.6))

	# 3 Spinning Toothed Metallic Brass Cogwheels on Left Factory (1 Front + 2 Meshed Street-Side — Forensic A12!)
	var lf_gear_front := _spawn_voxel("steampunk_gear.glb", Vector3(-6.35, 5.85, 2.98), Vector3.ZERO, Vector3.ONE * 1.02)
	_spinning_gears.append({"node": lf_gear_front, "axis": "z", "speed": 0.62})

	var lf_gear_street1 := _spawn_voxel("steampunk_gear.glb", Vector3(-4.92, 5.75, 0.95), Vector3(0, 90, 0), Vector3.ONE * 1.04)
	_spinning_gears.append({"node": lf_gear_street1, "axis": "x", "speed": -0.56})
	var lf_gear_street2 := _spawn_voxel("steampunk_gear.glb", Vector3(-4.92, 5.65, -0.95), Vector3(0, 90, 0), Vector3.ONE * 0.74)
	_spinning_gears.append({"node": lf_gear_street2, "axis": "x", "speed": 0.78})

	# 4. Elevated Overhead Gift Conveyor Skybridge + 6 Cleanly Framed Animated Presents (Forensic B2 + P4!)
	var sb_pos := Vector3(0.0, 7.4, -1.6)
	_spawn_voxel("skybridge.glb", sb_pos)
	var gift_files := ["gift_red.glb", "gift_blue.glb", "gift_gold.glb", "gift_red.glb", "gift_purple.glb", "gift_green.glb"]
	for i in range(6):
		var gf: String = gift_files[i % gift_files.size()]
		var gnode := _spawn_voxel(gf, sb_pos + Vector3(-4.0 + i * 1.6, 0.26, 0.08), Vector3.ZERO, Vector3(0.95, 0.98 + (i % 2) * 0.24, 0.95))
		_conveyor_gifts.append({"node": gnode, "base_t": float(i) / 6.0, "origin": sb_pos})

	# 5. Right Grand Factory Hall (Orange Circle #2 + Pink Circle 4 Stairs & Copper Manifold!)
	_spawn_voxel("right_factory.glb", Vector3(8.4, 0.0, -1.6))

	var rf_gear1 := _spawn_voxel("steampunk_gear.glb", Vector3(4.92, 5.65, 0.12), Vector3(0, 90, 0), Vector3.ONE * 0.94)
	_spinning_gears.append({"node": rf_gear1, "axis": "x", "speed": 0.60})
	var rf_gear2 := _spawn_voxel("steampunk_gear.glb", Vector3(4.92, 5.65, -1.72), Vector3(0, 90, 0), Vector3.ONE * 0.72)
	_spinning_gears.append({"node": rf_gear2, "axis": "x", "speed": -0.82})

	# 6. Stepped-Forward Front-Right Gabled Workshop (balanced scale to reveal right alpine massif!)
	_spawn_voxel("front_right_shop.glb", Vector3(9.65, 0.0, 8.15), Vector3.ZERO, Vector3(0.94, 0.93, 0.94))
	# Tripo-revealed extra snow-roofed side cottage tucked behind Front-Right Workshop on the right slope
	_spawn_voxel("village_cottage.glb", Vector3(17.5, 0.0, 2.2), Vector3(0, -90, 0), Vector3.ONE * 0.92)

	# 7. Receding Snowy Village Canyon Cottages + Warm Glowing Wrought-Iron Sidewalk Streetlamps!
	var cottage_specs := [
		[-1, -13.5, 0.98],
		[1, -14.5, 0.98],
		[-1, -22.5, 0.90],
		[1, -23.5, 0.92],
		[-1, -31.0, 0.84],
		[1, -32.0, 0.86],
		[-1, -39.0, 0.78],
		[1, -40.0, 0.80],
	]
	for cs in cottage_specs:
		var side: float = cs[0]
		var zp: float = cs[1]
		var sc: float = cs[2]
		var xp: float = side * (6.2 + (-0.5 if abs(zp) > 26.0 else 0.0))
		_spawn_voxel("village_cottage.glb", Vector3(xp, 0.0, zp), Vector3.ZERO, Vector3.ONE * sc)

	# Glowing wrought-iron canyon sidewalk streetlamps receding into the misty Alpine valley!
	var post_mat := StandardMaterial3D.new()
	post_mat.albedo_color = Color(0.18, 0.20, 0.23)
	post_mat.roughness = 0.6
	var lamp_mat := StandardMaterial3D.new()
	lamp_mat.albedo_color = Color(1.0, 0.88, 0.55)
	lamp_mat.emission_enabled = true
	lamp_mat.emission = Color(1.0, 0.78, 0.35)
	lamp_mat.emission_energy_multiplier = 2.6
	lamp_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var post_mesh := BoxMesh.new()
	post_mesh.size = Vector3(0.16, 3.1, 0.16)
	post_mesh.material = post_mat
	var lamp_mesh := BoxMesh.new()
	lamp_mesh.size = Vector3(0.32, 0.42, 0.32)
	lamp_mesh.material = lamp_mat
	for lp in [
		Vector3(-3.3, 0.0, -11.5), Vector3(3.3, 0.0, -12.5),
		Vector3(-3.2, 0.0, -20.5), Vector3(3.2, 0.0, -21.5),
		Vector3(-3.0, 0.0, -29.5), Vector3(3.0, 0.0, -30.5),
	]:
		var pm := MeshInstance3D.new()
		pm.mesh = post_mesh
		pm.position = lp + Vector3(0, 1.55, 0)
		add_child(pm)
		var lm := MeshInstance3D.new()
		lm.mesh = lamp_mesh
		lm.position = lp + Vector3(0, 3.25, 0)
		add_child(lm)

	# 8. Towering High-Density Micro-Voxel Craggy Snow-and-Slate Alpine Mountain Massifs!
	_spawn_voxel("peak_left.glb", Vector3(-28.0, -0.5, -52.0), Vector3(0, 12, 0), Vector3(1.18, 1.10, 1.18))
	_spawn_voxel("peak_center.glb", Vector3(-13.5, -0.5, -72.0), Vector3(0, 68, 0), Vector3(0.95, 0.78, 0.95))
	_spawn_voxel("peak_center.glb", Vector3(3.5, -0.5, -82.0), Vector3(0, -15, 0), Vector3(1.22, 1.05, 1.22))
	_spawn_voxel("peak_right.glb", Vector3(33.5, -0.5, -48.0), Vector3(0, -8, 0), Vector3(1.22, 1.26, 1.22))
	_spawn_voxel("peak_right.glb", Vector3(-47.0, -0.5, -38.0), Vector3(0, 120, 0), Vector3(1.02, 0.92, 1.02))
	_spawn_voxel("peak_center.glb", Vector3(44.0, -0.5, -42.0), Vector3(0, 46, 0), Vector3(1.15, 1.18, 1.15))

	# 9. ULTRA-FINE 0.025m HERO EXPLORER ELF (TOP-mounted rolled bedroll + 2 lower pockets + glowing lantern!)
	_hero_elf = _spawn_voxel("hero_explorer_elf.glb", Vector3(-3.08, 0.88, 19.6), Vector3(0, -14, 0), Vector3.ONE * 1.32)
	_hero_lantern_light = _add_omni(
		"HeroLanternLight", Vector3(0.68, 0.42, -0.10), Color(1.0, 0.78, 0.34), 2.8, 6.2, true
	)
	_hero_lantern_light.omni_attenuation = 1.9
	_hero_lantern_light.reparent(_hero_elf, false)
	_hero_lantern_light.position = Vector3(0.68, 0.42, -0.10)

	# 10. Complete 11-Elf Bustling Street Population & Spoked Gift Cart Teams!
	_spawn_cart_team(Vector3(3.15, 0.08, 15.1), -58.0, Vector3(3.6, 0.08, 15.6), Vector3(1.9, 0.08, 13.8), 0.06, 0.2)
	_spawn_cart_team(Vector3(-1.5, 0.08, 6.4), 66.0, Vector3(-2.3, 0.08, 6.8), Vector3(-0.7, 0.08, 5.8), 0.07, 1.4)
	_spawn_cart_team(Vector3(2.35, 0.08, -5.2), 0.0, Vector3(2.4, 0.08, -3.5), Vector3(2.3, 0.08, -12.0), 0.05, 0.8)

	var walker_specs := [
		[Vector3(-7.6, 0.08, 7.6), Vector3(-7.2, 0.08, 7.2), "street_elf_red.glb", 0.5, 25.0],   # E2 Furnace Tender Elf
		[Vector3(4.8, 0.08, 7.6), Vector3(4.7, 0.08, 5.4), "street_elf_red.glb", 1.1, -90.0],   # Crate-Inspecting Elf
		[Vector3(2.1, 0.08, 4.2), Vector3(2.0, 0.08, -2.5), "street_elf_green.glb", 2.0, 180.0],# Standing Center Elf
		[Vector3(2.9, 0.08, 9.2), Vector3(2.6, 0.08, 6.4), "street_elf_red.glb", 2.7, 170.0],   # Mid-Right Street Elf
		[Vector3(-1.3, 0.08, -5.8), Vector3(-1.0, 0.08, -14.0), "street_elf_red.glb", 3.2, 180.0],
		[Vector3(3.4, 0.08, 0.8), Vector3(3.2, 0.08, -2.0), "street_elf_red.glb", 1.5, 180.0],
	]
	for ws in walker_specs:
		var e := _spawn_voxel(ws[2], ws[0], Vector3(0, ws[4], 0))
		_animated_elves.append({"node": e, "a": ws[0], "b": ws[1], "speed": 0.09, "phase": ws[3]})


func _spawn_cart_team(pos: Vector3, yaw_deg: float, a: Vector3, b: Vector3, spd: float, phase: float) -> void:
	var grp := Node3D.new()
	grp.position = pos
	grp.rotation_degrees = Vector3(0, yaw_deg, 0)
	add_child(grp)
	_spawn_voxel("wooden_gift_cart.glb", Vector3.ZERO, Vector3.ZERO, Vector3.ONE, grp)
	_spawn_voxel("street_elf_green.glb", Vector3(0, 0, 1.18), Vector3(0, 180, 0), Vector3.ONE, grp)
	_spawn_voxel("street_elf_red.glb", Vector3(0, 0, -1.18), Vector3.ZERO, Vector3.ONE, grp)
	_animated_elves.append({"node": grp, "a": a, "b": b, "speed": spd, "phase": phase})


func _make_soft_puff_texture() -> ImageTexture:
	var size := 64
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var center := Vector2(size - 1, size - 1) * 0.5
	for y in range(size):
		for x in range(size):
			var p := (Vector2(x, y) - center) / (size * 0.5)
			var d := p.length()
			# Slightly lumpy layered radial cloud falloff
			var ang := atan2(p.y, p.x)
			var lump := 1.0 + 0.14 * sin(ang * 3.0 + 0.6) + 0.08 * cos(ang * 5.0 - 0.8)
			var alpha: float = clampf(1.0 - smoothstep(0.18, 0.96, d / lump), 0.0, 1.0)
			alpha = alpha * alpha * (3.0 - 2.0 * alpha)
			img.set_pixel(x, y, Color(0.88, 0.92, 0.97, alpha))
	return ImageTexture.create_from_image(img)


func _setup_smoke_and_snow() -> void:
	# Soft Billowing Billboard Cloud Smoke Plumes (replaces harsh voxel cube stacks!)
	var puff_tex := _make_soft_puff_texture()
	var puff_mesh := QuadMesh.new()
	puff_mesh.size = Vector2(1.18, 1.12)

	var rng := RandomNumberGenerator.new()
	rng.seed = 20261224
	var origins := [
		{"pos": Vector3(-9.8, 15.0, 0.6),   "dx": 0.42,  "h": 4.8, "n": 22, "sc": 1.05, "a": 0.34}, # Left brick chimney
		{"pos": Vector3(-8.25, 6.85, 4.0),  "dx": -0.68, "h": 3.4, "n": 20, "sc": 0.95, "a": 0.38}, # Left copper boiler steam (angled up-left!)
		{"pos": Vector3(8.7, 15.4, 0.1),    "dx": 0.44,  "h": 4.9, "n": 22, "sc": 1.08, "a": 0.34}, # Right brick chimney
		{"pos": Vector3(10.35, 14.9, -0.4), "dx": 0.46,  "h": 4.2, "n": 18, "sc": 0.78, "a": 0.28}, # Right iron smokestack #1
		{"pos": Vector3(10.95, 14.7, -0.4), "dx": 0.46,  "h": 3.9, "n": 16, "sc": 0.72, "a": 0.25}, # Right iron smokestack #2
		{"pos": Vector3(-6.2, 8.8, -14.0),  "dx": 0.38,  "h": 3.6, "n": 12, "sc": 0.68, "a": 0.22}, # Village cottage left
		{"pos": Vector3(6.2, 8.6, -15.2),   "dx": 0.38,  "h": 3.6, "n": 12, "sc": 0.68, "a": 0.22}, # Village cottage right
	]
	for oi in range(origins.size()):
		var cfg: Dictionary = origins[oi]
		var orig: Vector3 = cfg["pos"]
		var count: int = cfg["n"]
		for k in range(count):
			var sm := StandardMaterial3D.new()
			sm.albedo_texture = puff_tex
			sm.albedo_color = Color(0.84, 0.89, 0.96, float(cfg["a"]))
			sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			sm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
			sm.billboard_keep_scale = true
			sm.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
			sm.roughness = 1.0
			sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			var mi := MeshInstance3D.new()
			mi.mesh = puff_mesh
			mi.material_override = sm
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)
			_smoke_puffs.append({
				"node": mi,
				"mat": sm,
				"base_a": float(cfg["a"]),
				"origin": orig,
				"phase": float(k) / float(count),
				"drift_x": float(cfg["dx"]),
				"height": float(cfg["h"]),
				"speed": 0.14 + float(oi) * 0.012,
				"ox": rng.randf_range(-0.22, 0.22),
				"oz": rng.randf_range(-0.22, 0.22),
				"sc_var": rng.randf_range(0.82, 1.25) * float(cfg["sc"]),
			})

	# Gentle Falling Voxel Snowflakes
	var snow_mat := StandardMaterial3D.new()
	snow_mat.albedo_color = Color(0.92, 0.96, 1.0, 0.72)
	snow_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	snow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var flake_mesh := BoxMesh.new()
	flake_mesh.size = Vector3(0.052, 0.052, 0.052)
	flake_mesh.material = snow_mat

	for i in range(180):
		var fl := MeshInstance3D.new()
		fl.mesh = flake_mesh
		fl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		fl.position = Vector3(rng.randf_range(-18.0, 18.0), rng.randf_range(0.5, 18.0), rng.randf_range(-28.0, 20.0))
		add_child(fl)
		_snow_flakes.append({"node": fl, "spd": rng.randf_range(0.9, 1.8), "ph": rng.randf_range(0.0, TAU)})

	_update_smoke_and_snow(0.0)


func _setup_hud() -> void:
	_hud_layer = CanvasLayer.new()
	add_child(_hud_layer)
	var lbl := Label.new()
	lbl.text = "SANTA CLAWS · GODOT 4 MICRO-VOXEL WORKSHOP  |  WASD: Walk · Drag: Orbit · 1-4: Hero/Aerial/Right/Rear · R: Reset · H: HUD"
	lbl.position = Vector2(18, 14)
	lbl.add_theme_font_size_override("font_size", 15)
	lbl.add_theme_color_override("font_color", Color(0.94, 0.97, 1.0, 0.92))
	lbl.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.7))
	lbl.add_theme_constant_override("shadow_offset_x", 1)
	lbl.add_theme_constant_override("shadow_offset_y", 1)
	_hud_layer.add_child(lbl)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_RIGHT or mb.button_index == MOUSE_BUTTON_LEFT:
			_is_orbiting = mb.pressed
			if mb.pressed:
				_free_orbit_mode = true
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			_cam_dist = clamp(_cam_dist - 0.8, 3.0, 28.0)
			_free_orbit_mode = true
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			_cam_dist = clamp(_cam_dist + 0.8, 3.0, 28.0)
			_free_orbit_mode = true
	elif event is InputEventMouseMotion and _is_orbiting:
		var mm := event as InputEventMouseMotion
		_cam_yaw -= mm.relative.x * 0.005
		_cam_pitch = clamp(_cam_pitch - mm.relative.y * 0.004, -0.35, 0.85)
	elif event is InputEventKey and event.pressed:
		var ke := event as InputEventKey
		if ke.keycode == KEY_R or ke.keycode == KEY_1:
			_apply_cam_preset("hero")
		elif ke.keycode == KEY_2:
			_apply_cam_preset("aerial")
		elif ke.keycode == KEY_3:
			_apply_cam_preset("right")
		elif ke.keycode == KEY_4:
			_apply_cam_preset("rear")
		elif ke.keycode == KEY_H and _hud_layer != null:
			_hud_layer.visible = not _hud_layer.visible


func _process(delta: float) -> void:
	# Automated QA screenshot capture path (frozen crisp Hero Vista pose after GI settles)
	if _qa_capture_path != "":
		_qa_frames += 1
		if _qa_frames >= _qa_wait_frames:
			var img := get_viewport().get_texture().get_image()
			var err := img.save_png(_qa_capture_path)
			print("GODOT_QA_CAPTURED ", _qa_capture_path, " ", img.get_width(), "x", img.get_height(), " err=", err)
			get_tree().quit(0)
		return

	_elapsed += delta

	# Spin steampunk brass cogwheels
	for g in _spinning_gears:
		var n: Node3D = g["node"]
		var spd: float = g["speed"]
		if g["axis"] == "z":
			n.rotate_z(spd * delta)
		else:
			n.rotate_x(spd * delta)

	# Glide wrapped Christmas gifts smoothly across overhead Skybridge conveyor
	for cg in _conveyor_gifts:
		var t := fmod(cg["base_t"] + _elapsed * 0.045, 1.0)
		var n: Node3D = cg["node"]
		var orig: Vector3 = cg["origin"]
		n.position = orig + Vector3(-4.8 + t * 9.6, 0.24, 0.08)

	# Patrol bustling worker elves & wooden gift carts along cobblestone street
	for ae in _animated_elves:
		var t := 0.5 + 0.5 * sin(_elapsed * ae["speed"] * 4.0 + ae["phase"])
		var n: Node3D = ae["node"]
		var target_pos: Vector3 = (ae["a"] as Vector3).lerp(ae["b"], t)
		var move_dir := target_pos - n.position
		if move_dir.length_squared() > 0.0001:
			n.look_at(target_pos + Vector3(move_dir.x, 0, move_dir.z), Vector3.UP)
		n.position = target_pos

	# Gentle warm furnace fire flicker
	if _furnace_light != null:
		_furnace_light.light_energy = 4.6 + sin(_elapsed * 7.5) * 0.45 + cos(_elapsed * 13.0) * 0.25

	_update_smoke_and_snow(delta)
	_update_player_and_camera(delta)


func _update_smoke_and_snow(delta: float) -> void:
	for sp in _smoke_puffs:
		var t := fmod(sp["phase"] + _elapsed * sp["speed"], 1.0)
		var orig: Vector3 = sp["origin"]
		var n: MeshInstance3D = sp["node"]
		var spread := 0.18 + t * 1.45
		var sway := sin(t * 5.2 + orig.x + sp["ox"] * 5.0) * 0.28
		n.position = orig + Vector3(
			t * sp["drift_x"] * 4.4 + sway + sp["ox"] * spread,
			t * sp["height"],
			-t * 0.45 + sp["oz"] * spread
		)
		var s: float = (0.48 + t * 1.65) * sp["sc_var"]
		n.scale = Vector3(s, s * 0.92, s)
		if sp.has("mat"):
			var sm: StandardMaterial3D = sp["mat"]
			var env := smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.48, 1.0, t))
			sm.albedo_color.a = float(sp["base_a"]) * env

	for fl in _snow_flakes:
		var n: MeshInstance3D = fl["node"]
		n.position.y -= fl["spd"] * delta
		n.position.x += sin(_elapsed * 1.2 + fl["ph"]) * 0.25 * delta
		if n.position.y < 0.1:
			n.position.y = 18.0


func _update_player_and_camera(delta: float) -> void:
	var move := Vector3.ZERO
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		move.z -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		move.z += 1.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		move.x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		move.x += 1.0

	if move.length_squared() > 0.01 and _hero_elf != null:
		_free_orbit_mode = true
		var dir := move.normalized().rotated(Vector3.UP, _cam_yaw)
		_hero_elf.position += dir * 4.2 * delta
		_hero_elf.position.x = clamp(_hero_elf.position.x, -4.6, 4.8)
		_hero_elf.position.z = clamp(_hero_elf.position.z, -38.0, 19.5)
		_hero_elf.position.y = 0.88 if (_hero_elf.position.z > 13.8 and _hero_elf.position.x < -0.6) else 0.08
		_hero_elf.rotation.y = atan2(-dir.x, -dir.z)

	if _free_orbit_mode and _hero_elf != null:
		var focus := _hero_elf.position + Vector3(0.0, 1.5, 0.0)
		var offset := Vector3(0.0, 0.0, _cam_dist).rotated(Vector3.RIGHT, -0.24 - _cam_pitch).rotated(Vector3.UP, _cam_yaw)
		_camera.position = _camera.position.lerp(focus + offset, min(1.0, delta * 8.0))
		_camera.look_at(focus + Vector3(0.0, 0.35, -2.0).rotated(Vector3.UP, _cam_yaw), Vector3.UP)
