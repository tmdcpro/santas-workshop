extends Node3D

## Santa Claws — Data-Driven Grey-Only 3D "Cardboard" Blockout & Semantic Graph Viewer
##
## Reads `res://scene_graph/north_pole_street_vista.json` directly and builds the entire
## scene as a pure neutral grey cardboard/clay architectural scale model with optional
## 1-to-1 semantic graph ID labels matching `concept_art_semantic_map.png`.
##
## Controls:
##   L            Toggle semantic pin labels
##   Right-Drag   Orbit camera around street canyon
##   Scroll       Zoom in / out
##   WASD         Fly / pan camera to inspect proportions & clearances
##   R            Reset to exact Concept Art #3 camera (CAM0)
##
## Automated QA Capture:
##   -- --capture-qa /path/clean.png --clean
##   -- --capture-qa /path/labeled.png --labels

const GRAPH_PATH := "res://scene_graph/north_pole_street_vista.json"

const CAT_COLORS := {
	"building": Color(0.96, 0.65, 0.14),
	"architecture": Color(0.92, 0.34, 0.34),
	"terrain": Color(0.34, 0.80, 0.95),
	"character": Color(0.44, 0.81, 0.59),
	"prop": Color(0.73, 0.42, 0.85),
	"nature": Color(0.15, 0.68, 0.38),
	"sky": Color(0.61, 0.76, 1.0),
	"light": Color(1.0, 0.91, 0.41),
	"fx": Color(0.82, 0.88, 0.94),
}

var _graph: Dictionary = {}
var _mat_cache: Dictionary = {}
var _camera: Camera3D
var _cam_home_pos := Vector3(-1.72, 4.55, 27.6)
var _cam_home_target := Vector3(0.55, 5.18, -4.5)
var _cam_fov := 52.0

var _label_anchors: Array = []  # Array of {code, name, category, world_pos}
var _overlay_canvas: CanvasLayer
var _overlay_ctrl: Control
var _show_labels := true

# Interactive camera inspection state
var _is_orbiting := false
var _yaw := 0.0
var _pitch := 0.0

# QA capture state
var _qa_path := ""
var _qa_frames := 0
var _qa_wait := 4


func _ready() -> void:
	_parse_args()
	_load_graph()
	_setup_studio_environment()
	_setup_studio_lights()
	_setup_camera()
	_build_ground_base()
	_build_from_hierarchy(_graph.get("hierarchy", []))
	_setup_label_overlay()


func _parse_args() -> void:
	var args := OS.get_cmdline_user_args()
	for i in range(args.size()):
		if args[i] == "--capture-qa" and i + 1 < args.size():
			_qa_path = args[i + 1]
		elif args[i] == "--clean":
			_show_labels = false
		elif args[i] == "--labels":
			_show_labels = true


func _load_graph() -> void:
	var f := FileAccess.open(GRAPH_PATH, FileAccess.READ)
	if f == null:
		push_error("Cannot open semantic scene graph: " + GRAPH_PATH)
		return
	var txt := f.get_as_text()
	f.close()
	var parsed = JSON.parse_string(txt)
	if typeof(parsed) == TYPE_DICTIONARY:
		_graph = parsed
		var cam: Dictionary = _graph.get("camera", {})
		if cam.has("pos"):
			_cam_home_pos = _v3(cam["pos"])
		if cam.has("target"):
			_cam_home_target = _v3(cam["target"])
		if cam.has("fov_deg"):
			_cam_fov = float(cam["fov_deg"])


func _v3(arr) -> Vector3:
	return Vector3(float(arr[0]), float(arr[1]), float(arr[2]))


func _grey_mat(tone: float) -> StandardMaterial3D:
	var key := int(round(clamp(tone, 0.25, 0.96) * 100.0))
	if _mat_cache.has(key):
		return _mat_cache[key]
	var g := float(key) / 100.0
	var m := StandardMaterial3D.new()
	# Pure neutral architectural cardboard/clay greyscale (zero chroma!)
	m.albedo_color = Color(g, g, g)
	m.roughness = 0.92
	m.metallic = 0.0
	_mat_cache[key] = m
	return m


func _setup_studio_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var psky := ProceduralSkyMaterial.new()
	# Neutral grey architectural studio dome
	psky.sky_top_color = Color(0.46, 0.48, 0.52)
	psky.sky_horizon_color = Color(0.68, 0.70, 0.73)
	psky.ground_bottom_color = Color(0.40, 0.42, 0.45)
	psky.ground_horizon_color = Color(0.64, 0.66, 0.69)
	psky.sun_angle_max = 0.0
	sky.sky_material = psky
	env.sky = sky

	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.86
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.56, 0.57, 0.59)
	env.ambient_light_energy = 0.44

	# Strong crisp SSAO so every cardboard fold, edge, corner & step reads clearly!
	env.ssao_enabled = true
	env.ssao_radius = 1.2
	env.ssao_intensity = 2.35
	env.ssao_power = 1.5

	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_light_color = Color(0.62, 0.64, 0.67)
	env.fog_density = 0.0032
	env.fog_sky_affect = 0.0

	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)


func _setup_studio_lights() -> void:
	# Neutral white studio key light matching moonlight direction (-42°, -28°) for honest silhouette shadows
	var key := DirectionalLight3D.new()
	key.light_color = Color(0.99, 0.99, 1.0)
	key.light_energy = 0.92
	key.shadow_enabled = true
	key.shadow_bias = 0.03
	key.shadow_normal_bias = 1.0
	key.directional_shadow_max_distance = 130.0
	key.rotation_degrees = Vector3(-42.0, -28.0, 0.0)
	add_child(key)

	# Soft neutral studio fill light from opposite side so dark creases remain legible
	var fill := DirectionalLight3D.new()
	fill.light_color = Color(0.90, 0.91, 0.94)
	fill.light_energy = 0.34
	fill.shadow_enabled = false
	fill.rotation_degrees = Vector3(-25.0, 140.0, 0.0)
	add_child(fill)


func _setup_camera() -> void:
	_camera = Camera3D.new()
	_camera.fov = _cam_fov
	_camera.near = 0.1
	_camera.far = 260.0
	_camera.current = true
	add_child(_camera)
	_reset_camera()


func _reset_camera() -> void:
	_camera.position = _cam_home_pos
	_camera.look_at(_cam_home_target, Vector3.UP)
	_yaw = _camera.rotation.y
	_pitch = _camera.rotation.x


func _build_ground_base() -> void:
	# Expansive neutral cardboard ground table
	_add_box(Vector3(0.0, -0.25, -14.0), Vector3(130.0, 0.5, 130.0), 0.78)


# =============================================================================
# RECURSIVE SEMANTIC SCENE GRAPH -> CARDBOARD GEOMETRY BUILDER
# =============================================================================

func _build_from_hierarchy(nodes: Array) -> void:
	for item in nodes:
		var n: Dictionary = item
		var cb: Dictionary = n.get("cardboard", {})
		var shape: String = cb.get("shape", "none")
		var tone: float = float(cb.get("grey_tone", 0.70))
		var params: Dictionary = cb.get("params", {})
		var tr: Dictionary = n.get("transform", {})
		var pos := _v3(tr.get("pos", [0, 0, 0]))
		var sz := _v3(tr.get("size", [1, 1, 1]))
		var rot := _v3(tr.get("rot_deg", [0, 0, 0]))

		var anchor_pos := _spawn_cardboard_shape(shape, pos, sz, rot, tone, params)

		if bool(n.get("label_in_overview", false)) and n.get("image_pin", null) != null:
			_label_anchors.append({
				"code": str(n.get("code", "")),
				"name": str(n.get("name", "")),
				"category": str(n.get("category", "prop")),
				"world_pos": anchor_pos,
			})

		if n.has("children") and typeof(n["children"]) == TYPE_ARRAY:
			_build_from_hierarchy(n["children"])


func _spawn_cardboard_shape(
	shape: String,
	pos: Vector3,
	sz: Vector3,
	rot: Vector3,
	tone: float,
	params: Dictionary,
) -> Vector3:
	match shape:
		"group", "none":
			return pos + Vector3(0.0, sz.y * 0.45, 0.0)
		"box":
			_add_box(pos, sz, tone, rot)
			return pos
		"gable_prism":
			var axis: String = str(params.get("ridge_axis", "x"))
			_add_gable_prism(pos, sz, axis, tone)
			return pos + Vector3(0.0, sz.y * 0.15, 0.0)
		"terrace_steps":
			_add_box(pos, sz, tone)
			var steps := int(params.get("steps", 3))
			var sw := float(params.get("step_w", 1.15))
			for i in range(steps):
				var frac := float(steps - i) / float(steps + 1)
				var sh := sz.y * frac
				var sx := pos.x + sz.x * 0.5 + sw * (float(i) + 0.5)
				_add_box(Vector3(sx, sh * 0.5, pos.z + float(i) * 0.5), Vector3(sw, sh, sz.z - float(i) * 1.1), tone - 0.02 * i)
			return Vector3(pos.x + sz.x * 0.5 + 1.4, 0.5, pos.z - 0.5)
		"cliff_terrace":
			_build_mine_cliff_cardboard(pos, sz, tone)
			return pos + Vector3(-1.5, 1.4, 2.8)
		"mine_portal":
			_build_mine_portal_cardboard(pos, sz, tone)
			return pos + Vector3(0.0, 0.9, 0.4)
		"minecart":
			_build_minecart_cardboard(pos, rot, tone)
			return pos + Vector3(0.0, 0.35, 0.0)
		"barrel_pair":
			_add_cyl(pos + Vector3(-0.38, 0.0, 0.0), 0.34, 0.88, tone)
			_add_cyl(pos + Vector3(0.38, -0.04, 0.22), 0.32, 0.80, tone + 0.04)
			return pos + Vector3(0.0, 0.35, 0.0)
		"rail_curve":
			_build_rail_curve_cardboard(tone)
			return Vector3(0.2, 0.2, 9.6)
		"pine_tiers":
			_build_pine_cardboard(pos, sz.y / 6.8, tone)
			return pos + Vector3(0.0, sz.y * 0.48, 0.0)
		"pine_cluster":
			var pspecs := [
				[Vector3(-14.0, 3.6, 5.4), 0.96],
				[Vector3(-17.8, 4.4, 2.4), 1.06],
				[Vector3(-12.2, 3.2, 3.0), 0.86],
				[Vector3(-19.5, 4.8, -3.0), 1.18],
				[Vector3(-15.0, 4.0, -1.6), 0.90],
			]
			for ps in pspecs:
				_build_pine_cardboard(ps[0], ps[1], tone)
			return Vector3(-14.0, 6.2, 5.4)
		"window_pair":
			for dx in [-1.55, 1.15]:
				_add_box(pos + Vector3(dx, 0.0, 0.05), Vector3(1.25, 1.48, 0.22), 0.44)
				_add_box(pos + Vector3(dx, 0.0, 0.14), Vector3(1.05, 1.26, 0.10), 0.92)
			# Round attic window on +X street gable of Left Factory
			_add_cyl(Vector3(-4.95, 11.1, -1.6), 0.66, 0.24, 0.44, Vector3(0, 0, 90))
			_add_cyl(Vector3(-4.88, 11.1, -1.6), 0.50, 0.12, 0.92, Vector3(0, 0, 90))
			return pos + Vector3(-0.2, 0.1, 0.2)
		"copper_pipes":
			_build_left_copper_pipes_cardboard(tone)
			return Vector3(-8.25, 5.3, 4.1)
		"gear_set_left":
			# 1 large front cogwheel (+Z) + 2 meshed street-side cogwheels (+X)
			_build_gear_cardboard(Vector3(-6.35, 5.8, 2.98), 1.22, Vector3(90, 0, 0), tone)
			_build_gear_cardboard(Vector3(-4.92, 5.7, 0.95), 1.24, Vector3(0, 0, 90), tone)
			_build_gear_cardboard(Vector3(-4.92, 5.6, -1.05), 0.88, Vector3(0, 0, 90), tone)
			return Vector3(-6.35, 5.8, 3.2)
		"gear_set_right":
			_build_gear_cardboard(Vector3(4.92, 5.65, 0.12), 1.12, Vector3(0, 0, 90), tone)
			_build_gear_cardboard(Vector3(4.92, 5.65, -1.72), 0.86, Vector3(0, 0, 90), tone)
			return Vector3(4.92, 5.65, -0.7)
		"entry_stairs":
			var d_str: String = str(params.get("dir", "-x"))
			_build_entry_stairs_cardboard(pos, d_str, tone)
			return pos + Vector3(0.0, 0.85, -0.45)
		"skybridge_assembly":
			_build_skybridge_cardboard(pos, sz, tone)
			return pos + Vector3(0.0, 1.75, 1.4)
		"right_chimneys":
			# Large brick chimney + twin iron smokestacks
			_add_box(Vector3(8.7, 13.4, 0.1), Vector3(1.35, 3.6, 1.35), tone)
			_add_box(Vector3(8.7, 15.3, 0.1), Vector3(1.56, 0.28, 1.56), tone - 0.06)
			_add_cyl(Vector3(10.55, 13.0, -0.4), 0.26, 3.4, tone - 0.08)
			_add_cyl(Vector3(11.2, 12.8, -0.15), 0.22, 3.0, tone - 0.08)
			return Vector3(9.3, 14.8, 0.1)
		"copper_manifold":
			_build_right_copper_manifold_cardboard(pos, tone)
			return pos + Vector3(-0.3, 0.1, 0.45)
		"dormer":
			_add_box(pos, Vector3(2.2, 1.45, 1.9), tone - 0.08)
			_add_gable_prism(pos + Vector3(-0.1, 1.25, 0.0), Vector3(2.55, 1.05, 2.2), "x", tone + 0.06)
			_add_box(pos + Vector3(-1.12, 0.05, 0.0), Vector3(0.14, 0.92, 0.88), 0.92)
			return pos + Vector3(-0.6, 0.4, 0.0)
		"round_window":
			_add_cyl(pos, 0.72, 0.24, 0.44, Vector3(90, 0, 0))
			_add_cyl(pos + Vector3(0, 0, 0.08), 0.56, 0.12, 0.92, Vector3(90, 0, 0))
			_add_box(pos + Vector3(0, 0, 0.14), Vector3(1.12, 0.10, 0.08), 0.42)
			_add_box(pos + Vector3(0, 0, 0.14), Vector3(0.10, 1.12, 0.08), 0.42)
			return pos + Vector3(0, 0, 0.2)
		"shuttered_window":
			# Front 6-pane window w/ shutters + 3 street-side windows on Front-Right Workshop
			_add_box(pos, Vector3(1.48, 1.62, 0.22), 0.44)
			_add_box(pos + Vector3(0, 0, 0.09), Vector3(1.26, 1.40, 0.08), 0.92)
			_add_box(pos + Vector3(-0.98, 0, 0.05), Vector3(0.40, 1.56, 0.12), 0.50)
			_add_box(pos + Vector3(0.98, 0, 0.05), Vector3(0.40, 1.56, 0.12), 0.50)
			# Street-side (-X) windows
			for wz in [7.0, 9.95]:
				_add_box(Vector3(6.05, 5.05, wz), Vector3(0.20, 1.38, 1.22), 0.44)
				_add_box(Vector3(5.98, 5.05, wz), Vector3(0.08, 1.18, 1.02), 0.92)
			_add_box(Vector3(6.05, 1.75, 9.55), Vector3(0.20, 1.32, 1.18), 0.44)
			_add_box(Vector3(5.98, 1.75, 9.55), Vector3(0.08, 1.12, 0.98), 0.92)
			return pos + Vector3(0, 0, 0.2)
		"garland_arcs":
			_build_double_loop_garland_cardboard(Vector3(6.2, 6.75, 12.32), Vector3(12.2, 6.75, 12.32), 0.55, 2, tone)
			_build_double_loop_garland_cardboard(Vector3(5.98, 6.75, 5.3), Vector3(5.98, 6.75, 12.0), 0.45, 2, tone)
			_build_double_loop_garland_cardboard(Vector3(5.98, 3.30, 5.3), Vector3(5.98, 3.30, 12.0), 0.36, 2, tone)
			_build_double_loop_garland_cardboard(Vector3(6.6, 2.96, 14.55), Vector3(11.8, 2.96, 14.55), 0.32, 2, tone)
			return pos + Vector3(0, -0.1, 0.25)
		"porch_assembly":
			_build_porch_cardboard(pos, tone)
			return pos + Vector3(0.0, -0.2, 1.2)
		"sloped_awning":
			_build_sloped_awning_cardboard(pos, sz, tone)
			return pos + Vector3(0.0, 0.2, 0.8)
		"crate_row":
			# Stacked timber logs beside porch + braced crates + chests + gifts
			_add_box(Vector3(5.9, 0.22, 12.9), Vector3(0.55, 0.44, 1.55), 0.56)
			_add_box(Vector3(5.45, 0.52, 11.4), Vector3(1.04, 1.04, 1.04), 0.62)
			_add_box(Vector3(5.45, 1.25, 11.4), Vector3(0.50, 0.42, 0.50), 0.84)
			_add_box(Vector3(5.4, 0.44, 10.0), Vector3(0.90, 0.88, 0.90), 0.54)
			_add_box(Vector3(5.4, 1.14, 10.0), Vector3(0.80, 0.52, 0.82), 0.58)
			_add_box(Vector3(5.5, 0.46, 8.3), Vector3(0.95, 0.92, 1.65), 0.62)
			_add_box(Vector3(5.5, 1.14, 8.5), Vector3(0.54, 0.44, 0.54), 0.82)
			return Vector3(5.45, 1.1, 11.4)
		"road_plane":
			_add_box(Vector3(0.65, 0.03, -8.0), Vector3(11.8, 0.06, 72.0), 0.54)
			return Vector3(1.4, 0.15, 16.8)
		"snow_drifts":
			# Sculpted grey cardboard snow-drift pads encroaching over BOTH road edges (Yellow Circle!)
			_add_box(Vector3(6.4, 0.11, 14.4), Vector3(3.8, 0.18, 3.6), 0.80, Vector3(0, -10, 0))
			_add_box(Vector3(5.5, 0.09, 10.4), Vector3(2.4, 0.14, 4.2), 0.80, Vector3(0, 6, 0))
			_add_box(Vector3(-4.5, 0.10, 9.0), Vector3(3.4, 0.16, 5.0), 0.80, Vector3(0, 8, 0))
			return Vector3(6.6, 0.25, 14.8)
		"cottage_row_left":
			for cs in [[-13.5, 0.98], [-22.5, 0.90], [-31.0, 0.84], [-39.0, 0.78]]:
				var sc: float = cs[1]
				var zp: float = cs[0]
				_build_cottage_cardboard(Vector3(-6.2, 0.0, zp), sc, tone)
			return Vector3(-5.8, 5.2, -13.5)
		"cottage_row_right":
			for cs in [[-14.5, 0.98], [-23.5, 0.92], [-32.0, 0.86], [-40.0, 0.80]]:
				var sc: float = cs[1]
				var zp: float = cs[0]
				_build_cottage_cardboard(Vector3(6.2, 0.0, zp), sc, tone)
			return Vector3(5.8, 5.2, -14.5)
		"elf_hero":
			_build_hero_elf_cardboard(pos, rot, tone)
			return pos + Vector3(0.0, 1.45, 0.0)
		"elf_worker":
			_build_worker_elf_cardboard(pos, rot, tone)
			return pos + Vector3(0.0, 0.95, 0.0)
		"cart_team":
			_build_cart_team_cardboard(pos, rot, tone)
			return pos + Vector3(0.0, 1.15, 0.0)
		"elf_crowd":
			for ew in [
				[Vector3(2.9, 0.08, 9.2), 180.0],
				[Vector3(2.1, 0.08, 4.2), 170.0],
				[Vector3(4.9, 0.08, 7.6), -90.0],
				[Vector3(2.35, 0.08, -5.2), 0.0],
				[Vector3(-1.3, 0.08, -5.8), 180.0],
			]:
				_build_worker_elf_cardboard(ew[0], Vector3(0, ew[1], 0), tone)
			return Vector3(2.6, 1.05, 8.2)
		"mountain_massif":
			_build_mountain_cardboard(pos, sz, rot, tone)
			return pos + Vector3(0.0, sz.y * 0.88, 0.0)
		"sky_marker":
			return pos + Vector3(0.0, 6.0, 0.0)
		_:
			_add_box(pos, sz, tone, rot)
			return pos


# =============================================================================
# CARDBOARD PRIMITIVE HELPERS (ALL PURE MONOCHROME GREY)
# =============================================================================

func _add_box(pos: Vector3, sz: Vector3, tone: float, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = sz
	bm.material = _grey_mat(tone)
	mi.mesh = bm
	mi.position = pos
	mi.rotation_degrees = rot_deg
	add_child(mi)
	return mi


func _add_cyl(pos: Vector3, radius: float, height: float, tone: float, rot_deg: Vector3 = Vector3.ZERO, segs: int = 16) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = radius
	cm.bottom_radius = radius
	cm.height = height
	cm.radial_segments = segs
	cm.material = _grey_mat(tone)
	mi.mesh = cm
	mi.position = pos
	mi.rotation_degrees = rot_deg
	add_child(mi)
	return mi


func _add_gable_prism(center: Vector3, sz: Vector3, ridge_axis: String, tone: float) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var hw := sz.x * 0.5
	var hh := sz.y * 0.5
	var hd := sz.z * 0.5

	if ridge_axis == "x":
		# Ridge runs along X; triangular gable faces at -X and +X
		var p_fl := Vector3(-hw, -hh, hd)
		var p_fr := Vector3(hw, -hh, hd)
		var p_bl := Vector3(-hw, -hh, -hd)
		var p_br := Vector3(hw, -hh, -hd)
		var p_tl := Vector3(-hw, hh, 0.0)
		var p_tr := Vector3(hw, hh, 0.0)
		_tri_quad(st, p_fl, p_fr, p_tr, p_tl)  # front slope (+Z)
		_tri_quad(st, p_br, p_bl, p_tl, p_tr)  # back slope (-Z)
		_tri_quad(st, p_bl, p_br, p_fr, p_fl)  # bottom
		_tri(st, p_bl, p_fl, p_tl)             # -X gable
		_tri(st, p_fr, p_br, p_tr)             # +X gable
	else:
		# Ridge runs along Z; triangular gable faces at +Z and -Z
		var p_fl := Vector3(-hw, -hh, hd)
		var p_fr := Vector3(hw, -hh, hd)
		var p_bl := Vector3(-hw, -hh, -hd)
		var p_br := Vector3(hw, -hh, -hd)
		var p_tf := Vector3(0.0, hh, hd)
		var p_tb := Vector3(0.0, hh, -hd)
		_tri_quad(st, p_bl, p_fl, p_tf, p_tb)  # left slope (-X)
		_tri_quad(st, p_fr, p_br, p_tb, p_tf)  # right slope (+X)
		_tri_quad(st, p_bl, p_br, p_fr, p_fl)  # bottom
		_tri(st, p_fl, p_fr, p_tf)             # +Z gable
		_tri(st, p_br, p_bl, p_tb)             # -Z gable

	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = _grey_mat(tone)
	mi.position = center
	add_child(mi)


func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3) -> void:
	st.add_vertex(a)
	st.add_vertex(b)
	st.add_vertex(c)


func _tri_quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	_tri(st, a, b, c)
	_tri(st, a, c, d)


func _build_mine_cliff_cardboard(pos: Vector3, sz: Vector3, tone: float) -> void:
	# Left & back rock blocks framing the carved mine portal recess + stepped snowy upper terrace
	_add_box(Vector3(-17.8, 1.9, 6.8), Vector3(7.6, 3.8, 9.6), tone)
	_add_box(Vector3(-12.0, 2.0, 6.0), Vector3(5.6, 4.0, 6.2), tone)
	_add_box(Vector3(-15.5, 4.2, 4.2), Vector3(11.0, 1.2, 8.6), tone + 0.24)
	_add_box(Vector3(-11.6, 3.5, 10.6), Vector3(4.6, 1.0, 3.0), tone + 0.14)
	# Dark cave interior back block
	_add_box(Vector3(-11.6, 1.4, 9.5), Vector3(3.4, 2.8, 0.8), 0.28)


func _build_mine_portal_cardboard(pos: Vector3, _sz: Vector3, tone: float) -> void:
	_add_box(pos + Vector3(-1.65, -0.1, 0.0), Vector3(0.38, 2.8, 0.45), tone)
	_add_box(pos + Vector3(1.65, -0.1, 0.0), Vector3(0.38, 2.8, 0.45), tone)
	_add_box(pos + Vector3(0.0, 1.35, 0.0), Vector3(4.1, 0.38, 0.56), tone)
	_add_box(pos + Vector3(0.0, 1.62, 0.0), Vector3(4.15, 0.18, 0.60), 0.84)
	# 45-deg corner braces
	_add_box(pos + Vector3(-1.15, 0.88, 0.0), Vector3(0.24, 0.95, 0.30), tone, Vector3(0, 0, -45))
	_add_box(pos + Vector3(1.15, 0.88, 0.0), Vector3(0.24, 0.95, 0.30), tone, Vector3(0, 0, 45))
	# Twin hanging wall-bracket lanterns
	for lx in [-1.30, 1.30]:
		_add_box(pos + Vector3(lx, 0.65, 0.45), Vector3(0.26, 0.40, 0.26), 0.92)


func _build_minecart_cardboard(pos: Vector3, rot: Vector3, tone: float) -> void:
	_add_box(pos, Vector3(1.28, 0.68, 1.48), tone, rot)
	_add_box(pos + Vector3(0, 0.48, 0), Vector3(0.95, 0.36, 1.05), tone + 0.08, rot)
	for wx in [-0.58, 0.58]:
		for wz in [-0.45, 0.45]:
			_add_cyl(pos + Vector3(wx, -0.45, wz), 0.20, 0.12, 0.38, Vector3(0, 0, 90))


func _build_rail_curve_cardboard(tone: float) -> void:
	var pts := [
		Vector2(-12.2, 11.45), Vector2(-8.6, 11.4), Vector2(-4.6, 11.15),
		Vector2(-1.4, 10.55), Vector2(0.35, 8.75), Vector2(0.75, 4.5),
		Vector2(0.75, -10.0), Vector2(0.75, -28.0), Vector2(0.65, -44.0),
	]
	for i in range(pts.size() - 1):
		var a: Vector2 = pts[i]
		var b: Vector2 = pts[i + 1]
		var seg_len := a.distance_to(b)
		var steps: int = maxi(2, int(seg_len / 0.62))
		var dir := (b - a).normalized()
		var yaw := rad_to_deg(atan2(dir.x, dir.y))
		for s in range(steps):
			var p := a.lerp(b, float(s) / float(steps))
			_add_box(Vector3(p.x, 0.09, p.y), Vector3(1.22, 0.08, 0.16), tone, Vector3(0, yaw, 0))
		# Continuous rail bars per segment
		var mid := (a + b) * 0.5
		var perp := Vector2(-dir.y, dir.x)
		for side: float in [-0.42, 0.42]:
			var rp: Vector2 = mid + perp * side
			_add_box(Vector3(rp.x, 0.15, rp.y), Vector3(0.08, 0.10, seg_len + 0.1), tone + 0.16, Vector3(0, yaw, 0))


func _build_pine_cardboard(pos: Vector3, sc: float, tone: float) -> void:
	_add_cyl(pos + Vector3(0, 0.9 * sc, 0), 0.28 * sc, 1.8 * sc, 0.44)
	var tiers := [[1.5, 1.9, 1.3], [2.5, 1.6, 1.2], [3.5, 1.3, 1.1], [4.4, 0.98, 1.0], [5.2, 0.66, 0.9], [5.9, 0.36, 0.85]]
	for t in tiers:
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = t[1] * 0.22 * sc
		cm.bottom_radius = t[1] * sc
		cm.height = t[2] * sc
		cm.radial_segments = 8
		cm.material = _grey_mat(tone)
		mi.mesh = cm
		mi.position = pos + Vector3(0, t[0] * sc, 0)
		add_child(mi)


func _build_left_copper_pipes_cardboard(tone: float) -> void:
	# Main vertical flanged pipe + elbow into wall
	_add_cyl(Vector3(-8.25, 4.7, 4.0), 0.42, 3.4, tone)
	for fy in [3.8, 4.85, 5.75]:
		_add_cyl(Vector3(-8.25, fy, 4.0), 0.54, 0.14, tone + 0.10)
	_add_box(Vector3(-8.25, 6.4, 4.0), Vector3(0.92, 0.92, 0.92), tone)
	_add_cyl(Vector3(-8.25, 6.4, 3.2), 0.38, 1.6, tone, Vector3(90, 0, 0))
	# Secondary feeder pipe curving up into front cogwheel hub
	_add_cyl(Vector3(-6.6, 3.6, 3.65), 0.26, 4.0, tone)
	_add_cyl(Vector3(-6.6, 5.6, 3.25), 0.24, 0.9, tone, Vector3(90, 0, 0))
	_add_cyl(Vector3(-7.3, 1.65, 3.65), 0.25, 1.4, tone, Vector3(0, 0, 90))


func _build_gear_cardboard(pos: Vector3, radius: float, rot_deg: Vector3, tone: float) -> void:
	var grp := Node3D.new()
	grp.position = pos
	grp.rotation_degrees = rot_deg
	add_child(grp)
	var cm := CylinderMesh.new()
	cm.top_radius = radius
	cm.bottom_radius = radius
	cm.height = 0.22
	cm.radial_segments = 16
	cm.material = _grey_mat(tone)
	var mi := MeshInstance3D.new()
	mi.mesh = cm
	grp.add_child(mi)
	# Central hub boss
	var hub := CylinderMesh.new()
	hub.top_radius = radius * 0.28
	hub.bottom_radius = radius * 0.28
	hub.height = 0.36
	hub.radial_segments = 12
	hub.material = _grey_mat(tone - 0.16)
	var mh := MeshInstance3D.new()
	mh.mesh = hub
	grp.add_child(mh)


func _build_entry_stairs_cardboard(pos: Vector3, dir: String, tone: float) -> void:
	var sgn := 1.0 if dir == "+x" else -1.0
	for s in range(4):
		var step_h := 0.56 - float(s) * 0.14
		_add_box(Vector3(pos.x + sgn * float(s) * 0.30, step_h * 0.5, pos.z), Vector3(0.42, step_h, 2.2 + float(s) * 0.12), tone - 0.03 * s)
	# Recessed door slab + twin wall lanterns
	_add_box(Vector3(pos.x - sgn * 0.22, 1.55, pos.z), Vector3(0.18, 2.2, 1.3), 0.44)
	for lz in [-0.95, 0.95]:
		_add_box(Vector3(pos.x + sgn * 0.25, 2.45, pos.z + lz), Vector3(0.24, 0.38, 0.24), 0.92)


func _build_skybridge_cardboard(pos: Vector3, sz: Vector3, tone: float) -> void:
	# Deck + parapet + 6 colonnade posts + curved end corbel brackets + gable roof + 6 gift cubes
	_add_box(pos, Vector3(sz.x, 0.42, sz.z), tone - 0.12)
	for px in [-4.6, -2.75, -0.92, 0.92, 2.75, 4.6]:
		for pz in [-1.22, 1.22]:
			_add_box(pos + Vector3(px, 1.3, pz), Vector3(0.22, 2.2, 0.22), tone - 0.14)
	for pz in [-1.22, 1.22]:
		_add_box(pos + Vector3(0, 0.72, pz), Vector3(sz.x, 0.16, 0.14), tone - 0.10)
		_add_box(pos + Vector3(0, 2.35, pz), Vector3(sz.x, 0.22, 0.20), tone - 0.14)
	# Curved open end corbel arch brackets
	for i in range(15):
		var u := (float(i) / 14.0) * 2.0 - 1.0
		var drop := u * u * 2.05
		_add_box(pos + Vector3(u * 4.85, -0.35 - drop * 0.55, 0.0), Vector3(0.72, 0.28 + drop * 0.24, sz.z * 0.9), tone - 0.16)
	# Pitched gallery roof
	_add_gable_prism(pos + Vector3(0, 2.95, 0), Vector3(sz.x + 0.3, 1.05, sz.z + 0.35), "x", tone + 0.14)
	# 6 cardboard gift cubes riding conveyor
	for i in range(6):
		var gx := -4.0 + float(i) * 1.6
		var gh := 0.72 + float(i % 2) * 0.22
		_add_box(pos + Vector3(gx, 0.22 + gh * 0.5, 0.05), Vector3(0.68, gh, 0.68), 0.84)


func _build_right_copper_manifold_cardboard(pos: Vector3, tone: float) -> void:
	_add_cyl(pos + Vector3(0.0, -0.45, 0.0), 0.48, 2.35, tone)
	_add_cyl(pos + Vector3(0.15, 0.0, -0.72), 0.20, 3.2, tone)
	_add_cyl(pos + Vector3(0.10, -0.2, 0.72), 0.18, 2.7, tone)
	_add_cyl(pos + Vector3(0.12, 0.85, 0.0), 0.16, 1.5, tone, Vector3(90, 0, 0))
	_add_cyl(pos + Vector3(-0.52, -0.05, 0.0), 0.30, 0.10, tone + 0.14, Vector3(0, 0, 90))


func _build_double_loop_garland_cardboard(a: Vector3, b: Vector3, sag: float, loops: int, tone: float) -> void:
	var segs := 20
	for i in range(segs + 1):
		var t := float(i) / float(segs)
		var drop: float = absf(sin(t * PI * float(loops))) * sag
		var p := a.lerp(b, t) - Vector3(0, drop, 0)
		_add_box(p, Vector3(0.14, 0.14, 0.14), tone - 0.22)
	# Central bow marker at crest
	var mid := a.lerp(b, 0.5)
	_add_box(mid + Vector3(0, 0.05, 0.06), Vector3(0.45, 0.32, 0.18), tone)


func _build_porch_cardboard(pos: Vector3, tone: float) -> void:
	# Raised stone deck + 4 front steps + 4 columns + railings + double door + gift
	_add_box(Vector3(9.2, 0.30, 13.45), Vector3(5.8, 0.60, 2.5), tone - 0.06)
	for s in range(4):
		var sh := 0.52 - float(s) * 0.13
		_add_box(Vector3(9.2, sh * 0.5, 14.9 + float(s) * 0.44), Vector3(3.1, sh, 0.44), tone - 0.04 * s)
	for cx in [6.62, 8.02, 10.38, 11.78]:
		_add_box(Vector3(cx, 1.85, 14.42), Vector3(0.24, 2.6, 0.24), 0.46)
	for rx in [7.32, 11.08]:
		_add_box(Vector3(rx, 1.35, 14.42), Vector3(1.38, 0.14, 0.12), 0.46)
	_add_box(Vector3(6.62, 1.35, 13.4), Vector3(0.12, 0.14, 2.1), 0.46)
	_add_box(Vector3(9.2, 1.75, 12.22), Vector3(1.55, 2.4, 0.18), 0.44)
	_add_box(Vector3(10.05, 2.75, 14.2), Vector3(0.26, 0.40, 0.26), 0.92)
	_add_box(Vector3(10.8, 0.95, 13.4), Vector3(0.85, 0.72, 0.85), 0.84)


func _build_sloped_awning_cardboard(pos: Vector3, sz: Vector3, tone: float) -> void:
	var steps := 8
	for i in range(steps):
		var t := float(i) / float(steps - 1)
		var ay := pos.y + 0.32 - t * 0.66
		var az := pos.z - sz.z * 0.5 + t * sz.z
		_add_box(Vector3(pos.x, ay, az), Vector3(sz.x, 0.18, sz.z / float(steps) + 0.05), tone if t > 0.65 or t < 0.25 else tone - 0.16)


func _build_cottage_cardboard(pos: Vector3, sc: float, tone: float) -> void:
	_add_box(pos + Vector3(0, 2.8 * sc, 0), Vector3(5.4 * sc, 5.6 * sc, 6.2 * sc), tone)
	_add_gable_prism(pos + Vector3(0, 6.8 * sc, 0), Vector3(5.9 * sc, 2.5 * sc, 6.6 * sc), "z", tone + 0.12)
	_add_box(pos + Vector3(1.2 * sc, 7.6 * sc, 0), Vector3(0.85 * sc, 2.4 * sc, 0.85 * sc), tone - 0.10)


func _build_hero_elf_cardboard(pos: Vector3, rot: Vector3, tone: float) -> void:
	var grp := Node3D.new()
	grp.position = pos
	grp.rotation_degrees = rot
	add_child(grp)
	var add_local := func(lp: Vector3, ls: Vector3, lt: float):
		var m := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = ls
		bm.material = _grey_mat(lt)
		m.mesh = bm
		m.position = lp
		grp.add_child(m)
	# Boots & legs
	add_local.call(Vector3(-0.22, 0.26, 0.0), Vector3(0.30, 0.52, 0.38), tone - 0.18)
	add_local.call(Vector3(0.22, 0.26, 0.0), Vector3(0.30, 0.52, 0.38), tone - 0.18)
	# Tunic body
	add_local.call(Vector3(0.0, 0.98, 0.0), Vector3(0.76, 0.92, 0.46), tone - 0.06)
	# Stitched explorer backpack + top rolled bedroll!
	add_local.call(Vector3(0.0, 1.05, 0.36), Vector3(0.68, 0.72, 0.30), tone - 0.14)
	add_local.call(Vector3(0.0, 1.44, 0.36), Vector3(0.72, 0.20, 0.24), tone + 0.08)
	# Left & Right arms + hanging brass lantern!
	add_local.call(Vector3(-0.48, 1.08, 0.0), Vector3(0.24, 0.62, 0.26), tone - 0.06)
	add_local.call(Vector3(0.50, 1.02, -0.04), Vector3(0.26, 0.62, 0.26), tone - 0.06)
	add_local.call(Vector3(0.58, 0.46, -0.06), Vector3(0.30, 0.48, 0.30), 0.94)
	# Head + Knit cuffed elf cap w/ left pom-pom
	add_local.call(Vector3(0.0, 1.66, 0.0), Vector3(0.56, 0.52, 0.52), tone)
	add_local.call(Vector3(0.0, 2.02, 0.0), Vector3(0.66, 0.24, 0.64), tone + 0.12)
	add_local.call(Vector3(-0.04, 2.26, 0.04), Vector3(0.54, 0.34, 0.54), tone - 0.08)
	add_local.call(Vector3(-0.32, 2.34, 0.24), Vector3(0.22, 0.22, 0.22), 0.88)


func _build_worker_elf_cardboard(pos: Vector3, rot: Vector3, tone: float) -> void:
	_add_box(pos + Vector3(0, 0.45, 0), Vector3(0.46, 0.90, 0.36), tone - 0.06, rot)
	_add_box(pos + Vector3(0, 1.05, 0), Vector3(0.38, 0.36, 0.36), tone + 0.04, rot)
	_add_box(pos + Vector3(0, 1.32, 0), Vector3(0.32, 0.26, 0.36), tone - 0.10, rot)


func _build_cart_team_cardboard(pos: Vector3, rot: Vector3, tone: float) -> void:
	var grp := Node3D.new()
	grp.position = pos
	grp.rotation_degrees = rot
	add_child(grp)
	var add_l := func(lp: Vector3, ls: Vector3, lt: float):
		var m := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = ls
		bm.material = _grey_mat(lt)
		m.mesh = bm
		m.position = lp
		grp.add_child(m)
	# Cart bed + gifts + 2 wheels + 2 elves
	add_l.call(Vector3(0, 0.52, 0), Vector3(0.92, 0.46, 1.24), tone - 0.12)
	add_l.call(Vector3(-0.18, 0.94, -0.18), Vector3(0.42, 0.44, 0.42), tone + 0.10)
	add_l.call(Vector3(0.20, 0.98, 0.20), Vector3(0.42, 0.50, 0.42), tone + 0.06)
	for wx in [-0.52, 0.52]:
		var wm := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.30
		cm.bottom_radius = 0.30
		cm.height = 0.09
		cm.material = _grey_mat(0.42)
		wm.mesh = cm
		wm.position = Vector3(wx, 0.30, 0)
		wm.rotation_degrees = Vector3(0, 0, 90)
		grp.add_child(wm)
	for ez in [-1.12, 1.12]:
		add_l.call(Vector3(0, 0.55, ez), Vector3(0.44, 1.10, 0.36), tone - 0.04)
		add_l.call(Vector3(0, 1.24, ez), Vector3(0.34, 0.28, 0.34), tone + 0.06)


func _build_mountain_cardboard(pos: Vector3, sz: Vector3, rot: Vector3, tone: float) -> void:
	# Main faceted Alpine pyramid + 2 flanking shoulder peaks
	var specs := [
		[Vector3.ZERO, sz.x * 0.52, sz.y],
		[Vector3(-sz.x * 0.34, 0.0, sz.z * 0.08), sz.x * 0.34, sz.y * 0.68],
		[Vector3(sz.x * 0.32, 0.0, sz.z * 0.10), sz.x * 0.32, sz.y * 0.62],
	]
	for sp in specs:
		var mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.35
		cm.bottom_radius = sp[1]
		cm.height = sp[2]
		cm.radial_segments = 6
		cm.material = _grey_mat(tone)
		mi.mesh = cm
		mi.position = pos + sp[0] + Vector3(0, sp[2] * 0.5, 0)
		mi.rotation_degrees = rot
		add_child(mi)


# =============================================================================
# 2D PROJECTED SEMANTIC PIN LABEL OVERLAY (1-to-1 WITH CONCEPT ART MAP!)
# =============================================================================

class SemanticLabelOverlay extends Control:
	var camera: Camera3D
	var anchors: Array = []
	var show_labels := true
	var font: Font

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		font = ThemeDB.fallback_font

	func _draw() -> void:
		if not show_labels or camera == null:
			return
		var vp := get_viewport_rect().size
		for a in anchors:
			var wp: Vector3 = a["world_pos"]
			if camera.is_position_behind(wp):
				continue
			var sp := camera.unproject_position(wp)
			if sp.x < 10.0 or sp.x > vp.x - 10.0 or sp.y < 10.0 or sp.y > vp.y - 10.0:
				continue
			var code: String = a["code"]
			var col: Color = CAT_COLORS.get(a["category"], Color(0.95, 0.95, 0.95))
			var tw := float(code.length()) * 10.0 + 14.0
			var th := 24.0
			var rect := Rect2(sp.x - tw * 0.5, sp.y - th * 0.5, tw, th)
			draw_rect(rect, Color(0.05, 0.08, 0.13, 0.88), true)
			draw_rect(rect, col, false, 2.0)
			draw_string(font, Vector2(rect.position.x + 6.0, rect.position.y + 17.0), code, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, col)

		# Clean top title bar in labeled mode
		var bar := Rect2(14, 12, 740, 30)
		draw_rect(bar, Color(0.05, 0.08, 0.13, 0.84), true)
		draw_string(
			font,
			Vector2(24, 32),
			"GODOT 4 GREYBOX CARDBOARD MODEL  ·  DRIVEN BY north_pole_street_vista.json  (Press L to toggle labels)",
			HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.92, 0.96, 1.0)
		)


func _setup_label_overlay() -> void:
	_overlay_canvas = CanvasLayer.new()
	add_child(_overlay_canvas)
	_overlay_ctrl = SemanticLabelOverlay.new()
	_overlay_ctrl.camera = _camera
	_overlay_ctrl.anchors = _label_anchors
	_overlay_ctrl.show_labels = _show_labels
	_overlay_canvas.add_child(_overlay_ctrl)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed:
		var ke := event as InputEventKey
		if ke.keycode == KEY_L:
			_show_labels = not _show_labels
			_overlay_ctrl.show_labels = _show_labels
			_overlay_ctrl.queue_redraw()
		elif ke.keycode == KEY_R:
			_reset_camera()
			_overlay_ctrl.queue_redraw()
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_RIGHT or mb.button_index == MOUSE_BUTTON_LEFT:
			_is_orbiting = mb.pressed
	elif event is InputEventMouseMotion and _is_orbiting:
		var mm := event as InputEventMouseMotion
		_yaw -= mm.relative.x * 0.004
		_pitch = clamp(_pitch - mm.relative.y * 0.004, -1.2, 1.2)
		_camera.rotation = Vector3(_pitch, _yaw, 0.0)
		_overlay_ctrl.queue_redraw()


func _process(delta: float) -> void:
	if _qa_path != "":
		_qa_frames += 1
		_overlay_ctrl.queue_redraw()
		if _qa_frames >= _qa_wait:
			var img := get_viewport().get_texture().get_image()
			var err := img.save_png(_qa_path)
			print("GREYBOX_CAPTURED ", _qa_path, " ", img.get_width(), "x", img.get_height(), " labels=", _show_labels, " err=", err)
			get_tree().quit(0)
		return

	var move := Vector3.ZERO
	if Input.is_key_pressed(KEY_W): move.z -= 1.0
	if Input.is_key_pressed(KEY_S): move.z += 1.0
	if Input.is_key_pressed(KEY_A): move.x -= 1.0
	if Input.is_key_pressed(KEY_D): move.x += 1.0
	if move.length_squared() > 0.01:
		_camera.position += (_camera.basis * move.normalized()) * 10.0 * delta
		_overlay_ctrl.queue_redraw()
