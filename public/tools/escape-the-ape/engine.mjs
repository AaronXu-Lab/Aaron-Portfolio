// World coordinates are in logical pixels, positive y points up.
// All gameplay, including timers and the spring, advances at the same rate
// on a 30 Hz phone and on a 144 Hz display.
export const W = 360;
export const METER = 20;
export const STEP = 1 / 120;
export const MAX_TIME = 0.12;
export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const lines = [
  { id: 'river', name: '蓝宝石', price: 0, core: '#4bdfff', rim: '#133db7', glow: '#86fdff' },
  { id: 'citrus', name: '日落橙', price: 5, core: '#fff46a', rim: '#ed5a13', glow: '#ffcd55' },
  { id: 'mint', name: '薄荷绿', price: 12, core: '#a4ffe7', rim: '#009568', glow: '#3bffb0' },
  { id: 'grape', name: '星云紫', price: 25, core: '#ecb6ff', rim: '#7b21ce', glow: '#eb7bff' },
];
export const cleanSave = (value = {}) => {
  const d = value && typeof value === 'object' ? value : {};
  const count = (n) => (Number.isSafeInteger(n) ? clamp(n, 0, 9999999) : 0);
  const owned = lines
    .filter((s) => s.price === 0 || (Array.isArray(d.owned) && d.owned.includes(s.id)))
    .map((s) => s.id);
  return {
    best: count(d.best),
    gems: count(d.gems),
    combo: count(d.combo),
    runs: count(d.runs),
    owned,
    selected: owned.includes(d.selected) ? d.selected : lines[0].id,
    sound: d.sound !== false,
  };
};
export function equip(save, id) {
  const selection = lines.find((s) => s.id === id);
  if (!selection) return false;
  if (!save.owned.includes(id)) {
    if (save.gems < selection.price) return false;
    save.gems -= selection.price;
    save.owned.push(id);
  }
  save.selected = id;
  return true;
}

export class FixedClock {
  constructor() {
    this.reset();
  }
  reset() {
    this.last = null;
    this.remaining = 0;
  }
  advance(time, step) {
    if (this.last === null) this.last = time;
    this.remaining += clamp((time - this.last) / 1000, 0, MAX_TIME);
    this.last = time;
    while (this.remaining + 1e-10 >= STEP) {
      this.remaining -= STEP;
      step(STEP);
    }
    return clamp(this.remaining / STEP, 0, 1);
  }
}

function generator(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function spring(x1, y1, x2, y2) {
  if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
  if (x1 > x2) {
    [x1, x2] = [x2, x1];
    [y1, y2] = [y2, y1];
  }
  x1 = clamp(x1, 6, W - 6);
  x2 = clamp(x2, 6, W - 6);
  if (x2 - x1 < 24) return null;
  const mid = (y1 + y2) / 2;
  const slope = clamp((y2 - y1) / (x2 - x1), -0.85, 0.85);
  const dy = (slope * (x2 - x1)) / 2;
  return { x1, x2, y1: mid - dy, y2: mid + dy, slope, mid, width: x2 - x1, age: 0, hit: null };
}
export const lineY = (s, x) => s.y1 + (x - s.x1) * s.slope;

// Solve the intersection along the whole tick, including a fast downward
// crossing. A trampoline catches the feet only from above.
export function crossing(s, px, py, x, y) {
  if (!s || s.hit || y >= py) return null;
  const a = py - lineY(s, px),
    b = y - lineY(s, x);
  if (a < 0 || b > 0 || a === b) return null;
  const hx = mix(px, x, a / (a - b));
  if (hx < s.x1 - 8 || hx > s.x2 + 8) return null;
  return { x: hx, y: lineY(s, hx), ratio: clamp((hx - s.x1) / s.width, 0, 1) };
}

export class Run {
  constructor({ seed = 1, best = 0, height = 720, emit = () => {} } = {}) {
    this.emit = emit;
    this.rand = generator(seed);
    this.seed = seed;
    this.best = best;
    this.h = height;
    this.phase = 'ready';
    this.time = 0;
    this.runTime = 0;
    this.x = 180;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.camera = 0;
    this.face = 1;
    this.score = 0;
    this.peak = 0;
    this.gems = 0;
    this.bananas = 0;
    this.chain = 0;
    this.maxChain = 0;
    this.bounces = 0;
    this.charge = 0;
    this.boost = 0;
    this.guard = 0;
    this.stun = 0;
    this.bend = 0;
    this.line = null;
    this.spent = null;
    this.boostLead = 0;
    this.lastBounce = 0;
    this.taken = 0;
    this.record = false;
    this.items = [];
    this.nextRow = 0;
    this.finishTime = 0;
    this.fill();
    this.sync();
  }
  sync() {
    this.px = this.x;
    this.py = this.y;
    this.pc = this.camera;
  }
  get playing() {
    return this.phase === 'ready' || this.phase === 'play';
  }
  get baseline() {
    return this.h * 0.535;
  }
  get hint() {
    return this.h * 0.69;
  }
  toWorld(sy) {
    return this.camera + this.baseline - sy;
  }
  toScreen(wy) {
    return this.baseline + this.camera - wy;
  }
  resize(height) {
    const delta = height - this.h;
    this.h = height;
    if (this.line && !this.line.hit) {
      this.line.y1 -= delta * 0.155;
      this.line.y2 -= delta * 0.155;
      this.line.mid -= delta * 0.155;
    }
    this.sync();
  }
  add(kind, x, y, r = 14) {
    this.items.push({ kind, x, y, r, id: this.nextRow, phase: this.rand() * Math.PI * 2 });
  }
  fill() {
    while (this.nextRow * 112 < this.camera + this.h + 420) {
      const row = this.nextRow++,
        y = 112 * row;
      if (row === 0) continue;
      const cx = clamp(180 + Math.sin(row * 0.93) * 103, 50, 310);
      if (row < 5) {
        this.add('banana', row === 1 ? 180 : cx, y);
        if (row === 3) this.add('gem', 180, y + 36, 15);
        continue;
      }
      if (row % 12 === 0) this.add('bubble', cx, y, 20);
      else if (row % 17 === 0) this.add('balloon', cx, y, 19);
      else if (row % 7 === 0) this.add('bunch', cx, y, 19);
      else if (row % 4 === 0) this.add('gem', cx, y, 15);
      else {
        this.add('banana', cx, y);
        if (row % 3 === 0) this.add('banana', cx > 180 ? cx - 44 : cx + 44, y + 28);
      }
      if (row >= 8 && row % 5 === 3) {
        const x = cx > 180 ? 55 + this.rand() * 60 : 245 + this.rand() * 55;
        this.add(row % 10 === 3 ? 'mine' : 'web', x, y + 22, 21);
      }
      if (row > 14 && row % 11 === 4) this.add('dragon', 180, y + 48, 20);
    }
    while (this.items.length && this.items[0].y < this.camera - this.h - 80) this.items.shift();
  }
  // Touch endpoints stay in CSS-independent stage units, even while following
  // the player. The first spring always reaches the player during onboarding.
  place(ax, ay, bx, by) {
    if (!this.playing || this.boost > 0 || this.bend > 0) return false;
    const first = this.phase === 'ready';
    if (![ax, ay, bx, by].every(Number.isFinite)) return false;
    if (Math.hypot(bx - ax, by - ay) < 12) {
      ax = bx - 68;
      bx += 68;
      ay = by;
    }
    if (Math.abs(bx - ax) < 24) return false;
    if (first) {
      const dx = clamp(Math.abs(bx - ax), 76, 338) / 2;
      const center = clamp(
        (ax + bx) / 2,
        Math.max(dx + 6, 180 - dx + 10),
        Math.min(W - 6 - dx, 180 + dx - 10),
      );
      const tilt = clamp((by - ay) / (bx - ax), -0.5, 0.5);
      const mid = clamp((ay + by) / 2, this.baseline + 65, this.h - 55);
      ax = center - dx;
      bx = center + dx;
      ay = mid - dx * tilt;
      by = mid + dx * tilt;
    }
    const s = spring(
      ax,
      this.toWorld(clamp(ay, 26, this.h - 12)),
      bx,
      this.toWorld(clamp(by, 26, this.h - 12)),
    );
    if (!s) return false;
    if (first) {
      const drop = lineY(s, this.x);
      if (drop > -28) {
        const delta = 28 + drop;
        s.y1 -= delta;
        s.y2 -= delta;
        s.mid -= delta;
      }
      this.phase = 'play';
    }
    this.line = s;
    this.emit('line', s);
    return true;
  }
  quick(dir = 0) {
    const x = clamp(this.x + this.vx * 0.12, 66, 294);
    const y = clamp(this.toScreen(this.y) + 110, this.h * 0.64, this.h - 48);
    return this.place(x - 67, y - dir * 19, x + 67, y + dir * 19);
  }
  launch() {
    const s = this.spent;
    if (!s) return;
    const center = Math.abs(s.hit.ratio - 0.5) * 2;
    const good = center < 0.48;
    this.chain = good ? this.chain + 1 : 0;
    this.maxChain = Math.max(this.maxChain, this.chain);
    const first = this.bounces === 0;
    this.bounces++;
    const extra = Math.max(0, Math.min(1, (210 - s.width) / 140));
    const rise = first
      ? 468 - this.y
      : 465 + extra * 94 + Math.min(5, this.chain) * 21 - (center > 0.8 ? 62 : 0);
    this.vy = Math.sqrt(2 * 690 * rise);
    this.vx = clamp(-s.slope * 540 + this.vx * 0.17 + (s.hit.ratio - 0.5) * 63, -325, 325);
    if (Math.abs(this.vx) > 4) this.face = Math.sign(this.vx);
    this.lastBounce = this.time;
    this.emit('bounce', { x: this.x, y: this.y, combo: this.chain, good });
  }
  itemX(o) {
    return o.kind === 'dragon' ? 180 + 120 * Math.sin(this.runTime * 1.7 + o.phase) : o.x;
  }
  energize(duration) {
    this.boost = duration;
    this.vx *= 0.38;
    this.vy = 1020;
    this.charge = 0;
    this.guard = Math.max(this.guard, duration + 0.75);
    this.line = null;
    this.spent = null;
    this.bend = 0;
    this.stun = 0;
    this.emit('boost', { x: this.x, y: this.y });
  }
  collect(o) {
    o.used = true;
    const bad = o.kind === 'mine' || o.kind === 'web' || o.kind === 'dragon';
    if (bad) {
      if (this.guard > 0 || this.boost > 0) {
        this.emit('pop', o);
        return;
      }
      this.chain = 0;
      this.vx = (this.x < 180 ? 1 : -1) * 90;
      this.vy = o.kind === 'web' ? -75 : -235;
      this.stun = o.kind === 'web' ? 0.34 : 0.19;
      this.guard = 0.55;
      this.emit('hit', o);
      return;
    }
    if (o.kind === 'gem') {
      this.gems++;
    } else if (o.kind === 'bubble') {
      this.guard = 6;
    } else if (o.kind === 'balloon') {
      this.energize(1.35);
    } else {
      const n = o.kind === 'bunch' ? 3 : 1;
      this.bananas += n;
      if (!this.boost) this.charge += n;
      if (this.charge >= 8) this.energize(1.05);
    }
    this.taken++;
    this.emit('pick', o);
  }
  finish() {
    if (!this.playing) return;
    this.phase = 'caught';
    this.line = null;
    this.spent = null;
    this.finishTime = this.time;
    this.emit('end', { score: this.score, gems: this.gems, chain: this.maxChain });
  }
  step(dt) {
    this.sync();
    this.time += dt;
    if (this.phase === 'caught') {
      if (this.time - this.finishTime > 0.74) {
        this.phase = 'over';
        this.emit('results');
      }
      return;
    }
    if (this.phase !== 'play') return;
    this.runTime += dt;
    this.guard = Math.max(0, this.guard - dt);
    this.stun = Math.max(0, this.stun - dt);
    if (this.line) this.line.age += dt;
    if (this.spent && this.time - this.spent.hit.time > 0.4) this.spent = null;
    if (this.bend > 0) {
      this.bend = Math.max(0, this.bend - dt);
      const h = this.spent.hit;
      this.y = h.y - Math.sin((Math.PI * this.bend) / 0.116) * 24;
      if (this.bend === 0) this.launch();
      return;
    }
    if (this.boost > 0) {
      this.boost = Math.max(0, this.boost - dt);
      this.vy = this.boost ? 1020 : 580;
      this.vx += (180 - this.x) * 4 * dt;
      this.vx *= Math.exp(-dt * 3.2);
    } else {
      this.vy = Math.max(-970, this.vy - 690 * dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < 20 || this.x > W - 20) {
      this.x = this.x < 20 ? 40 - this.x : 2 * (W - 20) - this.x;
      this.vx *= -0.88;
      this.face = Math.sign(this.vx) || 1;
      this.emit('wall', { x: this.x, y: this.y });
    }
    const c = crossing(this.line, this.px, this.py, this.x, this.y);
    if (c) {
      this.spent = this.line;
      this.line = null;
      this.spent.hit = { ...c, time: this.time };
      this.x = c.x;
      this.y = c.y;
      this.vx = this.vy = 0;
      this.bend = 0.116;
      this.emit('land', c);
      return;
    }
    this.peak = Math.max(this.peak, this.y);
    this.score = Math.floor(this.peak / METER);
    if (!this.record && this.best > 0 && this.score > this.best) {
      this.record = true;
      this.emit('record', { x: this.x, y: this.y });
    }
    // Ease the extra 54 px of headroom in world time. Switching directly
    // from 30 to 84 froze the view on entry, then jumped it ahead on exit.
    // The 8/s response limits the initial change to ~432 px/s, close to
    // the 440 px/s speed difference between flight and the release arc.
    const leadTarget = this.boost > 0 ? 54 : 0;
    this.boostLead = mix(this.boostLead, leadTarget, 1 - Math.exp(-8 * dt));
    if (Math.abs(leadTarget - this.boostLead) < 0.01) this.boostLead = leadTarget;
    this.camera = Math.max(this.camera, this.y - 30 - this.boostLead);
    this.fill();
    for (const o of this.items) {
      if (o.used || Math.abs(o.y - (this.y + 30)) > 76) continue;
      const x = this.itemX(o);
      const radius = o.r + 20 + (this.boost ? 48 : 0);
      if ((x - this.x) ** 2 + (o.y - this.y - 29) ** 2 <= radius * radius) this.collect(o);
    }
    if (this.toScreen(this.y) > this.h + 38) this.finish();
  }
}
