import { DT, SCALE, W, Machine, clamp, mix } from './runtime.mjs';
import { costs, milestones } from './progress.mjs';
export { W, clamp, mix };
export const STEP = DT / 1000,
  MAX_TIME = 0.12;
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
    // High scores earned with the old rules are preserved. The original
    // achievements start counting when played with the native scene.
    sceneBest: Math.min(count(d.sceneBest), count(d.best)),
    gems: count(d.gems),
    combo: count(d.combo),
    runs: count(d.runs),
    owned,
    selected: owned.includes(d.selected) ? d.selected : lines[0].id,
    sound: d.sound !== false,
    strict: d.strict === true,
    levels: costs.map((v, i) => clamp(count(d.levels?.[i]), 0, v.length)),
    counts: Array.from({ length: 6 }, (_, i) => count(d.counts?.[i])),
    earned: milestones
      .filter((m) => Array.isArray(d.earned) && d.earned.includes(m.id))
      .map((m) => m.id),
    seen: milestones.filter((m) => Array.isArray(d.seen) && d.seen.includes(m.id)).map((m) => m.id),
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

export function upgrade(save, index) {
  const price = costs[index]?.[save.levels[index]];
  if (!price || save.gems < price) return [];
  save.gems -= price;
  save.levels[index]++;
  const rewards = [];
  const claim = (id) => {
    const item = milestones.find((m) => m.id === id);
    if (!item || save.earned.includes(id)) return;
    save.earned.push(id);
    save.gems += item.reward;
    rewards.push(item);
  };
  if (save.levels[index] === costs[index].length) claim(28 + index);
  if (costs.every((list, i) => save.levels[i] === list.length)) claim(31);
  return rewards;
}
export function barAt(save, track) {
  if (track === 0) return save.sceneBest;
  if (track <= 6) return save.counts[track - 1];
  if (track <= 9) return save.levels[track - 7];
  return save.levels.reduce((n, x, i) => n + Number(x === costs[i].length), 0);
}
const empty = () => {};
let spare = null;
export class Run {
  constructor({ seed = 1, best = 0, height = 720, emit = empty, profile = {}, module } = {}) {
    const save = cleanSave({ ...profile, best });
    this.seed = seed;
    this.best = best;
    this.emit = emit;
    this.h = height;
    this.phase = 'ready';
    this.strict = save.strict;
    this.time = 0;
    this.x = W / 2;
    this.y = 5;
    this.camera = 960;
    this.steering = 0;
    this.bounces =
      this.bananas =
      this.chain =
      this.maxChain =
      this.score =
      this.gems =
      this.charge =
        0;
    this.stroke = null;
    this.line = null;
    this.opening = false;
    this.release = null;
    this.lock = null;
    this.pan = 0;
    this.oldPan = 0;
    this.finishTime = 0;
    this.message = null;
    this.boost = 0;
    this.events = [];
    this.pendingBadge = null;
    this.ending = false;
    const levels = save.levels[0] * 256 + save.levels[2] * 16 + save.levels[1];
    if (spare && !module) {
      this.machine = spare;
      spare = null;
      this.machine.reset(seed, best, save.gems, levels);
    } else this.machine = new Machine({ module, seed, best, gems: save.gems, levels });
    const c = this.machine.core;
    this.records = new Uint32Array(c.memory.buffer, c.recordsPtr(), 8);
    this.records.fill(0);
    this.records.set(save.counts);
    this.records[6] = save.earned.reduce((mask, id) => mask | (1 << id), 0) >>> 0;
    this.v = this.machine.state;
    this.emitNative = (kind, a, b) => this.event(kind, a, b);
    this.updateViews();
  }
  dispose() {
    if (!spare && this.machine) spare = this.machine;
  }
  get playing() {
    return this.phase === 'ready' || this.phase === 'play';
  }
  get practice() {
    return this.v[6] < 0 && this.playing;
  }
  get web() {
    return this.v[20] === 2;
  }
  get balloon() {
    return this.v[20] === 3;
  }
  get cupReady() {
    return this.playing && this.v[9] >= 16 && this.v[9] < 49 && !this.v[14] && !this.v[31];
  }
  get margin() {
    return (this.h - 960 * SCALE) / 2;
  }
  get hint() {
    return this.margin + 743 * SCALE;
  }
  get tutorial() {
    return this.v[25] !== 0;
  }
  get waiting() {
    return this.v[24] !== 0;
  }
  get foot() {
    return (this.camera - this.y + this.pan) * SCALE + this.margin;
  }
  toScreen(y) {
    return this.margin + (this.camera - y + this.pan) * SCALE;
  }
  updateViews() {
    this.x = this.v[1] * SCALE;
    this.y = this.v[2];
    this.camera = this.v[3];
    this.score = this.v[7];
    this.gems = this.v[8] + this.v[36];
    this.charge = this.v[10];
    this.chain = Math.max(0, this.v[33]);
    this.maxChain = Math.max(this.maxChain, this.chain);
    this.boost = this.balloon ? 1 : 0;
  }
  event(type, a, b) {
    if (type === 1) {
      if (a === 9) this.bananas++;
      if (a === 3) this.emit('charged');
      if (a === 7) this.emit('balloon');
      this.emit('effect', a);
    } else if (type === 2) {
      this.emit('record', a);
    } else if (type === 3) this.emit('coins', a);
    else if (type === 4) this.emit('stopEffect', a);
    else if (type === 5) this.emit('stopSound');
    else if (type === 11) this.emit('counter', a);
    else if (type === 12) {
      const badge = milestones.find((m) => m.id === a);
      if (badge) {
        this.events.push(badge);
        this.emit('achievement', badge);
      }
    } else if (type === 6) this.emit('pause');
  }
  resize(h) {
    if (!Number.isFinite(h) || h < 1 || h === this.h) return;
    const k = h / this.h;
    if (this.line?.sent && this.lock != null) {
      // Anchor the point directly under the player as the viewport changes.
      const s = this.line;
      const at = clamp((this.x - s.ax) / (s.x - s.ax), 0, 1);
      const delta = ((mix(s.ay, s.y, at) - this.h * 0.5) * (k - 1)) / SCALE;
      this.lock += delta;
      this.pan += delta;
      this.oldPan += delta;
    }
    for (const s of [this.stroke, this.line]) {
      if (s) {
        s.ay *= k;
        s.y *= k;
      }
    }
    this.h = h;
  }
  setStrict(strict) {
    // A previously released spring keeps its own handling until it is spent.
    // Only new gestures use the new preference.
    this.strict = !!strict;
  }
  gameX(x) {
    return clamp(2 * Math.round(x / (2 * SCALE)), 0, 640);
  }
  gameY(y, pan = 0) {
    return 2 * Math.round(((y - this.margin) / SCALE - pan) / 2);
  }
  point(kind, x, y, pan = 0) {
    this.machine.pointer(kind, this.gameX(x), this.gameY(y, pan), true);
  }
  pair(kind, s, last = false) {
    const { ax, ay, x, y } = s,
      pan = s.shift || 0;
    this.machine.pointer(
      kind,
      this.gameX(ax),
      this.gameY(ay, pan),
      true,
      last ? 2 : 1,
      this.gameX(x),
      this.gameY(y, pan),
    );
  }
  tooShort(s) {
    const dx = this.gameX(s.x) - this.gameX(s.ax),
      dy = this.gameY(s.y) - this.gameY(s.ay);
    return Math.hypot(dx, dy) < 100;
  }
  notify(text, y) {
    this.message = { text, y, from: this.time };
    this.emit('message', text);
  }
  beginStroke(x, y, id, canPair = false) {
    if (!this.playing || !Number.isFinite(x + y)) return false;
    if (this.stroke) {
      const s = this.stroke;
      if (!canPair || s.other != null || s.id === id) return false;
      s.other = id;
      s.x = x;
      s.y = y;
      s.pair = true;
      if (s.direct) {
        this.pair(3, s);
        s.movedAt = this.time;
      }
      return true;
    }
    this.message = null;
    const direct = (this.strict || this.web) && !this.opening;
    const s = (this.stroke = {
      ax: x,
      ay: y,
      x,
      y,
      id,
      direct,
      steering: this.balloon,
      shift: this.pan,
    });
    if (direct) {
      if (this.release) this.finishRelease();
      this.line = null;
      this.lock = null;
      this.point(3, x, y, s.shift);
    }
    return true;
  }
  moveStroke(x, y, id) {
    const d = this.stroke;
    if (!d || (d.id !== id && d.other !== id) || !Number.isFinite(x + y)) return;
    if (d.pair && id === d.id) {
      d.ax = x;
      d.ay = y;
    } else {
      d.x = x;
      d.y = y;
    }
    if (d.direct) {
      if (d.pair) this.pair(4, d);
      else this.point(4, x, y, d.shift);
      if (this.v[5] === 2 && d.movedAt == null) d.movedAt = this.time;
    }
  }
  cancelStroke(id = this.stroke?.id) {
    const s = this.stroke;
    if (!s || (s.id !== id && s.other !== id)) return;
    if (s.direct) this.machine.cancel();
    this.stroke = null;
  }
  endStroke(x, y, id) {
    const s = this.stroke;
    if (!s || (s.id !== id && s.other !== id)) return false;
    if (!Number.isFinite(x + y)) {
      this.cancelStroke(id);
      return false;
    }
    if (s.pair && id === s.id) {
      s.ax = x;
      s.ay = y;
    } else {
      s.x = x;
      s.y = y;
    }
    this.stroke = null;
    if (s.direct) {
      if (this.v[5] === 2 && s.movedAt === this.time) {
        // Browsers can deliver the entire gesture between two logic ticks.
        // Android must see the in-progress spring once before touch up.
        this.release = s;
      } else this.finishRelease(s);
      return true;
    }
    if (s.steering && !s.pair && Math.hypot(s.x - s.ax, s.y - s.ay) < 16) return true;
    return this.place(s.ax, s.ay, s.x, s.y, s.pair);
  }
  quick(dir = 0) {
    const cx = clamp(this.x, 78, W - 78);
    const cy =
      this.v[31] || this.balloon
        ? this.h * 0.69
        : clamp(this.foot + 110, this.h * 0.64, this.h - 52);
    if (this.web) return this.place(cx - 75, this.foot - 20, cx + 75, this.foot - 20);
    return this.place(cx - 70, cy - 19 * dir, cx + 70, cy + 19 * dir);
  }
  place(ax, ay, x, y, pair = false) {
    if (!this.playing || ![ax, ay, x, y].every(Number.isFinite)) return false;
    if (!pair && Math.abs(x - ax) < 8 && Math.abs(y - ay) < 23) {
      const cx = clamp((ax + x) * 0.5, 75, W - 75);
      ax = cx - 69;
      x = cx + 69;
      ay = y;
    }
    const hint = this.hint;
    if (this.tutorial && !this.opening) {
      this.opening = true;
      this.phase = 'play';
      if (!this.waiting) {
        for (let i = 0; i < 64 && !this.waiting; i++) this.machine.advance();
        this.updateViews();
      }
      const s = { ax: x > ax ? 109 : 251, ay: hint, x: x > ax ? 251 : 109, y: hint, opening: true };
      this.send(s);
      return true;
    }
    const s = { ax, ay, x, y, pair };
    if (this.strict || this.web) {
      this.line = null;
      this.lock = null;
      this.send(s);
      return true;
    }
    if (this.tooShort(s) || this.gameX(ax) === this.gameX(x)) {
      this.notify('横向再划长一点', y);
      return false;
    }
    if (this.release && !this.release.opening) {
      this.machine.cancel();
      this.release = null;
    }
    this.line = s;
    this.lock = null;
    this.maybePlace();
    return true;
  }
  send(s) {
    if (this.release) this.finishRelease();
    s.shift = this.pan;
    if (s.pair) {
      this.pair(3, s);
      this.pair(4, s);
    } else {
      this.point(3, s.ax, s.ay, s.shift);
      this.point(4, s.x, s.y, s.shift);
    }
    this.release = s;
  }
  finishRelease(s = this.release) {
    if (!s) return;
    if (s.pair) {
      this.pair(5, s, true);
      this.point(5, s.ax, s.ay, s.shift);
    } else this.point(5, s.x, s.y, s.shift);
    this.release = null;
    if (s.opening) this.opening = false;
    if (!this.tutorial && this.phase === 'ready') this.phase = 'play';
    if (this.v[5] === 4 && this.line === s) {
      this.lock = this.v[3] + s.shift;
      s.sent = true;
    } else if (this.v[5] === 0 && this.tooShort(s) && !s.steering && !this.tutorial) {
      this.notify('横向再划长一点', s.y);
      if (this.line === s) this.line = null;
    } else if (this.tutorial && !this.waiting && s.direct) {
      this.notify('等虚线出现后再划', this.hint);
    } else if (this.tutorial && this.waiting && this.v[5] !== 4 && s.direct) {
      this.notify('沿虚线，从一端划到另一端', this.hint);
    }
  }
  maybePlace() {
    const s = this.line;
    if (
      !s ||
      s.sent ||
      this.lock != null ||
      this.release ||
      this.tutorial ||
      this.v[31] ||
      this.web ||
      this.balloon
    )
      return;
    if (!this.bounces || this.v[5] === 5) return;
    const falling = this.v[2] <= this.machine.old.v[2] && this.v[20] === 0;
    if (!falling) {
      s.anchor = null;
      return;
    }
    // On a tall screen, the bottom of the canvas can be outside the
    // 960-unit Android view. Hold the projection while the camera descends,
    // and submit only when both endpoints are inside its active area.
    if (s.anchor == null) s.anchor = this.camera + this.pan;
    this.pan = s.anchor - this.camera;
    if (this.gameY(Math.max(s.ay, s.y), this.pan) > 950) return;
    this.send(s);
  }
  drink() {
    if (!this.cupReady) return false;
    this.machine.pointer(3, 556, 870);
    const activated = this.v[9] === 49;
    this.machine.pointer(5, 556, 870);
    this.updateViews();
    this.machine.drain(this.emitNative);
    return activated;
  }
  step() {
    if (this.phase === 'over') return;
    this.time += STEP;
    this.oldPan = this.pan;
    if (this.pendingBadge && this.time - this.pendingBadge.from > 2.5) this.pendingBadge = null;
    if (!this.pendingBadge && this.events.length)
      this.pendingBadge = { ...this.events.shift(), from: this.time };
    if (this.phase === 'finish') {
      if (this.time - this.finishTime > 0.62) {
        this.phase = 'over';
        this.emit('results');
      }
      return;
    }
    const m = this.machine,
      prevRope = this.v[5],
      wasWeb = this.web,
      wasBalloon = this.balloon;
    m.core.steer(Math.round(clamp(this.steering, -1, 1) * 12));
    m.advance();
    if (this.release) this.finishRelease();
    if (!wasWeb && this.web) {
      this.line = null;
      this.lock = null;
      this.notify('反复划过蛛网挣脱', this.foot + 120);
    }
    const nextRise = this.v[2] > m.old.v[2] && this.v[5] === 0 && this.line?.sent;
    if (((!wasBalloon && this.balloon) || nextRise) && this.line) {
      this.line.sent = false;
      this.line.anchor = null;
      this.lock = null;
    }
    this.updateViews();
    m.drain(this.emitNative);
    if (prevRope !== 5 && this.v[5] === 5) {
      if (this.line?.sent) this.line = null;
      this.bounces++;
      this.emit('land', this.bounces);
    }
    if (this.lock != null) {
      if (this.v[5] === 4 || this.v[5] === 5) {
        const next = this.lock - this.v[3];
        const foot = (this.lock - this.y) * SCALE + this.margin;
        // A missed line stays put, but the camera follows the falling player.
        if (this.v[5] === 4 && foot > this.h - 15) this.lock = null;
        else this.pan = next;
      } else this.lock = null;
    }
    if (this.lock == null) {
      this.pan *= 0.71;
      if (Math.abs(this.pan) < 0.03) this.pan = 0;
    }
    if (this.v[13] >= 0 && !this.ending) {
      this.ending = true;
      this.phase = 'caught';
      this.line = null;
      this.release = null;
      this.cancelStroke();
      this.emit('end');
    }
    if (this.v[15]) {
      if (!this.ending) {
        this.ending = true;
        this.emit('end');
      }
      this.phase = 'finish';
      this.finishTime = this.time;
      this.emit('photo');
    } else if (this.playing) this.maybePlace();
  }
}
