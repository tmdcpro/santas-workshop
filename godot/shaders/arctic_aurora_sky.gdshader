shader_type sky;

uniform vec3 zenith_color : source_color = vec3(0.115, 0.195, 0.305);
uniform vec3 mid_sky_color : source_color = vec3(0.205, 0.305, 0.435);
uniform vec3 horizon_color : source_color = vec3(0.365, 0.485, 0.610);
uniform vec3 ground_color : source_color = vec3(0.14, 0.21, 0.31);

// Full Moon positioned higher right of the Left Factory chimney, smaller with crisp craters
uniform vec3 moon_dir = vec3(-0.172, 0.398, -0.901);
uniform float moon_radius = 0.0195;
uniform float aurora_strength = 0.78;
uniform float time_scale = 0.18;
// When >= 0.0, locks sky animation time for deterministic headless QA captures
uniform float qa_frozen_time = -1.0;

float hash21(vec2 p) {
	p = fract(p * vec2(234.34, 435.345));
	p += dot(p, p + 34.23);
	return fract(p.x * p.y);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	mat2 rot = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8));
	for (int i = 0; i < 4; i++) {
		v += a * noise2(p);
		p = rot * p * 2.04 + vec2(17.3, 9.1);
		a *= 0.5;
	}
	return v;
}

void sky() {
	vec3 dir = normalize(EYEDIR);
	float y = clamp(dir.y, -1.0, 1.0);
	float t_now = (qa_frozen_time >= 0.0) ? qa_frozen_time : TIME;

	// 1. Soft Misty Blue-Hour Arctic Twilight Gradient (matches concept art slate-blue sky!)
	vec3 col;
	if (y >= 0.0) {
		float t1 = smoothstep(0.0, 0.24, y);
		float t2 = smoothstep(0.18, 0.68, y);
		col = mix(horizon_color, mid_sky_color, t1);
		col = mix(col, zenith_color, t2);
	} else {
		col = mix(horizon_color, ground_color, smoothstep(0.0, -0.35, y));
	}

	// Wispy arctic twilight clouds & milky horizon mist
	if (y > -0.02) {
		vec2 cloud_uv = dir.xz / (max(y, 0.02) + 0.28) * 1.65;
		float clouds = fbm(cloud_uv + vec2(t_now * 0.008, 2.4));
		float cloud_mask = smoothstep(0.40, 0.80, clouds) * smoothstep(0.0, 0.16, y) * smoothstep(0.75, 0.18, y);
		col = mix(col, vec3(0.46, 0.58, 0.72), cloud_mask * 0.28);
	}
	float mist = exp(-abs(y) * 7.5) * 0.16;
	col += vec3(0.38, 0.50, 0.65) * mist;

	// 2. Subtle Diffused Stars (never harsh polka dots)
	if (y > 0.12) {
		vec2 star_uv = dir.xz / (y + 0.38) * 112.0;
		vec2 cell = floor(star_uv);
		vec2 f = fract(star_uv) - 0.5;
		float rnd = hash21(cell);
		if (rnd > 0.972) {
			vec2 off = vec2(hash21(cell + 13.7), hash21(cell + 71.3)) - 0.5;
			float dist = length(f - off * 0.65);
			float star = smoothstep(0.075, 0.008, dist);
			float twinkle = 0.82 + 0.18 * sin(t_now * 1.8 + rnd * 90.0);
			float fade = smoothstep(0.12, 0.36, y);
			col += vec3(0.84, 0.90, 0.98) * star * twinkle * fade * 0.42;
		}
	}

	// 3. Delicate Translucent Emerald-Mint Aurora Ribbon (clamped below bloom clip!)
	if (y > 0.09 && dir.z < 0.20) {
		float t = t_now * time_scale;
		vec2 sky_p = vec2(dir.x / max(0.35, -dir.z + 0.22), y);

		// Graceful S-ribbon sweeping from above skybridge up-right with crisp vertical curtains
		float curve1 = 0.265 + 0.055 * sin(sky_p.x * 4.6 - 0.55) + 0.095 * smoothstep(-0.10, 0.42, sky_p.x)
			+ 0.018 * sin(sky_p.x * 9.5 + t * 0.6);
		float d1 = sky_p.y - curve1;
		float ray_wave1 = fbm(vec2(sky_p.x * 16.0 + t * 0.15, sky_p.y * 1.6 - t * 0.08));
		float fold1 = 0.65 + 0.35 * sin(sky_p.x * 34.0 + ray_wave1 * 5.0);
		float rays1 = pow(clamp(ray_wave1 * 1.38, 0.0, 1.0), 1.75) * fold1;
		float band1 = exp(-pow(max(0.0, -d1) * 50.0, 2.0)) * exp(-max(0.0, d1) * 9.2);
		float mask1 = smoothstep(-0.18, 0.04, sky_p.x) * smoothstep(0.56, 0.22, sky_p.x);
		float a1 = band1 * (0.36 + 0.95 * rays1) * mask1;

		// Soft wispy secondary teal-violet curtain behind main ribbon
		float curve2 = 0.355 + 0.042 * cos(sky_p.x * 5.0 + 0.7);
		float d2 = sky_p.y - curve2;
		float ray_wave2 = fbm(vec2(sky_p.x * 11.0 - t * 0.12, sky_p.y * 1.5 + 4.3));
		float band2 = exp(-pow(max(0.0, -d2) * 34.0, 2.0)) * exp(-max(0.0, d2) * 7.8);
		float mask2 = smoothstep(-0.16, 0.06, sky_p.x) * smoothstep(0.42, 0.12, sky_p.x);
		float a2 = band2 * (0.24 + 0.68 * ray_wave2) * mask2 * 0.38;

		// Gentle faint mint wisp above left alpine ridge
		float curve3 = 0.375 + 0.036 * sin(sky_p.x * 4.2);
		float d3 = sky_p.y - curve3;
		float band3 = exp(-pow(max(0.0, -d3) * 30.0, 2.0)) * exp(-max(0.0, d3) * 8.0);
		float mask3 = smoothstep(-0.80, -0.52, sky_p.x) * smoothstep(-0.28, -0.45, sky_p.x);
		float a3 = band3 * (0.24 + 0.50 * ray_wave1) * mask3 * 0.26;

		vec3 green_c = vec3(0.26, 0.88, 0.62);
		vec3 cyan_c = vec3(0.24, 0.68, 0.74);
		vec3 violet_c = vec3(0.44, 0.34, 0.72);

		vec3 c1 = mix(green_c, cyan_c, smoothstep(0.0, 0.075, d1));
		c1 = mix(c1, violet_c, smoothstep(0.06, 0.18, d1) * 0.55);
		vec3 c2 = mix(cyan_c, violet_c, smoothstep(-0.01, 0.12, d2) * 0.65);

		vec3 aurora_col = (c1 * a1 + c2 * a2 + green_c * a3) * aurora_strength * smoothstep(0.09, 0.19, y);
		// Soft roll-off prevents HDR clipping to nuclear white/magenta
		aurora_col = aurora_col / (vec3(1.0) + aurora_col * 0.72);
		col += aurora_col;
	}

	// 4. Crisp Cratered Full Moon & Soft Cloud-Diffused Lunar Halo
	vec3 mdir = normalize(moon_dir);
	float mdot = dot(dir, mdir);
	float mangle = acos(clamp(mdot, -1.0, 1.0));

	float halo_inner = exp(-mangle * 26.0) * 0.26;
	float halo_outer = exp(-mangle * 6.8) * 0.10;
	col += vec3(0.68, 0.80, 0.94) * (halo_inner + halo_outer);

	if (mangle < moon_radius * 1.15) {
		vec3 up_ref = vec3(0.0, 1.0, 0.0);
		vec3 m_right = normalize(cross(up_ref, mdir));
		vec3 m_up = cross(mdir, m_right);
		vec2 m_uv = vec2(dot(dir, m_right), dot(dir, m_up)) / moon_radius;
		float disc = smoothstep(1.02, 0.88, length(m_uv));
		float crater1 = fbm(m_uv * 2.8 + vec2(3.1, 1.7));
		float crater2 = fbm(m_uv * 6.4 - vec2(1.4, 4.2));
		float maria = smoothstep(0.30, 0.68, crater1 * 0.7 + crater2 * 0.3);
		vec3 moon_surf = mix(vec3(0.56, 0.65, 0.76), vec3(0.95, 0.97, 0.99), maria);
		float limb = 0.82 + 0.18 * sqrt(max(0.0, 1.0 - dot(m_uv, m_uv)));
		col = mix(col, moon_surf * limb * 0.96, disc);
	}

	COLOR = col;
}
