/**
 * Shared configuration & constants for X-Men: Days of Future Past (#141) 3D Scene
 */
export const CONFIG = {
  LOOP_DURATION: 10.0, // Seamless 10.0s animation cycle (seconds)

  COLORS: {
    skyZenith: 0x060a16,
    skyMid: 0x1a1e33,
    skyHorizon: 0x992b1e,
    fireGlow: 0xff5a1f,
    fog: 0x14131c,
    sentinelPrimary: 0x3b2654,
    sentinelAccent: 0x7c205c,
    sentinelDark: 0x15131c,
    sentinelEye: 0xff221c,
    adamantium: 0xd0d8e4,
    lightning: 0xdbe8ff,
    coldMoon: 0x5c7aa8,
    crimson: 0xe02424,
    gold: 0xf5b700,
  },

  DEFAULTS: {
    halftone: 0.25,
    rain: 0.78,
    bloom: 0.65,
    cursorTrack: true,
    sound: false,
    clickFx: 'claw', // 'claw' | 'optic' | 'scan'
  },

  // Lightning strike normalized loop phases (0..1)
  LIGHTNING_BEATS: [0.585, 0.638],
};

/** Deterministic pseudo-random generator for stable procedural detail */
export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth 2D value noise */
export function noise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix + iy * 57.0);
  const b = hash(ix + 1 + iy * 57.0);
  const c = hash(ix + (iy + 1) * 57.0);
  const d = hash(ix + 1 + (iy + 1) * 57.0);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** 4-octave Fractal Brownian Motion */
export function fbm(x, y, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

/** Critically damped exponential smoothing for natural inertia */
export function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
