/**
 * X-Men: Days of Future Past (#141) — Real 3D WebGL Live Wallpaper Engine
 * Zero external dependencies • GPU Raymarched Sentinel & Adamantium Claws
 * Normal-mapped wet concrete SLAIN wall • Volumetric beams • 10.0s smooth loop
 *
 * Bonus: If a custom high-res artwork is placed at `assets/panel.png`, it
 * automatically loads and renders inside the same 3D lighting & rain shader.
 */
(function () {
  "use strict";

  const LOOP_MS = 10000;
  const canvas = document.getElementById("wallpaper");
  const gl = canvas.getContext("webgl", {
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });

  // HUD Elements
  const hud = document.getElementById("hud");
  const hudToggle = document.getElementById("hud-toggle");
  const btnPlay = document.getElementById("btn-play");
  const btnSound = document.getElementById("btn-sound");
  const btnPatrol = document.getElementById("btn-patrol");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const scrubber = document.getElementById("scrubber");
  const timeReadout = document.getElementById("time-readout");
  const optHalftone = document.getElementById("opt-halftone");
  const optRain = document.getElementById("opt-rain");
  const hint = document.getElementById("hint");
  const fxPills = Array.from(document.querySelectorAll(".pill[data-fx]"));

  const state = {
    playing: true,
    loopTime: 0,
    lastFrame: performance.now(),
    clickFx: 0, // 0 = claw (SNIKT), 1 = optic, 2 = scan
    halftone: parseFloat(optHalftone.value),
    rain: parseFloat(optRain.value),
    cursorTrack: true,
    soundOn: false,
    mouseX: 0.35,
    mouseY: 0.45,
    smoothMX: 0.0,
    smoothMY: 0.0,
    lastMove: -99999,
    clickX: 0.5,
    clickY: 0.5,
    clickAge: 9.0,
    hasCustomPanel: 0.0,
    idleTimer: null,
    lastThunderBeat: -1,
  };

  if (!gl) {
    document.body.innerHTML =
      '<div style="color:#f2e8cf;padding:40px;font-family:sans-serif">WebGL is required for the 3D live wallpaper.</div>';
    return;
  }

  // ---- GLSL Shaders ----
  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;

    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;         // continuous seconds
    uniform float uLoopT;        // 0..1 seamless 10s phase
    uniform vec2 uMouse;         // smoothed -1..1
    uniform float uHalftone;     // 0..1 comic halftone strength
    uniform float uRain;         // 0..1 rain intensity
    uniform vec2 uClickPos;      // 0..1
    uniform float uClickAge;     // seconds since last click
    uniform int uClickFx;        // 0=claw, 1=optic, 2=scan
    uniform float uHasCustom;    // 1.0 if assets/panel.png loaded

    uniform sampler2D uWallAlbedo;
    uniform sampler2D uWallNormal;
    uniform sampler2D uCustomPanel;

    const float PI = 3.14159265;

    // Hash & FBM noise
    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.03;
        a *= 0.5;
      }
      return v;
    }

    // SDF primitives
    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
      vec3 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h) - r;
    }

    mat2 rot2(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Sculpted 3D Sentinel head & upper torso (material ID: 1=purple alloy, 2=magenta trim, 3=eye glow, 4=dark vent)
    vec2 mapSentinel(vec3 p) {
      // Positioned on the right side of the frame
      p -= vec3(1.15, -0.06 + sin(uLoopT * 2.0 * PI) * 0.04, 1.9);

      // Subtle ominous tracking toward cursor / loop sweep
      float yaw = -0.34 + uMouse.x * 0.16 + sin(uLoopT * 2.0 * PI) * 0.08;
      float pitch = 0.08 - uMouse.y * 0.1;
      p.xz *= rot2(yaw);
      p.yz *= rot2(pitch);

      // Main armored cranium & jaw
      vec3 q = p;
      q.y -= 0.08;
      float head = sdRoundBox(q, vec3(0.52, 0.68, 0.56), 0.16);
      // Taper jaw slightly
      float jaw = sdRoundBox(p - vec3(0.0, -0.46, 0.12), vec3(0.38, 0.34, 0.44), 0.12);
      head = smin(head, jaw, 0.14);

      // Angled fierce brow ridge
      vec3 browP = p - vec3(0.0, 0.28, 0.48);
      browP.xy *= rot2(0.0);
      float brow = sdRoundBox(browP, vec3(0.46, 0.085, 0.14), 0.03);
      // Slanted angry V-cut
      float browCut = sdRoundBox(p - vec3(0.0, 0.2, 0.61), vec3(0.42, 0.06, 0.1), 0.02);
      head = min(head, brow);
      head = max(head, -browCut);

      // Recessed eye sockets
      vec3 eyeP = p;
      eyeP.x = abs(eyeP.x) - 0.21;
      float socket = sdRoundBox(eyeP - vec3(0.0, 0.08, 0.54), vec3(0.145, 0.065, 0.16), 0.02);
      head = max(head, -socket);

      // Glowing inner eye visors
      float eyeGlow = sdRoundBox(eyeP - vec3(0.0, 0.08, 0.47), vec3(0.115, 0.032, 0.06), 0.012);

      // Mouth grille recess
      float mouth = sdRoundBox(p - vec3(0.0, -0.34, 0.56), vec3(0.22, 0.11, 0.12), 0.02);
      head = max(head, -mouth);
      float grille = sdRoundBox(p - vec3(0.0, -0.34, 0.48), vec3(0.2, 0.09, 0.04), 0.01);
      // Vertical slat modulation
      float slats = abs(sin(p.x * 46.0)) * 0.015;
      grille += slats;

      // Cheek vents
      vec3 ckP = p;
      ckP.x = abs(ckP.x) - 0.54;
      float cheekVent = sdRoundBox(ckP - vec3(0.0, -0.1, 0.08), vec3(0.07, 0.26, 0.28), 0.025);

      // Center magenta forehead crest
      float crest = sdRoundBox(p - vec3(0.0, 0.56, 0.12), vec3(0.1, 0.34, 0.54), 0.035);

      // Massive armored shoulders emerging from fog
      vec3 shP = p - vec3(0.0, -1.42, -0.38);
      float torso = sdRoundBox(shP, vec3(1.55, 0.85, 0.72), 0.22);
      vec3 paulP = p;
      paulP.x = abs(paulP.x) - 1.25;
      paulP.xy *= rot2(-0.28);
      float pauldron = sdRoundBox(paulP - vec3(0.0, -0.92, -0.22), vec3(0.56, 0.34, 0.68), 0.12);

      vec2 res = vec2(head, 1.0);
      if (torso < res.x) res = vec2(torso, 1.0);
      if (crest < res.x) res = vec2(crest, 2.0);
      if (pauldron < res.x) res = vec2(pauldron, 2.0);
      if (cheekVent < res.x) res = vec2(cheekVent, 4.0);
      if (grille < res.x) res = vec2(grille, 4.0);
      if (eyeGlow < res.x) res = vec2(eyeGlow, 3.0);

      // Neck column
      float neck = sdCapsule(p, vec3(0.0, -0.5, -0.05), vec3(0.0, -1.25, -0.2), 0.36);
      if (neck < res.x) res = vec2(neck, 4.0);

      return res;
    }

    // Three curved 3D adamantium claws breaking forward out of the panel (UXM #207 / #141 homage!)
    float sdBlade(vec3 p, float idx) {
      vec3 q = p;
      // Offset the three parallel blades diagonally in lower-left foreground
      q -= vec3(-1.35 + idx * 0.24, -0.82 - idx * 0.11, -1.35);
      q.xy *= rot2(-0.56 + idx * 0.045);
      q.yz *= rot2(0.18);

      // Slight menacing forward curve along blade axis (X)
      float t = clamp((q.x + 1.2) / 2.6, 0.0, 1.0);
      q.y -= (t * t) * 0.28;
      q.z -= sin(t * 2.1) * 0.14;

      // Taper thickness & height toward razor tip
      float taper = pow(max(0.0, 1.0 - t * 0.96), 0.65);
      float halfW = 0.052 * taper + 0.004;
      float halfT = 0.016 * taper + 0.002;
      float d = sdRoundBox(q, vec3(1.18, halfW, halfT), 0.008);
      return d;
    }

    vec2 mapScene(vec3 p) {
      vec2 res = mapSentinel(p);
      float c0 = sdBlade(p, 0.0);
      float c1 = sdBlade(p, 1.0);
      float c2 = sdBlade(p, 2.0);
      float claws = min(c0, min(c1, c2));
      if (claws < res.x) res = vec2(claws, 5.0); // 5.0 = brushed adamantium steel
      return res;
    }

    vec3 calcNormal(vec3 p) {
      const float e = 0.003;
      vec2 k = vec2(1.0, -1.0);
      return normalize(
        k.xyy * mapScene(p + k.xyy * e).x +
        k.yyx * mapScene(p + k.yyx * e).x +
        k.yxy * mapScene(p + k.yxy * e).x +
        k.xxx * mapScene(p + k.xxx * e).x
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 4; i++) {
        float h = 0.05 + 0.16 * float(i);
        float d = mapScene(p + h * n).x;
        occ += (h - d) * sca;
        sca *= 0.72;
      }
      return clamp(1.0 - 1.6 * occ, 0.0, 1.0);
    }

    // Slanted cinematic bokeh rain layer
    float rainLayer(vec2 uv, float scale, float speed, float density) {
      vec2 st = uv;
      st.x += st.y * 0.18;
      st *= vec2(scale, scale * 0.16);
      vec2 id = floor(st);
      vec2 f = fract(st) - 0.5;
      float rnd = hash21(id);
      if (rnd < density) return 0.0;
      float yOff = fract(uTime * speed + rnd * 17.0) - 0.5;
      float d = abs(f.x - (rnd - 0.5) * 0.35);
      float streak = smoothstep(0.05, 0.0, d) * smoothstep(0.45, 0.0, abs(f.y - yOff));
      return streak * (0.4 + 0.6 * hash21(id + 3.1));
    }

    void main() {
      vec2 uv = vUv;
      vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);

      // Subtle screen-space click shockwave refraction
      float shockwave = 0.0;
      if (uClickAge < 0.75) {
        vec2 dv = (uv - uClickPos) * aspect;
        float dist = length(dv);
        float ring = abs(dist - uClickAge * 1.15);
        float fade = (1.0 - uClickAge / 0.75);
        shockwave = smoothstep(0.09, 0.0, ring) * fade;
        uv += normalize(dv + 1e-4) * shockwave * 0.014;
      }

      // 3D comic-panel perspective margin / tilt
      vec2 p = (uv - 0.5) * aspect;
      vec2 loopBreath = vec2(sin(uLoopT * 2.0 * PI) * 0.05, cos(uLoopT * 2.0 * PI) * 0.03);
      vec2 camTilt = uMouse * 0.12 + loopBreath;

      // Subtle dynamic lighting beats over the seamless 10s loop
      float p1 = max(0.0, 1.0 - abs(uLoopT - 0.585) / 0.032);
      float p2 = max(0.0, 1.0 - abs(uLoopT - 0.635) / 0.025) * 0.7;
      float lightning = max(p1, p2);

      // Sentinel searchlight target (follows cursor or smooth 10s patrol)
      vec2 beamTarget = vec2(-0.22 + uMouse.x * 0.52, -0.05 + uMouse.y * 0.34);

      // Camera ray (with gentle 10s dolly push-in)
      float dolly = sin(uLoopT * 2.0 * PI) * 0.14;
      vec3 ro = vec3(camTilt.x * 1.2, camTilt.y * 0.65, -3.55 + dolly);
      vec3 rd = normalize(vec3(p * 0.92 - camTilt * 0.18, 1.38));

      // ---- 1. Dystopian twilight sky & volumetric clouds ----
      float skyT = clamp(uv.y, 0.0, 1.0);
      vec3 skyCol = mix(vec3(0.46, 0.12, 0.07), vec3(0.03, 0.05, 0.1), smoothstep(0.0, 0.85, skyT));
      float smog = fbm(uv * vec2(3.6, 2.2) + vec2(uLoopT * 0.25, -0.08 * sin(uLoopT * 2.0 * PI)));
      skyCol += vec3(0.55, 0.18, 0.08) * smog * (1.0 - skyT) * 0.65;
      skyCol += vec3(0.75, 0.8, 0.98) * lightning * 0.42;

      // Distant amber city fire glow on horizon
      float fire = fbm(vec2(uv.x * 7.0, uTime * 0.4)) * exp(-pow(uv.y - 0.12, 2.0) * 18.0);
      skyCol += vec3(1.0, 0.36, 0.09) * fire * 0.55;

      // ---- 2. Normal-mapped wet concrete casualty wall (left side) ----
      vec3 col = skyCol;
      float wallMask = 0.0;
      if (uHasCustom > 0.5) {
        // Optional user/generated high-res artwork mode with full 3D lighting
        vec2 cUv = clamp(uv + camTilt * -0.028, 0.0, 1.0);
        col = texture2D(uCustomPanel, cUv).rgb;
        col += vec3(0.85, 0.9, 1.0) * lightning * 0.22;
      } else {
        // Perspective-warped left-to-center wall plane
        float wallEdge = 0.54 - (uv.y - 0.5) * 0.06 + camTilt.x * 0.06;
        wallMask = 1.0 - smoothstep(wallEdge - 0.015, wallEdge + 0.018, uv.x);

        if (wallMask > 0.001) {
          vec2 wUv = vec2(
            clamp((uv.x + camTilt.x * 0.06) / 0.62, 0.0, 1.0),
            clamp(1.0 - (uv.y + camTilt.y * 0.04), 0.0, 1.0)
          );
          vec3 albedo = texture2D(uWallAlbedo, wUv).rgb;
          vec3 wn = texture2D(uWallNormal, wUv).rgb * 2.0 - 1.0;
          wn = normalize(vec3(wn.xy * 1.6, wn.z));

          // Key light from sweeping Sentinel crimson searchlight
          vec3 lPos = vec3(beamTarget.x * 1.4 + 0.35, beamTarget.y * 1.2 + 0.2, 0.72);
          vec3 fragPos = vec3((uv.x - 0.3) * 2.0, (uv.y - 0.5) * 1.2, 0.0);
          vec3 lDir = normalize(lPos - fragPos);
          float lDist = length(lPos - fragPos);
          float atten = 1.0 / (1.0 + lDist * lDist * 1.15);

          float diff = max(0.0, dot(wn, lDir));
          vec3 viewDir = normalize(vec3(-camTilt * 0.4, 1.0));
          vec3 hVec = normalize(lDir + viewDir);
          // Wet rain-slicked concrete specular sheen
          float spec = pow(max(0.0, dot(wn, hVec)), 28.0);

          // Cool ambient twilight + lightning rim
          vec3 ambient = albedo * vec3(0.28, 0.33, 0.45);
          vec3 redBeam = albedo * vec3(1.8, 0.28, 0.22) * diff * atten * 1.5;
          vec3 wetSpec = vec3(1.0, 0.36, 0.3) * spec * atten * 0.9;
          vec3 boltLight = albedo * vec3(0.85, 0.9, 1.0) * lightning * 0.95;

          // Subtle sweeping laser scan line on the posters (beats 0.24..0.56)
          float scanBand = 0.0;
          if (uLoopT > 0.24 && uLoopT < 0.56) {
            float sx = (uLoopT - 0.24) / 0.32 * 0.54;
            scanBand = smoothstep(0.035, 0.0, abs(uv.x - sx)) * sin((uLoopT - 0.24) / 0.32 * PI);
          }

          vec3 wallCol = ambient + redBeam + wetSpec + boltLight + vec3(1.0, 0.14, 0.12) * scanBand * 0.72;
          // Crisp dark ink edge shadow where wall drops away to the ruined skyline
          float edgeShadow = smoothstep(wallEdge + 0.01, wallEdge - 0.04, uv.x);
          col = mix(col, wallCol * (0.45 + 0.55 * edgeShadow), wallMask);
        }
      }

      // ---- 3. Raymarch 3D Sentinel & foreground 3D Adamantium Claws ----
      float t = 0.0;
      float hitMat = -1.0;
      vec3 hitPos = ro;
      for (int i = 0; i < 68; i++) {
        vec3 pos = ro + rd * t;
        vec2 d = mapScene(pos);
        if (d.x < 0.004) {
          hitMat = d.y;
          hitPos = pos;
          break;
        }
        t += d.x * 0.85;
        if (t > 12.0) break;
      }

      if (hitMat > 0.0) {
        vec3 n = calcNormal(hitPos);
        vec3 v = -rd;
        float ao = calcAO(hitPos, n);
        float fres = pow(1.0 - max(0.0, dot(n, v)), 3.2);

        // Two dynamic key lights + lightning flash
        vec3 lKey = normalize(vec3(-0.7, 0.65, -0.8));
        vec3 lRim = normalize(vec3(0.9, 0.35, 0.6));
        float dKey = max(0.0, dot(n, lKey));
        float dRim = max(0.0, dot(n, lRim));
        vec3 hKey = normalize(lKey + v);

        if (hitMat < 2.5) {
          // Brushed purple/magenta Sentinel alloy
          vec3 base = hitMat < 1.5
            ? vec3(0.24, 0.14, 0.36)
            : vec3(0.46, 0.12, 0.34);
          float brushed = noise(hitPos.xy * 18.0 + hitPos.z * 6.0);
          base *= 0.88 + 0.24 * brushed;
          float spec = pow(max(0.0, dot(n, hKey)), 36.0) * 0.85;
          vec3 c = base * (0.22 + 0.85 * dKey) * ao;
          c += vec3(0.95, 0.28, 0.22) * fres * 0.55;
          c += vec3(1.0, 0.52, 0.32) * dRim * 0.35;
          c += vec3(0.92, 0.85, 1.0) * spec;
          c += vec3(0.75, 0.82, 1.0) * lightning * (0.35 + dKey * 0.75);
          // Atmospheric fog blend on far Sentinel
          float fogAmt = smoothstep(3.8, 8.8, t);
          col = mix(c, skyCol + vec3(0.32, 0.08, 0.08), fogAmt * 0.52);
        } else if (hitMat < 3.5) {
          // Blazing crimson Sentinel eyes
          float pulse = 0.88 + 0.12 * sin(uLoopT * 6.0 * PI);
          col = vec3(1.0, 0.16, 0.1) * (1.8 + lightning * 0.8) * pulse + vec3(1.0, 0.85, 0.65) * 0.5;
        } else if (hitMat < 4.5) {
          // Dark hydraulic vents & neck cabling
          vec3 c = vec3(0.05, 0.05, 0.07) * ao + vec3(0.8, 0.2, 0.18) * fres * 0.25;
          c += vec3(0.6, 0.68, 0.9) * lightning * 0.22;
          col = c;
        } else {
          // Razor-sharp 3D brushed ADAMANTIUM claws breaking out of the panel!
          vec3 steel = vec3(0.72, 0.76, 0.84);
          float sheenWave = exp(-pow(uLoopT - 0.64, 2.0) * 140.0);
          float aniso = sin(hitPos.x * 26.0 - hitPos.y * 8.0) * 0.5 + 0.5;
          float spec1 = pow(max(0.0, dot(n, hKey)), 64.0) * (1.3 + sheenWave * 1.8);
          float spec2 = pow(max(0.0, dot(n, normalize(vec3(0.6, -0.5, -0.7) + v))), 32.0);
          vec3 c = steel * (0.18 + 0.78 * dKey) * (0.85 + 0.25 * aniso);
          c += vec3(1.0, 0.98, 0.94) * spec1;
          // Crimson firelight & Sentinel glow reflecting off the underside of the steel
          c += vec3(1.0, 0.24, 0.16) * spec2 * 0.95;
          c += vec3(1.0, 0.32, 0.2) * fres * 0.65;
          c += vec3(0.85, 0.92, 1.0) * lightning * (0.4 + fres * 1.2);
          col = c;
        }
      }

      // ---- 4. Volumetric twin crimson Sentinel searchlight cones ----
      vec2 eyeOrigin = vec2(0.71 + camTilt.x * 0.08, 0.54 + camTilt.y * 0.05);
      vec2 tUv = vec2(0.32 + uMouse.x * 0.22, 0.45 + uMouse.y * 0.16);
      vec2 toFrag = (uv - eyeOrigin) * aspect;
      vec2 beamDir = normalize((tUv - eyeOrigin) * aspect + 1e-4);
      float along = dot(toFrag, beamDir);
      if (along > 0.0) {
        float perp = abs(dot(toFrag, vec2(-beamDir.y, beamDir.x)));
        float coneWidth = 0.028 + along * 0.16;
        float cone = smoothstep(coneWidth, 0.0, perp) * exp(-along * 1.45);
        float beamNoise = 0.72 + 0.28 * fbm(uv * 5.0 + vec2(uLoopT * 0.6, -uTime * 0.08));
        col += vec3(1.0, 0.14, 0.12) * cone * beamNoise * 0.62;
        col += vec3(1.0, 0.72, 0.56) * smoothstep(0.015 + along * 0.012, 0.0, perp) * exp(-along * 2.2) * 0.4;
      }

      // ---- 5. Slanted depth rain & rising embers ----
      float r = 0.0;
      r += rainLayer(uv, 46.0, 1.85, 0.84) * 0.55;
      r += rainLayer(uv + vec2(0.3, 0.1), 72.0, 2.55, 0.86) * 0.35;
      col += vec3(0.78, 0.84, 0.96) * r * uRain * (0.4 + lightning * 0.7);

      // Rising glowing embers
      vec2 eUv = uv * vec2(26.0, 15.0);
      eUv.y -= uTime * 0.85;
      eUv.x += sin(uTime * 0.7 + eUv.y * 0.5) * 0.4;
      vec2 eId = floor(eUv);
      vec2 eF = fract(eUv) - 0.5;
      float eRnd = hash21(eId);
      if (eRnd > 0.94) {
        float ed = length(eF);
        float ember = smoothstep(0.14, 0.0, ed) * (0.5 + 0.5 * sin(uTime * 5.0 + eRnd * 40.0));
        col += vec3(1.0, 0.44, 0.14) * ember * 1.1;
      }

      // ---- 6. Interactive Click FX (SNIKT! slash / OPTIC / SCAN) ----
      if (uClickAge < 0.75) {
        float fade = 1.0 - uClickAge / 0.75;
        vec2 dv = (uv - uClickPos) * aspect;
        if (uClickFx == 0) {
          // Triple metallic claw slash tear
          dv *= rot2(-0.56);
          for (int i = -1; i <= 1; i++) {
            float off = float(i) * 0.04;
            float reach = 0.34 * min(1.0, uClickAge * 6.0);
            float curve = dv.y - off - dv.x * dv.x * 0.45;
            float cut = smoothstep(0.014 * fade + 0.002, 0.0, abs(curve)) *
                        smoothstep(reach, reach * 0.35, abs(dv.x));
            col += vec3(1.0, 0.92, 0.78) * cut * fade * 1.4;
            col += vec3(1.0, 0.22, 0.14) * smoothstep(0.036, 0.0, abs(curve)) *
                   smoothstep(reach, 0.0, abs(dv.x)) * fade * 0.75;
          }
        } else if (uClickFx == 1) {
          // Ruby-quartz Cyclops optic beam from left edge
          float yDist = abs(uv.y - uClickPos.y);
          float xMask = smoothstep(uClickPos.x + 0.05, uClickPos.x - 0.05, uv.x);
          col += vec3(1.0, 0.16, 0.12) * smoothstep(0.065 * fade, 0.0, yDist) * xMask * 1.2;
          col += vec3(1.0, 0.92, 0.85) * smoothstep(0.018 * fade, 0.0, yDist) * xMask * 1.5;
          col += vec3(1.0, 0.24, 0.18) * shockwave * 0.9;
        } else {
          // Sentinel targeting ring pulse
          col += vec3(1.0, 0.22, 0.16) * shockwave * 1.3;
          float cross = min(abs(dv.x), abs(dv.y));
          col += vec3(1.0, 0.76, 0.22) * smoothstep(0.004, 0.0, cross) *
                 smoothstep(0.14, 0.04, length(dv)) * fade;
        }
      }

      // ---- 7. Comic-book halftone grain in shadows & crisp panel framing ----
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      if (uHalftone > 0.01) {
        vec2 htUv = gl_FragCoord.xy * 0.22;
        float dots = sin(htUv.x) * sin(htUv.y);
        float shadowMask = smoothstep(0.45, 0.04, lum);
        col -= vec3(0.065) * uHalftone * shadowMask * step(0.1, dots);
      }

      // Filmic tone mapping & vignette
      col = col / (1.0 + col * 0.42);
      col = pow(max(col, 0.0), vec3(0.95));
      float vig = smoothstep(1.05, 0.36, length((uv - 0.5) * vec2(1.18, 1.0)));
      col *= 0.42 + 0.58 * vig;

      // Subtle sleek inked comic-panel border frame
      vec2 bDist = min(uv, 1.0 - uv);
      float border = step(min(bDist.x * aspect.x, bDist.y), 0.012);
      col = mix(col, vec3(0.02, 0.022, 0.028), border);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(s));
    }
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("Program link error:", gl.getProgramInfoLog(prog));
  }
  gl.useProgram(prog);

  // Fullscreen quad
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  // Uniform locations
  const U = {
    res: gl.getUniformLocation(prog, "uRes"),
    time: gl.getUniformLocation(prog, "uTime"),
    loopT: gl.getUniformLocation(prog, "uLoopT"),
    mouse: gl.getUniformLocation(prog, "uMouse"),
    halftone: gl.getUniformLocation(prog, "uHalftone"),
    rain: gl.getUniformLocation(prog, "uRain"),
    clickPos: gl.getUniformLocation(prog, "uClickPos"),
    clickAge: gl.getUniformLocation(prog, "uClickAge"),
    clickFx: gl.getUniformLocation(prog, "uClickFx"),
    hasCustom: gl.getUniformLocation(prog, "uHasCustom"),
    wallAlbedo: gl.getUniformLocation(prog, "uWallAlbedo"),
    wallNormal: gl.getUniformLocation(prog, "uWallNormal"),
    customPanel: gl.getUniformLocation(prog, "uCustomPanel"),
  };

  function uploadTexture(source, unit) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    return tex;
  }

  // Generate high-res PBR concrete wall albedo + tangent-space normal map
  const pbr = window.DOFPPBR.createWallTextures();
  uploadTexture(pbr.albedo, 0);
  uploadTexture(pbr.normal, 1);
  // Placeholder texture on unit 2 for optional custom panel
  const placeholder = document.createElement("canvas");
  placeholder.width = 2;
  placeholder.height = 2;
  uploadTexture(placeholder, 2);

  gl.uniform1i(U.wallAlbedo, 0);
  gl.uniform1i(U.wallNormal, 1);
  gl.uniform1i(U.customPanel, 2);

  // Auto-detect optional high-res custom artwork at assets/panel.png
  const customImg = new Image();
  customImg.onload = () => {
    uploadTexture(customImg, 2);
    state.hasCustomPanel = 1.0;
  };
  customImg.onerror = () => {
    state.hasCustomPanel = 0.0;
  };
  customImg.src = "assets/panel.png";

  // Resize HiDPI
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  // ---- Optional Web Audio FX ----
  let audioCtx = null;
  let rainGain = null;
  function ensureAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      const bufSize = audioCtx.sampleRate * 2;
      const nBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = nBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = audioCtx.createBufferSource();
      src.buffer = nBuf;
      src.loop = true;
      const filt = audioCtx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 1400;
      filt.Q.value = 0.65;
      rainGain = audioCtx.createGain();
      rainGain.gain.value = 0.03 * state.rain;
      src.connect(filt).connect(rainGain).connect(audioCtx.destination);
      src.start();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playSfx(kind) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    if (kind === 0) {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(3400, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.22);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (kind === 1) {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.34);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    } else if (kind === 2) {
      osc.type = "sine";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.setValueAtTime(1480, now + 0.07);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(66, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    }
    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  // ---- Main Render Loop ----
  function render(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrame) / 1000));
    state.lastFrame = now;

    if (state.playing) {
      state.loopTime = (state.loopTime + dt * 1000) % LOOP_MS;
      scrubber.value = Math.floor(state.loopTime);
    }
    const loopT = state.loopTime / LOOP_MS;
    timeReadout.textContent = `${(state.loopTime / 1000).toFixed(1)}s / 10.0s`;

    if (state.playing && loopT > 0.58 && loopT < 0.61 && state.lastThunderBeat !== 1) {
      state.lastThunderBeat = 1;
      playSfx(3);
    } else if (loopT < 0.1) {
      state.lastThunderBeat = -1;
    }

    const sinceMove = (now - state.lastMove) / 1000;
    const tracking = state.cursorTrack && sinceMove < 3.5;
    const targetMX = tracking ? (state.mouseX * 2 - 1) : Math.sin(loopT * Math.PI * 2) * 0.45;
    const targetMY = tracking ? (state.mouseY * 2 - 1) : Math.cos(loopT * Math.PI * 2) * 0.25;
    state.smoothMX += (targetMX - state.smoothMX) * Math.min(1, dt * 4.5);
    state.smoothMY += (targetMY - state.smoothMY) * Math.min(1, dt * 4.5);
    state.clickAge += dt;

    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform1f(U.time, now * 0.001);
    gl.uniform1f(U.loopT, loopT);
    gl.uniform2f(U.mouse, state.smoothMX, state.smoothMY);
    gl.uniform1f(U.halftone, state.halftone);
    gl.uniform1f(U.rain, state.rain);
    gl.uniform2f(U.clickPos, state.clickX, state.clickY);
    gl.uniform1f(U.clickAge, state.clickAge);
    gl.uniform1i(U.clickFx, state.clickFx);
    gl.uniform1f(U.hasCustom, state.hasCustomPanel);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  }

  // ---- Input & Controls ----
  function bumpIdle() {
    document.body.classList.remove("ui-idle");
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => {
      if (hud.classList.contains("hud-collapsed")) document.body.classList.add("ui-idle");
    }, 3500);
  }

  window.addEventListener("mousemove", (e) => {
    state.mouseX = e.clientX / window.innerWidth;
    state.mouseY = 1.0 - e.clientY / window.innerHeight;
    state.lastMove = performance.now();
    bumpIdle();
  });

  canvas.addEventListener("pointerdown", (e) => {
    state.clickX = e.clientX / window.innerWidth;
    state.clickY = 1.0 - e.clientY / window.innerHeight;
    state.clickAge = 0;
    playSfx(state.clickFx);
    bumpIdle();
  });

  hudToggle.addEventListener("click", () => {
    hud.classList.toggle("hud-collapsed");
    bumpIdle();
  });

  btnPlay.addEventListener("click", () => {
    state.playing = !state.playing;
    btnPlay.textContent = state.playing ? "PAUSE" : "PLAY";
  });

  scrubber.addEventListener("input", () => {
    state.loopTime = parseFloat(scrubber.value);
    timeReadout.textContent = `${(state.loopTime / 1000).toFixed(1)}s / 10.0s`;
  });

  const fxMap = { claw: 0, optic: 1, scan: 2 };
  fxPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      state.clickFx = fxMap[pill.dataset.fx] ?? 0;
      fxPills.forEach((p) => p.classList.toggle("active", p === pill));
    });
  });

  optHalftone.addEventListener("input", () => (state.halftone = parseFloat(optHalftone.value)));
  optRain.addEventListener("input", () => {
    state.rain = parseFloat(optRain.value);
    if (audioCtx && rainGain && state.soundOn) {
      rainGain.gain.setTargetAtTime(0.03 * state.rain, audioCtx.currentTime, 0.1);
    }
  });

  btnSound.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    btnSound.textContent = state.soundOn ? "SOUND: ON" : "SOUND: OFF";
    btnSound.classList.toggle("active", state.soundOn);
    if (state.soundOn) ensureAudio();
    else if (rainGain && audioCtx) rainGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
  });

  btnPatrol.addEventListener("click", () => {
    state.cursorTrack = !state.cursorTrack;
    btnPatrol.textContent = state.cursorTrack ? "CURSOR TRACK: ON" : "CURSOR TRACK: OFF";
    btnPatrol.classList.toggle("active", state.cursorTrack);
  });

  btnFullscreen.addEventListener("click", () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") { e.preventDefault(); btnPlay.click(); }
    else if (e.key === "h" || e.key === "H") hudToggle.click();
    else if (e.key === "m" || e.key === "M") btnSound.click();
    else if (e.key === "f" || e.key === "F") btnFullscreen.click();
    else if (e.key === "1") fxPills[0]?.click();
    else if (e.key === "2") fxPills[1]?.click();
    else if (e.key === "3") fxPills[2]?.click();
  });

  setTimeout(() => hint.classList.remove("hint-visible"), 5000);

  // Wallpaper Engine integration
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      if (props.clickfx && props.clickfx.value in fxMap) {
        state.clickFx = fxMap[props.clickfx.value];
        fxPills.forEach((p) => p.classList.toggle("active", p.dataset.fx === props.clickfx.value));
      }
      if (props.halftone) {
        state.halftone = props.halftone.value;
        optHalftone.value = state.halftone;
      }
      if (props.rain) {
        state.rain = props.rain.value;
        optRain.value = state.rain;
      }
      if (props.cursortrack) {
        state.cursorTrack = Boolean(props.cursortrack.value);
        btnPatrol.textContent = state.cursorTrack ? "CURSOR TRACK: ON" : "CURSOR TRACK: OFF";
        btnPatrol.classList.toggle("active", state.cursorTrack);
      }
      if (props.sound) {
        state.soundOn = Boolean(props.sound.value);
        btnSound.textContent = state.soundOn ? "SOUND: ON" : "SOUND: OFF";
        btnSound.classList.toggle("active", state.soundOn);
      }
    },
  };

  window.addEventListener("resize", resize);
  resize();
  bumpIdle();
  requestAnimationFrame(render);
})();
