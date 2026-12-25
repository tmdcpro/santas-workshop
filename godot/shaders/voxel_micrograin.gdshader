shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

uniform float roughness_val : hint_range(0.0, 1.0) = 0.88;
uniform float metallic_val : hint_range(0.0, 1.0) = 0.0;
uniform float voxel_step : hint_range(0.02, 0.25) = 0.055;
uniform float grain_strength : hint_range(0.0, 0.15) = 0.052;
uniform float bevel_strength : hint_range(0.0, 0.12) = 0.038;

varying vec3 v_world_pos;
varying vec3 v_world_nrm;

float hash31(vec3 p) {
	p = fract(p * vec3(443.8975, 397.2973, 491.1871));
	p += dot(p.zxy, p.yxz + 19.19);
	return fract(p.x * p.y * p.z);
}

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	// Nudge slightly inward along normal so all 6 faces of the same 3D micro-cube share identical cell ID!
	vec3 sample_p = v_world_pos - v_world_nrm * (voxel_step * 0.12);
	vec3 cell = floor(sample_p / voxel_step);
	vec3 f = fract(sample_p / voxel_step);

	// Deterministic per-micro-cube organic tone variation (restores MagicaVoxel individuality across greedy quads!)
	float rnd = hash31(cell) * 2.0 - 1.0;
	// Subtle fine micro-grain at half-voxel scale for rich stone/wood/snow tactility
	float rnd_fine = hash31(floor(sample_p / (voxel_step * 0.5))) * 2.0 - 1.0;

	// Crisp micro-bevel groove right along exposed 2D edges of each tiny cube face
	vec3 an = abs(v_world_nrm);
	vec2 uv_face;
	if (an.x > an.y && an.x > an.z) {
		uv_face = f.yz;
	} else if (an.y > an.z) {
		uv_face = f.xz;
	} else {
		uv_face = f.xy;
	}
	float edge_d = min(min(uv_face.x, 1.0 - uv_face.x), min(uv_face.y, 1.0 - uv_face.y));
	float edge_groove = smoothstep(0.0, 0.11, edge_d);
	float bevel_mod = mix(1.0 - bevel_strength, 1.0 + bevel_strength * 0.28, edge_groove);

	// Attenuate micro-bevel gracefully with camera distance so far mountains stay crisp with zero moire
	float cam_dist = length(CAMERA_POSITION_WORLD - v_world_pos);
	float dist_fade = 1.0 - smoothstep(14.0, 34.0, cam_dist);
	float final_bevel = mix(1.0, bevel_mod, dist_fade);
	float final_grain = 1.0 + (rnd * grain_strength + rnd_fine * grain_strength * 0.35) * (0.45 + 0.55 * dist_fade);

	vec3 base_col = COLOR.rgb * final_grain * final_bevel;
	ALBEDO = clamp(base_col, vec3(0.0), vec3(1.0));
	ROUGHNESS = clamp(roughness_val + rnd * 0.04, 0.08, 0.99);
	METALLIC = metallic_val;
}
