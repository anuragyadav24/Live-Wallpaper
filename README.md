# X-Men: Days of Future Past (#141) — 3D Three.js Live Wallpaper

A real-time, modular **Three.js** 3D animation inspired by ***Uncanny X-Men* #141** (*"Days of Future Past"*). Features physically based rendering (`MeshPhysicalMaterial`), baked environment reflections (`PMREMGenerator`), soft PCF shadows, ACES Filmic tone mapping, HDR bloom (`UnrealBloomPass`), custom GLSL volumetric shaders, particle systems, spring-damped secondary motion, and full GPU resource disposal.

## Architecture
- `index.html` — Three.js ES module importmap (`three@0.170.0`) & collapsible HUD.
- `styles.css` — Auto-fading dark cinematic UI styling.
- `js/config.js` — Shared constants, 10s loop timing, deterministic noise & damping helpers.
- `js/textures.js` — Procedural PBR texture generator (`albedo`, `normalMap`, `roughnessMap`) for the wet concrete `SLAIN` casualty wall, reflective rain-puddled asphalt, brushed Sentinel armor, and directional adamantium steel.
- `js/sentinel.js` — Articulated beveled 3D Sentinel unit (helmet, brow armor, jaw grille, pauldrons, hydraulic neck pistons, rotating chest reactor turbine, glowing HDR optics, real `SpotLight` + custom GLSL volumetric Fresnel searchlight cones).
- `js/claws.js` — Custom hollow-ground curved 3D adamantium claws (`BufferGeometry`) with clearcoat wet sheen and critically damped spring `SNIKT!` lunge physics.
- `js/environment.js` — Storm sky dome (baked into `scene.environment`), wet asphalt street, concrete casualty wall with catenary barbed wire, conduit pipe, rubble debris, and ruined Manhattan skyline with blinking aviation beacons.
- `js/effects.js` — 1,600 slanted 3D rain streaks, buoyant glowing embers, volumetric smoke cards, procedural 3D lightning bolts with live `PointLight`, and interactive click FX.
- `js/camera.js` — Organic handheld breathing rig, 10s dolly arc, damped mouse parallax, Dutch roll, and trauma-based camera shake.
- `js/audio.js` — Optional synthesized Web Audio ambience & SFX.
- `js/main.js` — Orchestrator, `EffectComposer` post-processing, delta-time loop, UI bindings, Wallpaper Engine hook, and `beforeunload` disposal.

## Running Locally
Because ES modules require HTTP, run a local static server from the project folder:
```bash
python -m http.server 8765 --bind 127.0.0.1
```
Then open **http://127.0.0.1:8765** in a modern browser (requires WebGL2 & internet access to load Three.js from jsDelivr CDN).

## Controls
- **Move Mouse**: Steers camera parallax & Sentinel head/searchlight tracking.
- **Click**: Triggers `SNIKT!` spring claw lunge + energy arcs (`1`), `OPTIC` blast (`2`), or `SCAN` pulse (`3`).
- **`H`** controls · **`Space`** play/pause · **`M`** sound · **`F`** fullscreen.
