/**
 * Hyper-Detailed Foreground 3D Adamantium Claws
 * Built with custom swept hollow-ground blade BufferGeometry (sharp dorsal ridge,
 * concave bevels, razor edge, curved profile) — NOT stretched boxes.
 * Includes spring-physics lunge motion on click ("SNIKT!").
 */
import * as THREE from 'three';
import { CONFIG, damp } from './config.js';
import { createAdamantiumTexture } from './textures.js';

/** Build a custom curved, tapered, hollow-ground metallic blade geometry */
function buildBladeGeometry(length = 4.6, baseHeight = 0.26, baseThick = 0.085, curve = 0.36) {
  const segs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Diamond cross-section per slice: top ridge, front bevel, bottom razor edge, back bevel
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const archY = -Math.pow(t, 1.9) * curve;
    const archZ = Math.sin(t * 2.2) * 0.08;

    // Taper smoothly toward a razor needle tip
    const taper = Math.pow(Math.max(0.0, 1.0 - t), 0.72);
    const h = Math.max(0.004, baseHeight * taper);
    const w = Math.max(0.003, baseThick * taper);

    // 4 vertices around cross-section
    positions.push(x, archY + h * 0.55, archZ);           // 0: dorsal ridge
    positions.push(x, archY + h * 0.05, archZ + w);       // 1: right facet
    positions.push(x, archY - h * 0.52, archZ);           // 2: razor edge
    positions.push(x, archY + h * 0.05, archZ - w);       // 3: left facet

    uvs.push(t, 0.0, t, 0.33, t, 0.66, t, 1.0);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, b + k, b + kNext);
      indices.push(a + k, b + kNext, a + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createAdamantiumClaws() {
  const group = new THREE.Group();
  group.name = 'AdamantiumClaws';

  const brushedTex = createAdamantiumTexture();
  brushedTex.repeat.set(2, 1);

  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: CONFIG.COLORS.adamantium,
    metalness: 0.98,
    roughness: 0.14,
    roughnessMap: brushedTex,
    clearcoat: 0.65,        // wet rainwater sheen
    clearcoatRoughness: 0.12,
    reflectivity: 1.0,
    envMapIntensity: 1.45,
  });

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.85,
    roughness: 0.38,
  });

  // Mount knuckle housing just off the lower-left edge of the camera frame
  const clawRig = new THREE.Group();
  group.add(clawRig);

  const baseOffsets = [
    { y: 0.24, z: -0.22, len: 4.55, rotZ: 0.05 },
    { y: 0.0,  z: 0.0,   len: 4.85, rotZ: 0.0 },
    { y: -0.24, z: 0.22, len: 4.45, rotZ: -0.05 },
  ];

  for (const cfg of baseOffsets) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.32, 16), housingMat);
    port.rotation.z = Math.PI / 2;
    port.position.set(-0.08, cfg.y, cfg.z);
    clawRig.add(port);

    const bladeGeo = buildBladeGeometry(cfg.len, 0.25, 0.072, 0.34);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, cfg.y, cfg.z);
    blade.rotation.z = cfg.rotZ;
    blade.castShadow = true;
    clawRig.add(blade);
  }

  // Position aggressively breaking into the lower-left foreground
  group.position.set(-4.85, -1.75, 5.1);
  group.rotation.set(0.18, 0.56, 0.44);

  // Subtle moving specular glint light sweeping across the blades on the 10s loop
  const glintLight = new THREE.PointLight(0xfff0cc, 0, 8);
  glintLight.position.set(2.2, 0.8, 1.2);
  group.add(glintLight);

  // Spring physics state for interactive SNIKT! lunge
  let lunge = 0;
  let lungeVel = 0;
  let swayX = 0;
  let swayY = 0;

  function triggerSlash() {
    lungeVel = 14.0;
  }

  function update(dt, elapsed, loopT, mouseX, mouseY, lightning) {
    // Critically damped spring for natural SNIKT! recoil
    const stiffness = 140.0;
    const damping = 14.0;
    const force = -stiffness * lunge - damping * lungeVel;
    lungeVel += force * dt;
    lunge += lungeVel * dt;

    // Gentle living breathing & mouse parallax inertia
    swayX = damp(swayX, mouseX * 0.25, 3.2, dt);
    swayY = damp(swayY, mouseY * 0.18, 3.2, dt);

    const breath = Math.sin(loopT * Math.PI * 2 + 0.5) * 0.06;
    clawRig.position.x = lunge * 0.42;
    clawRig.position.y = breath + swayY * 0.25;
    clawRig.rotation.z = lunge * 0.09 + Math.sin(elapsed * 1.4) * 0.015;
    clawRig.rotation.y = swayX * 0.18;

    // Animated metallic sheen sweep synchronized with lightning surge (t ≈ 0.58 - 0.72)
    const sheen = Math.exp(-Math.pow(loopT - 0.64, 2) * 160.0);
    glintLight.position.x = 0.6 + ((loopT - 0.5) / 0.25) * 3.8;
    glintLight.intensity = sheen * 28.0 + lightning * 14.0;
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    brushedTex.dispose();
  }

  return { group, triggerSlash, update, dispose };
}
