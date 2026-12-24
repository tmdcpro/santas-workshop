shader_type sky;

uniform vec3 zenith_color : source_color = vec3(0.032, 0.068, 0.148);
uniform vec3 mid_sky_color : source_color = vec3(0.082, 0.160, 0.295);
uniform vec3 horizon_color : source_color = vec3(0.225, 0.355, 0.510);
uniform vec3 ground_color : source_color = vec3(0.08, 0.13, 0.22);

// Full Moon positioned cleanly in the twilight sky just right of the Left Factory chimney
uniform vec3 moon_dir = vec3(-0.165, 0.355, -0.920);
uniform float moon_radius = 0.0255;
uniform float aurora_strength = 1.28;
uniform float time_scale = 0.22;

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

	// 1. Rich Deep Arctic Midnight-Twilight Sky Gradient (keeps deep starry navy in corners!)
	vec3 col;
	if (y >= 0.0) {
		float t1 = smoothstep(0.0, 0.22, y);
		float t2 = smoothstep(0.16, 0.65, y);
		col = mix(horizon_color, mid_sky_color, t1);
		col = mix(col, zenith_color, t2);
	} else {
		col = mix(horizon_color, ground_color, smoothstep(0.0, -0.35, y));
	}

	float mist = exp(-abs(y) * 11.5) * 0.10;
	col += vec3(0.32, 0.48, 0.68) * mist;

	// 2. Crisp Sparkling Starfield across deep midnight blue upper sky
	if (y > 0.07) {
		vec2 star_uv = dir.xz / (y + 0.35) * 96.0;
		vec2 cell = floor(star_uv);
		vec2 f = fract(star_uv) - 0.5;
		float rnd = hash21(cell);
		if (rnd > 0.962) {
			vec2 off = vec2(hash21(cell + 13.7), hash21(cell + 71.3)) - 0.5;
			float dist = length(f - off * 0.65);
			float star = smoothstep(0.10, 0.01, dist);
			float twinkle = 0.80 + 0.20 * sin(TIME * 2.2 + rnd * 90.0);
			float fade = smoothstep(0.07, 0.26, y);
			col += vec3(0.92, 0.96, 1.0) * star * twinkle * fade * 1.3;
		}
	}

	// 3. Delicate Glowing Emerald-Green & Lavender-Violet Aurora Ribbon centered above the Canyon & Center Peak!
	if (y > 0.08 && dir.z < 0.20) {
		float t = TIME * time_scale;
		vec2 sky_p = vec2(dir.x / max(0.35, -dir.z + 0.22), y);

		// Iconic S-ribbon sweeping from center above Center Peak up-right behind Right Factory chimney!
		float curve1 = 0.245 + 0.062 * sin(sky_p.x * 4.8 - 0.55) + 0.11 * smoothstep(-0.08, 0.44, sky_p.x)
			+ 0.022 * sin(sky_p.x * 10.0 + t * 0.7);
		float d1 = sky_p.y - curve1;
		float ray_wave1 = fbm(vec2(sky_p.x * 13.5 + t * 0.2, sky_p.y * 1.9 - t * 0.1));
		float rays1 = pow(clamp(ray_wave1 * 1.45, 0.0, 1.0), 1.85);
		float band1 = exp(-pow(max(0.0, -d1) * 42.0, 2.0)) * exp(-max(0.0, d1) * 6.8);
		float mask1 = smoothstep(-0.14, 0.06, sky_p.x) * smoothstep(0.60, 0.26, sky_p.x);
		float a1 = band1 * (0.42 + 1.15 * rays1) * mask1;

		// Soft violet-teal secondary curtain higher up right of the Moon
		float curve2 = 0.355 + 0.048 * cos(sky_p.x * 5.2 + 0.7);
		float d2 = sky_p.y - curve2;
		float ray_wave2 = fbm(vec2(sky_p.x * 9.5 - t * 0.16, sky_p.y * 1.7 + 4.3));
		float band2 = exp(-pow(max(0.0, -d2) * 30.0, 2.0)) * exp(-max(0.0, d2) * 5.6);
		float mask2 = smoothstep(-0.12, 0.08, sky_p.x) * smoothstep(0.46, 0.16, sky_p.x);
		float a2 = band2 * (0.32 + 0.85 * ray_wave2) * mask2 * 0.52;

		// Subtle emerald wisp far left behind Left Alpine Peak (matches image.png upper-left!)
		float curve3 = 0.36 + 0.04 * sin(sky_p.x * 4.0);
		float d3 = sky_p.y - curve3;
		float band3 = exp(-pow(max(0.0, -d3) * 26.0, 2.0)) * exp(-max(0.0, d3) * 6.2);
		float mask3 = smoothstep(-0.82, -0.52, sky_p.x) * smoothstep(-0.26, -0.45, sky_p.x);
		float a3 = band3 * (0.3 + 0.6 * ray_wave1) * mask3 * 0.38;

		vec3 green_c = vec3(0.20, 0.96, 0.58);
		vec3 cyan_c = vec3(0.16, 0.76, 0.82);
		vec3 violet_c = vec3(0.56, 0.28, 0.94);

		vec3 c1 = mix(green_c, cyan_c, smoothstep(0.0, 0.085, d1));
		c1 = mix(c1, violet_c, smoothstep(0.06, 0.18, d1));
		vec3 c2 = mix(cyan_c, violet_c, smoothstep(-0.01, 0.12, d2));

		col += (c1 * a1 + c2 * a2 + green_c * a3) * aurora_strength * smoothstep(0.08, 0.18, y);
	}

	// 4. Crisp Cratered Full Moon & Soft Lunar Halo
	vec3 mdir = normalize(moon_dir);
	float mdot = dot(dir, mdir);
	float mangle = acos(clamp(mdot, -1.0, 1.0));

	float halo_inner = exp(-mangle * 20.0) * 0.42;
	float halo_outer = exp(-mangle * 5.6) * 0.14;
	col += vec3(0.72, 0.85, 1.0) * (halo_inner + halo_outer);

	if (mangle < moon_radius * 1.15) {
		vec3 up_ref = vec3(0.0, 1.0, 0.0);
		vec3 m_right = normalize(cross(up_ref, mdir));
		vec3 m_up = cross(mdir, m_right);
		vec2 m_uv = vec2(dot(dir, m_right), dot(dir, m_up)) / moon_radius;
		float disc = smoothstep(1.03, 0.88, length(m_uv));
		float crater = fbm(m_uv * 2.9 + vec2(3.1, 1.7));
		vec3 moon_surf = mix(vec3(0.74, 0.82, 0.91), vec3(1.22, 1.24, 1.18), smoothstep(0.32, 0.72, crater));
		float limb = 0.88 + 0.12 * sqrt(max(0.0, 1.0 - dot(m_uv, m_uv)));
		col = mix(col, moon_surf * limb * 1.42, disc);
	}

	COLOR = col;
}
