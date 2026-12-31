import { medalText } from './language.mjs';
import { W, SCALE, mix, clamp, prepare } from './runtime.mjs';
import { rects } from './parts.mjs';
import { menuArt, menuSize } from './menu-art.mjs';
import { Strip } from './mesh.mjs';
// Four guard texels and the 158-unit overlap are baked into each layer.
// The very first tile is opaque all the way down to the floor.
const sky = (i) => ['sky', 4 + (i % 3) * 680, 4 + Math.floor(i / 3) * 1024, 672, 1016];
const jungle = (i) => ['grove', 4 + (i % 2) * 888, 4 + Math.floor(i / 2) * 1340, 880, 1332];
const ground = jungle(3);
const backgrounds = [jungle(0), jungle(2), jungle(1), ...[2, 5, 3, 0, 8, 4, 1, 7, 6].map(sky)];
const TAU = 2 * Math.PI;
export async function illustration(k) {
  const img = new Image();
  img.src = new URL('./assets/' + k + '.webp', import.meta.url).href;
  await img.decode();
  return img;
}

export async function loadArt() {
  const art = {};
  await Promise.all([
    prepare(),
    ...['actors', 'menu', 'sky', 'grove', 'menus'].map(async (k) => {
      art[k] = await illustration(k);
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
    // Both deformable surfaces use the viewport density. The water mesh
    // carries the monkey, with a separate transparent shield above it.
    this.spring.density = this.water.density = this.scale * SCALE > 1.25 ? 2 : 1;
    this.top = (insetTop * W) / width;
    this.bottom = (insetBottom * W) / width;
    this.ctx.setTransform(this.scale, 0, 0, this.canvas.height / this.h, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'low';
  }
  warm() {
    if (this.warmed) return;
    this.warmed = true;
    // Realize the large textures before the first game frame. This small
    // draw is completely covered by the opaque title background below.
    for (const image of [this.art.actors, this.art.grove, this.art.sky])
      this.ctx.drawImage(image, 155, 247, 18, 18, 0, 0, 18, 18);
    // Prepare the first strip while the player is on the title screen.
    const enqueue = window.requestIdleCallback || ((f) => setTimeout(f, 28));
    enqueue(() => this.spring.texture(573));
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
  backdrop(camera, margin, frame) {
    const c = this.ctx,
      scroll = Math.max(0, (camera - 960) * 0.25);
    const floorIndex = Math.floor(scroll / 960);
    for (let n = Math.max(0, floorIndex - 1); n <= floorIndex + 2; n++) {
      const y = margin + scroll - n * 960 - 80;
      if (y > this.logicalH || y + 1120 < 0) continue;
      const [source, sx, sy, width, height] = n === 0 ? ground : backgrounds[layer(n)];
      c.drawImage(
        this.art[source],
        sx,
        sy,
        width,
        height,
        0,
        y,
        640,
        n === 0 ? Math.max(1120, 1040 + margin) : 1120,
      );
    }
    // The original renderer emits 170-high trunk segments every 169 units.
    // On tall screens the visible source span may start or end in the middle
    // of a two-part sprite. Its phase is independent of camera % 169.
    const end = Math.min(this.logicalH, margin + camera);
    const [ax, ay, , , bark] = rects[585];
    for (let side = 0; side < 2; side++) {
      c.save();
      if (side) {
        c.translate(640, 0);
        c.scale(-1, 1);
      }
      // Solid base behind the overlapping joints, right down to the floor.
      if (end > 0)
        c.drawImage(this.art.actors, ax + bark, ay + bark, 9 * bark, 80 * bark, 0, 0, 20, end);
      let first, last;
      for (let i = 0; i < frame.length; i++) {
        const tile = frame.items[i];
        const id = tile.id;
        if (id !== 585 && id !== 587 && id !== 589 && id !== 591) continue;
        if (tile.x > 320 !== (side === 1)) continue;
        if (!first || tile.y < first.y) first = tile;
        if (!last || tile.y > last.y) last = tile;
      }
      const offset = margin - this.worldDelta - 85;
      if (first?.sy === 86) this.extendTrunk(first, 1, first.y + offset - 169, end);
      if (last?.sy === 1) this.extendTrunk(last, 86, last.y + offset + 169, end);
      c.restore();
    }
  }
  extendTrunk(tile, row, y, end) {
    if (tile.id !== 587 && tile.id !== 589) return;
    const height = Math.min(170, end - y);
    if (height <= 0 || y + height <= 0) return;
    const [x, top, width, , k] = rects[tile.id];
    const w = Math.min(tile.sw * k, width - tile.sx * k);
    this.ctx.drawImage(
      this.art.actors,
      x + tile.sx * k,
      top + row * k,
      w,
      (height * k) / 2,
      0,
      y,
      (2 * w) / k,
      height,
    );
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
    // Source offsets use the original texture units. Only the right and
    // bottom transparent padding has been omitted from the HD atlas.
    const [ax, ay, packedW, packedH, k, aw, ah] = rect;
    const ow = Math.min(q.sw, aw - q.sx) * k,
      oh = Math.min(q.sh, ah - q.sy) * k;
    if (ow <= 0 || oh <= 0 || q.sx < 0 || q.sy < 0) return;
    const img = this.art.actors,
      sx = ax + q.sx * k,
      sy = ay + q.sy * k,
      sw = Math.min(ow, packedW - q.sx * k),
      sh = Math.min(oh, packedH - q.sy * k);
    if (sw <= 0 || sh <= 0) return;
    // Clip paint dimensions without moving the pivot, including flips.
    const dw = Math.abs(w) * (sw / ow),
      dh = Math.abs(h) * (sh / oh);
    c.globalAlpha = clamp(opacity, 0, 1);
    const pixels = (q.id >= 540 && q.id <= 546) || q.id === 707;
    if (pixels) c.imageSmoothingEnabled = false;
    if (q.light) c.globalCompositeOperation = 'lighter';
    if (angle || w < 0 || h < 0) {
      c.save();
      c.translate(x, y);
      if (angle) c.rotate(angle);
      if (w < 0 || h < 0) c.scale(Math.sign(w), Math.sign(h));
      c.drawImage(img, sx, sy, sw, sh, -Math.abs(w) / 2, -Math.abs(h) / 2, dw, dh);
      c.restore();
    } else c.drawImage(img, sx, sy, sw, sh, x - w / 2, y - h / 2, dw, dh);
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
    const [ax, ay, , , k] = rects[581];
    for (const [u, v] of [
      [x, y],
      [z, t],
    ]) {
      g.drawImage(this.art.actors, ax + k, ay + k, 19 * k, 19 * k, u - 19, v - 19, 38, 38);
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
      c.drawImage(this.art.menus, ...menuArt[name], x, y, ...menuSize[name]);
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
