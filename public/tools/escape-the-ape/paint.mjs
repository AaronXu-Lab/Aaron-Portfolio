import { W, METER, mix, clamp, BEND_TIME, CUP_SIZE, STEP } from './engine.mjs';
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
  branch: 112,
  dragon: 47,
  balloon: 34,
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
    // The Android opening stays in the forest through the first few hundred
    // metres. Never repeat the first panel containing the ground.
    const layer = index < 18 ? (index === 0 ? 0 : 1 + ((index - 1) % 2)) : index - 15;
    const id = layer < PANELS.length ? layer : 5 + ((layer - 5) % (PANELS.length - 5));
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
    if (this.tiles.size >= Math.max(5, Math.ceil(this.h / PITCH) + 2))
      this.tiles.delete(this.tiles.keys().next().value);
    this.tiles.set(id, tile);
    return tile;
  }
  background(camera, motion) {
    const h = this.h,
      c = this.ctx;
    const scroll = Math.max(0, camera * 0.25);
    const bottom = h + scroll;
    const first = Math.max(0, Math.floor(scroll / PITCH) - 1);
    // Draw bottom-to-top. Every region is backed by the preceding opaque tile.
    for (let i = first; bottom - i * PITCH > 0; i++) {
      const y = bottom - i * PITCH - TILE;
      if (y <= h) c.drawImage(this.panel(i), 0, y, W, TILE + 1);
    }
    // Foliage on a faster plane gives a stable reference for the ascent.
    const base = camera;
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
    let m = Math.max(10, Math.floor((y0 - this.h) / (10 * METER)) * 10);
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
    if (y < this.top + 55 || y > this.h + 78) return;
    if (y < this.top + 92) this.ctx.globalAlpha = (y - this.top - 55) / 37;
    const kind = o.kind,
      w = targets[kind],
      a = t * 3 + o.phase;
    y += Math.sin(a) * 2;
    switch (kind) {
      case 'branch':
        this.sprite('branch', x, y, w, 0, 0, x < 180);
        break;
      case 'mine':
        this.sprite('mine', x, y, w, 0, 0.55 * t);
        break;
      case 'web':
        this.sprite('web', x, y, w + 9);
        this.sprite(
          Math.sin(a) > 0 ? 'spider' : 'spider2',
          x + Math.sin(a * 1.4) * 5,
          y + 2 + Math.cos(a * 1.4) * 3,
          29,
        );
        break;
      case 'dragon':
        this.sprite(
          ['dragon', 'dragon2', 'dragon3'][Math.floor(t * 8) % 3],
          x,
          y,
          w,
          0,
          0,
          Math.cos(t * 1.7 + o.phase) > 0,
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
      const after = age - BEND_TIME;
      const sag =
        after < 0
          ? Math.sin(((Math.max(0, age) / BEND_TIME) * Math.PI) / 2) * 17
          : (17 * Math.cos(after * 34) - 9 * Math.sin(after * 34)) * Math.exp(-after * 7);
      const slack = (hit.slack || 0) * Math.exp(-Math.max(0, after) * 15);
      const x = clamp(hit.x, x1, x2),
        y = mix(y1, y2, (x - x1) / (x2 - x1)) + sag + slack;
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
    const stone =
      { river: 'blueGem', grape: 'ruby', mint: 'emerald', citrus: 'gemEnd' }[style.id] || 'blueGem';
    this.sprite(stone, x1, y1, 20);
    this.sprite(stone, x2, y2, 20);
  }
  chaser(run, alpha, base, t, motion) {
    if (run.practice || run.phase === 'ready') return;
    const caught = run.phase === 'caught' || run.phase === 'over';
    const elapsed = Math.max(0, run.time - run.finishTime);
    const follow = mix(run.prevChaser, run.chaser, alpha);
    let y = base - follow + 76;
    let x = 180 + 28 * Math.sin(t * 1.37);
    const arrival = caught ? ease(clamp(elapsed / 0.36, 0, 1)) : 0;
    const target = this.captureSpot(run);
    if (caught) {
      x = mix(x, clamp(target.x, 114, 246), arrival);
      y = mix(y, target.y + 24, arrival);
    }
    if (y > this.h + 172) return;
    const sway = motion ? Math.sin(t * 9) * 0.08 : 0;
    const reach = motion ? Math.sin(t * 6.3) * 15 : 0;
    this.sprite('armLeft', x - 110, y - 18 + reach, 108, 264, -0.6 + sway, true);
    this.sprite('armLeft', x + 110, y - 18 - reach, 108, 264, 0.6 + sway, false);
    const bodyHeight = Math.max(176, this.h + 6 - y);
    this.sprite('torso', x - 55, y + bodyHeight / 2 + 4, 112, bodyHeight);
    this.sprite('torso', x + 55, y + bodyHeight / 2 + 4, 112, bodyHeight, 0, true);
    this.sprite(caught && elapsed > 0.23 ? 'apeHead' : 'ape', x, y, 146, 0, sway * 0.36);
  }
  captureSpot(run) {
    const low = Math.max(this.h * 0.59, this.h - 206);
    const high = Math.max(this.h * 0.78, this.h - 164);
    return { x: clamp(run.x, 47, 313), y: clamp(run.toScreen(run.y) - 7, low, high) };
  }
  finishCurtain(run, motion) {
    const c = this.ctx;
    const age = run.time - run.finishTime;
    const focus = this.captureSpot(run);
    const s = motion ? ease(clamp((age - 0.28) / 0.55, 0, 1)) : 0;
    const w = Math.max(0, focus.x - 45) * s,
      r = W - (W - focus.x - 45) * s;
    const top = (focus.y - 54) * s,
      bot = this.h - (this.h - focus.y - 50) * s;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, top);
    c.fillRect(0, bot, W, this.h - bot);
    c.fillRect(0, top, w, bot - top);
    c.fillRect(r, top, W - r, bot - top);
    const a = motion ? ease(clamp((age - 0.82) / 0.32, 0, 1)) : 0;
    if (a > 0) {
      c.globalAlpha = a;
      c.fillRect(0, 0, W, this.h);
      this.sprite('smack', 180, this.h / 2, 360, 540);
      c.globalAlpha = 1;
    }
  }
  hero(run, x, y, t, motion) {
    const c = this.ctx,
      flip = run.face === 1;
    const elapsed = run.time - run.launchTime;
    if (run.phase === 'caught' || run.phase === 'over') {
      const a = ease(clamp((run.time - run.finishTime) / 0.32, 0, 1));
      const spot = this.captureSpot(run);
      this.sprite('hurt', mix(x, spot.x, a), mix(y - 26, spot.y, a), 54, 0, 0.2 * Math.sin(15 * t));
      return;
    }
    if (run.phase === 'ready') y += Math.sin(t * 3.5) * 4;
    if (run.web > 0) {
      const shake = run.webBlink > 0 ? Math.sin(t * 48) * 8 : Math.sin(t * 8) * 2.8;
      this.sprite('web', x, y - 29, 98);
      this.sprite('shake', x + shake, y - 28 + Math.cos(t * 12) * 2, 73, 0, shake * 0.02, flip);
      this.sprite('spider', x - 26 + Math.sin(t * 4) * 6, y - 62, 32);
      return;
    }
    if (run.guard > 0.65 && !run.fast) this.sprite('sphere', x, y - 33, 87, 96);
    if (run.vy > 100 || run.boost) {
      this.sprite('light', x, y - 19, run.fast ? 124 : 93);
      if (run.fast && motion) {
        for (let j = 0; j < 10; j++) {
          const q = (t * 2.2 + j * 0.1) % 1;
          c.globalAlpha = 1 - q;
          const power = run.jump === 'juice';
          this.sprite(
            power ? 'banana' : 'star',
            x + Math.sin(j * 20 + t * 9) * 23,
            y - 12 + q * 136,
            (power ? 24 : 32) * (1 - 0.75 * q),
            0,
            t * 3 + j,
          );
        }
        c.globalAlpha = 1;
      }
    }
    if (run.bend > 0) {
      const press = Math.sin(((1 - run.bend / BEND_TIME) * Math.PI) / 2);
      this.sprite('squash', x, y - 18, 54 + 9 * press, 44 - 6 * press, 0, flip);
    } else if (run.stun > 0) this.sprite('hurt', x, y - 28, 54, 0, Math.sin(t * 30) * 0.23, flip);
    else if (run.boost) {
      const dx = motion ? Math.sin(t * 4) * 5 : 0;
      // Rotate about the fist so the balloon's string never detaches.
      c.save();
      c.translate(x + (flip ? 13 : -13), y - 60);
      c.rotate(dx * 0.016);
      this.sprite('balloon', 0, -47, 48, 98);
      c.restore();
      this.sprite('fist', x, y - 32, 46, 70, -dx * 0.021, flip);
      if (run.boost < 0.95)
        this.sprite('point', x + (flip ? 21 : -21), y - 135, 16 + 6 * Math.cos(t * 18));
    } else if (run.fast) {
      const order =
        run.jump === 'juice'
          ? ['tornado', 'boost', 'tornado2', 'boost']
          : ['spin', 'fist', 'spin2', 'fist'];
      this.sprite(order[Math.floor(t * 14) % 4], x, y - 33, 47, 68, -0.08, flip);
    } else if (run.vy < -360) {
      this.sprite(['stretch', 'tuck'][Math.floor(t * 8) % 2], x, y - 29, 48, 59, 0, flip);
    } else if (run.vy > 0 && elapsed < 0.19 && run.bounces > 1)
      this.sprite('flying', x, y - 31, 45, 68, 0, flip);
    else {
      const rect = JUMP[[0, 1, 2, 1][Math.floor(t * 7) % 4]];
      c.save();
      c.translate(x, y - 34);
      if (motion) c.rotate(run.vx / 1950);
      if (flip) c.scale(-1, 1);
      c.drawImage(this.art.jump, ...rect, -21, -35, 42, 72);
      c.restore();
    }
  }
  burst(type, data, run) {
    const x = data.x ?? 180,
      y = data.y ?? run.y;
    const n =
      type === 'record' ? 22 : type === 'pick' ? 7 : type === 'boost' || type === 'juice' ? 17 : 6;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      this.effects.push({
        x,
        y,
        from: run.time,
        vx: Math.cos(a) * (85 + j * 3),
        vy: Math.sin(a) * (110 + j * 3) + 60,
        life: 0.38 + j * 0.012,
        name:
          type === 'record'
            ? 'ribbon'
            : data.kind === 'branch'
              ? j % 2
                ? 'leaf'
                : 'leaf2'
              : type === 'hit' || type === 'free'
                ? 'pop'
                : j % 2
                  ? 'point'
                  : 'sparkle',
      });
    }
    if (type === 'bounce' && data.good && run.bounces > 1)
      this.effects.push({
        from: run.time,
        x,
        y: y + 65,
        follow: data.superJump,
        life: 0.54,
        name: data.superJump ? 'combo' : 'cool',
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
        const fxY = fx.follow ? this.h * 0.5 + 70 : base - fx.y - age * 70;
        this.sprite(fx.name, clamp(fx.x, size / 2 + 6, W - size / 2 - 6), fxY, size);
      } else if (motion) {
        this.sprite(
          fx.name,
          fx.x + fx.vx * age,
          base - fx.y - fx.vy * age + 160 * age * age,
          (fx.name.startsWith('leaf') ? 32 : 18) * (1 - k),
          0,
          age * 6,
        );
      }
    }
    c.globalAlpha = 1;
  }
  cupPosition() {
    return { x: W - 40, y: this.h - this.bottom - 49 };
  }
  hud(run, wallet, alpha, t) {
    const c = this.ctx,
      h = this.h - this.bottom;
    const scoreTop = Math.max(19, this.top + 10);
    this.digits(run.score, scoreTop);
    this.sprite('wallet', 91, h - 30, 148, 32);
    this.lettering(fmt.format(wallet), 104, h - 28, wallet > 999999 ? 12 : 16, '#452510', null);
    const { x, y } = this.cupPosition();
    const level = clamp(mix(run.prevJuice, run.juice, alpha) / CUP_SIZE, 0, 3);
    this.sprite('glass', x, y, 55, 78);
    c.save();
    c.beginPath();
    c.moveTo(x - 17, y - 19);
    c.lineTo(x + 13, y - 19);
    c.lineTo(x + 4, y + 15);
    c.lineTo(x - 8, y + 15);
    c.closePath();
    c.clip();
    for (let i = 0; i < 3; i++) {
      const amount = clamp(level - i, 0, 1);
      if (!amount) break;
      c.fillStyle = ['#ffe217', '#ff9036', '#c999ff'][i];
      c.fillRect(x - 21, y + 15 - 36 * amount, 44, 36 * amount + 1);
      c.fillStyle = ['#ffff92', '#ffe9ab', '#f4ceff'][i];
      c.fillRect(x - 21, y + 15 - 36 * amount, 44, 3);
    }
    c.restore();
    if (run.charge >= CUP_SIZE) {
      const available = run.cupReady;
      if (available) {
        const pulse = Math.sin(t * 6);
        this.sprite('point', x + 15, y - 17, 14 + 5 * pulse);
        if (run.cupPulse > 0 && level < 2)
          this.sprite('pauseHand', x - 17 + pulse * 3, y + 14, 25, 0, -0.15);
      }
      if (level >= 2) this.lettering('×' + Math.floor(level), x - 25, y + 8, 14, '#ffeb60');
    }
    if (run.chain >= 2) this.lettering('×' + run.chain, 44, this.top + 83, 20, '#fffa7b');
  }
  tutorial(run, t) {
    const c = this.ctx;
    const opening = run.phase === 'ready';
    if (
      !opening &&
      (!run.practice ||
        run.bounces !== 1 ||
        run.line ||
        run.bend ||
        run.time - run.lastBounce < 0.48)
    )
      return;
    let yy = run.hint;
    if (!opening && run.missed)
      yy = clamp(run.baseline - 110, this.h * 0.57, this.h - this.bottom - 110);
    const x = clamp(run.x, 85, W - 85);
    c.save();
    c.strokeStyle = '#281d0e';
    c.setLineDash([10, 7]);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x - 72, yy);
    c.lineTo(x + 72, yy);
    c.stroke();
    c.restore();
    for (const xx of [x - 72, x + 72]) {
      c.fillStyle = '#241808';
      c.beginPath();
      c.arc(xx, yy, 5.5, 0, TAU);
      c.fill();
    }
    this.sprite('finger', x - 61 + 132 * ease(clamp((t % 1.55) / 1.09, 0, 1)), yy + 17, 40);
    this.lettering(
      opening ? '在脚下划线，弹起来！' : '再划一条，接住悟空！',
      180,
      Math.min(yy + 68, this.h - this.bottom - 90),
      16,
      '#fffce6',
    );
  }
  frame(run, alpha, style, wallet, drag, motion = true) {
    const c = this.ctx,
      cam = mix(run.pc, run.camera, alpha),
      base = run.baseline + cam;
    const x = mix(run.px, run.x, alpha),
      y = base - mix(run.py, run.y, alpha);
    const time = mix(run.prevTime, run.runTime, alpha),
      t = motion ? Math.max(0, run.time - (1 - alpha) * STEP) : 0;
    const shake = motion ? Math.sin(run.shock * 97) * run.shock * 24 : 0;
    const over = run.phase === 'caught' || run.phase === 'over';
    this.background(cam, t);
    c.save();
    if (shake) c.translate(shake, shake * 0.3);
    if (run.fast && motion) {
      const age = run.time - run.launchTime;
      c.fillStyle = 'rgba(25,16,0,' + Math.min(1, age * 5, run.vy / 350) * 0.38 + ')';
      c.fillRect(-4, -3, W + 8, this.h + 6);
    }
    this.markers(cam, run.baseline, run.best);
    for (const o of run.items) if (!o.used) this.item(o, run.itemX(o, time), base - o.y, t);
    if (!drag && !over && !run.web && !run.boost && !run.fast) this.tutorial(run, t);
    if (run.spent) {
      const s = run.spent,
        age = Math.max(0, run.time - s.hit.time);
      c.globalAlpha = clamp((BEND_TIME + 0.43 - age) * 5, 0, 1);
      if (run.line) c.globalAlpha *= clamp(1.25 - 3 * age, 0.15, 0.87);
      this.rope(s.x1, base - s.y1, s.x2, base - s.y2, style, s.hit, age);
      c.globalAlpha = 1;
    }
    const armed = (s) => this.rope(s.x1, run.toScreen(s.y1), s.x2, run.toScreen(s.y2), style);
    // Unused springs stay at the chosen viewport coordinates even during
    // a wall shake. A spring that already caught the player moves with the scene.
    if (run.line || run.nextLine) {
      if (shake) c.translate(-shake, -shake * 0.3);
      if (run.line) armed(run.line);
      if (run.nextLine) armed(run.nextLine);
      if (shake) c.translate(shake, shake * 0.3);
    }
    this.chaser(run, alpha, base, t, motion);
    this.hero(run, x, y, t, motion);
    this.particles(run, base, motion);
    c.restore();
    // The active preview is a screen-space overlay. In particular, the
    // camera, impact animation and shake cannot slide it away from the pointer.
    if (drag && !over) {
      this.rope(drag.ax, drag.ay, drag.x, drag.y, style);
    }
    this.hud(run, wallet, alpha, t);
    if (run.web)
      this.lettering(
        run.webSwipes ? '再划一次！' : '快速横划两次，挣脱蛛网',
        180,
        this.top + 122,
        17,
        '#fffce6',
      );
    if (over) this.finishCurtain(run, motion);
  }
}
