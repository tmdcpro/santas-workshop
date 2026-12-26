# Forensic Visual Fidelity Audit: Concept Art vs. Godot 4.8 Micro-Voxel (Iter #7)

![Forensic Visual Diff Map — 20 Key Discrepancies](./iter07_diff_annotated.png)

---

## Executive Diagnosis: Why Iter #7 Still Reads as "Procedural Voxels" Instead of the Concept Art

Iter #7 already nails the **macro layout** (left/right factories, skybridge, receding alley, rail curve, hero elf, aurora sky). The gap between "looks impressive for procedural code" and **1:1 concept-art fidelity** comes down to **5 systemic bottlenecks**:

1. **Lighting & Tonemapping Contrast Inversion:** The concept art is a **soft, hazy, desaturated blue-hour twilight** where warm golden interior/lantern pools are the brightest accents and snow sits in soft cool blue-grey shadows (`#7E95AF`). Iter #7 fires a harsh `1.35`-energy `MoonLight` + `10.5`-energy `FurnaceLight` + `1.28`-strength aurora that **clips snow, moon, and aurora to pure white (`#FFFFFF`)** while crushing unlit faces into harsh dark contrast.
2. **Uniform Procedural Primitives vs. Organic Sculpted Silhouettes:** Pyramidal mountains, Venetian-blind log walls, comb-like uniform icicles, bathroom-tile stone masonry, and herringbone-grid cobbles all scream *math grid*. The concept art uses **irregular weathered silhouettes** (notched overhanging log ends, craggy fractured ridges, multi-sized ashlar stone, organic snow drifts, thick fluffy snow-laden pine boughs).
3. **Character & Hero-Prop Voxel Density Deficit:** In the concept art, the Hero Elf, backpack, lantern, furnace, copper pipe elbows, and foreground cart elves are sculpted at **~2–3× finer voxel/detail density** with dynamic 3/4 poses, faces, hair, buckles, and spoked wheels. In Iter #7, they read as rigid, low-res Minecraft pillars.
4. **Missing Atmospheric Depth & Soft Volumetrics:** The concept art relies heavily on **aerial perspective mist** fading the mountains and deep alleyway into soft dusty slate-blue, plus **soft semi-transparent smoke plumes** and **warm bokeh halos** around fairy lights. Iter #7 has `fog_sky_affect = 0.0`, `fog_density = 0.0048`, and solid voxel cube smoke.
5. **Camera Focal Length & Front-Right Scale Distortion:** The front-right workshop looms too large/close on the right side (pushing the right mountain range completely off-screen), while the Hero Elf is slightly too small and stiff in the foreground.

---

## Complete Item-by-Item Forensic Comparison & Fix Proposals

### A. Sky, Atmosphere, Lighting & Volumetrics

#### `[1]` Deep Sky Tone, Stars, Right Backdrop & Aerial Haze
- **Concept (Left):** Dusty, misty slate-blue/indigo twilight sky (`~#3B526C` upper, `#5A748F` horizon) with faint diffused stars, wispy horizon mist, and a tall snow-cragged mountain massif framing the upper-right behind the workshop.
- **Godot 3D (Right):** Upper-right sky is pitch-navy (`zenith_color = vec3(0.032, 0.068, 0.148)`) with stark polka-dot white stars, zero horizon clouds/mist, and empty dark void behind the right gable.
- **How to Fix:**
  - In [arctic_aurora_sky.gdshader](../../godot/shaders/arctic_aurora_sky.gdshader): raise `zenith_color` to `vec3(0.11, 0.18, 0.28)` and `mid_sky_color` to `vec3(0.19, 0.29, 0.42)`, add a subtle low-frequency FBM twilight cloud/haze layer, and reduce star size/brightness by `~60%`.
  - In [street_vista_controller.gd](../../godot/scripts/street_vista_controller.gd): enable **Exponential Fog** with `fog_density = 0.011–0.015`, `fog_sky_affect = 0.45`, and enable **Volumetric Fog** (`volumetric_fog_enabled = true`, low density `0.008`, cool blue-grey albedo, subtle anisotropy `0.35`) so mountains and the receding alley naturally wash into milky arctic mist.
  - Add the missing **far-right craggy mountain ridge** behind the front-right workshop and adjust camera/building scale (see `#14` and `#22`).

#### `[2]` Aurora Borealis Shape, Hue & Over-Exposure
- **Concept (Left):** Translucent, delicate emerald-mint curtain (`#4CD8A5`) with gentle vertical ray striations arcing gracefully from above the skybridge toward the upper-right, soft subtle violet hint, never clipping to white.
- **Godot 3D (Right):** Over-driven `aurora_strength = 1.28` + additive HDR bloom blows the center-right aurora out into a blinding white/cyan/magenta spotlight behind the chimney, plus an overly wide green haze over the left mountain.
- **How to Fix:**
  - In [arctic_aurora_sky.gdshader](../../godot/shaders/arctic_aurora_sky.gdshader): drop `aurora_strength` to `0.42–0.55`, clamp max aurora radiance below the bloom threshold (`< 0.95` before tonemapping so glow doesn't turn it nuclear), narrow the ribbon width (`exp(-max(0.0, d1) * 11.0)`), shift `violet_c` down in saturation/intensity (`0.22`), and add crisp fine vertical curtain folds (`sin(sky_p.x * 38.0 + fbm(...))`).

#### `[3]` Full Moon Size, Placement & Surface Detail
- **Concept (Left):** Smaller, crisply defined full moon sitting slightly higher and right of the left chimney, showing clear cool-grey lunar craters/maria and a gentle cloud-diffused glow ring.
- **Godot 3D (Right):** Too large (`moon_radius = 0.0255`), slightly too low, and multiplied by `* 1.42`, which pushes it over `glow_hdr_threshold = 1.08` and erases all crater detail into a flat white disc.
- **How to Fix:**
  - Reduce `moon_radius` to `0.0185`, raise `moon_dir.y` from `0.355` to `0.405`, lower `moon_surf` multiplier from `1.42` to `0.95` (preserving crisp lunar maria contrast), and increase crater FBM contrast.

#### `[4]` Chimney Smoke & Boiler Steam Plumes
- **Concept (Left):** Soft, billowing, semi-transparent painterly wisps drifting diagonally up-right from **3 rooftop exhausts** (left brick chimney, right brick chimney, **and** the twin iron smokestacks on the right factory), plus a thick **diagonal white steam plume** pouring up-left out of the left copper boiler pipe! Background village chimneys also emit faint wisps.
- **Godot 3D (Right):** Chunky solid grey-white voxel cubes stacked rigidly upward; right twin iron pipes emit nothing; left copper pipe smoke barely registers and clips visually across the window.
- **How to Fix:**
  - Replace solid voxel smoke cubes in [street_vista_controller.gd](../../godot/scripts/street_vista_controller.gd) with **`GPUParticles3D` volumetric-lit soft billboard puffs** (using a subtle pixel-dithered / stylized cloudy alpha texture with soft-particle depth fade, wind drift velocity, gradual scale expansion, and smooth alpha fade-out).
  - Add dedicated emitters for: (a) left brick chimney, (b) left copper pipe mouth (angled up-left), (c) right brick chimney, (d) right twin iron pipes, and (e) 3–4 receding village chimneys.

---

### B. Mountains, Trees, Mine Cliff, Terrain & Rail Tracks

#### `[5]` Alpine Mountain Peaks & Snow-Laden Pine Trees
- **Concept (Left):** Rugged, multi-faceted craggy alpine ridges with fractured rock shoulders, couloirs, sub-peaks, and natural snow settled in ledges/gullies—never smooth geometric triangles. Pine trees are **thick, lush conical voxel spruces** heavily blanketed with fluffy bright snow on every tier, standing on a terraced snowy hillside above rocky cliff strata.
- **Godot 3D (Right):** Sharp 60° geometric pyramids ("Toblerone spikes") with straight razor edges and flat dark-navy rock; pines are thin, dark, spindly silhouettes with almost no snow accumulation.
- **How to Fix:**
  - **Mountains:** Replace geometric cone/pyramid formulas in [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py) with **domain-warped ridged multifractal noise + talus/slope-based snow deposition** (snow settles where surface slope `< 42°` and in concavity pockets, leaving jagged exposed slate-blue ridges). Better yet: generate a sculpted mountain range mesh in Blender/Gaea/Heightmap and voxelize it at `0.4m` macro-voxel scale.
  - **Pines:** Rebuild the pine generator with fuller overlapping horizontal bough tiers, jittered outer branch silhouettes, and a thick **2–3 voxel snow cap layer** covering the top 65% of every bough tier, plus add the cropped foreground-left snow-heavy spruce framing the left border.

#### `[6]` Mine Tunnel Portal & Craggy Basalt Cliffside
- **Concept (Left):** Tunnel is carved **directly into a jagged, stepped grey-brown rocky basalt cliffside** with thick irregular stone strata and snow caps. Portal has a wide recessed heavy timber arch with diagonal knee braces, **two warm brass lanterns** (left interior, right exterior), a **weathered wooden ore minecart loaded with crates/coal** inside on the tracks, and **two snow-dusted wooden barrels** tucked to the right.
- **Godot 3D (Right):** Looks like a detached smooth snow-covered Quonset-hut/bunker sitting on flat ground with repetitive diagonal staircase-voxel striping across the roof, a flat dark box interior, and boxy blocky lanterns.
- **How to Fix:**
  - Sculpt an authentic **vertical craggy rock cliff face** (stepped rocky voxel boulders with overhangs, fissures, and snow resting only on flat upper ledges—zero smooth diagonal ramp roof!).
  - Carve a deep arched cave recess (`~4m` deep with interior timber support ribs), add diagonal timber corner braces, detailed hanging glass-cage lanterns with warm point glow, a sculpted wooden minecart sitting properly on the rails, and rounded coopered barrels with iron hoops + snow caps beside the right post.

#### `[7]` Bottom-Left Foreground Dirt/Earth Voxel Snow Ledge
- **Concept (Left):** Signature voxel-world framing terrace in the bottom-left corner: warm brown multi-tone earthen/stone vertical blocks (`#5C3D24` / `#472E1A`) topped by an overhanging jagged white snow crust (`2–3` voxels thick with dripping snow teeth along the edge).
- **Godot 3D (Right):** Pale grey-blue smooth block lacking the warm brown earth/stone strata and overhanging scalloped snow lip.
- **How to Fix:**
  - Match the exact stepped L-shaped foreground terrace silhouette in [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py), restore warm multi-tone earth/dirt + embedded rock voxels on the vertical face, and add a scalloped overhanging snow lip.

#### `[8]` Minecart Rail Track Geometry & Metallic Finish
- **Concept (Left):** Gleaming steel twin rails mounted cleanly on evenly spaced warm weathered wood ties, running straight out of the mine entrance, passing directly in front of the furnace, curving smoothly 90° behind the Hero Elf, and continuing straight down the left side of the cobblestone street into the vanishing point.
- **Godot 3D (Right):** Too dark/charcoal, visually disconnected from the mine mouth, making a sharp jagged bend behind the Hero Elf and looking partly sunk in flat white snow.
- **How to Fix:**
  - Build the rail path from a single continuous **Catmull-Rom / cubic Bezier spline** starting deep inside the mine tunnel (`x=-14, z=12`), sweeping smoothly around `(x=-3.2, z=10.5)` and straight down `x=-3.0` to `z=-45`.
  - Raise rail top-surface reflectivity (`metallic=0.88`, `roughness=0.22`, brighter steel albedo `#98A6B8`) so moonlight and furnace light glint along the rail edges, with distinct dark-brown timber sleepers peeking through patchy snow.

---

### C. Left Factory, Furnace, Copper Pipes & Steampunk Machinery

#### `[9]` Smelting Furnace / Boiler Hearth & Firebox
- **Concept (Left):** Detailed industrial riveted cast-iron & stone stove with a **sloped iron hood**, recessed glowing firebox filled with bright orange-gold embers & glowing coal/logs, vertical slotted **ash-grate vents** underneath, and a warm localized amber pool on the snow.
- **Godot 3D (Right):** Oversized flat pitch-black cube with a cartoon 2D zigzag orange cutout flame pasted flush on the front; `FurnaceLight` (`energy = 10.5`) blows the snow in front into clipped peach-white.
- **How to Fix:**
  - Sculpt a true 3D recessed firebox (`~0.6m` deep) with 3D stacked glowing logs/coals inside, sloped riveted iron hood, recessed lower ash-vent slats, and warm metallic-grey weathered cast-iron albedo (`#4A5059`, NOT pitch black `#111`).
  - Drop `_furnace_light` energy from `10.5` to `3.8–4.8` with tighter `omni_range = 8.5` and `omni_attenuation = 1.9`, adding a subtle flicker shader on the ember core.

#### `[10]` Steampunk Copper Pipes, Flanges & Interlocking Gears
- **Concept (Left):** Thick, **cylindrical gleaming copper pipes** with bolted **flange collars**, smooth **90° curved elbow joints** feeding into the factory wall, and a secondary smaller pipe loop. Mounted on the walls are **thick, chunky bronze/wood spoked cogwheels** (1 large gear on the front facade + 2 interlocking gears on the alley-facing side wall) with deep bevels and shadow separation.
- **Godot 3D (Right):** Narrow straight vertical ribbed brown sticks with no smooth curved elbows or flange rings; gears are paper-thin gold wireframes nearly lost against the wall.
- **How to Fix:**
  - Model pipes using true cylindrical voxel sweeps (or high-res micro-voxelized GLB hero prop via Blender/TRELLIS.2) with radius `0.32m`, oversized flange rings (`+0.08m` radial lip with bolt rivets), and true 90° torus elbows.
  - Thicken all cogwheels (`3–4` voxels deep), give them wider rims, chunky squared teeth, central brass hub caps, and stand them off the wall by `0.25m` so SSAO/directional light casts crisp drop shadows onto the logs behind them.

#### `[11]` Left Factory Log Walls, Corner Joints, Windows, Roof Snow & Icicles
- **Concept (Left):**
  - **Interlocking notched log-cabin corners** (chunky round/chamfered log ends alternating out past the corners).
  - Warm aged timber logs with subtle multi-tone wood variation and soft chinking shadow lines.
  - **Recessed warm amber 4-pane windows** with thick wooden frames, sills, and warm-to-gold interior light gradient (darker warm amber edges, glowing golden panes).
  - **Weathered dark-slate shingled roofs** lightly dusted with **organic feathered snow drifts** (softly blending from snowy ridges to exposed dark shingles—NOT crisp black puddles cut out of white plastic!).
  - **Sparse, clustered, varied-length natural icicles** hanging only in small irregular groups at corners and eaves.
- **Godot 3D (Right):**
  - Walls look like thin uniform horizontal siding/blinds; corner joints are weak.
  - Roof snow has sharp, high-contrast "cow-spot" dark holes surrounded by blinding flat white.
  - Dense, uniform picket-fence white comb icicles line every single eave and bridge edge.
  - Windows are flat bright pale-yellow rectangles with razor-thin black crossbars and zero recess or color gradient.
- **How to Fix:**
  - Increase log course thickness (`~0.35m` vertical pitch), extrude alternating corner notches (`0.22m` overhang with lighter wood-end grain `#B88554`), and soften horizontal chink darkness so walls don't read as black-striped blinds.
  - **Roof snow:** Replace sharp binary noise cutouts with a **multi-tier feathered snow transition** (thick snow → thin frost-dusted slate → dark weathered shingle rows with visible horizontal shingle steps).
  - **Icicles:** Cut icicle count by **75%**; group them into sparse natural clusters of 3–5 tapering translucent icy spears at gutter corners and chimneys only.
  - **Windows:** Recess glass panes `0.2m` behind thick timber mullions & protruding sills; use a subtle warm-amber gradient (`#FFAE42` edges → `#FFE596` center) with lower emissive multiplier (`1.6–2.0`) so glow blooms warmly without turning flat pale cream.

---

### D. Overhead Skybridge & Receding Village Alley

#### `[12]` Overhead Covered Timber Skybridge & Conveyor Gifts
- **Concept (Left):** Sturdy dark-timber covered bridge with **heavy curved arched corbel brackets** underneath, decorative circular eyelet cutouts along the lower fascia beam, thick framed pillars, gently snowy roof (almost no icicles!), and **warm golden interior illumination** showcasing large, richly colored wrapped presents gliding across.
- **Godot 3D (Right):** Spindly silhouette choked with dense white comb icicles; interior is heavily shadowed blue-black so gifts appear as tiny dim neon bars behind dense railings.
- **How to Fix:**
  - Remove 90% of skybridge icicles, thicken support posts and curved arched corbels, add the recessed decorative lower-beam ring/eyelet detailing, lower the railing height slightly so gifts are 60% exposed, enlarge the gift boxes (`1.4×`), and place 3 warm linear-spaced interior `OmniLight3D`s (`Color(1.0, 0.72, 0.30)`) under the bridge roof so the timber interior and presents glow warmly like the concept art.

#### `[13]` Background Alleyway / Receding Village Street
- **Concept (Left):** Rich, atmospheric receding street lined on **both sides** by 4–5 staggered snow-roofed gabled cottages/workshops, glowing mullioned windows, hanging warm fairy-light swags, snowy shop awnings, stacked crates, a distant ore cart, chimney smoke, and warm golden streetlamps fading softly into **dusty blue arctic mist** at the vanishing point.
- **Godot 3D (Right):** Only 2–3 stark flat rectangular shacks with tiny/missing windows, zero receding mist, and a giant jagged dark-blue mountain wall crashing straight down behind the road—killing depth.
- **How to Fix:**
  - Extend the village alley to `z = -58` with 4 distinct architectural cottage variants per side (varied roof heights, porch awnings, glowing windows, hanging light strings, and warm streetlamp posts).
  - Push the central backdrop mountain much further back (`z = -110` to `-140`) so volumetric/exponential blue-hour fog naturally creates a soft misty horizon valley behind the town!

---

### E. Right Factory & Front-Right Workshop (Hero Architecture)

#### `[14]` Oversized Front-Right Gable, Quatrefoil Window & Missing Shutters
- **Concept (Left):**
  - Proportionally balanced right workshop tucked slightly further back/right so the **right factory's taller brick chimney + twin iron pipes** and the **right-side alpine peaks** frame it cleanly.
  - Upper gable uses warm weathered **vertical timber planks** (low contrast, rich warm brown) with a **compact, deeply recessed circular quatrefoil attic window**.
  - Second-floor window is compact, warmly lit amber, and flanked by **chunky slatted wooden shutters** swung open on both sides.
  - Pitched roof dormer sits naturally back into the roof slope.
- **Godot 3D (Right):**
  - Entire front-right workshop is **~20–25% too large / close to camera**, dominating the right third of the frame and hiding the right mountain backdrop.
  - Circular attic window is oversized (`~1.5×` too big) and flat pale yellow.
  - Vertical gable planks have harsh dark-black vertical stripes.
  - Second-floor window is too large and lacks realistic slatted louvered shutters.
- **How to Fix:**
  - Scale front-right workshop down by `~15%` or pull camera back + narrow FOV slightly (see `#22`), shrink the quatrefoil window diameter by `30%`, recess it with thick chamfered framing, soften vertical plank groove contrast by `50%`, and model true 3D louvered open shutters flanking the 2nd-floor window.

#### `[15]` Missing Right-Factory Copper Boiler Manifold & Stepped Stone Stairs
- **Concept (Left):** Right in the nook between the Right Factory alley wall and the Front-Right Workshop sits a standout steampunk feature: **stepped stone entryway stairs** leading to a warmly lit wooden door with flanking lanterns, AND a **prominent gleaming copper pressure boiler tank + curved pipe manifold + red valve** nestled against the stone base!
- **Godot 3D (Right):** That copper boiler manifold is absent or completely obscured/missing from the camera angle, and the entryway stairs & doorway are crushed into dark shadow.
- **How to Fix:**
  - Verify placement/visibility of the copper boiler + curved pipe manifold in [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py) (`z` offset so it stands proud of the stone wall right beside the front-right workshop's corner crates, directly visible from the hero camera), brighten its metallic copper sheen, and place a warm door lantern right above the stepped stone stairs.

#### `[16]` Garlands, Crimson Bows & Warm Fairy Lights
- **Concept (Left):** Thick, organic, **fluffy dark-green pine garlands** draped in graceful double-loop catenary curves, studded with **soft glowing golden-yellow fairy bulbs** (with gentle warm bloom halos reflecting onto the cedar logs behind them) and sculpted **3D crimson ribbon bows** with draped tails.
- **Godot 3D (Right):** Thin blocky voxel strings with harsh alternating neon red/white/yellow dots (looks like flat pixel LED tape) and rigid flat red block bows; almost zero warm light cast onto the wood behind them.
- **How to Fix:**
  - Thicken garland voxel clusters with jittered dark-pine "foliage puffs" (`radius ~0.16m` with organic noise) so they read as lush pine boughs, not thin wires.
  - Switch fairy bulbs to **90% warm golden-amber (`#FFD470`, HDR emissive `3.2`) + 10% subtle ruby accents**, letting Godot's HDR Glow create soft golden bokeh halos, and add low-range warm fill lights (`range=3.5, energy=1.2`) along the eaves so the logs catch warm fairy-light bounce!

#### `[17]` Front-Right Porch, Steps, Stone Masonry & Awning Roof
- **Concept (Left):**
  - **Stone foundation:** Irregular, varied-size warm-grey & tan weathered ashlar blocks with soft dark mortar and drifted snow banking up around the base.
  - **Porch steps:** Rugged **cobblestone/stone masonry steps** with drifted snow tucked into both edges.
  - **Porch interior:** Thick weathered log columns, warm paneled double wood door, **glowing hanging brass lantern** mounted under the right beam casting rich golden warmth across the stone wall, and neatly wrapped red/gold gifts in the corner.
  - **Porch awning roof:** Dark weathered shingles dusted naturally with snow + draped garland *under* the front beam (no white icicle teeth!).
  - **Street-side clutter:** Weathered timber crates, banded wooden barrels, stacked firewood logs, and small wrapped gifts sitting naturally in snow along the foundation wall.
- **Godot 3D (Right):**
  - Foundation looks like clean uniform grey subway/LEGO tiles; interior porch masonry looks weirdly yellow-checkerboarded.
  - Porch steps are completely smooth sterile concrete/plastic slabs.
  - Awning has a giant sharp dark rectangular cutout in flat white snow + dangling white/red/yellow icicle fringe.
  - Hanging brass lantern is missing/hidden; gifts look like bright neon primary-colored boxes.
- **How to Fix:**
  - Replace regular brick-offset stone walls with **irregular multi-size ashlar blocks** (varying stone widths, heights, 4 warm/cool weathered stone hues, subtle 1-voxel relief depth).
  - Rebuild porch steps with textured cobblestone masonry blocks + drifted snow corners.
  - Fix awning roof snow blending, remove awning icicle fringe, hang a prominent glowing brass porch lantern from the front-right beam, and tone down gift wrapping colors from neon RGB to rich holiday satin tones (burgundy red, forest green, royal blue, warm gold ribbon).

---

### F. Characters, Handcarts, Street Surface & Camera Composition

#### `[18]` Foreground Hero Explorer Elf
- **Concept (Left):** High-density, charmingly sculpted micro-voxel hero character (~35% of frame height) in a natural **3/4 heroic stance** looking down the village street:
  - Rounded voxel head with tousled chestnut-brown hair under a knit red/green/white-cuffed Santa cap + fluffy white pom-pom.
  - Chunky, richly detailed **leather adventurer backpack** with buckled side pouches, leather straps, and stitched tonal variation.
  - Forest-green tunic with crimson trim & white cuffs, angled right arm holding a **detailed brass-framed glowing glass lantern** that casts warm amber bounce onto his sleeve, boot, and nearby snow without clipping.
- **Godot 3D (Right):** Low-res, stiff Minecraft-pillar silhouette (~25% of frame height), flat vertical brown plank head ("thumb head"), tiny flat backpack, zero limb articulation, and `_hero_lantern_light` blasting a clipped orange fireball directly onto his hip/coat.
- **How to Fix:**
  - **Do NOT build the Hero Elf with coarse procedural Python boxes!** Either:
    1. Isolate the Hero Elf from the concept art (using Gemini image editing / SAM 2 to generate clean front/back/side orthos) → generate a clean sculpted mesh via **TRELLIS.2** or **Hunyuan3D 2.1** → voxelize at **ultra-fine `0.025m` (2.5 cm) micro-voxels** (`tools/voxelize_glb.py --resolution 96`), **OR**
    2. Sculpt/pose him cleanly in **MagicaVoxel** (`.vox`) or **Blender** at 2.5 cm voxel resolution with proper 3/4 stance, sculpted hair, multi-pocket backpack, and an outstretched brass lantern cage.
  - Offset `_hero_lantern_light` slightly outward from his body, lower its energy (`2.5–3.2`), and give the glass panes a controlled warm HDR emissive (`2.2`) so it glows warmly without blowing out his tunic.

#### `[19]` Village Worker Elves & Wooden Handcarts
- **Concept (Left):** Expressive, lively voxel elves (clear faces, rosy cheeks, pointy ears, tilted red/green hats, animated walking/pushing limbs) pushing **detailed wooden spoked-wheel handcarts** loaded with gifts—most notably the **two foreground-right elves** striding dynamically across the cobblestones toward center-left, plus two elves crossing the tracks behind the Hero Elf and one warming up by the furnace.
- **Godot 3D (Right):** Crude, stiff, faceless blocky pegs ("totem poles") with solid black square blocks for cart wheels; front-right cart is shoved too far right/down and lacks motion/charm.
- **How to Fix:**
  - Create **3 distinct sculpted micro-voxel elf poses** (pushing-cart lean, pulling-cart stride, walking/carrying) at `2.5–3 cm` voxel resolution with sculpted faces, ears, pointed caps, and bent arms/legs.
  - Rebuild the handcart with **large open-spoked wooden wheels**, angled wooden plank sides, twin push-handles, and naturally stacked varied presents.
  - Reposition the foreground-right cart team slightly further left & up onto the cobblestone curve so they mirror the concept's exact dynamic diagonal composition!

#### `[20]` Cobblestone Street & Feathered Snow Drifts
- **Concept (Left):** Weathered, irregular, organic blue-grey cobblestones with varied stone sizes, subtle depth relief, faint moonlight sheen, and **softly feathered, windblown snow drifts** creeping naturally over the stones from both curbs and fading gradually across the road.
- **Godot 3D (Right):** Mechanical, uniform repeating tile-grid / herringbone pattern with razor-sharp artificial staircase borders where snow meets cobble, and blindingly flat pure-white snow slabs.
- **How to Fix:**
  - Replace the uniform grid cobble generator in [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py) with **2D jittered Voronoi / irregular stone-pack cells** (varying stone dimensions, height jitter `±1` micro-voxel, 5 weathered slate/granite tones, recessed dark mortar).
  - Replace sharp snow-curb boundaries with **multi-octave Perlin/Simplex height-blended snow drifts** (scattering individual snow micro-voxels into mortar joints along the transition zone so snow naturally feathers over the stones!).
  - In [voxel_micrograin.gdshader](../../godot/shaders/voxel_micrograin.gdshader): add subtle **snow subsurface/blue-shadow tinting** and gentle low-frequency albedo variation (`±4%` cool-blue drift undulations) so flat snow expanses never look like solid white plastic.

---

### G. Global Lighting, Color Grading & Camera Alignment (`#21–#22`)

#### `[21]` Global Lighting, Exposure & Color Grading Calibration
- **Current ([street_vista_controller.gd](../../godot/scripts/street_vista_controller.gd)):** `MoonLight.light_energy = 1.35`, `tonemap_exposure = 1.04`, `ambient_light_energy = 0.62`, `glow_intensity = 0.56`. This over-exposes direct snow and under-fills shadow crevices.
- **Exact Target Lookdev Tuning:**
  - Lower `MoonLight.light_energy` from `1.35` → **`0.68–0.78`** (soft cool blue-silver `Color(0.68, 0.80, 0.96)`), and soften shadow crispness (`light_angular_distance = 4.5` so moonlight casts soft twilight shadows instead of hard noon-sun lines!).
  - Raise soft blue-hour ambient/sky fill slightly (`ambient_light_energy = 0.78`, `ambient_light_color = Color(0.36, 0.49, 0.66)`) so shadowed snow and timber stay rich slate-blue rather than crushed dark brown/black.
  - Add a **3D Color-Grading LUT** (or Godot `Environment.adjustment_*` + subtle desaturated cool shadow tint / warm golden highlight push) calibrated directly against the color histogram of `image.png`!
  - Switch `tonemap_mode` to **AgX** (if available in Godot 4.4+/4.8!) or keep ACES with `tonemap_white = 8.0` and `tonemap_exposure = 0.92` — **AgX** prevents bright warm lights and aurora from desaturating/clipping into harsh white/magenta!

#### `[22]` Camera Focal Length, Height & Composition Lock
- **Discrepancy:** Iter #7 camera (`pos=(-1.72, 4.55, 27.6)`, `fov=52°`) sits slightly too high and pitched down, making the front-right workshop loom over the right frame, pushing the right mountain range out of view, and shrinking the Hero Elf.
- **How to Fix:**
  - Lower camera eye height slightly (`y ≈ 3.4–3.8`), shift slightly back and right, and tighten FOV (`~44–46°`) while moving the Hero Elf closer to the lens (`z ≈ 19.5–21.0`, left-of-center) and scaling the front-right workshop slightly smaller/further right so **every major landmark aligns within 2–3% pixel overlap** of `image.png`.

---

## Recommended Methods, Tools & Skills to Reach `[EXACT]` 1:1 Fidelity

Right now, trying to hand-code every organic mountain, sculpted elf, curved copper manifold, and snow-drifted cliff inside a single 1,930-line Python voxel script ([build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py)) is the hardest possible way to match rich concept art. A **Hybrid Concept-Matched Pipeline** will get you 10× closer in a fraction of the iterations:

### 1. Stage 0 — Exact Camera & 3D Depth Lock (Zero Guesswork)
- **Tools:** **Depth Anything V2** / **MoGe** (monocular metric depth + camera intrinsics estimation from `image.png`) or **fSpy** (2-point perspective solver).
- **Workflow:** Run MoGe / Depth Anything V2 on `image.png` → recover the exact camera FOV, pitch, roll, and a rough 3D point cloud of the entire street → overlay a 30%-opacity wireframe/silhouette guide of `image.png` right inside Godot's viewport (or QA screenshot compositor) so every building gable, chimney, skybridge, rail curve, and elf matches pixel-for-pixel before detailing!

### 2. Stage 1 — Hybrid Asset Strategy (Sculpted AI/Artist Hero Assets + Upgraded Procedural Architecture)
Divide the scene into **3 asset tiers** instead of forcing everything through one procedural script:

| Tier | Assets | Best Creation Method | Voxel Resolution |
| :--- | :--- | :--- | :--- |
| **Tier 1: Hero Sculpted Assets** | Hero Elf + backpack + lantern, 3 Worker Elf poses, Spoked Handcart, Furnace + Copper Pipe Manifold, Right Boiler Manifold, Minecart & Barrels | **Isolate/inpaint** clean views from concept art (Gemini Image Edit) → **TRELLIS.2** (`microsoft/TRELLIS.2`, native O-Voxels!) or **Hunyuan3D 2.1** (already reachable via your `$HF_TOKEN`!) or **MagicaVoxel** → re-voxelize with [voxelize_glb.py](../../tools/voxelize_glb.py) | **`2.0–2.5 cm`** (ultra-crisp hero detail) |
| **Tier 2: Modular Architecture** | Left Factory, Right Factory, Front-Right Workshop, Skybridge, Receding Cottages | Upgrade [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py) (or author modular kitbash pieces in **MagicaVoxel / Blender Geometry Nodes**): notched log corners, irregular ashlar stone, feathered shingle snow, recessed gradient windows, louvered shutters, fluffy garlands | **`4.5–5.5 cm`** (architectural micro-voxel) |
| **Tier 3: Organic Environment & VFX** | Alpine Mountains, Rocky Mine Cliff, Snow-Laden Pines, Voronoi Cobbles + Snow Drifts, Smoke Plumes | **Ridged multifractal / erosion heightfields** (Python/Blender) voxelized cleanly; **Godot `GPUParticles3D`** soft volumetric smoke + drifting snow + subtle warm bokeh sprites for fairy lights | **`10–35 cm`** (terrain/mountains) + soft VFX |

### 3. Stage 2 — Material & Shader Upgrades in Godot 4.8 Forward+
- **Split Surface Materials by Class:** Currently, almost everything shares one `_voxel_matte_mat` (`roughness = 0.88`). Split into dedicated materials/masks (via vertex alpha or material IDs):
  - **Snow:** `roughness = 0.72`, subtle cool-blue subsurface scatter / soft rim sheen, gentle world-space blue-drift noise (eliminates flat white plastic!).
  - **Weathered Timber & Logs:** `roughness = 0.82`, directional anisotropic wood-grain modulation along the log axis in [voxel_micrograin.gdshader](../../godot/shaders/voxel_micrograin.gdshader).
  - **Cobblestone & Stone Masonry:** `roughness = 0.58–0.74` (catches subtle wet/icy moonlight specular glints on the street!).
  - **Copper / Brass / Steel Rails:** `metallic = 0.88`, `roughness = 0.24–0.32` with warm copper Fresnel reflections.
  - **Ice / Icicles:** Semi-translucent refractive/icy sheen (`roughness = 0.15`, subtle specular).
- **Color-Match Post-Processing:** Generate a **3D LUT (`.png` Hald CLUT)** or custom `CompositorEffect` / color-transfer curve directly from `image.png`'s shadow/midtone/highlight palette so Godot's final frame shares the exact blue-hour cinematic mood automatically.

### 4. Stage 3 — Automated Closed-Loop Visual Diff QA (Agent Skill Opportunity!)
Because your Godot scene already supports `--capture-qa /path/to/out.png`, you can build a repeatable **closed-loop visual verification pipeline** (or custom Antigravity Skill, e.g., `godot-concept-parity-qa`):
1. Render the hero camera headless in Godot 4.8.
2. Automatically generate:
   - **50/50 split-wipe & difference heatmap** (SSIM / LPIPS / Lab ΔE per zone),
   - **Luminance & RGB histogram comparison** (immediately catches blown-out snow/aurora or crushed blacks!),
   - **Zone-cropped side-by-side contact sheets** (just like the 5 crops used for this audit) for targeted iteration on one subsystem at a time (e.g., *Pass A: Sky + Lighting + Fog → Pass B: Camera + Mountains + Mine → Pass C: Architecture + Roofs + Garlands → Pass D: Hero Elf + Elves + Cobbles*).

---

## Questions About Your Process, Methods & Tools

To tailor the exact next steps (and help you execute them directly in this repo if you'd like!), could you share a bit about how Iter #7 was made and your goals?

1. **Real-Time 360° Playable World vs. Hero-Angle Showcase:** How strict is the **360° playable / 60 FPS** requirement vs. matching the exact hero camera angle? (For example, can we use `2.5 cm` ultra-fine voxel `.glb` hero characters + `GPUParticles3D` volumetric smoke + Godot Volumetric Fog, or do you need a strict vertex/FPS budget for low-end GPUs or web export too?)
2. **How Was "360° Tripo" Used in Iter #7?** The header mentions `360° TRIPO + SHADER` — did you generate a Tripo 3D reference model of the scene/buildings to inspect back/side facades and then hand-code the geometry in [build_godot_voxel_world.py](../../tools/build_godot_voxel_world.py), or are actual Tripo/TRELLIS `.glb` assets being voxelized and loaded?
3. **Pure Procedural Python vs. Hybrid AI Image-to-3D / Blender / MagicaVoxel:** Are you open to replacing the procedural Hero Elf, Worker Elves, Handcarts, Furnace/Pipes, and Mine Cliff with **AI-generated (TRELLIS.2 / Hunyuan3D 2.1 via `$HF_TOKEN`) or MagicaVoxel/Blender sculpted `.glb` assets** re-voxelized via [voxelize_glb.py](../../tools/voxelize_glb.py), or do you want everything to remain 100% deterministic Python code?
4. **Headless Godot 4.8 Execution:** Is Godot 4.8 installed on your local machine only, or would you like us to set up headless Godot 4 rendering (or Blender Cycles/EEVEE preview) right inside this environment so we can run automated visual-diff iterations (`Iter #8`, `#9`, ...) directly?
5. **Priority Order:** Would you prefer to tackle the **highest visual-impact quick wins first** (Lighting/AgX/Volumetric Fog + Aurora/Sky + Snow/Cobble Shader + Camera Lock — which alone can close ~50% of the visual gap in one pass), or start by **upgrading the hero 3D models** (Hero Elf, Mine Cliff, Mountains, Furnace/Pipes)?
