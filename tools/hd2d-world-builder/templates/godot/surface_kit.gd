extends RefCounted
## Copy this file and both pixel_*.gdshader files together. Keep one kit per reflecting plane.
const GroundShader = preload("pixel_ground.gdshader")
const WaterShader = preload("pixel_water.gdshader")
var viewport: SubViewport
var mirror_camera: Camera3D
var plane_y := 0.
var mirror_material: ShaderMaterial
var gain := 0.
var mirror_height := 256

static func ground(texture: Texture2D, paths: Array = [], options: Dictionary = {}) -> ShaderMaterial:
    if texture == null:
        push_error("A tileable base texture is required")
        return null
    var segments := PackedVector4Array()
    for path in paths:
        for i in range(1,path.size()):
            var a = path[i-1]
            var b = path[i]
            if a.size()<2 or b.size()<2 or (b.size()>3 and b[3]==false):
                push_error("Use open paths of [x,z] or [x,z,y] points only")
                return null
            segments.append(Vector4(a[0],a[1],b[0],b[1]))
    if segments.size()>32:
        push_error("Simplify to 32 or fewer segments per patch, or use a painted path mask")
        return null
    var m := ShaderMaterial.new()
    m.shader = GroundShader
    for key in options: m.set_shader_parameter(key,options[key])
    m.set_shader_parameter("base_map",texture)
    m.set_shader_parameter("trail_count",segments.size())
    segments.resize(32)
    m.set_shader_parameter("trails",segments)
    return m

static func water(options: Dictionary = {}) -> ShaderMaterial:
    var m := ShaderMaterial.new()
    m.shader = WaterShader
    for key in options: m.set_shader_parameter(key,options[key])
    return m

## Horizontal water. Use a separate render layer for reflected objects, excluding the water and floor.
## The reflection pass is optional. Call sync after camera movement, and detach before reuse.
func attach(source: Camera3D, material: ShaderMaterial, water_y: float, layer_mask: int, strength := .28, height := 256) -> void:
    detach()
    if not source.is_inside_tree() or layer_mask<=0 or material == null:
        push_error("Attach to a live camera with a water material and a nonempty reflection layer")
        return
    plane_y = water_y
    mirror_material = material
    gain = clampf(strength,0.,1.)
    mirror_height = clampi(height,64,1024)
    viewport = SubViewport.new()
    viewport.name = "WaterReflection"
    viewport.world_3d = source.get_world_3d()
    viewport.positional_shadow_atlas_size = 0
    source.add_child(viewport)
    mirror_camera = Camera3D.new()
    viewport.add_child(mirror_camera)
    mirror_camera.cull_mask = layer_mask
    mirror_camera.current = true
    if source.environment:
        mirror_camera.environment = source.environment.duplicate()
        mirror_camera.environment.ssao_enabled = false
        mirror_camera.environment.glow_enabled = false
        mirror_camera.environment.fog_enabled = false
    mirror_material.set_shader_parameter("mirror",viewport.get_texture())
    sync(source)

func sync(source: Camera3D, active := true) -> void:
    if not is_instance_valid(viewport): return
    active = active and source.global_position.y>plane_y
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS if active else SubViewport.UPDATE_DISABLED
    mirror_material.set_shader_parameter("reflect_strength",gain if active else 0.)
    if not active: return
    var aspect := source.get_viewport().get_visible_rect().size.aspect()
    var target_size := Vector2i(maxi(2,roundi(mirror_height*aspect)),mirror_height)
    if viewport.size!=target_size: viewport.size = target_size
    var pose := source.global_transform
    pose.origin.y = plane_y*2.-pose.origin.y
    pose.basis.x.y *= -1.
    pose.basis.y = Vector3(-pose.basis.y.x,pose.basis.y.y,-pose.basis.y.z)
    pose.basis.z.y *= -1.
    mirror_camera.global_transform = pose
    mirror_camera.projection = source.projection
    mirror_camera.keep_aspect = source.keep_aspect
    mirror_camera.fov = source.fov
    mirror_camera.size = source.size
    mirror_camera.near = source.near
    mirror_camera.far = source.far

func detach() -> void:
    if is_instance_valid(mirror_material):
        mirror_material.set_shader_parameter("reflect_strength",0.)
        mirror_material.set_shader_parameter("mirror",null)
    if is_instance_valid(viewport): viewport.queue_free()
    viewport = null
    mirror_camera = null
    mirror_material = null
