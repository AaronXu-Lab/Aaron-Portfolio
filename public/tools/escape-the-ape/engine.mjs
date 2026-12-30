// World coordinates are in logical pixels, positive y points up.
// All gameplay, including timers and the spring, advances at the same rate
// on a 30 Hz phone and on a 144 Hz display.
export const W = 360;
// Android's 640-wide playfield maps 100 units to one metre.
export const METER = (100 * W) / 640;
export const GRAVITY = 1125;
export const BEND_TIME = 0.25;
export const BALLOON_TIME = 210 * 0.032;
export const BALLOON_SPEED = (23 * W) / 640 / 0.032;
export const CUP_SIZE = 4;
export const CAPACITY = 12;
export const START_Y = 210;
export const CATCH_TIME = 1.52;
const CEILING = 242;
const ROLL_TIME = 0.46;
const MAX_FALL = 1410;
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
    this.y = START_Y;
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
    this.nextLine = null;
    this.stroke = null;
    this.spent = null;
    this.boostLead = 0;
    this.leadTarget = 0;
    this.jump = 'idle';
    this.launchTime = 0;
    this.shock = 0;
    this.web = 0;
    this.webSwipes = 0;
    this.webBlink = 0;
    this.juice = 0;
    this.cupPulse = 0;
    this.groundBounces = 0;
    this.comboCount = 0;
    this.chaser = -600;
    this.steering = 0;
    this.missed = false;
    this.lastBounce = 0;
    this.taken = 0;
    this.record = false;
    this.items = [];
    this.nextRow = 0;
    this.lastBalloonRow = -100;
    this.finishTime = 0;
    this.fill();
    this.sync();
  }
  sync() {
    this.px = this.x;
    this.py = this.y;
    this.pc = this.camera;
    this.prevChaser = this.chaser;
    this.prevTime = this.runTime;
    this.prevJuice = this.juice;
  }
  get playing() {
    return this.phase === 'ready' || this.phase === 'play';
  }
  get baseline() {
    return this.h * 0.5 + 254;
  }
  get practice() {
    return this.bounces < 2 && this.peak < 24 * METER && !this.boost;
  }
  get fast() {
    return this.vy > 0 && (this.jump === 'combo' || this.jump === 'juice');
  }
  get hint() {
    return Math.min(this.h * 0.686, this.h / 2 + 142);
  }
  toWorld(sy) {
    return this.camera + this.baseline - sy;
  }
  toScreen(wy) {
    return this.baseline + this.camera - wy;
  }
  resize(height) {
    if (!Number.isFinite(height) || height <= 0 || height === this.h) return;
    // Store the intended screen row as a fraction. Address-bar collapse,
    // fullscreen and rotation should neither disarm a line nor cancel a finger.
    const ratio = height / this.h;
    this.h = height;
    // While falling, keep both the player and a reachable line on stage.
    const foot = this.toScreen(this.y);
    if (this.playing && this.vy < 0 && foot > height - 75 && this.camera > 0) {
      this.camera = Math.max(0, this.camera - (foot - height + 75));
    }
    if (this.stroke) {
      this.stroke.ay *= ratio;
      this.stroke.y *= ratio;
    }
    this.trackLines();
    this.sync();
  }
  trackLines(scroll = 0) {
    // The current and next spring belong to the screen. A used spring stays
    // at its impact point in the level and scrolls away with the scenery.
    const anchor = (s) => {
      if (!s || s.hit || s.row == null) return;
      if (scroll < 0) {
        // Attach a waiting line to the world when the camera follows a fall.
        s.row = this.toScreen(s.mid) / this.h;
        return;
      }
      if (s.opening) s.row = this.hint / this.h;
      const dy = s.slope * s.width * 0.5;
      s.mid = this.toWorld(clamp(s.row * this.h, 20 + Math.abs(dy), this.h - 12 - Math.abs(dy)));
      s.y1 = s.mid - dy;
      s.y2 = s.mid + dy;
    };
    anchor(this.line);
    anchor(this.nextLine);
    anchor(this.stroke?.draft);
  }
  add(kind, x, y, r = 14) {
    this.items.push({ kind, x, y, r, id: this.nextRow, phase: this.rand() * Math.PI * 2 });
  }
  fill() {
    // Keep the first view clear as in the phone tutorial. Place short trails,
    // then vary their direction, side and gap. Spawn in monotonically increasing
    // world coordinates, never relative to a display refresh.
    const stride = 2.25 * METER;
    const end = this.camera + this.baseline + 4 * stride;
    while (this.nextRow * stride < end) {
      const row = this.nextRow++,
        y = row * stride;
      if (row < 8) continue;
      if (row <= 17) {
        const line = [90, 184, 267, 99, 183, 266];
        this.add('banana', line[(row - 8) % line.length], y);
        if (row === 10 || row === 13) this.add('banana', 87, y + 45);
        if (row === 15) this.add('gem', 182, y + 40, 15);
        continue;
      }
      if (row % 5 === 3) {
        this.pattern = Math.floor(this.rand() * 5);
        this.side = this.rand() > 0.5 ? 1 : -1;
      }
      const j = (row + 2) % 5;
      const kinds = ['banana', 'gem', 'banana', 'banana', 'gem'];
      const offset = [Math.sin(j * 0.85) * 108, (j - 2) * 52, 90, 0, j % 2 ? 85 : -85][
        this.pattern
      ];
      const cx = clamp(180 + this.side * offset, 42, 318);
      // No unavoidable wall of obstacles. A path on the opposite side is open.
      const level = row * 2.25;
      const die = this.rand();
      if (level >= 140 && row - this.lastBalloonRow >= 58 && die < 0.022) {
        this.add('balloon', cx, y, 19);
        this.lastBalloonRow = row;
      } else if (level >= 66 && die >= 0.022 && die < 0.04) this.add('bubble', cx, y, 22);
      else if (die > 0.91) this.add('bunch', cx, y, 20);
      else {
        this.add(kinds[(this.pattern + j) % 5], cx, y, 15);
        if (j === 2 && cx !== 180) this.add('banana', 360 - cx, y + 40);
      }
      if (row >= 25 && row % 9 === 2 && die >= 0.09) {
        const side = cx > 180 ? 1 : -1;
        const x = 180 - side * (82 + this.rand() * 40);
        const r = this.rand();
        if (level > 100 && r < 0.3) this.add('branch', side === 1 ? 50 : 310, y + 31, 32);
        else if (level > 160 && r > 0.86) this.add('dragon', 180, y + 60, 19);
        else this.add(r < 0.61 ? 'web' : 'mine', x, y + 24, 23);
      }
    }
    // Keep enough rows for a long descending pan. Used pickups stay used.
    const bottom = this.peak - 42 * METER - this.h;
    while (this.items.length && this.items[0].y < bottom) this.items.shift();
  }
  // The preview and collision share one shape. A short, deliberate tap places
  // a horizontal spring. A near-vertical scrolling gesture does not.
  makeLine(ax, ay, bx, by, tap = true) {
    if (!this.playing || ![ax, ay, bx, by].every(Number.isFinite)) return null;
    const first = this.phase === 'ready';
    const dx = Math.abs(bx - ax);
    if (dx < 24) {
      if (!tap || Math.abs(by - ay) > 25) return null;
      const cx = clamp((ax + bx) / 2, 74, W - 74);
      ax = cx - 68;
      bx = cx + 68;
      ay = by;
    }
    // The opening contact is the horizontal training segment, regardless
    // of finger direction or small vertical drift. The next stroke is free.
    if (first) {
      ax = 108;
      bx = 252;
      ay = by = this.hint;
    }
    const s = spring(
      ax,
      this.toWorld(clamp(ay, 26, this.h - 12)),
      bx,
      this.toWorld(clamp(by, 26, this.h - 12)),
    );
    if (!s) return null;
    if (first) s.opening = true;
    // The matching band includes the hand's release lag and the character's
    // visible feet. Do not move remote lines onto the player.
    const impactY = lineY(s, this.x);
    if (
      !first &&
      this.vy < 0 &&
      !this.line?.opening &&
      this.x >= s.x1 - 8 &&
      this.x <= s.x2 + 8 &&
      impactY >= this.y &&
      impactY - this.y <= 31
    ) {
      const shift = impactY - this.y + 2;
      s.y1 -= shift;
      s.y2 -= shift;
      s.mid -= shift;
    }
    s.row = s.requestedRow = this.toScreen(s.mid) / this.h;
    return s;
  }
  arm(s) {
    if (!s || !this.playing) return false;
    if (this.phase === 'ready') {
      this.phase = 'play';
      this.vy = -300;
    }
    // Before the opening drop lands, another swipe is already for jump two.
    // It must not replace the first (mandatory) trampoline.
    if (this.line?.opening && !s.opening) this.nextLine = s;
    else this.line = s;
    this.emit('line', s);
    return true;
  }
  place(ax, ay, bx, by) {
    return this.arm(this.makeLine(ax, ay, bx, by));
  }
  beginStroke(x, y, id) {
    if (!this.playing || this.stroke || ![x, y].every(Number.isFinite)) return false;
    this.stroke = {
      ax: x,
      ay: y,
      x,
      y,
      id,
      draft: null,
      caught: false,
      start: this.time,
      startFoot: this.toScreen(this.y),
      startBounces: this.bounces,
    };
    return true;
  }
  moveStroke(x, y, id) {
    const d = this.stroke;
    if (!d || d.id !== id || d.caught || !Number.isFinite(x + y)) return;
    d.x = x;
    d.y = y;
    d.draft = this.makeLine(d.ax, d.ay, x, y, false);
    if (!this.web) this.catchLate(d, d.draft);
  }
  catchLate(d, s) {
    // A finger can pass the character between two delivered pointer events.
    // Only accept the overlap inside the current stroke and close to the feet.
    if (
      !s ||
      this.phase !== 'play' ||
      this.web ||
      this.bend ||
      this.vy >= 0 ||
      this.line?.opening ||
      d.startBounces !== this.bounces ||
      this.time - d.start > 0.34 ||
      this.x < s.x1 - 8 ||
      this.x > s.x2 + 8
    )
      return false;
    const y = lineY(s, this.x);
    const below = y - this.y;
    if (
      below < 0 ||
      below > Math.min(50, 12 - this.vy * 0.085) ||
      d.startFoot > this.toScreen(y) + 10
    )
      return false;
    // Meet the feet at the current height so delayed input cannot teleport them.
    s.y1 -= below;
    s.y2 -= below;
    s.mid -= below;
    this.land(s, { x: this.x, y: this.y, ratio: clamp((this.x - s.x1) / s.width, 0, 1) }, true);
    return true;
  }
  endStroke(x, y, id) {
    const d = this.stroke;
    if (!d || d.id !== id) return false;
    if (this.web > 0 && Math.abs(x - d.ax) > 38) {
      this.shakeWeb();
      this.cancelStroke();
      return true;
    }
    const s = d.caught ? null : this.makeLine(d.ax, d.ay, x, y);
    const ok = d.caught || this.catchLate(d, s) || this.arm(s);
    this.stroke = null;
    return ok;
  }
  cancelStroke(id = this.stroke?.id) {
    if (this.stroke?.id === id) this.stroke = null;
  }
  land(s, c, live = false) {
    if (live && this.stroke) {
      this.stroke.caught = true;
      this.stroke.draft = null;
      this.emit('line', s);
    }
    this.spent = s;
    this.line = this.nextLine;
    this.nextLine = null;
    s.hit = { ...c, time: this.time };
    this.x = c.x;
    this.y = c.y;
    this.vx = this.vy = 0;
    this.bend = BEND_TIME;
    this.jump = 'spring';
    this.stun = 0;
    this.shock = 0;
    this.web = 0;
    this.emit('land', c);
  }
  quick(dir = 0) {
    if (this.web > 0) return this.shakeWeb();
    const x = clamp(this.x + this.vx * 0.12, 66, 294);
    const y = clamp(this.toScreen(this.y) + 110, this.h * 0.64, this.h - 48);
    return this.place(x - 67, y - dir * 19, x + 67, y + dir * 19);
  }
  launch() {
    const s = this.spent;
    if (!s) return;
    const first = this.bounces === 0;
    const miss = Math.abs(s.hit.ratio - 0.5) * s.width;
    const distance = Math.hypot(s.width, s.y2 - s.y1);
    // Four lengths and four central contact distances from GE_TRAMPOLINE.
    const grade = distance <= 84.375 ? 0 : distance <= 140.625 ? 1 : distance <= 225 ? 2 : 3;
    const sweet = ([24, 19, 14, 9][grade] * W) / 640;
    const perfect = miss <= sweet + 2;
    const good = miss <= Math.max(sweet, Math.min(41, s.width * 0.2));
    this.chain = good ? this.chain + 1 : 0;
    this.maxChain = Math.max(this.maxChain, this.chain);
    this.bounces++;
    const combo = this.chain > 0 && this.chain % 3 === 0;
    if (combo) this.comboCount++;
    const bonus = [2.3, 1.6, 0.7, 0][grade];
    const rise = first
      ? 23.2 * METER - this.y
      : (combo
          ? 100 + Math.min(15, (this.comboCount - 1) * 3)
          : (perfect ? 21.5 : good ? 19.4 : 15.5) + bonus) * METER;
    // Match the two tilt recordings: shallow 0.096 yields ~265 px/s;
    // the 0.253 swipe sends the monkey across the field at ~575 px/s.
    const tilt = s.slope * clamp((Math.abs(s.slope) - 0.018) / 0.047, 0, 1);
    const divert = 1 / (1 + 2.42 * Math.abs(tilt));
    this.vy = Math.sqrt(2 * GRAVITY * rise * divert);
    this.vx = first
      ? 0
      : clamp((-tilt * 3200) / (1 + 1.6 * Math.abs(tilt)) + (s.hit.ratio - 0.5) * 32, -860, 860);
    if (Math.abs(this.vx) > 4) this.face = Math.sign(this.vx);
    this.jump = combo ? 'combo' : perfect ? 'perfect' : 'jump';
    this.missed = false;
    this.lastBounce = this.launchTime = this.time;
    this.emit('bounce', {
      x: this.x,
      y: this.y,
      combo: this.chain,
      good,
      perfect,
      superJump: combo,
    });
  }
  itemX(o, time = this.runTime) {
    return o.kind === 'dragon' ? 180 + 118 * Math.sin(time * 1.7 + o.phase) : o.x;
  }
  get cupReady() {
    return (
      this.charge >= CUP_SIZE && this.phase === 'play' && !this.bend && !this.web && !this.boost
    );
  }
  drink() {
    if (!this.cupReady) return false;
    const level = Math.floor(this.charge / CUP_SIZE);
    this.charge = 0;
    this.cupPulse = 0;
    this.stun = 0;
    this.launchTime = this.time;
    this.jump = 'juice';
    this.vx *= 0.32;
    this.vy = Math.sqrt(2 * GRAVITY * (55 + 32 * level) * METER);
    this.guard = Math.max(this.guard, 1.1);
    this.emit('juice', { x: this.x, y: this.y, level });
    return true;
  }
  energize(duration = BALLOON_TIME) {
    this.boost = duration;
    this.vx *= 0.32;
    this.vy = BALLOON_SPEED;
    this.jump = 'balloon';
    this.launchTime = this.time;
    this.stun = this.web = this.bend = 0;
    this.spent = null;
    this.emit('boost', { x: this.x, y: this.y });
  }
  shakeWeb() {
    if (!this.web) return false;
    this.webBlink = 0.16;
    this.webSwipes++;
    if (this.webSwipes >= 2) this.releaseWeb(true);
    else this.emit('struggle', { x: this.x, y: this.y });
    return true;
  }
  releaseWeb(escaped) {
    this.web = this.webBlink = 0;
    this.vy = escaped ? 780 : -100;
    this.vx = 0;
    this.guard = Math.max(this.guard, 0.6);
    this.jump = escaped ? 'jump' : 'fall';
    this.emit('free', { x: this.x, y: this.y, escaped });
  }
  collect(o) {
    if (o.used || !this.playing) return;
    o.used = true;
    const bad = ['mine', 'web', 'dragon', 'branch'].includes(o.kind);
    if (bad) {
      if (this.guard > 0 || this.boost > 0 || this.fast) {
        this.emit('pop', o);
        return;
      }
      this.chain = 0;
      if (o.kind === 'web') {
        this.web = 2.05;
        this.webSwipes = 0;
        this.stun = 0;
        this.vx = this.vy = 0;
        this.jump = 'web';
        this.cancelStroke();
      } else {
        this.vx = (this.x < 180 ? 1 : -1) * (o.kind === 'branch' ? 157 : 105);
        this.vy = o.kind === 'branch' ? Math.max(330, this.vy * 0.36) : -285;
        this.stun = 0.22;
        this.shock = 0.128;
        this.guard = 0.62;
        this.jump = 'hurt';
      }
      this.emit('hit', o);
      return;
    }
    if (o.kind === 'gem') this.gems++;
    else if (o.kind === 'bubble') this.guard = 6;
    else if (o.kind === 'balloon') this.energize();
    else {
      const n = o.kind === 'bunch' ? 3 : 1;
      this.bananas += n;
      const old = this.charge;
      this.charge = Math.min(CAPACITY, this.charge + n);
      if (old < CUP_SIZE && this.charge >= CUP_SIZE) {
        this.cupPulse = 2.3;
        this.emit('charged', o);
      }
    }
    this.taken++;
    this.emit('pick', o);
  }
  finish() {
    if (!this.playing) return;
    this.phase = 'caught';
    this.cancelStroke();
    this.line = this.nextLine = this.spent = null;
    this.stun = this.web = this.bend = this.boost = this.shock = 0;
    this.finishTime = this.time;
    this.emit('end', { score: this.score, gems: this.gems, chain: this.maxChain });
  }
  follow(dt) {
    // Screen-space springs stay at the requested height on the way up. On
    // descent the field follows after a small dead zone, like the Android game.
    const flightOffset = this.boost ? 54 : 0;
    // Two matched filters smooth both displacement and velocity. A single
    // filter introduced a one-frame ~300 px/s step at balloon release.
    const fade = 1 - Math.exp(-7.5 * dt);
    this.leadTarget = mix(this.leadTarget, flightOffset, fade);
    this.boostLead = mix(this.boostLead, this.leadTarget, fade);
    if (Math.abs(flightOffset - this.boostLead) < 0.001) this.boostLead = flightOffset;
    const before = this.camera;
    const up = this.y - CEILING - this.boostLead;
    const down = this.y - this.baseline + Math.min(this.h * 0.657, this.h * 0.5 + 128);
    this.camera = Math.max(0, clamp(this.camera, up, down));
    if (this.camera !== before) this.trackLines(this.camera - before);
  }
  step(dt) {
    this.sync();
    this.time += dt;
    if (this.phase === 'caught') {
      if (this.time - this.finishTime >= CATCH_TIME) {
        this.phase = 'over';
        this.emit('results');
      }
      return;
    }
    if (this.phase !== 'play') return;
    this.runTime += dt;
    this.guard = Math.max(0, this.guard - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.shock = Math.max(0, this.shock - dt);
    this.cupPulse = Math.max(0, this.cupPulse - dt);
    this.juice += clamp(this.charge - this.juice, -10 * dt, 5 * dt);
    if (this.line) this.line.age += dt;
    if (this.spent && this.time - this.spent.hit.time > BEND_TIME + ROLL_TIME) this.spent = null;
    if (this.web) {
      this.web = Math.max(0, this.web - dt);
      this.webBlink = Math.max(0, this.webBlink - dt);
      if (this.web < 1e-8) this.releaseWeb(false);
      return;
    }
    if (this.bend > 0) {
      this.bend = Math.max(0, this.bend - dt);
      if (this.bend < 1e-8) this.bend = 0;
      const h = this.spent.hit;
      this.y = h.y - Math.sin((1 - this.bend / BEND_TIME) * Math.PI * 0.5) * 17;
      if (!this.bend) this.launch();
      return;
    }
    if (this.boost > 0) {
      const delta = Math.min(dt, this.boost);
      this.boost -= delta;
      this.vy = BALLOON_SPEED;
      this.y += BALLOON_SPEED * delta;
      const target = clamp(
        180 + this.steering * 130 + Math.sin((this.time - this.launchTime) * 2.25) * 21,
        28,
        W - 28,
      );
      this.vx += (target - this.x) * dt * 16;
      this.vx *= Math.exp(-dt * 6.4);
      if (this.boost < 1e-8) {
        this.boost = 0;
        this.jump = 'jump';
        const remaining = dt - delta;
        this.y += (BALLOON_SPEED - GRAVITY * remaining * 0.5) * remaining;
        this.vy = BALLOON_SPEED - GRAVITY * remaining;
        this.emit('release', { x: this.x, y: this.y });
      }
    } else {
      const v0 = this.vy;
      this.vy = Math.max(-MAX_FALL, v0 - GRAVITY * dt);
      this.y += (v0 + this.vy) * dt * 0.5;
    }
    this.x += this.vx * dt;
    if (this.x < 20 || this.x > W - 20) {
      this.x = this.x < 20 ? 40 - this.x : 2 * (W - 20) - this.x;
      this.vx *= -0.64;
      this.face = Math.sign(this.vx) || 1;
      this.shock = 0.128;
      this.emit('wall', { x: this.x, y: this.y });
    }
    // An in-progress gesture is usable even if pointerup arrives a frame late.
    const live = this.line?.opening ? null : this.stroke?.draft;
    const c = crossing(live, this.px, this.py, this.x, this.y);
    if (c) return this.land(live, c, true);
    const hit = crossing(this.line, this.px, this.py, this.x, this.y);
    if (hit) return this.land(this.line, hit);
    if (this.bounces || this.boost || this.peak > 0) this.peak = Math.max(this.peak, this.y);
    this.score = Math.floor(this.peak / METER);
    if (!this.record && this.best > 0 && this.score > this.best) {
      this.record = true;
      this.emit('record', { x: this.x, y: this.y });
    }
    this.follow(dt);
    this.fill();
    for (const o of this.items) {
      if (o.used || Math.abs(o.y - (this.y + 29)) > 100) continue;
      const x = this.itemX(o);
      const radius = o.r + 20 + (this.fast ? 48 : 0);
      const dy = o.y - this.y - 29;
      if ((x - this.x) ** 2 + dy ** 2 <= radius ** 2) {
        this.collect(o);
        if (this.web) break;
      }
    }
    if (this.practice && this.y <= 0 && this.vy < 0) {
      this.y = 0;
      this.vy = 749;
      this.vx = 0;
      this.groundBounces++;
      this.missed = true;
      this.jump = 'jump';
      if (this.line) {
        if (this.x < this.line.x1 - 8 || this.x > this.line.x2 + 8) this.line = null;
        else {
          // Another opportunity after the practice floor. Keep the actual
          // horizontal aim; only cap unreachable heights outside this hop.
          const s = this.line;
          const wanted =
            this.toWorld(this.h * s.requestedRow) + (this.x - (s.x1 + s.x2) * 0.5) * s.slope;
          const y = clamp(wanted, 26, START_Y - 15);
          const d = y - lineY(s, this.x);
          s.y1 += d;
          s.y2 += d;
          s.mid += d;
          s.row = this.toScreen(s.mid) / this.h;
        }
      }
      this.emit('ground', { x: this.x, y: 0 });
    }
    if (!this.practice) {
      // The chase starts once a real second jump is made. A drop is recoverable
      // while the ape is still below the player, including after a very high jump.
      const speed = clamp(80 + this.score * 0.032, 80, 212);
      this.chaser = Math.max(this.peak - 26 * METER, this.chaser + speed * dt);
      if (this.y <= this.chaser || this.y < 0 || this.toScreen(this.y) > this.h + 30) this.finish();
    }
  }
}
