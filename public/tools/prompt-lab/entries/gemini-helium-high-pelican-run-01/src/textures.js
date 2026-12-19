// Crisp procedural CanvasTexture generators (zero external requests, fully offline)
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTex(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Seeded deterministic pseudo-random for stable procedural textures
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWoodPlankTextures() {
  const w = 512;
  const h = 512;
  const { c, ctx } = makeCanvas(w, h);
  const { c: bc, ctx: bctx } = makeCanvas(w, h);
  const rand = mulberry32(42);

  // Dark plank seam background
  ctx.fillStyle = '#4e392a';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, w, h);

  const planks = 8;
  const ph = h / planks;
  const hues = [
    [198, 162, 121],
    [186, 149, 108],
    [206, 173, 134],
    [176, 141, 104],
    [194, 158, 118],
  ];

  for (let i = 0; i < planks; i++) {
    const y = i * ph + 3;
    const hh = ph - 6;
    const base = hues[Math.floor(rand() * hues.length)];
    const shift = (rand() - 0.5) * 16;
    const r = Math.min(255, Math.max(0, base[0] + shift));
    const g = Math.min(255, Math.max(0, base[1] + shift));
    const b = Math.min(255, Math.max(0, base[2] + shift));

    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, y, w, hh);

    // Bump base
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y, w, hh);

    // Subtle wood grain fibers
    for (let s = 0; s < 38; s++) {
      const gy = y + rand() * hh;
      const alpha = 0.05 + rand() * 0.11;
      ctx.strokeStyle = rand() > 0.45 ? `rgba(92, 61, 38, ${alpha})` : `rgba(240, 224, 198, ${alpha * 0.8})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 32; x <= w; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * 0.025 + s) * 2.2);
      }
      ctx.stroke();

      bctx.strokeStyle = `rgba(140,140,140,${alpha * 1.4})`;
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(0, gy);
      bctx.lineTo(w, gy);
      bctx.stroke();
    }

    // End seam stagger + tiny brass/iron nail heads
    const seamX = ((i * 173 + 90) % (w - 80)) + 40;
    ctx.fillStyle = 'rgba(62, 44, 30, 0.72)';
    ctx.fillRect(seamX, y, 3, hh);
    bctx.fillStyle = '#303030';
    bctx.fillRect(seamX, y, 3, hh);

    const drawNails = (nx) => {
      for (const ny of [y + 11, y + hh - 11]) {
        ctx.fillStyle = '#5a5047';
        ctx.beginPath();
        ctx.arc(nx, ny, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b9afa4';
        ctx.beginPath();
        ctx.arc(nx - 0.7, ny - 0.7, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawNails(18);
    drawNails(w - 18);
    drawNails(seamX - 10);
    drawNails(seamX + 13);
  }

  // Slight salt-washed center patina along bike track
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(235, 224, 204, 0.14)');
  grad.addColorStop(0.5, 'rgba(245, 236, 218, 0.22)');
  grad.addColorStop(1, 'rgba(235, 224, 204, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return {
    map: finalizeTex(c, { repeatX: 1, repeatY: 1 }),
    bumpMap: finalizeTex(bc, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

export function createWickerTextures() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const { c: bc, ctx: bctx } = makeCanvas(s, s);

  ctx.fillStyle = '#8b5b31';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#252525';
  bctx.fillRect(0, 0, s, s);

  const cols = 8;
  const rows = 12;
  const cw = s / cols;
  const rh = s / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      const parity = (r + col) % 2;

      const grad = ctx.createLinearGradient(x, y, x + cw, y + rh);
      if (parity === 0) {
        grad.addColorStop(0, '#c28a52');
        grad.addColorStop(0.5, '#e2b274');
        grad.addColorStop(1, '#a9703c');
      } else {
        grad.addColorStop(0, '#a66f3a');
        grad.addColorStop(0.5, '#d59e5f');
        grad.addColorStop(1, '#8d5b2d');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, cw - 3, rh - 3, 4);
      ctx.fill();

      const bg = bctx.createLinearGradient(x, y, x, y + rh);
      bg.addColorStop(0, '#606060');
      bg.addColorStop(0.5, '#f0f0f0');
      bg.addColorStop(1, '#555555');
      bctx.fillStyle = bg;
      bctx.beginPath();
      bctx.roundRect(x + 2, y + 2, cw - 4, rh - 4, 4);
      bctx.fill();
    }
  }

  return {
    map: finalizeTex(c, { repeatX: 2, repeatY: 1 }),
    bumpMap: finalizeTex(bc, { repeatX: 2, repeatY: 1, srgb: false }),
  };
}

export function createFeatherTexture() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const rand = mulberry32(101);
  ctx.fillStyle = '#fbf7ee';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 220; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const rx = 10 + rand() * 16;
    const ry = 5 + rand() * 8;
    const shade = 236 + Math.floor(rand() * 19);
    ctx.strokeStyle = `rgba(${shade - 16}, ${shade - 19}, ${shade - 28}, 0.24)`;
    ctx.fillStyle = `rgba(${shade}, ${shade - 3}, ${shade - 9}, 0.35)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return finalizeTex(c, { repeatX: 2, repeatY: 2 });
}

export function createStripeTexture(colorA, colorB, count = 8, vertical = true) {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const step = s / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    if (vertical) ctx.fillRect(i * step, 0, step + 1, s);
    else ctx.fillRect(0, i * step, s, step + 1);
  }
  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

export function createLighthouseTexture() {
  const { c, ctx } = makeCanvas(256, 512);
  ctx.fillStyle = '#f8f4ec';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle plaster texture
  const rand = mulberry32(77);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(180,170,155,${0.04 + rand() * 0.05})`;
    ctx.fillRect(rand() * 256, rand() * 512, 3, 2);
  }

  // Classic coastal coral-red horizontal bands
  ctx.fillStyle = '#cf4c3d';
  ctx.fillRect(0, 96, 256, 98);
  ctx.fillRect(0, 294, 256, 102);

  // Subtle trim shadows
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 192, 256, 5);
  ctx.fillRect(0, 394, 256, 5);

  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

export function createRoofTileTexture() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const rand = mulberry32(204);
  ctx.fillStyle = '#b95c3f';
  ctx.fillRect(0, 0, s, s);
  const cols = 8;
  const rows = 8;
  const cw = s / cols;
  const rh = s / rows;
  for (let r = -1; r < rows + 1; r++) {
    for (let col = -1; col < cols + 1; col++) {
      const x = col * cw + (r % 2) * (cw * 0.5);
      const y = r * rh;
      const lum = Math.floor((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${198 + lum}, ${102 + Math.floor(lum * 0.7)}, ${70 + Math.floor(lum * 0.5)})`;
      ctx.beginPath();
      ctx.arc(x + cw * 0.5, y + rh * 0.5, cw * 0.54, 0, Math.PI);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(84, 34, 20, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  return finalizeTex(c, { repeatX: 2, repeatY: 2 });
}

export function createWindowTexture(lit = true) {
  const s = 128;
  const { c, ctx } = makeCanvas(s, s);
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, s, s);

  // Shutters
  ctx.fillStyle = '#4f7f94';
  ctx.fillRect(4, 10, 26, 108);
  ctx.fillRect(98, 10, 26, 108);
  ctx.fillStyle = 'rgba(20,40,52,0.28)';
  for (let y = 18; y < 110; y += 9) {
    ctx.fillRect(8, y, 18, 3);
    ctx.fillRect(102, y, 18, 3);
  }

  // Pane frame
  ctx.fillStyle = lit ? '#ffe6a8' : '#2c4c63';
  ctx.fillRect(32, 12, 64, 104);
  if (lit) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 52);
    g.addColorStop(0, '#fff4cf');
    g.addColorStop(1, '#e8a855');
    ctx.fillStyle = g;
    ctx.fillRect(34, 14, 60, 100);
  }

  ctx.strokeStyle = '#f6f2ea';
  ctx.lineWidth = 5;
  ctx.strokeRect(32, 12, 64, 104);
  ctx.beginPath();
  ctx.moveTo(64, 12);
  ctx.lineTo(64, 116);
  ctx.moveTo(32, 64);
  ctx.lineTo(96, 64);
  ctx.stroke();

  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

export function createLeatherTexture() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const rand = mulberry32(55);
  ctx.fillStyle = '#8d532c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1600; i++) {
    const alpha = 0.04 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.5 ? `rgba(54,28,12,${alpha})` : `rgba(182,126,76,${alpha})`;
    ctx.fillRect(rand() * s, rand() * s, 2 + rand() * 3, 2 + rand() * 2);
  }
  // Decorative saddle stitching around edge
  ctx.strokeStyle = 'rgba(235, 206, 162, 0.55)';
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(14, 14, s - 28, s - 28);
  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

export function createGrassTexture() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const rand = mulberry32(303);
  ctx.fillStyle = '#88aa68';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const r = 3 + rand() * 9;
    const warm = rand() > 0.55;
    ctx.fillStyle = warm ? 'rgba(155, 182, 102, 0.16)' : 'rgba(102, 138, 82, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, { repeatX: 8, repeatY: 8 });
}

export function createSandTexture() {
  const s = 256;
  const { c, ctx } = makeCanvas(s, s);
  const rand = mulberry32(404);
  ctx.fillStyle = '#ebd8b3';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 2000; i++) {
    const alpha = 0.05 + rand() * 0.12;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,248,232,${alpha})` : `rgba(196,166,118,${alpha})`;
    ctx.fillRect(rand() * s, rand() * s, 2, 2);
  }
  return finalizeTex(c, { repeatX: 6, repeatY: 6 });
}
