/**
 * Cinematic Damped Camera Rig
 *  - Seamless 10.0s dolly curve & organic handheld breathing (no linear snaps)
 *  - Spring-damped mouse parallax offset & subtle Dutch-angle roll
 *  - Trauma-based decaying shake on thunder strikes and interactive clicks
 */
import * as THREE from 'three';
import { damp } from './config.js';

export function createCameraRig(aspect) {
  const camera = new THREE.PerspectiveCamera(46, aspect, 0.2, 160);
  const basePos = new THREE.Vector3(-0.35, -0.35, 11.4);
  const lookTarget = new THREE.Vector3(-0.2, -0.1, -3.5);

  let smoothX = 0;
  let smoothY = 0;
  let trauma = 0;

  function addTrauma(amount) {
    trauma = Math.min(1.0, trauma + amount);
  }

  function update(dt, elapsed, loopT, targetNormX, targetNormY) {
    smoothX = damp(smoothX, targetNormX, 2.8, dt);
    smoothY = damp(smoothY, targetNormY, 2.8, dt);

    // Smooth 10s periodic dolly & subtle crane arc
    const a = loopT * Math.PI * 2;
    const dollyZ = Math.sin(a) * 1.15;
    const craneY = Math.sin(a + 0.8) * 0.28;
    const swayX = Math.sin(a * 0.5) * 0.35;

    // Multi-frequency organic handheld breathing
    const breathX = Math.sin(elapsed * 0.72) * 0.06 + Math.sin(elapsed * 1.9) * 0.015;
    const breathY = Math.cos(elapsed * 0.58) * 0.045 + Math.cos(elapsed * 1.5) * 0.012;

    // Decaying trauma shake
    trauma = Math.max(0, trauma - dt * 1.8);
    const shake = trauma * trauma;
    const sx = (Math.random() - 0.5) * 0.42 * shake;
    const sy = (Math.random() - 0.5) * 0.32 * shake;

    camera.position.set(
      basePos.x + smoothX * 1.35 + swayX + breathX + sx,
      basePos.y + smoothY * 0.65 + craneY + breathY + sy,
      basePos.z - dollyZ
    );

    lookTarget.set(
      -0.15 + smoothX * 0.85,
      -0.05 + smoothY * 0.45,
      -3.8
    );
    camera.lookAt(lookTarget);

    // Subtle cinematic Dutch roll responding to horizontal camera motion
    camera.rotation.z += -smoothX * 0.025 + Math.sin(elapsed * 0.45) * 0.008;
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return { camera, addTrauma, update, resize };
}
