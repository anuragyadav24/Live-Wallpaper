/**
 * Optional Synthesized Web Audio FX Engine (zero external audio files needed)
 * Generates subtle rain ambience, low Sentinel turbine hum, thunder, and click FX.
 */
export function createAudioEngine() {
  let ctx = null;
  let rainGain = null;
  let humGain = null;
  let enabled = false;
  let rainLevel = 0.78;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // Filtered white noise rain bed
      const bufLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1420;
      rainFilter.Q.value = 0.65;

      rainGain = ctx.createGain();
      rainGain.gain.value = 0.032 * rainLevel;
      rainSrc.connect(rainFilter).connect(rainGain).connect(ctx.destination);
      rainSrc.start();

      // Low ominous Sentinel reactor drone
      const hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 50;
      const humFilter = ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 110;
      humGain = ctx.createGain();
      humGain.gain.value = 0.018;
      hum.connect(humFilter).connect(humGain).connect(ctx.destination);
      hum.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (enabled) {
      const ac = ensureContext();
      if (ac && rainGain) rainGain.gain.setTargetAtTime(0.032 * rainLevel, ac.currentTime, 0.12);
      if (ac && humGain) humGain.gain.setTargetAtTime(0.018, ac.currentTime, 0.12);
    } else if (ctx) {
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      if (humGain) humGain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    }
  }

  function setRainLevel(level) {
    rainLevel = level;
    if (enabled && ctx && rainGain) {
      rainGain.gain.setTargetAtTime(0.032 * rainLevel, ctx.currentTime, 0.1);
    }
  }

  function play(kind) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();

    if (kind === 'claw') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650, now);
      osc.frequency.exponentialRampToValueAtTime(3400, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.22);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (kind === 'optic') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(410, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.34);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    } else if (kind === 'scan') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.setValueAtTime(1480, now + 0.07);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (kind === 'thunder') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.58);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    }

    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.64);
  }

  function dispose() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return { setEnabled, setRainLevel, play, dispose };
}
