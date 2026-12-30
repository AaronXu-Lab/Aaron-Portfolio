import { W, METER, mix, clamp } from './engine.mjs';
import { frames } from './sprites.mjs';

const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);
const TILE = 550,
  OVERLAP = 92,
  PITCH = TILE - OVERLAP;
const sky = (i) => ['sky', 2 + (i % 3) * 342, 2 + Math.floor(i / 3) * 512, 336, 508];
const jungle = (i) => ['jungle', 2 + i * 592, 0, 586, 887];
// The upper edge of a panel leads into the bottom of its successor.
const PANELS = [
  jungle(0),
  jungle(2),
  jungle(1),
  sky(2),
  sky(5),
  sky(3),
  sky(0),
  sky(8),
  sky(4),
  sky(1),
  sky(7),
  sky(6),
];
const JUMP = [
  [96, 79, 359, 618],
  [563, 79, 359, 605],
  [96, 824, 359, 587],
];
const targets = {
  banana: 32,
  bunch: 48,
  gem: 31,
  web: 52,
  mine: 44,
  dragon: 47,
  balloon: 27,
  bubble: 44,
};
const fmt = new Intl.NumberFormat('zh-CN');
export async function loadArt() {
  const art = {};
  await Promise.all(
    ['menu', 'jump', 'sprites', 'sky', 'jungle'].map(async (k) => {
      const img = new Image();
      img.src = new URL('./assets/' + k + '.webp', import.meta.url).href;
      await img.decode();
      art[k] = img;
    }),
  );
  return art;
}
export class Painter {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.art = art;
    this.effects = [];
    this.tiles = new Map();
  }
  resize(width, height, pixelRatio, insetTop, insetBottom) {
    const dpr = Math.min(pixelRatio, 3, 1260 / width, Math.sqrt(2850000 / (width * height)));
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.h = (height * W) / width;
    this.scale = this.canvas.width / W;
    this.top = (insetTop * W) / width;
    this.bottom = (insetBottom * W) / width;
    this.ctx.setTransform(this.scale, 0, 0, this.canvas.height / this.h, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'low';
  }
  sprite(key, x, y, w, h, angle = 0, flip = false) {
    const c = this.ctx,
      a = frames[key],
      height = h || (w * a[3]) / a[2];
    if (angle || flip) {
      c.save();
      c.translate(x, y);
      if (angle) c.rotate(angle);
      if (flip) c.scale(-1, 1);
      c.drawImage(this.art.sprites, a[0], a[1], a[2], a[3], -w / 2, -height / 2, w, height);
      c.restore();
    } else
      c.drawImage(this.art.sprites, a[0], a[1], a[2], a[3], x - w / 2, y - height / 2, w, height);
  }
  menu() {
    const c = this.ctx,
      h = this.h;
    // Expand the sky on tall devices. Keep the
    // characters at the source aspect ratio on every screen.
    const img = this.art.menu;
    const width = clamp(360 + (h - 560) * 0.24, 360, 406);
    const body = (width * 1238) / 1024;
    const split = Math.max(153 + this.top * 0.58, h - body);
    const x = (W - width) * 0.5;
    c.drawImage(img, 0, 0, 1024, 298, x, 0, width, split + 0.4);
    c.drawImage(img, 0, 298, 1024, 1238, x, split, width, body);
    const fog = c.createLinearGradient(0, h - 94, 0, h);
    fog.addColorStop(0, 'rgba(0,32,46,0)');
    fog.addColorStop(1, 'rgba(0,30,38,.46)');
    c.fillStyle = fog;
    c.fillRect(0, h - 94, W, 94);
    this.canvas.parentElement.style.setProperty('--art-y', (split / h) * 100 + 'cqh');
  }
  panel(index) {
    // Build the soft joint once, never per frame. Keep at most three panels.
    const id = index < PANELS.length ? index : 5 + ((index - 5) % (PANELS.length - 5));
    if (this.tiles.has(id)) return this.tiles.get(id);
    const [img, sx, sy, sw, sh] = PANELS[id];
    const tile = document.createElement('canvas');
    tile.width = 720;
    tile.height = TILE * 2;
    const d = tile.getContext('2d');
    d.imageSmoothingQuality = 'high';
    d.drawImage(this.art[img], sx, sy, sw, sh, 0, 0, 720, 2 * TILE);
    if (id > 0) {
      d.globalCompositeOperation = 'destination-in';
      const g = d.createLinearGradient(0, 2 * (TILE - OVERLAP), 0, 2 * TILE);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'transparent');
      d.fillStyle = g;
      d.fillRect(0, 0, 720, 2 * TILE);
    }
    if (this.tiles.size >= 4) this.tiles.delete(this.tiles.keys().next().value);
    this.tiles.set(id, tile);
    return tile;
  }
  background(camera, motion) {
    const h = this.h,
      c = this.ctx;
    const scroll = camera * 0.47;
    const bottom = h + scroll;
    const first = Math.max(0, Math.floor(scroll / PITCH) - 1);
    // Draw bottom-to-top. Every region is backed by the preceding opaque tile.
    for (let i = first; bottom - i * PITCH > 0; i++) {
      const y = bottom - i * PITCH - TILE;
      if (y <= h) c.drawImage(this.panel(i), 0, y, W, TILE + 1);
    }
    // Foliage on a faster plane gives a stable reference for the ascent.
    const base = camera * 0.88;
    for (let side = 0; side < 2; side++) {
      const right = !!side,
        x = right ? W - 6 : 6;
      const shift = base + side * 101;
      for (let j = Math.floor((shift - h) / 168); j <= Math.ceil(shift / 168); j++) {
        const y = shift - j * 168;
        this.sprite(j % 2 ? 'vine' : 'vine2', x, y + 84, 16, 171, 0, right);
        if (j % 3 === 0)
          this.sprite(
            'leaves',
            x + (right ? -6 : 6),
            y + 55,
            29,
            36,
            0.04 * Math.sin(motion + j),
            right,
          );
        if (j % 5 === 0) this.sprite('shroom', x + (right ? -6 : 6), y + 118, 25, 25, 0, right);
        if (j % 7 === 0) this.sprite('stem', x + (right ? -11 : 11), y + 88, 35, 78, 0, right);
      }
    }
  }
  digits(value, y) {
    const txt = String(value),
      a = frames.digits;
    const w = txt.length > 5 ? 19 : 23;
    for (let i = 0; i < txt.length; i++) {
      this.ctx.drawImage(
        this.art.sprites,
        a[0] + Number(txt[i]) * 25,
        a[1],
        24,
        32,
        (W - txt.length * w) / 2 + i * w,
        y,
        w,
        w * 1.333,
      );
    }
  }
  lettering(str, x, y, size, color = '#fff', border = '#41240a', align = 'center') {
    const c = this.ctx;
    c.font =
      '900 ' +
      size +
      'px ui-rounded, "Arial Rounded MT Bold", "PingFang SC", system-ui, sans-serif';
    c.lineJoin = 'round';
    c.textAlign = align;
    c.textBaseline = 'middle';
    if (border) {
      c.lineWidth = Math.max(2.8, size * 0.2);
      c.strokeStyle = border;
      c.strokeText(str, x, y);
    }
    c.fillStyle = color;
    c.fillText(str, x, y);
  }
  markers(camera, base, best) {
    const y0 = base + camera;
    let m = Math.max(10, Math.floor((y0 - this.h) / 200) * 10);
    for (; m * METER < y0 + 15; m += 10) {
      const y = y0 - m * METER;
      if (y < this.top + 80 || y > this.h - this.bottom - 78) continue;
      this.sprite('flowers', W - 20, y - 9, 46, 43);
      this.lettering(m + 'm', W - 7, y + 5, 11, '#ffe85f', '#142500', 'right');
    }
    if (best <= 0) return;
    const y = y0 - best * METER;
    if (y < 65 || y > this.h - 45) return;
    const c = this.ctx;
    c.save();
    c.strokeStyle = '#fff8c2';
    c.lineWidth = 2;
    c.setLineDash([5, 5]);
    c.beginPath();
    c.moveTo(15, y);
    c.lineTo(W - 15, y);
    c.stroke();
    c.restore();
    this.lettering('最佳 ' + fmt.format(best) + ' m', 67, y, 13, '#fffddd');
  }
  item(o, x, y, t) {
    if (y < this.top + 55 || y > this.h + 56) return;
    if (y < this.top + 92) this.ctx.globalAlpha = (y - this.top - 55) / 37;
    const kind = o.kind,
      w = targets[kind],
      a = t * 3 + o.phase;
    y += Math.sin(a) * 2;
    switch (kind) {
      case 'mine':
        this.sprite('mine', x, y, w, 0, 0.55 * t);
        break;
      case 'web':
        this.sprite('web', x, y, w);
        this.sprite(Math.sin(a) > 0 ? 'spider' : 'spider2', x, y + 2, 29);
        break;
      case 'dragon':
        this.sprite(
          ['dragon', 'dragon2', 'dragon3'][Math.floor(t * 8) % 3],
          x,
          y,
          w,
          0,
          0,
          Math.cos(a) > 0,
        );
        break;
      case 'bubble':
        this.sprite('star', x, y, 28);
        this.sprite('sphere', x, y, w, w);
        break;
      case 'balloon':
        this.sprite(kind, x, y + 11, w, 0, Math.sin(a) * 0.09);
        break;
      case 'gem':
        this.sprite('light', x, y, 41);
        this.sprite('diamond', x, y, w);
        this.sprite('point', x + 7, y - 5, 7 + Math.cos(a) * 5);
        break;
      default:
        this.sprite(kind === 'bunch' ? 'bananas' : kind, x, y, w, 0, Math.sin(a) * 0.11);
    }
    this.ctx.globalAlpha = 1;
  }
  rope(x1, y1, x2, y2, style, hit = null, age = 0) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x1, y1);
    if (hit) {
      const sag =
        age < 0.116
          ? Math.sin((age / 0.116) * Math.PI) * 24
          : -Math.sin((age - 0.116) * 37) * Math.exp(-(age - 0.116) * 14) * 12;
      const x = clamp(hit.x, x1, x2),
        y = mix(y1, y2, (x - x1) / (x2 - x1)) + sag;
      c.quadraticCurveTo(x - 10, y, x, y);
      c.quadraticCurveTo(x + 10, y, x2, y2);
    } else c.lineTo(x2, y2);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 10;
    c.strokeStyle = style.rim;
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = style.core;
    c.stroke();
    c.lineWidth = 1.6;
    c.strokeStyle = style.glow;
    c.stroke();
    this.sprite('gemEnd', x1, y1, 19);
    this.sprite('gemEnd', x2, y2, 19);
  }
  hero(run, x, y, t) {
    const c = this.ctx,
      flip = run.face === 1;
    const elapsed = run.time - run.lastBounce;
    if (run.phase === 'caught') {
      const a = clamp((run.time - run.finishTime) * 3, 0, 1);
      this.sprite('apeLaugh', W / 2, this.h + 85 - a * 186, 163);
      this.sprite('hurt', W / 2, this.h - 30 - a * 123, 50, 0, a * 0.48);
      return;
    }
    if (run.phase === 'ready') y += Math.sin(t * 3.5) * 6;
    if (run.guard > 0) this.sprite('sphere', x, y - 33, 93, 96);
    if (run.vy > 100 || run.boost) {
      this.sprite('light', x, y - 19, run.boost ? 134 : 93);
      if (run.boost) {
        for (let j = 0; j < 5; j++)
          this.sprite('star', x + Math.sin(t * 8 + j * 1.5) * 19, y + j * 23, 29 - j * 4);
      }
    }
    if (run.bend > 0) {
      const squish = Math.sin((Math.PI * run.bend) / 0.116);
      this.sprite('squash', x, y - 15, 54 + 17 * squish, 43 - 10 * squish, 0, flip);
    } else if (run.stun > 0) this.sprite('hurt', x, y - 26, 55, 0, Math.sin(t * 30) * 0.25, flip);
    else if (run.boost)
      this.sprite(
        ['tornado', 'tornado2', 'boost', 'dash'][Math.floor(t * 16) % 4],
        x,
        y - 34,
        49,
        69,
        0,
        flip,
      );
    else if (run.bounces > 0 && elapsed < 0.41 && run.chain >= 2) {
      this.sprite('fist', x, y - 33, 45, 70, -0.17, flip);
    } else if (run.vy < -360) {
      this.sprite(['stretch', 'tuck'][Math.floor(t * 9) % 2], x, y - 29, 48, 59, 0, flip);
    } else {
      const rect = JUMP[[0, 1, 2, 1][Math.floor(t * 7) % 4]];
      c.save();
      c.translate(x, y - 34);
      c.rotate(run.vx / 1950);
      if (flip) c.scale(-1, 1);
      c.drawImage(this.art.jump, ...rect, -21, -35, 42, 72);
      c.restore();
    }
  }
  burst(type, data, run) {
    const x = data.x ?? 180,
      y = data.y ?? run.y;
    const n = type === 'record' ? 22 : type === 'pick' ? 7 : type === 'boost' ? 17 : 6;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      this.effects.push({
        x,
        y,
        from: run.time,
        vx: Math.cos(a) * (85 + j * 3),
        vy: Math.sin(a) * (110 + j * 3) + 60,
        life: 0.38 + j * 0.012,
        name: type === 'record' ? 'ribbon' : type === 'hit' ? 'pop' : j % 2 ? 'point' : 'sparkle',
      });
    }
    if (type === 'bounce' && data.good)
      this.effects.push({
        from: run.time,
        x,
        y: y + 65,
        life: 0.54,
        name: data.combo >= 2 ? 'combo' : 'cool',
        banner: true,
      });
    if (type === 'record')
      this.effects.push({
        from: run.time,
        x: 180,
        y: run.y + 136,
        life: 0.94,
        name: 'record',
        banner: true,
      });
  }
  particles(run, base, motion) {
    const c = this.ctx;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i],
        age = run.time - fx.from,
        k = age / fx.life;
      if (k >= 1) {
        this.effects.splice(i, 1);
        continue;
      }
      c.globalAlpha = clamp((1 - k) * 3, 0, 1);
      if (fx.banner) {
        const size = (fx.name === 'record' ? 175 : 79) * (0.73 + ease(Math.min(1, k * 5)) * 0.27);
        this.sprite(fx.name, clamp(fx.x, 54, W - 54), base - fx.y - age * 70, size);
      } else if (motion) {
        this.sprite(
          fx.name,
          fx.x + fx.vx * age,
          base - fx.y - fx.vy * age + 160 * age * age,
          18 * (1 - k),
          0,
          age * 6,
        );
      }
    }
    c.globalAlpha = 1;
  }
  hud(run, wallet) {
    const c = this.ctx,
      h = this.h - this.bottom;
    this.digits(run.score, Math.max(14, this.top + 8));
    c.fillStyle = '#fff';
    c.beginPath();
    c.roundRect(24, h - 39, 92, 20, 9);
    c.fill();
    c.fillStyle = '#fff251';
    c.beginPath();
    c.roundRect(26, h - 37, 88, 16, 8);
    c.fill();
    this.sprite('diamond', 30, h - 29, 35);
    this.lettering(fmt.format(wallet), 75, h - 29, 14, '#442600', null);
    const x = W - 41,
      y = h - 48;
    this.sprite('glass', x, y, 51, 73);
    c.save();
    c.beginPath();
    c.moveTo(x - 16, y - 18);
    c.lineTo(x + 13, y - 18);
    c.lineTo(x + 4, y + 17);
    c.lineTo(x - 8, y + 17);
    c.closePath();
    c.clip();
    const q = run.boost ? 1 : run.charge / 8;
    c.fillStyle = '#ffe217';
    c.fillRect(x - 20, y + 18 - 36 * q, 40, 37 * q);
    c.fillStyle = '#fff69e';
    c.fillRect(x - 20, y + 18 - 36 * q, 40, q ? 3 : 0);
    c.restore();
    if (run.charge || run.boost) this.sprite('banana', x - 16, y + 14, 24);
    if (run.chain >= 2) this.lettering('×' + run.chain, 48, this.top + 84, 22, '#fffa7b');
  }
  frame(run, alpha, style, wallet, drag, motion = true) {
    const c = this.ctx;
    const cam = mix(run.pc, run.camera, alpha),
      base = run.baseline + cam;
    const x = mix(run.px, run.x, alpha),
      y = base - mix(run.py, run.y, alpha);
    const t = motion ? run.time : 0;
    this.background(cam, t);
    this.markers(cam, run.baseline, run.best);
    for (const item of run.items)
      if (!item.used) this.item(item, run.itemX(item), base - item.y, t);
    if (run.phase === 'ready' && !drag) {
      const yy = run.hint;
      c.save();
      c.strokeStyle = '#281d0e';
      c.setLineDash([10, 7]);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(111, yy);
      c.lineTo(249, yy);
      c.stroke();
      c.restore();
      for (const xx of [111, 249]) {
        c.fillStyle = '#241808';
        c.beginPath();
        c.arc(xx, yy, 6, 0, TAU);
        c.fill();
      }
      this.sprite('finger', 123 + 138 * ease(clamp((t % 1.88) / 1.32, 0, 1)), yy + 17, 40);
      this.lettering('在脚下划线，弹起来！', 180, yy + 74, 16, '#fffce6');
    }
    if (run.spent) {
      const s = run.spent,
        age = run.time - s.hit.time;
      c.globalAlpha = clamp((0.38 - age) * 5, 0, 1);
      this.rope(s.x1, base - s.y1, s.x2, base - s.y2, style, s.hit, age);
      c.globalAlpha = 1;
    }
    if (run.line) {
      const s = run.line;
      this.rope(s.x1, base - s.y1, s.x2, base - s.y2, style);
    }
    if (drag) {
      if (Math.abs(drag.x - drag.ax) > 4) this.rope(drag.ax, drag.ay, drag.x, drag.y, style);
      else this.sprite('gemEnd', drag.ax, drag.ay, 20);
    }
    this.hero(run, x, y, t);
    this.particles(run, base, motion);
    this.hud(run, wallet);
  }
}
