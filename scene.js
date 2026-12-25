/**
 * High-Resolution PBR Texture Generator for the 3D Comic Panel
 * Produces:
 *   1. Albedo Canvas (weathered wet concrete + distressed X-Men dossier posters)
 *   2. Normal Canvas (tangent-space normal map derived from mortar seams, cracks & poster edges)
 *
 * Uses iconic X-Men emblems & silhouettes rather than flat cartoon faces so the
 * 3D WebGL lighting & specular reflections read like a realistic comic-book panel.
 */
(function () {
  "use strict";

  const W = 1920;
  const H = 1080;

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function noise2(x, y) {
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

  function fbm(x, y) {
    let v = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < 4; i++) {
      v += amp * noise2(x * freq, y * freq);
      freq *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  // Iconic dossier emblem sketches (clean graphic silhouettes like real classified files)
  function drawEmblem(ctx, kind, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#16171a";
    ctx.strokeStyle = "#16171a";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (kind === "cyclops") {
      // Tactical headshot silhouette + stark ruby visor bar
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.52, Math.PI, 0);
      ctx.lineTo(r * 0.52, r * 0.55);
      ctx.lineTo(-r * 0.52, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#a81c20";
      ctx.fillRect(-r * 0.48, -r * 0.18, r * 0.96, r * 0.22);
      ctx.fillStyle = "#ff5a4a";
      ctx.fillRect(-r * 0.42, -r * 0.13, r * 0.84, r * 0.08);
    } else if (kind === "storm") {
      // Stark lightning bolt crest
      ctx.beginPath();
      ctx.moveTo(r * 0.16, -r * 0.72);
      ctx.lineTo(-r * 0.36, r * 0.04);
      ctx.lineTo(r * 0.06, r * 0.04);
      ctx.lineTo(-r * 0.18, r * 0.74);
      ctx.lineTo(r * 0.42, -r * 0.12);
      ctx.lineTo(-r * 0.02, -r * 0.12);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "colossus") {
      // Heavy armored metallic chevron bands
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#1b1d22" : "#565d68";
        ctx.fillRect(-r * 0.58, i * r * 0.26 - r * 0.1, r * 1.16, r * 0.19);
      }
      ctx.strokeStyle = "#101215";
      ctx.lineWidth = 4;
      ctx.strokeRect(-r * 0.58, -r * 0.62, r * 1.16, r * 1.24);
    } else if (kind === "nightcrawler") {
      // Stylized twin glowing eyes in shadow smoke
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d6b640";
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
    } else if (kind === "angel") {
      // Wing silhouette
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.42);
      ctx.quadraticCurveTo(0, -r * 0.6, r * 0.62, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.34, r * 0.28, 0, r * 0.58);
      ctx.quadraticCurveTo(-r * 0.34, r * 0.28, -r * 0.62, -r * 0.42);
      ctx.fill();
      ctx.strokeStyle = "#cfc3a5";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(0, r * 0.42);
      ctx.stroke();
    } else if (kind === "iceman") {
      // Faceted ice crystal
      ctx.fillStyle = "#486578";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(r * 0.46, -r * 0.1);
      ctx.lineTo(r * 0.28, r * 0.68);
      ctx.lineTo(-r * 0.28, r * 0.68);
      ctx.lineTo(-r * 0.46, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#16191d";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (kind === "beast") {
      // Brutal triple claw slash mark
      ctx.lineWidth = 7;
      for (const off of [-r * 0.26, 0, r * 0.26]) {
        ctx.beginPath();
        ctx.moveTo(off - r * 0.18, -r * 0.56);
        ctx.quadraticCurveTo(off + r * 0.12, 0, off - r * 0.1, r * 0.56);
        ctx.stroke();
      }
    } else if (kind === "phoenix") {
      // Rising Phoenix silhouette
      ctx.fillStyle = "#9e2d18";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.66, -r * 0.36, r * 0.58, r * 0.42);
      ctx.quadraticCurveTo(r * 0.18, r * 0.14, 0, r * 0.68);
      ctx.quadraticCurveTo(-r * 0.18, r * 0.14, -r * 0.58, r * 0.42);
      ctx.quadraticCurveTo(-r * 0.66, -r * 0.36, 0, -r * 0.68);
      ctx.fill();
    }

    ctx.restore();
  }

  function createWallTextures() {
    const albedo = document.createElement("canvas");
    albedo.width = W;
    albedo.height = H;
    const ctx = albedo.getContext("2d");

    const heightC = document.createElement("canvas");
    heightC.width = W;
    heightC.height = H;
    const hctx = heightC.getContext("2d");

    // Base weathered dark concrete gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#24272e");
    bg.addColorStop(0.5, "#1b1d23");
    bg.addColorStop(1, "#121318");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    hctx.fillStyle = "#7a7a7a";
    hctx.fillRect(0, 0, W, H);

    // Low-res FBM concrete grain scaled smoothly across the wall
    const nW = 240;
    const nH = 135;
    const nCan = document.createElement("canvas");
    nCan.width = nW;
    nCan.height = nH;
    const nctx = nCan.getContext("2d");
    const nImg = nctx.createImageData(nW, nH);
    for (let y = 0; y < nH; y++) {
      for (let x = 0; x < nW; x++) {
        const v = fbm(x * 0.085, y * 0.085);
        const i = (y * nW + x) * 4;
        const c = Math.floor(v * 255);
        nImg.data[i] = c;
        nImg.data[i + 1] = c;
        nImg.data[i + 2] = c;
        nImg.data[i + 3] = 255;
      }
    }
    nctx.putImageData(nImg, 0, 0);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.globalCompositeOperation = "overlay";
    ctx.drawImage(nCan, 0, 0, W, H);
    ctx.restore();

    hctx.save();
    hctx.globalAlpha = 0.55;
    hctx.drawImage(nCan, 0, 0, W, H);
    hctx.restore();

    // Poured concrete panel seams & vertical tie-rod holes
    ctx.strokeStyle = "rgba(5, 6, 8, 0.72)";
    ctx.lineWidth = 4;
    hctx.strokeStyle = "#1f1f1f";
    hctx.lineWidth = 6;
    for (let y = 180; y < H; y += 220) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      hctx.beginPath();
      hctx.moveTo(0, y);
      ctx.lineTo(W, y);
      hctx.stroke();
    }
    for (let x = 240; x < W; x += 360) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
      hctx.beginPath();
      hctx.moveTo(x, 0);
      hctx.lineTo(x, H);
      hctx.stroke();
    }

    // Rainwater vertical drip grime
    for (let i = 0; i < 65; i++) {
      const rx = hash(i * 17.3) * W;
      const rw = 8 + hash(i * 31.1) * 42;
      const rh = 180 + hash(i * 9.7) * 580;
      const g = ctx.createLinearGradient(0, 0, 0, rh);
      g.addColorStop(0, "rgba(8, 10, 14, 0.42)");
      g.addColorStop(1, "rgba(8, 10, 14, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, rw, rh);
    }

    // Left-to-center distressed X-Men mutant casualty dossiers (UXM #141 homage)
    const posters = [
      { name: "CYCLOPS", code: "ALPHA-01", status: "SLAIN", x: 120, y: 165, w: 185, h: 245, rot: -0.045, kind: "cyclops" },
      { name: "STORM", code: "OMEGA-04", status: "SLAIN", x: 345, y: 130, w: 185, h: 245, rot: 0.032, kind: "storm" },
      { name: "COLOSSUS", code: "BETA-02", status: "SLAIN", x: 568, y: 175, w: 182, h: 242, rot: -0.025, kind: "colossus" },
      { name: "NIGHTCRAWLER", code: "GAMMA-07", status: "SLAIN", x: 145, y: 458, w: 184, h: 242, rot: 0.035, kind: "nightcrawler" },
      { name: "ICEMAN", code: "OMEGA-02", status: "APPREHENDED", x: 368, y: 432, w: 186, h: 246, rot: -0.038, kind: "iceman" },
      { name: "PHOENIX", code: "OMEGA-00", status: "DECEASED", x: 595, y: 468, w: 184, h: 242, rot: 0.02, kind: "phoenix" },
      { name: "ANGEL", code: "DELTA-05", status: "SLAIN", x: 252, y: 740, w: 178, h: 228, rot: -0.02, kind: "angel" },
      { name: "BEAST", code: "BETA-09", status: "APPREHENDED", x: 478, y: 752, w: 178, h: 228, rot: 0.04, kind: "beast" },
    ];

    for (const p of posters) {
      ctx.save();
      ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
      ctx.rotate(p.rot);

      // Grounded contact shadow on concrete
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.fillRect(-p.w / 2 + 8, -p.h / 2 + 10, p.w, p.h);

      // Aged poster paper
      const pg = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      pg.addColorStop(0, "#d9ccb0");
      pg.addColorStop(0.5, "#c5b595");
      pg.addColorStop(1, "#9a8a6e");
      ctx.fillStyle = pg;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);

      ctx.strokeStyle = "#111216";
      ctx.lineWidth = 3;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);

      // Dark header bar
      ctx.fillStyle = "#15161a";
      ctx.fillRect(-p.w / 2 + 10, -p.h / 2 + 10, p.w - 20, 22);
      ctx.fillStyle = "#e6dac0";
      ctx.font = 'bold 11px "Segoe UI", monospace';
      ctx.textAlign = "center";
      ctx.fillText(`MUTANT REGISTRY // ${p.code}`, 0, -p.h / 2 + 25);

      // Emblem frame
      ctx.fillStyle = "#b0a286";
      ctx.fillRect(-p.w / 2 + 14, -p.h / 2 + 40, p.w - 28, p.h - 98);
      ctx.strokeStyle = "#181a1f";
      ctx.lineWidth = 2;
      ctx.strokeRect(-p.w / 2 + 14, -p.h / 2 + 40, p.w - 28, p.h - 98);

      drawEmblem(ctx, p.kind, 0, -10, 56);

      // Mutant codename
      ctx.fillStyle = "#111216";
      ctx.font = 'bold 21px "Impact", "Arial Narrow", sans-serif';
      ctx.fillText(p.name, 0, p.h / 2 - 28);

      // Distressed crimson rubber stamp
      ctx.save();
      ctx.rotate(-0.22);
      ctx.font = p.status.length > 7
        ? 'bold 22px "Impact", sans-serif'
        : 'bold 38px "Impact", sans-serif';
      const tw = ctx.measureText(p.status).width + 20;
      ctx.fillStyle = "rgba(164, 16, 20, 0.2)";
      ctx.fillRect(-tw / 2, -21, tw, 42);
      ctx.strokeStyle = "#a81418";
      ctx.lineWidth = 4;
      ctx.strokeRect(-tw / 2, -21, tw, 42);
      ctx.fillStyle = "#b81418";
      ctx.textBaseline = "middle";
      ctx.fillText(p.status, 0, 2);
      ctx.restore();

      // Tape strips
      ctx.fillStyle = "rgba(218, 206, 174, 0.55)";
      ctx.fillRect(-p.w / 2 - 6, -p.h / 2 + 14, 24, 10);
      ctx.fillRect(p.w / 2 - 18, -p.h / 2 + 14, 24, 10);
      ctx.restore();

      // Raised poster thickness on height map
      hctx.save();
      hctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
      hctx.rotate(p.rot);
      hctx.fillStyle = "#d8d8d8";
      hctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      hctx.restore();
    }

    // Cracks cutting across concrete
    ctx.strokeStyle = "rgba(5, 6, 8, 0.85)";
    ctx.lineWidth = 2.5;
    hctx.strokeStyle = "#0b0b0b";
    hctx.lineWidth = 4.5;
    for (let c = 0; c < 14; c++) {
      let cx = hash(c * 41.2) * W;
      let cy = hash(c * 19.7) * H;
      ctx.beginPath();
      hctx.beginPath();
      ctx.moveTo(cx, cy);
      hctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (hash(c * 7 + s * 13) - 0.5) * 90;
        cy += 25 + hash(c * 11 + s * 5) * 65;
        ctx.lineTo(cx, cy);
        hctx.lineTo(cx, cy);
      }
      ctx.stroke();
      hctx.stroke();
    }

    // Convert height canvas -> tangent-space normal map canvas
    const src = hctx.getImageData(0, 0, W, H).data;
    const normCanvas = document.createElement("canvas");
    normCanvas.width = W;
    normCanvas.height = H;
    const nOut = normCanvas.getContext("2d");
    const outImg = nOut.createImageData(W, H);
    const dst = outImg.data;
    const strength = 2.8;

    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = (y * W + x) * 4;
        const l = src[idx - 4] / 255;
        const r = src[idx + 4] / 255;
        const u = src[idx - W * 4] / 255;
        const d = src[idx + W * 4] / 255;
        let nx = (l - r) * strength;
        let ny = (u - d) * strength;
        let nz = 1.0;
        const inv = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= inv;
        ny *= inv;
        nz *= inv;
        dst[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    nOut.putImageData(outImg, 0, 0);

    return { albedo, normal: normCanvas };
  }

  window.DOFPPBR = { createWallTextures };
})();
