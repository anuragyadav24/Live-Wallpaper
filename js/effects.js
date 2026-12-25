/**
 * GPU Particle Systems, Volumetric Fog, Lightning Bolts & Interactive Click FX
 *  - 1,800 slanted rain streaks reacting to wind gusts
 *  - Buoyant turbulent glowing embers rising from horizon fires
 *  - Drifting volumetric smoke cards behind the Sentinel & across the wet street
 *  - Procedural 3D forked lightning bolts with live PointLight illumination
 *  - Interactive click effects: SNIKT! claw energy arcs, OPTIC blast, SCAN pulse
 */
import * as THREE from 'three';
import { CONFIG, hash } from './config.js';
import { createSmokeTexture, createGlowTexture } from './textures.js';

export function createEffects() {
  const group = new THREE.Group();
  group.name = 'AtmosphericEffects';

  // ---- 1. Slanted 3D Rain Streaks (LineSegments for razor-sharp speed) ----
  const RAIN_COUNT = 1600;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainSpeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (Math.random() - 0.5) * 34;
    const y = Math.random() * 20 - 4;
    const z = (Math.random() - 0.5) * 26;
    const len = 0.55 + Math.random() * 0.75;
    const idx = i * 6;
    rainPos[idx] = x;
    rainPos[idx + 1] = y;
    rainPos[idx + 2] = z;
    rainPos[idx + 3] = x - len * 0.18;
    rainPos[idx + 4] = y - len;
    rainPos[idx + 5] = z;
    rainSpeed[i] = 15 + Math.random() * 14;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xaec4e8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const rainMesh = new THREE.LineSegments(rainGeo, rainMat);
  group.add(rainMesh);

  // ---- 2. Buoyant Glowing Embers ----
  const EMBER_COUNT = 180;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberMeta = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 24;
    emberPos[i * 3 + 1] = Math.random() * 14 - 4;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
    emberMeta.push({
      speedY: 0.8 + Math.random() * 1.9,
      drift: 0.4 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberTex = createGlowTexture();
  const emberMat = new THREE.PointsMaterial({
    size: 0.24,
    map: emberTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xff7b36,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  group.add(emberPoints);

  // ---- 3. Drifting Volumetric Smoke Cards ----
  const smokeTex = createSmokeTexture();
  const smokeCards = [];
  const smokeGeo = new THREE.PlaneGeometry(14, 7.5);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.14 + (i % 2) * 0.06,
      depthWrite: false,
      color: i < 4 ? 0x6b2c2a : 0x363b52,
    });
    const m = new THREE.Mesh(smokeGeo, mat);
    m.position.set(
      (hash(i * 17) - 0.5) * 18,
      -2.2 + (i % 3) * 1.9,
      -12 + i * 2.1
    );
    group.add(m);
    smokeCards.push({ mesh: m, baseX: m.position.x, phase: i * 1.15 });
  }

  // ---- 4. Procedural 3D Lightning Bolt & Illumination Light ----
  const boltPts = [];
  let bx = 4.5, by = 14.5, bz = -14.0;
  for (let i = 0; i < 12; i++) {
    boltPts.push(new THREE.Vector3(bx, by, bz));
    bx += (hash(i * 23.1) - 0.5) * 2.4;
    by -= 1.4 + hash(i * 7.3) * 0.6;
    bz += (hash(i * 11.7) - 0.5) * 0.8;
  }
  const boltGeo = new THREE.BufferGeometry().setFromPoints(boltPts);
  const boltMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(3.5, 4.0, 5.2),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
  });
  const boltLine = new THREE.Line(boltGeo, boltMat);
  group.add(boltLine);

  const lightningLight = new THREE.PointLight(CONFIG.COLORS.lightning, 0, 55, 1.2);
  lightningLight.position.set(3.5, 9.0, -4.0);
  group.add(lightningLight);

  // ---- 5. Interactive Click FX Group (SNIKT! energy arcs / Optic beam / Scan ring) ----
  const clickFxGroup = new THREE.Group();
  group.add(clickFxGroup);
  const activeFx = [];

  function spawnClickEffect(kind, worldPos) {
    if (kind === 'claw') {
      // Triple glowing energy slash ribbons tearing across clicked point
      for (let i = -1; i <= 1; i++) {
        const pts = [];
        for (let s = 0; s <= 12; s++) {
          const t = s / 12;
          const x = (t - 0.5) * 3.8;
          const y = i * 0.34 - Math.sin(t * Math.PI) * -0.22;
          pts.push(new THREE.Vector3(x, y, 0));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: new THREE.Color(2.6, 2.2, 1.6),
          transparent: true,
          opacity: 1.0,
          blending: THREE.AdditiveBlending,
        });
        const line = new THREE.Line(geo, mat);
        line.position.copy(worldPos);
        line.rotation.z = -0.52;
        clickFxGroup.add(line);
        activeFx.push({ obj: line, mat, age: 0, life: 0.55, kind: 'slash' });
      }
    } else if (kind === 'optic') {
      // Ruby-quartz kinetic optic blast beam
      const geo = new THREE.CylinderGeometry(0.14, 0.24, 16, 12);
      geo.rotateZ(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(3.2, 0.28, 0.18),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(geo, mat);
      beam.position.set(worldPos.x - 4.0, worldPos.y, worldPos.z);
      clickFxGroup.add(beam);
      activeFx.push({ obj: beam, mat, age: 0, life: 0.45, kind: 'optic' });
    } else {
      // Sentinel lock-on pulse ring
      const geo = new THREE.RingGeometry(0.25, 0.36, 36);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.8, 0.32, 0.22),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.copy(worldPos);
      clickFxGroup.add(ring);
      activeFx.push({ obj: ring, mat, age: 0, life: 0.65, kind: 'scan' });
    }
  }

  function update(dt, elapsed, loopT, rainIntensity) {
    // Compute storm lightning intensity synchronized with 10s loop
    const p1 = Math.max(0, 1 - Math.abs(loopT - CONFIG.LIGHTNING_BEATS[0]) / 0.03);
    const p2 = Math.max(0, 1 - Math.abs(loopT - CONFIG.LIGHTNING_BEATS[1]) / 0.022) * 0.72;
    const lightning = Math.max(p1, p2);

    boltMat.opacity = lightning;
    lightningLight.intensity = lightning * 95.0;

    // Update rain streaks
    rainMat.opacity = 0.02 + rainIntensity * 0.36;
    const rp = rainGeo.attributes.position.array;
    const wind = Math.sin(elapsed * 0.5) * 0.6;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx = i * 6;
      const spd = rainSpeed[i] * dt;
      rp[idx] -= spd * 0.18 + wind * dt;
      rp[idx + 1] -= spd;
      rp[idx + 3] -= spd * 0.18 + wind * dt;
      rp[idx + 4] -= spd;
      if (rp[idx + 1] < -4.4) {
        const dy = 20.5;
        rp[idx] = (Math.random() - 0.5) * 34;
        rp[idx + 1] += dy;
        rp[idx + 3] = rp[idx] - 0.14;
        rp[idx + 4] = rp[idx + 1] - 0.75;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Update buoyant embers
    const ep = emberGeo.attributes.position.array;
    for (let i = 0; i < EMBER_COUNT; i++) {
      const m = emberMeta[i];
      const idx = i * 3;
      ep[idx] += Math.sin(elapsed * 1.4 + m.phase) * m.drift * dt;
      ep[idx + 1] += m.speedY * dt;
      if (ep[idx + 1] > 10.0) {
        ep[idx + 1] = -4.0;
        ep[idx] = (Math.random() - 0.5) * 24;
      }
    }
    emberGeo.attributes.position.needsUpdate = true;

    // Drift volumetric smoke cards gently in a seamless loop
    for (const s of smokeCards) {
      s.mesh.position.x = s.baseX + Math.sin(loopT * Math.PI * 2 + s.phase) * 2.2;
    }

    // Update interactive click FX
    for (let i = activeFx.length - 1; i >= 0; i--) {
      const fx = activeFx[i];
      fx.age += dt;
      if (fx.age >= fx.life) {
        clickFxGroup.remove(fx.obj);
        fx.obj.geometry.dispose();
        fx.mat.dispose();
        activeFx.splice(i, 1);
        continue;
      }
      const p = fx.age / fx.life;
      fx.mat.opacity = 1.0 - p;
      if (fx.kind === 'scan') {
        const s = 1.0 + p * 7.5;
        fx.obj.scale.set(s, s, 1);
      } else if (fx.kind === 'slash') {
        const s = 0.8 + p * 0.65;
        fx.obj.scale.set(s, 1, 1);
      } else if (fx.kind === 'optic') {
        fx.obj.scale.set(1, 1.0 - p * 0.7, 1.0 - p * 0.7);
      }
    }

    return lightning;
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    smokeTex.dispose();
    emberTex.dispose();
  }

  return { group, spawnClickEffect, update, dispose };
}
