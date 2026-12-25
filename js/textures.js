/**
 * Procedural PBR Texture Factory
 * Generates high-resolution albedo, normal, and roughness maps for:
 *  - Weathered concrete casualty wall + distressed X-Men mutant dossiers
 *  - Wet cracked asphalt street with mirror-like rain puddles
 *  - Brushed purple-anodized Sentinel armor plating with seams & rivets
 *  - Directional brushed adamantium steel for foreground claws
 *  - Soft radial smoke / ember sprites
 */
import * as THREE from 'three';
import { hash, fbm } from './config.js';

/** Convert a grayscale height canvas into a tangent-space normal map texture */
function heightToNormalTexture(heightCanvas, strength = 2.8) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;

      const l = src[(y * w + xm) * 4] / 255;
      const r = src[(y * w + xp) * 4] / 255;
      const u = src[(ym * w + x) * 4] / 255;
      const d = src[(yp * w + x) * 4] / 255;

      let nx = (l - r) * strength;
      let ny = (u - d) * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.floor((nx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.floor((ny * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.floor((nz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function drawEmblem(ctx, kind, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#15161a';
  ctx.strokeStyle = '#15161a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'cyclops') {
    ctx.beginPath();
    ctx.arc(0, -r * 0.08, r * 0.52, Math.PI, 0);
    ctx.lineTo(r * 0.52, r * 0.56);
    ctx.lineTo(-r * 0.52, r * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#99181c';
    ctx.fillRect(-r * 0.48, -r * 0.16, r * 0.96, r * 0.22);
    ctx.fillStyle = '#ff4d3d';
    ctx.fillRect(-r * 0.42, -r * 0.11, r * 0.84, r * 0.08);
  } else if (kind === 'storm') {
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.72);
    ctx.lineTo(-r * 0.36, r * 0.04);
    ctx.lineTo(r * 0.06, r * 0.04);
    ctx.lineTo(-r * 0.18, r * 0.74);
    ctx.lineTo(r * 0.42, -r * 0.12);
    ctx.lineTo(-r * 0.02, -r * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'colossus') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1b1d22' : '#58606e';
      ctx.fillRect(-r * 0.58, i * r * 0.26 - r * 0.1, r * 1.16, r * 0.19);
    }
    ctx.strokeStyle = '#101215';
    ctx.lineWidth = 4;
    ctx.strokeRect(-r * 0.58, -r * 0.62, r * 1.16, r * 1.24);
  } else if (kind === 'nightcrawler') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfc042';
    ctx.beginPath();
    ctx.moveTo(-r * 0.38, -r * 0.06);
    ctx.lineTo(-r * 0.1, -r * 0.14);
    ctx.lineTo(-r * 0.16, r * 0.08);
    ctx.closePath();
    ctx.moveTo(r * 0.38, -r * 0.06);
    ctx.lineTo(r * 0.1, -r * 0.14);
    ctx.lineTo(r * 0.16, r * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'angel') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.42);
    ctx.quadraticCurveTo(0, -r * 0.6, r * 0.62, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.34, r * 0.28, 0, r * 0.58);
    ctx.quadraticCurveTo(-r * 0.34, r * 0.28, -r * 0.62, -r * 0.42);
    ctx.fill();
    ctx.strokeStyle = '#cfc3a5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(0, r * 0.42);
    ctx.stroke();
  } else if (kind === 'iceman') {
    ctx.fillStyle = '#48687d';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(r * 0.46, -r * 0.1);
    ctx.lineTo(r * 0.28, r * 0.68);
    ctx.lineTo(-r * 0.28, r * 0.68);
    ctx.lineTo(-r * 0.46, -r * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'beast') {
    ctx.lineWidth = 8;
    for (const off of [-r * 0.28, 0, r * 0.28]) {
      ctx.beginPath();
      ctx.moveTo(off - r * 0.18, -r * 0.58);
      ctx.quadraticCurveTo(off + r * 0.14, 0, off - r * 0.1, r * 0.58);
      ctx.stroke();
    }
  } else if (kind === 'phoenix') {
    ctx.fillStyle = '#a43018';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.68);
    ctx.quadraticCurveTo(r * 0.68, -r * 0.36, r * 0.58, r * 0.42);
    ctx.quadraticCurveTo(r * 0.18, r * 0.14, 0, r * 0.68);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.14, -r * 0.58, r * 0.42);
    ctx.quadraticCurveTo(-r * 0.68, -r * 0.36, 0, -r * 0.68);
    ctx.fill();
  }
  ctx.restore();
}

/** Create PBR textures for the wet concrete casualty poster wall */
export function createCasualtyWallTextures() {
  const W = 2048;
  const H = 1024;

  const albedoC = document.createElement('canvas');
  albedoC.width = W;
  albedoC.height = H;
  const ctx = albedoC.getContext('2d');

  const heightC = document.createElement('canvas');
  heightC.width = W;
  heightC.height = H;
  const hctx = heightC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = W;
  roughC.height = H;
  const rctx = roughC.getContext('2d');

  ctx.fillStyle = '#262930';
  ctx.fillRect(0, 0, W, H);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, W, H);

  // Concrete FBM variation
  const nW = 256, nH = 128;
  const nC = document.createElement('canvas');
  nC.width = nW;
  nC.height = nH;
  const nctx = nC.getContext('2d');
  const img = nctx.createImageData(nW, nH);
  for (let y = 0; y < nH; y++) {
    for (let x = 0; x < nW; x++) {
      const v = Math.floor(fbm(x * 0.08, y * 0.08, 4) * 255);
      const i = (y * nW + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(nC, 0, 0, W, H);
  ctx.restore();

  hctx.save();
  hctx.globalAlpha = 0.55;
  hctx.drawImage(nC, 0, 0, W, H);
  hctx.restore();

  // Poured concrete seams
  ctx.strokeStyle = 'rgba(8, 9, 12, 0.78)';
  ctx.lineWidth = 5;
  hctx.strokeStyle = '#1d1d1d';
  hctx.lineWidth = 8;
  for (let y = 256; y < H; y += 256) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    hctx.beginPath(); hctx.moveTo(0, y); hctx.lineTo(W, y); hctx.stroke();
  }
  for (let x = 340; x < W; x += 420) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    hctx.beginPath(); hctx.moveTo(x, 0); hctx.lineTo(x, H); hctx.stroke();
  }

  // Glossy wet rain streaks running down the wall (darker roughness = shinier)
  for (let i = 0; i < 90; i++) {
    const rx = hash(i * 17.3) * W;
    const rw = 6 + hash(i * 31.1) * 38;
    const rh = 180 + hash(i * 9.7) * 760;
    const ag = ctx.createLinearGradient(0, 0, 0, rh);
    ag.addColorStop(0, 'rgba(6, 8, 12, 0.45)');
    ag.addColorStop(1, 'rgba(6, 8, 12, 0)');
    ctx.fillStyle = ag;
    ctx.fillRect(rx, 0, rw, rh);

    const rg = rctx.createLinearGradient(0, 0, 0, rh);
    rg.addColorStop(0, 'rgba(38, 38, 38, 0.92)'); // wet shiny streak
    rg.addColorStop(1, 'rgba(180, 180, 180, 0)');
    rctx.fillStyle = rg;
    rctx.fillRect(rx, 0, rw, rh);
  }

  // Classified X-Men casualty posters (UXM #141 homage)
  const posters = [
    { name: 'CYCLOPS', code: 'ALPHA-01', status: 'SLAIN', x: 110, y: 120, w: 235, h: 315, rot: -0.04, kind: 'cyclops' },
    { name: 'STORM', code: 'OMEGA-04', status: 'SLAIN', x: 400, y: 88, w: 235, h: 315, rot: 0.032, kind: 'storm' },
    { name: 'COLOSSUS', code: 'BETA-02', status: 'SLAIN', x: 695, y: 132, w: 230, h: 308, rot: -0.025, kind: 'colossus' },
    { name: 'NIGHTCRAWLER', code: 'GAMMA-07', status: 'SLAIN', x: 990, y: 98, w: 232, h: 312, rot: 0.038, kind: 'nightcrawler' },
    { name: 'ANGEL', code: 'DELTA-05', status: 'SLAIN', x: 155, y: 505, w: 228, h: 302, rot: 0.028, kind: 'angel' },
    { name: 'ICEMAN', code: 'OMEGA-02', status: 'APPREHENDED', x: 445, y: 472, w: 236, h: 312, rot: -0.036, kind: 'iceman' },
    { name: 'BEAST', code: 'BETA-09', status: 'APPREHENDED', x: 742, y: 512, w: 232, h: 304, rot: 0.022, kind: 'beast' },
    { name: 'PHOENIX', code: 'OMEGA-00', status: 'DECEASED', x: 1038, y: 482, w: 234, h: 310, rot: -0.03, kind: 'phoenix' },
  ];

  for (const p of posters) {
    ctx.save();
    ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
    ctx.rotate(p.rot);

    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(-p.w / 2 + 10, -p.h / 2 + 12, p.w, p.h);

    const pg = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
    pg.addColorStop(0, '#dbd0b6');
    pg.addColorStop(0.55, '#c7b897');
    pg.addColorStop(1, '#9d8c6e');
    ctx.fillStyle = pg;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);

    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 4;
    ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);

    ctx.fillStyle = '#14151a';
    ctx.fillRect(-p.w / 2 + 12, -p.h / 2 + 12, p.w - 24, 28);
    ctx.fillStyle = '#e8dcc2';
    ctx.font = 'bold 13px "Segoe UI", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SECTOR 141 // ${p.code}`, 0, -p.h / 2 + 31);

    ctx.fillStyle = '#b4a588';
    ctx.fillRect(-p.w / 2 + 18, -p.h / 2 + 52, p.w - 36, p.h - 126);
    ctx.strokeStyle = '#181a1f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-p.w / 2 + 18, -p.h / 2 + 52, p.w - 36, p.h - 126);

    drawEmblem(ctx, p.kind, 0, -14, 72);

    ctx.fillStyle = '#111216';
    ctx.font = 'bold 26px "Impact", "Arial Narrow", sans-serif';
    ctx.fillText(p.name, 0, p.h / 2 - 36);

    // Distressed red rubber stamp
    ctx.save();
    ctx.rotate(-0.22);
    ctx.font = p.status.length > 7
      ? 'bold 28px "Impact", sans-serif'
      : 'bold 48px "Impact", sans-serif';
    const tw = ctx.measureText(p.status).width + 26;
    ctx.fillStyle = 'rgba(170, 14, 18, 0.2)';
    ctx.fillRect(-tw / 2, -26, tw, 52);
    ctx.strokeStyle = '#ad1216';
    ctx.lineWidth = 5;
    ctx.strokeRect(-tw / 2, -26, tw, 52);
    ctx.fillStyle = '#bf1418';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.status, 0, 2);
    ctx.restore();

    ctx.fillStyle = 'rgba(220, 208, 178, 0.58)';
    ctx.fillRect(-p.w / 2 - 8, -p.h / 2 + 18, 30, 12);
    ctx.fillRect(p.w / 2 - 22, -p.h / 2 + 18, 30, 12);
    ctx.restore();

    // Raised paper thickness on height map + matte dry paper roughness
    hctx.save();
    hctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
    hctx.rotate(p.rot);
    hctx.fillStyle = '#d4d4d4';
    hctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    hctx.restore();

    rctx.save();
    rctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
    rctx.rotate(p.rot);
    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    rctx.restore();
  }

  // Deep concrete fractures
  ctx.strokeStyle = 'rgba(6, 7, 10, 0.85)';
  ctx.lineWidth = 3;
  hctx.strokeStyle = '#0c0c0c';
  hctx.lineWidth = 6;
  for (let c = 0; c < 18; c++) {
    let cx = hash(c * 41.2) * W;
    let cy = hash(c * 19.7) * H;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash(c * 7 + s * 13) - 0.5) * 110;
      cy += 30 + hash(c * 11 + s * 5) * 75;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
    }
    ctx.stroke();
    hctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;

  const normalMap = heightToNormalTexture(heightC, 3.0);

  return { map, normalMap, roughnessMap };
}

/** Create PBR textures for wet cracked asphalt with reflective rain puddles */
export function createWetAsphaltTextures() {
  const S = 1024;
  const albedoC = document.createElement('canvas');
  albedoC.width = albedoC.height = S;
  const actx = albedoC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = S;
  const rctx = roughC.getContext('2d');

  const heightC = document.createElement('canvas');
  heightC.width = heightC.height = S;
  const hctx = heightC.getContext('2d');

  const aImg = actx.createImageData(S, S);
  const rImg = rctx.createImageData(S, S);
  const hImg = hctx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbm(x * 0.012, y * 0.012, 4);
      const grain = hash(x * 13.7 + y * 91.3) * 0.14;
      const puddle = n < 0.44 ? 1.0 - n / 0.44 : 0.0;
      const i = (y * S + x) * 4;

      const base = 24 + n * 28 + grain * 18;
      const dark = base * (1.0 - puddle * 0.55);
      aImg.data[i] = dark;
      aImg.data[i + 1] = dark * 1.02;
      aImg.data[i + 2] = dark * 1.08;
      aImg.data[i + 3] = 255;

      // Mirror-smooth puddles (roughness ~0.06), gritty wet asphalt (~0.62)
      const rough = Math.floor((puddle > 0.25 ? 0.06 : 0.52 + grain * 0.35) * 255);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rough;
      rImg.data[i + 3] = 255;

      const h = Math.floor((puddle > 0.25 ? 0.35 : 0.48 + grain * 0.4 + n * 0.2) * 255);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = h;
      hImg.data[i + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  hctx.putImageData(hImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);
  roughnessMap.anisotropy = 8;

  const normalMap = heightToNormalTexture(heightC, 2.2);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4, 4);

  return { map, normalMap, roughnessMap };
}

/** Create brushed metal panel-line PBR textures for the Sentinel armor */
export function createSentinelMetalTextures() {
  const S = 512;
  const heightC = document.createElement('canvas');
  heightC.width = heightC.height = S;
  const hctx = heightC.getContext('2d');

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Subtle horizontal brushed grain
  for (let y = 0; y < S; y += 2) {
    const v = 115 + Math.floor(hash(y * 7.1) * 28);
    hctx.fillStyle = `rgb(${v},${v},${v})`;
    hctx.fillRect(0, y, S, 2);
  }

  // Armor panel seams
  hctx.strokeStyle = '#242424';
  hctx.lineWidth = 4;
  hctx.strokeRect(12, 12, S - 24, S - 24);
  hctx.beginPath();
  hctx.moveTo(12, S / 2); hctx.lineTo(S - 12, S / 2);
  hctx.moveTo(S / 2, 12); hctx.lineTo(S / 2, S - 12);
  hctx.stroke();

  // Corner rivets
  hctx.fillStyle = '#d4d4d4';
  const rPts = [34, S - 34];
  for (const x of rPts) {
    for (const y of rPts) {
      hctx.beginPath();
      hctx.arc(x, y, 7, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  const normalMap = heightToNormalTexture(heightC, 2.6);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;

  const roughMap = new THREE.CanvasTexture(heightC);
  roughMap.wrapS = roughMap.wrapT = THREE.RepeatWrapping;
  return { normalMap, roughnessMap: roughMap };
}

/** Directional brushed steel texture for razor-sharp adamantium claws */
export function createAdamantiumTexture() {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#555';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const v = 65 + Math.floor(hash(y * 19.3) * 70);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, W, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Soft radial smoke / fog puff sprite */
export function createSmokeTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(200, 190, 210, 0.42)');
  g.addColorStop(0.45, 'rgba(130, 110, 140, 0.2)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

/** Crisp soft glowing ember sprite */
export function createGlowTexture(inner = 'rgba(255,220,160,1)', outer = 'rgba(255,70,20,0)') {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, 'rgba(255, 110, 40, 0.65)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}
