/**
 * Main Three.js Application Orchestrator
 *  - WebGL2 PBR Renderer with ACESFilmicToneMapping & soft PCF shadows
 *  - EffectComposer Post-Processing (RenderPass + UnrealBloomPass + OutputPass)
 *  - Seamless 10.0s loop + frame-rate-independent delta time
 *  - Responsive resizing, UI controls, Wallpaper Engine integration & full cleanup
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { CONFIG } from './config.js';
import { createEnvironment } from './environment.js';
import { createSentinel } from './sentinel.js';
import { createAdamantiumClaws } from './claws.js';
import { createEffects } from './effects.js';
import { createCameraRig } from './camera.js';
import { createAudioEngine } from './audio.js';

// ---- DOM References ----
const canvas = document.getElementById('wallpaper');
const hud = document.getElementById('hud');
const hudToggle = document.getElementById('hud-toggle');
const btnPlay = document.getElementById('btn-play');
const btnSound = document.getElementById('btn-sound');
const btnPatrol = document.getElementById('btn-patrol');
const btnFullscreen = document.getElementById('btn-fullscreen');
const scrubber = document.getElementById('scrubber');
const timeReadout = document.getElementById('time-readout');
const optBloom = document.getElementById('opt-bloom');
const optRain = document.getElementById('opt-rain');
const hint = document.getElementById('hint');
const fxPills = Array.from(document.querySelectorAll('.pill[data-fx]'));

// ---- Application State ----
const state = {
  playing: true,
  loopTime: 0,
  elapsed: 0,
  clickFx: CONFIG.DEFAULTS.clickFx,
  rain: CONFIG.DEFAULTS.rain,
  bloom: CONFIG.DEFAULTS.bloom,
  cursorTrack: CONFIG.DEFAULTS.cursorTrack,
  soundOn: CONFIG.DEFAULTS.sound,
  mouseNormX: 0,
  mouseNormY: 0,
  lastMove: -99999,
  lastThunderBeat: -1,
  idleTimer: null,
  disposed: false,
};

// ---- Renderer Setup ----
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---- Scene & Fog ----
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.COLORS.skyZenith);
scene.fog = new THREE.FogExp2(CONFIG.COLORS.fog, 0.032);

// ---- Camera Rig ----
const cameraRig = createCameraRig(window.innerWidth / window.innerHeight);

// ---- Build Modular 3D World ----
const env = createEnvironment(renderer);
scene.environment = env.envMap;
scene.add(env.group);

const sentinel = createSentinel();
sentinel.group.position.set(3.2, 1.35, -6.4);
scene.add(sentinel.group);

const claws = createAdamantiumClaws();
scene.add(claws.group);

const effects = createEffects();
scene.add(effects.group);

const audio = createAudioEngine();

// ---- Three-Point Cinematic Lighting ----
const hemiLight = new THREE.HemisphereLight(0x526e9e, 0x3b1a16, 0.55);
scene.add(hemiLight);

// Cold stormy rim light from behind-right to sculpt Sentinel & claw edges
const moonRim = new THREE.DirectionalLight(CONFIG.COLORS.coldMoon, 1.8);
moonRim.position.set(10, 12, -10);
scene.add(moonRim);

// Warm fiery horizon bounce light from lower back-right
const fireBounce = new THREE.PointLight(CONFIG.COLORS.fireGlow, 38, 42, 1.4);
fireBounce.position.set(6, -1.5, -14);
scene.add(fireBounce);

// Subtle foreground fill so the wet concrete wall posters stay crisp and readable
const wallFill = new THREE.DirectionalLight(0x6c7ea3, 0.85);
wallFill.position.set(-7, 5, 9);
scene.add(wallFill);

// ---- Post-Processing Pipeline (Bloom for HDR Eyes, Reactor, Lightning & Sparks) ----
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, cameraRig.camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  state.bloom,
  0.55,
  0.82
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// ---- Raycaster for 3D Click Effects ----
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.5);
const hitPoint = new THREE.Vector3();

// ---- Resize Handler ----
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  cameraRig.resize(w, h);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
}
window.addEventListener('resize', onResize);

// ---- Input & HUD Wiring ----
function bumpIdle() {
  document.body.classList.remove('ui-idle');
  clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(() => {
    if (hud.classList.contains('hud-collapsed')) {
      document.body.classList.add('ui-idle');
    }
  }, 3500);
}

window.addEventListener('mousemove', (e) => {
  state.mouseNormX = (e.clientX / window.innerWidth) * 2 - 1;
  state.mouseNormY = -((e.clientY / window.innerHeight) * 2 - 1);
  state.lastMove = performance.now();
  bumpIdle();
});

canvas.addEventListener('pointerdown', (e) => {
  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNdc.y = -((e.clientY / window.innerHeight) * 2 - 1);
  raycaster.setFromCamera(pointerNdc, cameraRig.camera);
  if (raycaster.ray.intersectPlane(hitPlane, hitPoint)) {
    effects.spawnClickEffect(state.clickFx, hitPoint);
  }
  if (state.clickFx === 'claw') claws.triggerSlash();
  cameraRig.addTrauma(state.clickFx === 'optic' ? 0.55 : 0.32);
  audio.play(state.clickFx);
  bumpIdle();
});

hudToggle.addEventListener('click', () => {
  hud.classList.toggle('hud-collapsed');
  bumpIdle();
});

btnPlay.addEventListener('click', () => {
  state.playing = !state.playing;
  btnPlay.textContent = state.playing ? 'PAUSE' : 'PLAY';
});

scrubber.addEventListener('input', () => {
  state.loopTime = parseFloat(scrubber.value) / 1000;
  timeReadout.textContent = `${state.loopTime.toFixed(1)}s / 10.0s`;
});

fxPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    state.clickFx = pill.dataset.fx;
    fxPills.forEach((p) => p.classList.toggle('active', p === pill));
  });
});

if (optBloom) {
  optBloom.addEventListener('input', () => {
    state.bloom = parseFloat(optBloom.value);
    bloomPass.strength = state.bloom;
  });
}

optRain.addEventListener('input', () => {
  state.rain = parseFloat(optRain.value);
  audio.setRainLevel(state.rain);
});

btnSound.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  btnSound.textContent = state.soundOn ? 'SOUND: ON' : 'SOUND: OFF';
  btnSound.classList.toggle('active', state.soundOn);
  audio.setEnabled(state.soundOn);
});

btnPatrol.addEventListener('click', () => {
  state.cursorTrack = !state.cursorTrack;
  btnPatrol.textContent = state.cursorTrack ? 'CURSOR TRACK: ON' : 'CURSOR TRACK: OFF';
  btnPatrol.classList.toggle('active', state.cursorTrack);
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); btnPlay.click(); }
  else if (e.key === 'h' || e.key === 'H') hudToggle.click();
  else if (e.key === 'm' || e.key === 'M') btnSound.click();
  else if (e.key === 'f' || e.key === 'F') btnFullscreen.click();
  else if (e.key === '1') fxPills[0]?.click();
  else if (e.key === '2') fxPills[1]?.click();
  else if (e.key === '3') fxPills[2]?.click();
});

// Wallpaper Engine integration hook
window.wallpaperPropertyListener = {
  applyUserProperties(props) {
    if (props.clickfx) {
      state.clickFx = props.clickfx.value;
      fxPills.forEach((p) => p.classList.toggle('active', p.dataset.fx === state.clickFx));
    }
    if (props.rain) {
      state.rain = props.rain.value;
      optRain.value = state.rain;
      audio.setRainLevel(state.rain);
    }
    if (props.cursortrack) {
      state.cursorTrack = Boolean(props.cursortrack.value);
      btnPatrol.textContent = state.cursorTrack ? 'CURSOR TRACK: ON' : 'CURSOR TRACK: OFF';
      btnPatrol.classList.toggle('active', state.cursorTrack);
    }
    if (props.sound) {
      state.soundOn = Boolean(props.sound.value);
      btnSound.textContent = state.soundOn ? 'SOUND: ON' : 'SOUND: OFF';
      btnSound.classList.toggle('active', state.soundOn);
      audio.setEnabled(state.soundOn);
    }
  },
};

setTimeout(() => hint.classList.remove('hint-visible'), 5500);
bumpIdle();

// ---- Animation Loop (delta-time, frame-rate independent) ----
const clock = new THREE.Clock();

function animate() {
  if (state.disposed) return;
  requestAnimationFrame(animate);

  const dt = Math.min(0.05, clock.getDelta());
  state.elapsed += dt;

  if (state.playing) {
    state.loopTime = (state.loopTime + dt) % CONFIG.LOOP_DURATION;
    scrubber.value = Math.floor(state.loopTime * 1000);
  }
  const loopT = state.loopTime / CONFIG.LOOP_DURATION;
  timeReadout.textContent = `${state.loopTime.toFixed(1)}s / 10.0s`;

  // Smooth blend between cursor tracking & automatic 10s patrol loop
  const sinceMove = (performance.now() - state.lastMove) / 1000;
  const tracking = state.cursorTrack && sinceMove < 3.5;
  const targetX = tracking ? state.mouseNormX : Math.sin(loopT * Math.PI * 2) * 0.55;
  const targetY = tracking ? state.mouseNormY : Math.cos(loopT * Math.PI * 2) * 0.25;

  // Update effects & storm lightning first so scene lighting reacts in sync
  const lightning = effects.update(dt, state.elapsed, loopT, state.rain);

  // Trigger distant thunder audio & subtle camera trauma on strike peak
  if (state.playing && loopT > 0.58 && loopT < 0.61 && state.lastThunderBeat !== 1) {
    state.lastThunderBeat = 1;
    cameraRig.addTrauma(0.28);
    audio.play('thunder');
  } else if (loopT < 0.1) {
    state.lastThunderBeat = -1;
  }

  // Flickering distant fire bounce light
  fireBounce.intensity = 34 + Math.sin(state.elapsed * 4.3) * 8 + Math.sin(state.elapsed * 9.1) * 4;

  env.update(state.elapsed, lightning);
  sentinel.update(dt, state.elapsed, loopT, targetX, targetY, lightning);
  claws.update(dt, state.elapsed, loopT, targetX, targetY, lightning);
  cameraRig.update(dt, state.elapsed, loopT, targetX, targetY);

  composer.render();
}

animate();

// ---- Full GPU Resource Cleanup ----
function disposeAll() {
  state.disposed = true;
  window.removeEventListener('resize', onResize);
  env.dispose();
  sentinel.dispose();
  claws.dispose();
  effects.dispose();
  audio.dispose();
  composer.dispose();
  renderer.dispose();
}
window.addEventListener('beforeunload', disposeAll);
