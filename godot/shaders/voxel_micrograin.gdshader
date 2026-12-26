shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

uniform float roughness_val : hint_range(0.0, 1.0) = 0.84;
uniform float metallic_val : hint_range(0.0, 1.0) = 0.0;
uniform float voxel_step : hint_range(0.02, 0.25) = 0.055;
uniform float grain_strength : hint_range(0.0, 0.15) = 0.048;
uniform float bevel_strength : hint_range(0.0, 0.12) = 0.032;
uniform float snow_tint_strength : hint_range(0.0, 0.4) = 0.16;

varying vec3 v_world_pos;
varying vec3 v_world_nrm;

float hash31(vec3 p) {
	p = fract(p * vec3(443.8975, 397.2973, 491.1871));
	p += dot(p.zxy, p.yxz + 19.19);
	return fract(p.x * p.y * p.z);
}

float vnoise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash31(vec3(i, 0.0));
	float b = hash31(vec3(i + vec2(1.0, 0.0), 0.0));
	float c = hash31(vec3(i + vec2(0.0, 1.0), 0.0));
	float d = hash31(vec3(i + vec2(1.0, 1.0), 0.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void vertex() {
	v_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_world_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}

void fragment() {
	// Nudge inward along normal so all 6 faces of the same 3D micro-cube share identical cell ID
	vec3 sample_p = v_world_pos - v_world_nrm * (voxel_step * 0.12);
	vec3 cell = floor(sample_p / voxel_step);
	vec3 f = fract(sample_p / voxel_step);

	float rnd = hash31(cell) * 2.0 - 1.0;
	float rnd_fine = hash31(floor(sample_p / (voxel_step * 0.5))) * 2.0 - 1.0;

	// Crisp micro-bevel groove along exposed 2D edges of each tiny cube face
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
	float bevel_mod = mix(1.0 - bevel_strength, 1.0 + bevel_strength * 0.22, edge_groove);

	float cam_dist = length(CAMERA_POSITION_WORLD - v_world_pos);
	float dist_fade = 1.0 - smoothstep(14.0, 34.0, cam_dist);
	float final_bevel = mix(1.0, bevel_mod, dist_fade);
	float final_grain = 1.0 + (rnd * grain_strength + rnd_fine * grain_strength * 0.32) * (0.45 + 0.55 * dist_fade);

	vec3 base_col = COLOR.rgb * final_grain * final_bevel;

	// Gentle cool blue-hour snow shading & soft wind-drift tonal undulation so snow never looks plastic white
	float lum = dot(COLOR.rgb, vec3(0.2126, 0.7152, 0.0722));
	float is_snow = smoothstep(0.62, 0.80, lum) * smoothstep(0.35, 0.85, max(COLOR.b, COLOR.g));
	if (is_snow > 0.001) {
		float drift = vnoise2(v_world_pos.xz * 0.45) * 0.65 + vnoise2(v_world_pos.xz * 1.4) * 0.35;
		vec3 snow_cool = vec3(0.80, 0.88, 0.97);
		vec3 snow_mod = mix(snow_cool, vec3(0.95, 0.97, 1.0), drift);
		base_col = mix(base_col, base_col * snow_mod * 0.90, is_snow * snow_tint_strength * 4.5);
	}

	// Slightly smoother specular sheen on darker cool cobble/stone surfaces for subtle moonlight glint
	float is_cobble = smoothstep(0.45, 0.18, lum) * (1.0 - smoothstep(0.08, 0.22, abs(COLOR.r - COLOR.b))) * step(0.6, v_world_nrm.y);
	float final_rough = mix(roughness_val, max(0.48, roughness_val - 0.24), is_cobble);

	ALBEDO = clamp(base_col, vec3(0.0), vec3(1.0));
	ROUGHNESS = clamp(final_rough + rnd * 0.04, 0.08, 0.99);
	METALLIC = metallic_val;
}
