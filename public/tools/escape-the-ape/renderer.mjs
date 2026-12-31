import { medalText } from './language.mjs';
import { W, SCALE, mix, clamp, prepare } from './runtime.mjs';
import { rects } from './parts.mjs';
import { menuArt } from './menu-art.mjs';
import { frames } from './sprites.mjs';
import { Strip } from './mesh.mjs';
const sky = (i) => ['sky', 2 + (i % 3) * 342, 2 + Math.floor(i / 3) * 512, 336, 508];
const jungle = (i) => ['jungle', 2 + i * 592, 0, 586, 887];
const backgrounds = [jungle(0), jungle(2), jungle(1), ...[2, 5, 3, 0, 8, 4, 1, 7, 6].map(sky)];
const monkey = [
  [96, 79, 359, 618],
  [563, 79, 359, 605],
  [96, 824, 359, 587],
];
const TAU = 2 * Math.PI;
export async function loadArt() {
  const art = {};
  await Promise.all([
    prepare(),
    ...['actors', 'menu', 'sky', 'jump', 'jungle', 'sprites', 'menus', 'story'].map(async (k) => {
      const img = new Image();
      img.src = new URL('./assets/' + k + '.webp', import.meta.url).href;
      await img.decode();
      art[k] = img;
    }),
  ]);
  return art;
}
function layer(n) {
  if (n < 0) return 0;
  if (n < 36) return n % 3;
  if (n < 38) return n - 33;
  if (n < 236) return 5 + ((n - 38) % 3);
  return n === 236 ? 8 : 9 + ((n - 237) % 3);
}
function angleMix(x, y, t) {
  const d = (y - x) % TAU;
  return x + t * (d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d);
}
export class Painter {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.art = art;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.effects = [];
    this.tiles = new Map();
    this.water = new Strip(art.actors);
    this.spring = new Strip(art.actors);
    this.top = this.bottom = 0;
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
  warm() {
    if (this.warmed) return;
    this.warmed = true;
    // Keep expensive texture resampling off the first jump.
    const enqueue = window.requestIdleCallback || ((f) => setTimeout(f, 28));
    const tiles = [0, 1, 2, 3];
    const next = () => {
      this.layer(tiles.shift());
      if (tiles.length) enqueue(next);
    };
    enqueue(next);
  }
  menu() {
    this.warm();
    const c = this.ctx,
      h = this.h;
    // Expand the sky on tall devices. Keep the
    // characters at the source aspect ratio on every screen.
    const img = this.art.menu;
    const width = W;
    const body = (width * 1238) / 1024;
    const split = Math.max(144 + this.top * 0.58, h - body);
    const x = (W - width) * 0.5;
    c.drawImage(img, 0, 0, 1024, 298, x, 0, width, split + 0.4);
    c.drawImage(img, 0, 298, 1024, 1238, x, split, width, body);
    this.canvas.parentElement.style.setProperty('--art-y', (split / h) * 100 + 'cqh');
  }
  layer(n) {
    const key = n === 0 ? -1 : layer(n);
    if (this.tiles.has(key)) return this.tiles.get(key);
    const [art, sx, sy, w, h] = backgrounds[Math.max(0, key)],
      tile = document.createElement('canvas');
    tile.width = 640;
    tile.height = 1120;
    const g = tile.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.art[art], sx, sy, w, h, 0, 0, 640, tile.height);
    if (n > 0) {
      const fade = g.createLinearGradient(0, 960, 0, 1118);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'transparent');
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = fade;
      g.fillRect(0, 0, 640, 1120);
    }
    if (this.tiles.size >= 6) this.tiles.delete(this.tiles.keys().next().value);
    this.tiles.set(key, tile);
    return tile;
  }
  backdrop(camera, margin, frame) {
    const c = this.ctx,
      scroll = Math.max(0, (camera - 960) * 0.25);
    const floorIndex = Math.floor(scroll / 960);
    for (let n = Math.max(0, floorIndex - 1); n <= floorIndex + 2; n++) {
      const y = margin + scroll - n * 960 - 80;
      if (y > this.logicalH || y + 1120 < 0) continue;
      const tile = this.layer(n);
      c.drawImage(tile, 0, y, 640, n === 0 ? Math.max(1120, 1040 + margin) : 1120);
    }
    // Use the same bark pieces to continue both sides beyond the
    // original 640 by 960 view. A matching joint is always 169 units away.
    const origin = margin + camera;
    for (let side = 0; side < 2; side++) {
      c.save();
      if (side) {
        c.translate(640, 0);
        c.scale(-1, 1);
      }
      const end = Math.min(this.logicalH, origin);
      const edge = origin % 169;
      const [ax, ay] = rects[585];
      for (let y = edge - 169; y < end; y += 169) {
        const size = Math.min(170, end - y);
        if (size > 0) c.drawImage(this.art.actors, ax + 1, ay + 1, 10, size / 2, 0, y, 20, size);
      }
      // Extra tree segments only in the overscan. Keep the native game
      // segments and branches untouched across the centre of the scene.
      const [tx, ty] = rects[589];
      const top = margin + (camera - frame.v[3]);
      const bottom = top + 960;
      const high = edge + 169 * Math.floor((top - edge) / 169);
      const low = edge + 169 * Math.ceil((bottom - edge) / 169);
      for (let y = high - 338; y > -339; y -= 338) {
        c.drawImage(this.art.actors, tx + 1, ty + 1, 17, 170, 0, y, 34, 339);
      }
      for (let y = low; y < end - 100; y += 338) {
        const size = Math.min(339, end - y);
        c.drawImage(this.art.actors, tx + 1, ty + 1, 17, size * 0.5, 0, y, 34, size);
      }
      c.restore();
    }
  }
  image(q, alpha, margin, motion) {
    const c = this.ctx,
      rect = rects[q.id];
    if (!rect) return;
    const pose = q.face || q;
    let a = pose.prev,
      x = pose.x,
      y = pose.y,
      angle = pose.turn,
      w = pose.w,
      h = pose.h;
    let opacity = q.alpha;
    if (a) {
      x = mix(a.x, x, alpha);
      y = mix(a.y, y, alpha);
      angle = angleMix(a.turn, angle, alpha);
      opacity = mix(a.alpha, opacity, alpha);
      if (pose.id === a.id && Math.sign(pose.w) === Math.sign(a.w)) {
        w = mix(a.w, w, alpha);
        h = mix(a.h, h, alpha);
      }
    }
    if (q.world) y = q.y - this.worldDelta;
    y +=
      q.ui === 1
        ? this.top / SCALE + 8
        : q.ui === 2
          ? this.logicalH - 960 - this.bottom / SCALE
          : margin;
    if (
      y + Math.abs(h) < 0 ||
      y - Math.abs(h) > this.logicalH ||
      x + Math.abs(w) < 0 ||
      x - Math.abs(w) > 640
    )
      return;
    const [ax, ay, aw, ah] = rect;
    let sw = Math.min(q.sw, aw - q.sx),
      sh = Math.min(q.sh, ah - q.sy);
    if (sw < 1 || sh < 1 || q.sx < 0 || q.sy < 0) return;
    let img = this.art.actors,
      sx = ax + q.sx,
      sy = ay + q.sy;
    if (q.id >= 503 && q.id <= 505 && !q.expression) {
      img = this.art.jump;
      [sx, sy, sw, sh] = monkey[q.id - 503];
    }
    c.globalAlpha = clamp(opacity, 0, 1);
    const pixels = (q.id >= 540 && q.id <= 546) || q.id === 707;
    if (pixels) c.imageSmoothingEnabled = false;
    if (q.light) c.globalCompositeOperation = 'lighter';
    if (angle || w < 0 || h < 0) {
      c.save();
      c.translate(x, y);
      if (angle) c.rotate(angle);
      if (w < 0 || h < 0) c.scale(Math.sign(w), Math.sign(h));
      c.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        -Math.abs(w) / 2,
        -Math.abs(h) / 2,
        Math.abs(w),
        Math.abs(h),
      );
      c.restore();
    } else c.drawImage(img, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h);
    if (q.light) c.globalCompositeOperation = 'source-over';
    if (pixels) c.imageSmoothingEnabled = true;
    c.globalAlpha = 1;
  }
  line(style, trace, opacity = 1) {
    const c = this.ctx;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.globalAlpha = opacity;
    c.beginPath();
    trace(c);
    for (const [color, w] of [
      [style.rim, 17],
      [style.core, 9.5],
      [style.glow, 3.2],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
    c.restore();
  }
  mesh(current, previous, alpha, style, margin) {
    const v = current.vertices,
      old = previous.vertices;
    const use = previous.hasRope && Math.abs(v[0] - old[0]) < 55 && Math.abs(v[1] - old[1]) < 270;
    if (style.id === 'river' && current.springId >= 573 && current.springId <= 580) {
      this.spring.draw(
        this.ctx,
        current.springId,
        current.spring,
        use ? previous.spring : null,
        alpha,
        margin,
        undefined,
        current.strapAlpha,
      );
      return;
    }
    this.line(
      style,
      (c) => {
        for (let i = 0; i < 100; i += 2) {
          const x = use ? mix(old[i], v[i], alpha) : v[i],
            y = margin + (use ? mix(old[i + 1], v[i + 1], alpha) : v[i + 1]);
          if (!i) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
      },
      current.strapAlpha,
    );
  }
  preview(s, style) {
    if (!s) return;
    const x = s.ax / SCALE,
      y = s.ay / SCALE,
      z = s.x / SCALE,
      t = s.y / SCALE;
    this.line(style, (c) => {
      c.moveTo(x, y);
      c.lineTo(z, t);
    });
    const g = this.ctx;
    const [ax, ay] = rects[581];
    for (const [u, v] of [
      [x, y],
      [z, t],
    ]) {
      g.drawImage(this.art.actors, ax + 1, ay + 1, 19, 19, u - 19, v - 19, 38, 38);
    }
  }
  iris(edges, margin) {
    if (edges.length < 4) return;
    const c = this.ctx;
    const a = edges[0][3],
      b = edges[1][1],
      l = edges[2][2],
      r = edges[3][0];
    const p = clamp((a + 960 - b) / 796, 0, 1);
    const hi = a + margin * p,
      lo = b + margin * (2 - p);
    c.fillStyle = '#000';
    c.fillRect(0, 0, 640, hi);
    c.fillRect(0, lo, 640, this.logicalH - lo);
    c.fillRect(0, 0, l, this.logicalH);
    c.fillRect(r, 0, 640 - r, this.logicalH);
  }
  achievement(run) {
    const item = run.pendingBadge;
    if (!item) return;
    const c = this.ctx,
      age = run.time - item.from;
    const offset = clamp(Math.min(age, 2.5 - age) / 0.2, 0, 1);
    const top = this.top + 53 - (1 - offset) * 26;
    c.save();
    c.globalAlpha = offset;
    c.translate(36, top);
    c.scale(360 / 320, 360 / 320);
    const draw = (name, x, y) =>
      c.drawImage(this.art.menus, ...menuArt[name], x, y, menuArt[name][2], menuArt[name][3]);
    draw('awardBg', 0, 0);
    draw('badge' + (item.id + 1), 8, 4);
    draw('check', 55, 2);
    draw('prize', 83, 31);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = '15px "Songti SC", SimSun, serif';
    c.fillStyle = '#3b2716';
    c.fillText(medalText(item).title, 83, 14, 169);
    c.textAlign = 'center';
    c.fillStyle = '#ffff88';
    c.fillText(String(item.reward), 150, 42, 42);
    c.restore();
  }
  frame(run, alpha, style, wallet, drag, motion = true) {
    const m = run.machine,
      frame = m.current,
      prev = m.old,
      c = this.ctx;
    this.logicalH = this.h / SCALE;
    const pad = (this.logicalH - 960) * 0.5;
    const pan = mix(run.oldPan || 0, run.pan || 0, alpha);
    c.save();
    c.scale(SCALE, SCALE);
    const camera = mix(prev.v[3], frame.v[3], alpha) + pan;
    this.worldDelta = (frame.v[3] - prev.v[3]) * (1 - alpha);
    this.backdrop(camera, pad, frame);
    const dim = mix(prev.dimming, frame.dimming, alpha);
    let shutter = false;
    for (let n = 0; n < frame.length; n++) {
      if (n === frame.afterTrees && dim > 0 && motion) {
        c.fillStyle = '#000';
        c.globalAlpha = dim;
        c.fillRect(0, 0, 640, this.logicalH);
        c.globalAlpha = 1;
      }
      const item = frame.items[n];
      if (item.id === -2) {
        this.water.draw(
          c,
          frame.shieldId,
          frame.shield,
          prev.shieldId ? prev.shield : null,
          alpha,
          pad + pan,
          m.order,
        );
        continue;
      }
      if (item.id === -1) {
        if (!run.line && !drag) this.mesh(frame, prev, alpha, style, pad + pan);
        continue;
      }
      if (item.strap && (run.line || drag)) continue;
      if (item.lr === 0x3ac17) {
        this.iris(frame.edges, pad);
        shutter = true;
      }
      this.image(item, alpha, pad + pan, motion);
    }
    if (!shutter && frame.edges.length) this.iris(frame.edges, pad);
    if (run.playing && run.line && !drag) this.preview(run.line, style);
    if (run.playing && drag) this.preview(drag, style);
    c.restore();
    if (run.playing) this.achievement(run);
    if (run.playing && run.message && run.time - run.message.from < 1.4) {
      const note = run.message,
        y = Math.max(this.top + 106, Math.min(this.h - this.bottom - 78, note.y - 40));
      c.save();
      c.font = '700 14px system-ui,sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      const width = c.measureText(note.text).width + 30;
      c.globalAlpha = clamp((1.4 + note.from - run.time) * 5, 0, 1);
      c.fillStyle = 'rgba(34,24,8,.86)';
      c.beginPath();
      c.roundRect((W - width) / 2, y - 15, width, 30, 15);
      c.fill();
      c.fillStyle = '#fff8d8';
      c.fillText(note.text, W / 2, y);
      c.restore();
    }
    if (run.phase === 'finish' || run.phase === 'over') {
      const elapsed = run.time - run.finishTime;
      const shot = motion ? Math.floor(elapsed / 0.064) : 0;
      const image = 'catch' + [0, 1, 2, 1][shot % 4];
      c.save();
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, this.h);
      if (shot < 8) c.drawImage(this.art.menus, ...menuArt[image], 0, (this.h - 540) / 2, 360, 540);
      c.restore();
    }
  }
}
