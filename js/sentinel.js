/**
 * Articulated 3D Sentinel Unit
 * Constructed from custom beveled ExtrudeGeometry, layered PBR armor plates,
 * hydraulic neck pistons, rotating chest reactor turbine, glowing visor optics,
 * and dual custom-GLSL volumetric Fresnel searchlight cones.
 */
import * as THREE from 'three';
import { CONFIG, damp } from './config.js';
import { createSentinelMetalTextures } from './textures.js';

function createVolumetricBeamShader(colorHex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.72 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        // Soft radial falloff so edges melt seamlessly into fog
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(max(0.0, abs(dot(vNormal, viewDir))), 1.75);
        // Fade gently from eye tip (vUv.y=1) to far end (vUv.y=0)
        float lengthFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float dust = 0.82 + 0.18 * sin(vUv.y * 28.0 - uTime * 3.5);
        float alpha = fresnel * lengthFade * uIntensity * dust * 0.42;
        gl_FragColor = vec4(uColor * (1.2 + fresnel * 0.8), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function makeHelmetShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.05, -0.4);
  s.lineTo(-1.18, 0.6);
  s.lineTo(-0.82, 1.55);
  s.lineTo(-0.35, 1.85);
  s.lineTo(0.35, 1.85);
  s.lineTo(0.82, 1.55);
  s.lineTo(1.18, 0.6);
  s.lineTo(1.05, -0.4);
  s.lineTo(0.68, -1.08);
  s.lineTo(0.36, -1.32);
  s.lineTo(-0.36, -1.32);
  s.lineTo(-0.68, -1.08);
  s.closePath();
  return s;
}

export function createSentinel() {
  const group = new THREE.Group();
  group.name = 'SentinelUnit';

  const metalTex = createSentinelMetalTextures();

  // Primary purple brushed-alloy armor
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: CONFIG.COLORS.sentinelPrimary,
    metalness: 0.78,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
    normalMap: metalTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: metalTex.roughnessMap,
  });

  // Magenta anodized trim plates
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: CONFIG.COLORS.sentinelAccent,
    metalness: 0.82,
    roughness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    normalMap: metalTex.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
  });

  // Dark hydraulic chassis steel
  const darkMat = new THREE.MeshStandardMaterial({
    color: CONFIG.COLORS.sentinelDark,
    metalness: 0.88,
    roughness: 0.42,
  });

  // Glowing crimson optics
  const eyeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 0.22, 0.16), // HDR for UnrealBloomPass
  });

  const coreGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 0.65, 0.18),
  });

  // ---- Torso Rig ----
  const torso = new THREE.Group();
  torso.position.set(0, -2.5, -0.8);
  group.add(torso);

  const chestShape = new THREE.Shape();
  chestShape.moveTo(-2.6, -2.8);
  chestShape.lineTo(-3.4, 0.6);
  chestShape.lineTo(-2.4, 2.2);
  chestShape.lineTo(2.4, 2.2);
  chestShape.lineTo(3.4, 0.6);
  chestShape.lineTo(2.6, -2.8);
  chestShape.closePath();

  const chestGeo = new THREE.ExtrudeGeometry(chestShape, {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.22,
    bevelSegments: 4,
  });
  chestGeo.center();
  const chestMesh = new THREE.Mesh(chestGeo, armorMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Layered armored collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 2.3), trimMat);
  collar.position.set(0, 2.25, 0.15);
  collar.castShadow = true;
  torso.add(collar);

  // Massive sloped shoulder pauldrons
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 3.45, 1.35, 0.15);
    pGroup.rotation.z = side * -0.28;

    const pMain = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 2.55), trimMat);
    pMain.castShadow = true;
    pMain.receiveShadow = true;
    pGroup.add(pMain);

    const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 2.2), armorMat);
    pCap.position.y = 0.78;
    pGroup.add(pCap);

    // Exhaust vents along pauldron
    for (let v = 0; v < 3; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.65), darkMat);
      vent.position.set(side * 0.96, 0.18, -0.6 + v * 0.62);
      pGroup.add(vent);
    }
    torso.add(pGroup);
  }

  // Chest arc-reactor housing + rotating inner turbine
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.48, 32), darkMat);
  housing.rotation.x = Math.PI / 2;
  housing.position.set(0, 0.45, 1.28);
  torso.add(housing);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.1, 16, 36), trimMat);
  ring.position.set(0, 0.45, 1.52);
  torso.add(ring);

  const reactorCore = new THREE.Mesh(new THREE.CircleGeometry(0.66, 28), coreGlowMat);
  reactorCore.position.set(0, 0.45, 1.48);
  torso.add(reactorCore);

  const turbineGroup = new THREE.Group();
  turbineGroup.position.set(0, 0.45, 1.51);
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.64, 0.08), darkMat);
    const a = (i / 6) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0);
    blade.rotation.z = a + 0.35;
    turbineGroup.add(blade);
  }
  torso.add(turbineGroup);

  // Hydraulic neck pistons
  for (const side of [-1, 1]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 16), darkMat);
    piston.position.set(side * 0.62, 2.9, -0.1);
    piston.rotation.z = side * 0.16;
    torso.add(piston);
  }
  const neckCore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 1.9, 20), darkMat);
  neckCore.position.set(0, 2.9, -0.2);
  torso.add(neckCore);

  // ---- Articulated Head Rig ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.38, -0.35);
  group.add(headPivot);

  const headGeo = new THREE.ExtrudeGeometry(makeHelmetShape(), {
    depth: 1.85,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.16,
    bevelSegments: 4,
  });
  headGeo.center();
  const headMesh = new THREE.Mesh(headGeo, armorMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Forehead magenta crest fin
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.35, 2.05), trimMat);
  crest.position.set(0, 1.5, -0.05);
  crest.castShadow = true;
  headPivot.add(crest);

  // Aggressive angled brow visor hood
  const brow = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.42, 0.82), trimMat);
  brow.position.set(0, 0.64, 1.05);
  brow.rotation.x = 0.22;
  brow.castShadow = true;
  headPivot.add(brow);

  // Dark recessed visor bay
  const eyeBay = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 0.36), darkMat);
  eyeBay.position.set(0, 0.26, 1.02);
  headPivot.add(eyeBay);

  // Twin glowing crimson eyes + volumetric searchlight cones
  const beamMaterials = [];
  const eyeNodes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.12), eyeMat);
    eye.position.set(side * 0.46, 0.26, 1.18);
    eye.rotation.z = side * -0.08;
    headPivot.add(eye);
    eyeNodes.push(eye);

    const beamGeo = new THREE.ConeGeometry(2.35, 18.0, 28, 1, true);
    beamGeo.translate(0, -9.0, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = createVolumetricBeamShader(CONFIG.COLORS.sentinelEye);
    beamMaterials.push(beamMat);

    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(side * 0.46, 0.26, 1.24);
    headPivot.add(beamMesh);
  }

  // Real dynamic SpotLight casting sweeping crimson illumination onto the wet wall
  const spotLight = new THREE.SpotLight(0xff2c22, 68, 38, Math.PI * 0.22, 0.65, 1.35);
  spotLight.position.set(0, 0.26, 1.35);
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(1024, 1024);
  spotLight.shadow.bias = -0.0005;
  headPivot.add(spotLight);

  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(-1.5, -1.0, 12.0);
  headPivot.add(spotTarget);
  spotLight.target = spotTarget;

  // Cheek exhaust housings & jaw grille
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.88), darkMat);
    cheek.position.set(side * 1.18, -0.08, 0.24);
    headPivot.add(cheek);
  }
  const jawPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.46, 0.3), darkMat);
  jawPlate.position.set(0, -0.68, 1.02);
  headPivot.add(jawPlate);
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.4, 0.08), trimMat);
    slat.position.set(i * 0.14, -0.68, 1.17);
    headPivot.add(slat);
  }

  // Internal animation state for smooth spring-damped motion
  let yaw = -0.32;
  let pitch = 0.06;

  function update(dt, elapsed, loopT, targetNormX, targetNormY, lightning) {
    // Organic mechanical breathing heave
    const heave = Math.sin(loopT * Math.PI * 2) * 0.14;
    torso.position.y = -2.5 + heave;
    headPivot.position.y = 1.38 + heave * 1.25;

    // Rotating internal reactor turbine
    turbineGroup.rotation.z -= dt * (1.8 + lightning * 4.0);

    // Damped head tracking (zero robotic linear snap)
    const desiredYaw = -0.34 + targetNormX * 0.28;
    const desiredPitch = 0.06 - targetNormY * 0.18;
    yaw = damp(yaw, desiredYaw, 3.8, dt);
    pitch = damp(pitch, desiredPitch, 3.8, dt);
    headPivot.rotation.y = yaw;
    headPivot.rotation.x = pitch;

    // Pulsing HDR optics & volumetric beam shimmer
    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 5.2) + lightning * 0.5;
    eyeMat.color.setRGB(2.6 * pulse, 0.22 * pulse, 0.16 * pulse);
    spotLight.intensity = 62 * pulse;
    for (const bm of beamMaterials) {
      bm.uniforms.uTime.value = elapsed;
      bm.uniforms.uIntensity.value = 0.68 * pulse;
    }
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    metalTex.normalMap.dispose();
    metalTex.roughnessMap.dispose();
  }

  return { group, headPivot, spotLight, update, dispose };
}
