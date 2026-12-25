/**
 * Rich 3D Dystopian Alley Environment ("Sector 141")
 *  - Procedural twilight storm sky dome (also baked into PMREMGenerator envMap)
 *  - Wet cracked asphalt street with mirror-smooth puddle roughness map
 *  - Angled concrete casualty wall plastered with SLAIN mutant dossiers
 *  - Catenary barbed-wire coils, rusted rebar, conduit pipes, concrete rubble
 *  - Ruined Manhattan skyscraper skyline with blinking aviation beacons
 */
import * as THREE from 'three';
import { CONFIG, hash } from './config.js';
import { createCasualtyWallTextures, createWetAsphaltTextures } from './textures.js';

function createSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(CONFIG.COLORS.skyZenith) },
      uMid: { value: new THREE.Color(CONFIG.COLORS.skyMid) },
      uHorizon: { value: new THREE.Color(CONFIG.COLORS.skyHorizon) },
      uLightning: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uLightning;
      uniform float uTime;
      varying vec3 vWorldDir;

      float h21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
          mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.36, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.85, h));

        // Animated billowing storm clouds
        vec2 cloudUv = vWorldDir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.025, 0.0);
        float c = n2(cloudUv) * 0.6 + n2(cloudUv * 2.15 - uTime * 0.015) * 0.4;
        float cloudMask = smoothstep(0.35, 0.82, c) * smoothstep(0.02, 0.25, h);
        col = mix(col, col * 0.42 + vec3(0.25, 0.08, 0.08) * (1.0 - h), cloudMask * 0.62);

        // Horizon fire glow band behind ruined Manhattan
        float fireGlow = exp(-pow(h * 7.0, 2.0)) * (0.55 + 0.45 * sin(vWorldDir.x * 3.0 + uTime * 0.8));
        col += vec3(0.95, 0.28, 0.08) * fireGlow * 0.45;

        // Storm lightning flash illumination
        col += vec3(0.68, 0.78, 1.0) * uLightning * (0.35 + cloudMask * 0.65);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createEnvironment(renderer) {
  const group = new THREE.Group();
  group.name = 'DystopianEnvironment';

  // ---- Sky Dome + PMREMGenerator Environment Reflections ----
  const skyMat = createSkyDomeMaterial();
  const skyGeo = new THREE.SphereGeometry(95, 32, 20);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Bake realistic environment map so metallic claws & Sentinel armor reflect the fiery storm sky
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(skyGeo.clone(), skyMat));
  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // ---- Wet Cracked Asphalt Street ----
  const asphaltTex = createWetAsphaltTextures();
  const groundMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    normalMap: asphaltTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: asphaltTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.22,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -4.2;
  ground.receiveShadow = true;
  group.add(ground);

  // ---- Angled Concrete Casualty Wall (UXM #141) ----
  const wallTex = createCasualtyWallTextures();
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    normalMap: wallTex.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: wallTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
  });
  const concreteEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x202228,
    roughness: 0.85,
    metalness: 0.12,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x24262d,
    metalness: 0.88,
    roughness: 0.45,
  });

  const wallGroup = new THREE.Group();
  wallGroup.position.set(-4.2, -0.1, -1.6);
  wallGroup.rotation.y = 0.56;
  group.add(wallGroup);

  const wallGeo = new THREE.BoxGeometry(15.2, 8.2, 0.72);
  const wallMats = [
    concreteEdgeMat, concreteEdgeMat, concreteEdgeMat,
    concreteEdgeMat, wallMat, concreteEdgeMat,
  ];
  const wallMesh = new THREE.Mesh(wallGeo, wallMats);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallGroup.add(wallMesh);

  // Beveled concrete coping cap along top edge
  const coping = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.34, 0.96), concreteEdgeMat);
  coping.position.y = 4.22;
  coping.castShadow = true;
  wallGroup.add(coping);

  // Steel conduit pipe running horizontally across lower base
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 15.1, 14), steelMat);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0, -3.3, 0.44);
  wallGroup.add(pipe);

  // Barbed wire catenary coil along top of the wall
  const wirePts = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const x = -7.2 + t * 14.4;
    const angle = t * Math.PI * 24;
    wirePts.push(new THREE.Vector3(x, 4.65 + Math.sin(angle) * 0.28, Math.cos(angle) * 0.28));
  }
  const wireCurve = new THREE.CatmullRomCurve3(wirePts);
  const wireGeo = new THREE.TubeGeometry(wireCurve, 140, 0.025, 6, false);
  const wireMesh = new THREE.Mesh(wireGeo, steelMat);
  wallGroup.add(wireMesh);

  // Concrete fence posts holding the barbed wire
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.12), steelMat);
    post.position.set(i * 2.3, 4.72, 0);
    wallGroup.add(post);
  }

  // Ground rubble & twisted girder debris near wall base
  const rubbleGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let i = 0; i < 16; i++) {
    const r = new THREE.Mesh(rubbleGeo, concreteEdgeMat);
    const sx = 0.55 + hash(i * 11) * 1.1;
    const sy = 0.35 + hash(i * 17) * 0.55;
    r.scale.set(sx, sy, 0.6 + hash(i * 23) * 0.8);
    r.position.set(-7.5 + hash(i * 7) * 16.0, -4.05 + sy * 0.2, -3.5 + hash(i * 19) * 7.5);
    r.rotation.set(hash(i * 3) * 3, hash(i * 5) * 3, hash(i * 13) * 3);
    r.castShadow = true;
    r.receiveShadow = true;
    group.add(r);
  }

  // ---- Distant Ruined Manhattan Skyscrapers ----
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0x101218,
    roughness: 0.78,
    metalness: 0.25,
  });
  const beaconMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 0.18, 0.12),
  });
  const beacons = [];

  const skylineSpecs = [
    { x: -16, z: -26, w: 4.5, h: 16 },
    { x: -10, z: -30, w: 3.8, h: 22 },
    { x: -4,  z: -24, w: 5.2, h: 14 },
    { x: 2,   z: -32, w: 4.6, h: 26 },
    { x: 8,   z: -28, w: 5.4, h: 19 },
    { x: 15,  z: -25, w: 4.2, h: 24 },
    { x: 21,  z: -29, w: 5.8, h: 17 },
  ];

  for (let i = 0; i < skylineSpecs.length; i++) {
    const s = skylineSpecs[i];
    const b = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.w * 0.85), bldgMat);
    b.position.set(s.x, -4.2 + s.h * 0.5, s.z);
    group.add(b);

    // Jagged rebar antenna spires + blinking aviation warning light
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.2, 6), steelMat);
    spire.position.set(s.x + (hash(i * 9) - 0.5) * 1.2, -4.2 + s.h + 1.5, s.z);
    group.add(spire);

    if (i % 2 === 0) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), beaconMat.clone());
      beacon.position.set(spire.position.x, spire.position.y + 1.65, spire.position.z);
      group.add(beacon);
      beacons.push({ mesh: beacon, phase: i * 1.3 });
    }
  }

  function update(elapsed, lightning) {
    skyMat.uniforms.uTime.value = elapsed;
    skyMat.uniforms.uLightning.value = lightning;

    for (const b of beacons) {
      const blink = Math.pow(Math.max(0, Math.sin(elapsed * 2.2 + b.phase)), 8);
      b.mesh.material.color.setRGB(0.4 + 2.4 * blink, 0.08 * blink, 0.06 * blink);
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
    asphaltTex.map.dispose();
    asphaltTex.normalMap.dispose();
    asphaltTex.roughnessMap.dispose();
    wallTex.map.dispose();
    wallTex.normalMap.dispose();
    wallTex.roughnessMap.dispose();
    envRT.dispose();
  }

  return { group, envMap: envRT.texture, update, dispose };
}
