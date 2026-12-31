// Project the game's textured strips into a reusable transparent surface.
// The shield has 196 projected vertices. The trampoline uses 50 vertex pairs.
// Canvas 2D has no textured-triangle primitive. Rendering their small local
// bounds here also keeps offline WebViews usable with WebGL disabled.
import { rects } from './parts.mjs';
import { mix } from './runtime.mjs';

const straight = Uint16Array.from({ length: 100 }, (_, i) => i);
function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
export class Strip {
  constructor(atlas) {
    this.atlas = atlas;
    this.pixels = new Map();
    this.density = 1;
    this.local = new Float32Array(784);
  }
  texture(id) {
    if (this.pixels.has(id)) return this.pixels.get(id);
    // UVs are normalized to the untrimmed texture. Restore its transparent
    // margins once, at the same density as the packed strip.
    const [sx, sy, pw, ph, k, sourceW, sourceH] = rects[id];
    const w = k * sourceW,
      h = k * sourceH;
    const tmp = surface(w, h).getContext('2d', { willReadFrequently: true });
    tmp.drawImage(this.atlas, sx, sy, pw, ph, 0, 0, pw, ph);
    const frame = { w, h, rgba: tmp.getImageData(0, 0, w, h).data };
    this.pixels.set(id, frame);
    return frame;
  }
  draw(ctx, id, now, before, alpha, margin, order = straight, opacity = 1) {
    if (!rects[id] || opacity <= 0) return;
    const d = this.density;
    const p = this.local,
      interpolate =
        before && Math.abs(now[0] - before[0]) < 250 && Math.abs(now[1] - before[1]) < 350;
    const x0 = interpolate ? mix(before[0], now[0], alpha) : now[0];
    const y0 = interpolate ? mix(before[1], now[1], alpha) : now[1];
    let changed = this.id !== id,
      minX = 0,
      minY = 0,
      maxX = 0,
      maxY = 0;
    for (let j = 0; j < now.length; j += 4) {
      const x = ((interpolate ? mix(before[j], now[j], alpha) : now[j]) - x0) * d;
      const y = ((interpolate ? mix(before[j + 1], now[j + 1], alpha) : now[j + 1]) - y0) * d;
      if (
        Math.abs(p[j] - x) > 0.005 ||
        Math.abs(p[j + 1] - y) > 0.005 ||
        p[j + 2] !== now[j + 2] ||
        p[j + 3] !== now[j + 3]
      )
        changed = true;
      p[j] = x;
      p[j + 1] = y;
      p[j + 2] = now[j + 2];
      p[j + 3] = now[j + 3];
      minX = Math.min(x, minX);
      maxX = Math.max(x, maxX);
      minY = Math.min(y, minY);
      maxY = Math.max(y, maxY);
    }
    const x = Math.floor(minX) - 1,
      y = Math.floor(minY) - 1;
    const w = Math.ceil(maxX) - x + 2,
      h = Math.ceil(maxY) - y + 2;
    if (w < 2 || h < 2 || w > 920 * d || h > 1000 * d) return;
    if (!this.canvas || w > this.canvas.width || h > this.canvas.height) {
      this.canvas = surface(
        Math.max(this.canvas?.width || 0, Math.ceil(w / 96) * 96),
        Math.max(this.canvas?.height || 0, Math.ceil(h / 96) * 96),
      );
      this.ctx = this.canvas.getContext('2d');
      this.img = this.ctx.createImageData(this.canvas.width, this.canvas.height);
      changed = true;
    }
    if (changed || w !== this.w || h !== this.h) {
      const tex = this.texture(id),
        out = this.img.data;
      this.w = w;
      this.h = h;
      this.id = id;
      out.fill(0, 0, h * this.img.width * 4);
      for (let i = 2; i < order.length; i++) {
        this.triangle(order[i - 2] * 4, order[i - 1] * 4, order[i] * 4, x, y, tex);
      }
      this.ctx.putImageData(this.img, 0, 0, 0, 0, w, h);
    }
    ctx.globalAlpha = opacity;
    ctx.drawImage(this.canvas, 0, 0, w, h, x0 + x / d, y0 + y / d + margin, w / d, h / d);
    ctx.globalAlpha = 1;
  }
  triangle(a, b, c, ox, oy, tex) {
    const v = this.local,
      ax = v[a],
      ay = v[a + 1],
      bx = v[b],
      by = v[b + 1],
      cx = v[c],
      cy = v[c + 1];
    const ux = bx - ax,
      uy = by - ay,
      vx = cx - ax,
      vy = cy - ay;
    const area = ux * vy - uy * vx;
    if (Math.abs(area) < 0.00001) return;
    const l = Math.ceil(Math.min(ax, bx, cx) - 0.5),
      r = Math.floor(Math.max(ax, bx, cx) - 0.5);
    const t = Math.ceil(Math.min(ay, by, cy) - 0.5),
      bot = Math.floor(Math.max(ay, by, cy) - 0.5);
    const { rgba, w, h } = tex,
      out = this.img.data;
    const au = v[a + 2] * w - 0.5,
      av = v[a + 3] * h - 0.5;
    const du = (v[b + 2] - v[a + 2]) * w,
      dv = (v[b + 3] - v[a + 3]) * h;
    const eu = (v[c + 2] - v[a + 2]) * w,
      ev = (v[c + 3] - v[a + 3]) * h;
    const iu = vy / area,
      iv = -uy / area;
    for (let y = t; y <= bot; y++) {
      let p = (l + 0.5 - ax) * iu - ((y + 0.5 - ay) * vx) / area;
      let q = (l + 0.5 - ax) * iv + ((y + 0.5 - ay) * ux) / area;
      let z = ((y - oy) * this.img.width + l - ox) * 4;
      for (let x = l; x <= r; x++, p += iu, q += iv, z += 4) {
        if (p < -1e-6 || q < -1e-6 || p + q > 1.000001) continue;
        const s = Math.max(0, Math.min(w - 1.001, au + p * du + q * eu)),
          u = Math.max(0, Math.min(h - 1.001, av + p * dv + q * ev));
        const i = s | 0,
          j = u | 0,
          dx = s - i,
          dy = u - j;
        const k = (j * w + i) * 4,
          m = k + w * 4;
        const ka = rgba[k + 3] * (1 - dx) * (1 - dy),
          kb = rgba[k + 7] * dx * (1 - dy);
        const ma = rgba[m + 3] * (1 - dx) * dy,
          mb = rgba[m + 7] * dx * dy;
        const alpha = ka + kb + ma + mb;
        if (alpha < 0.5) continue;
        for (let n = 0; n < 3; n++)
          out[z + n] =
            (ka * rgba[k + n] + kb * rgba[k + n + 4] + ma * rgba[m + n] + mb * rgba[m + n + 4]) /
            alpha;
        out[z + 3] = alpha;
      }
    }
  }
}
