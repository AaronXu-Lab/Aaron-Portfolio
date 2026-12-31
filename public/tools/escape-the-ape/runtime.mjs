// Fixed entry points for the original offline play scene. The web shell owns
// the presentation and the browser save. The engine owns the simulation.
import { gfx, labels } from './parts.mjs';
export const DT = 32;
export const W = 360;
export const SCALE = W / 640;
export const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
export const mix = (a, b, t) => a + (b - a) * t;
let compiled;
export async function prepare() {
  if (!compiled) {
    const url = new URL('./scene.wasm', import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw new Error('游戏资源未加载');
    compiled = await WebAssembly.compile(await response.arrayBuffer());
  }
  return compiled;
}
const defaults = {
  ox: 0,
  oy: 0,
  tx: 0,
  ty: 0,
  sx: 1,
  sy: 1,
  r: 0,
  alpha: 1,
  light: false,
  screen: false,
  color: 0xffffff,
};
const artGroup = (id) => (id >= 500 && id < 547 ? 500 : id >= 697 && id <= 706 ? 697 : id);
class Snapshot {
  constructor() {
    this.v = new Int32Array(40);
    this.items = [];
    this.batches = new Map();
    this.length = 0;
    this.edges = [];
    this.vertices = new Float32Array(100);
    this.hasRope = false;
    this.spring = new Float32Array(400);
    this.shield = new Float32Array(784);
    this.stack = Array.from({ length: 24 }, () => ({ ...defaults }));
  }
  capture(engine) {
    const view = engine.state,
      ops = engine.commandList;
    this.v.set(view);
    this.length = 0;
    this.hasRope = false;
    this.edges.length = 0;
    this.strapAlpha = 1;
    this.shieldId = this.springId = 0;
    this.dimming = 0;
    this.afterTrees = 0;
    let depth = 0,
      binding = 0,
      ss = this.stack[0],
      low = false;
    Object.assign(ss, defaults);
    for (const bucket of this.batches.values()) bucket.length = 0;
    for (let off = 0, end = 9 * view[21]; off < end; off += 9) {
      const op = gfx[ops[off]],
        a = ops[off + 1],
        b = ops[off + 2],
        c = ops[off + 3],
        d = ops[off + 4];
      switch (op) {
        case 'PushContext':
          Object.assign(this.stack[++depth], ss);
          ss = this.stack[depth];
          break;
        case 'PopContext':
          ss = this.stack[Math.max(0, --depth)];
          break;
        case 'Device_Attribute_Off':
          low = true;
          break;
        case 'Device_Attribute_On':
          low = false;
          break;
        case 'SetColor':
          ss.color = (a << 16) | (b << 8) | c;
          if (ops[off + 8] === 0x40ec5) this.afterTrees = this.length;
          break;
        case 'SetTransPoint':
          ss.tx = low ? 2 * a : a;
          ss.ty = low ? 2 * b : b;
          break;
        case 'SetOffset':
          ss.ox = low ? 2 * a : a;
          ss.oy = low ? 2 * b : b;
          break;
        case 'SetScale':
          ss.sx = a / 100;
          ss.sy = b / 100;
          break;
        case 'SetRotate':
          ss.r = (a * Math.PI) / 180;
          break;
        case 'SetAlpha':
          ss.alpha = clamp(a / 255, 0, 1);
          break;
        case 'LightOn':
          ss.light = true;
          break;
        case 'LightOff':
          ss.light = false;
          break;
        case 'ScreenOn':
          ss.screen = true;
          break;
        case 'ScreenOff':
          ss.screen = false;
          break;
        case 'FillRect':
          if (ss.color === 0 && (view[13] !== -1 || view[11] > 0)) this.edges.push([a, b, c, d]);
          break;
        case 'pactColor4x':
          this.strapAlpha = clamp(d / 65535, 0, 1);
          break;
        case 'pactBindTexture':
          binding = b;
          break;
        case 'pactDrawElements': {
          if (a !== 5 || b !== 390 || !labels[binding]) break;
          this.shieldId = binding;
          this.shield.set(engine.shield);
          const item = this.item(-2);
          item.id = -2;
          item.alpha = 1;
          break;
        }
        case 'pactDrawArrays': {
          if (a !== 5 || c !== 100) break;
          this.hasRope = true;
          this.springId = binding;
          this.spring.set(engine.spring);
          this.vertices.set(engine.vertices);
          const item = this.item(-1);
          item.id = -1;
          item.alpha = this.strapAlpha ?? 1;
          item.prev = null;
          item.x = item.y = 0;
          break;
        }
        case 'DrawImage': {
          const id = ops[off + 5],
            lr = ops[off + 8];
          if (!labels[id] || ss.alpha <= 0 || c <= 0 || d <= 0) break;
          if (lr === 0x3a8e3) break; // Pause is an accessible web button.
          const name = labels[id],
            k = low ? 2 : 1;
          if (id >= 607 && id <= 618) {
            if (lr === 0x40dfb) {
              this.background = id - 607;
              this.dimming = 1 - (ss.color & 255) / 255;
            }
            continue;
          }
          const pivotX = ss.tx + ss.ox,
            pivotY = ss.ty + ss.oy;
          // A pivot can be set before the original renderer switches to a
          // half-resolution sprite (the lamp). Keep it in scene coordinates.
          const u = ((a + c * 0.5) * k - ss.tx) * ss.sx,
            v = ((b + d * 0.5) * k - ss.ty) * ss.sy;
          const cos = Math.cos(ss.r),
            sin = Math.sin(ss.r);
          const x = pivotX + u * cos - v * sin,
            y = pivotY + u * sin + v * cos;
          if (y < -1150 || y > 2100 || x < -760 || x > 1400) break;
          const key = (lr * 1024 + artGroup(id)) * 2 + (ss.sx < 0 ? 1 : 0);
          const item = this.item(key);
          item.id = id;
          item.name = name;
          item.lr = lr;
          item.x = x;
          item.y = y;
          item.w = c * ss.sx * k;
          item.h = d * ss.sy * k;
          item.turn = ss.r;
          item.light = ss.light || ss.screen;
          item.alpha = ss.alpha;
          item.sx = Math.ceil((ops[off + 6] * k) / 2);
          item.sy = Math.ceil((ops[off + 7] * k) / 2);
          item.sw = Math.ceil((c * k) / 2);
          item.sh = Math.ceil((d * k) / 2);
          item.ui =
            lr === 0x3a087
              ? 1
              : (lr >= 0x465d8 && lr < 0x468fc) || (lr >= 0x3dfb4 && lr < 0x3e0e4)
                ? 2
                : 0;
          item.strap = id >= 573 && id <= 584;
          item.tree = lr >= 0x40460 && lr < 0x40cb0;
          item.world =
            (lr >= 0x40460 && lr < 0x40fc2) ||
            id === 642 ||
            id === 643 ||
            id === 635 ||
            id === 636 ||
            id === 637;
          // The original alternate expressions are cut-outs that fit only the
          // corresponding pose. Bind them to its interpolated transform.
          item.face = null;
          item.expression = false;
          if (id === 548 || id === 550 || id === 552) {
            const body = this.items[this.length - 2];
            if (body && body.id >= 500 && body.id <= 546) {
              body.expression = true;
              item.face = body;
            }
          }
          item.prev = null;
          break;
        }
      }
    }
    return this;
  }
  item(key) {
    const i = this.length++;
    const item = this.items[i] ?? (this.items[i] = {});
    let group = this.batches.get(key);
    if (!group) this.batches.set(key, (group = []));
    group.push(item);
    item.key = key;
    item.used = false;
    return item;
  }
  link(previous) {
    // Preserve native draw order. Match moving objects in world coordinates,
    // not by their changing order among visible objects on the two frames.
    const scroll = this.v[3] - previous.v[3];
    for (let i = 0; i < this.length; i++) {
      const cur = this.items[i];
      if (cur.id < 0) continue;
      if (cur.face) {
        cur.prev = cur.face.prev;
        continue;
      }
      const group = previous.batches.get(cur.key);
      if (!group || !group.length) continue;
      let found = null,
        best = 0x7fffffff;
      for (const old of group) {
        if (old.used) continue;
        const dx = old.x - cur.x,
          dy = old.y - cur.y;
        const world = (dy + scroll) * (dy + scroll);
        const d = dx * dx + (cur.world ? world : Math.min(dy * dy, world));
        if (d < best) {
          best = d;
          found = old;
        }
      }
      if (found && best < (cur.world ? 36 * 36 : 400 * 400)) {
        found.used = true;
        cur.prev = found;
      }
    }
  }
}
// Scene state shared by the renderer and input layer. Slots 1–3 are
// hero X/Y and camera, 4 pose, 5 trampoline, 6 pursuer, 7–10 score, pickups
// and gauge, 13–15 capture, boost and finish, 20 movement job, 21–22 draw
// and sound counts, 24–25 tutorial, 26–29 line endpoints, 31 contact lock,
// 33 current chain and 36 earned achievement rewards.
export class Machine {
  constructor({ module = compiled, seed = 1, best = 0, gems = 0, levels = 0 } = {}) {
    this.unknown = 0;
    this.core = new WebAssembly.Instance(module, {
      env: {
        atan2: Math.atan2,
        service: (addr) => {
          this.unknown = addr;
          return 0xeeddf00d;
        },
      },
    }).exports;
    const c = this.core,
      buf = c.memory.buffer;
    this.state = new Int32Array(buf, c.status(), 40);
    this.vertices = new Float32Array(buf, c.strip(), 100);
    this.spring = new Float32Array(buf, c.elastic(), 400);
    this.shield = new Float32Array(buf, c.refraction(), 784);
    this.order = new Uint16Array(buf, c.indices(), 390);
    this.commandList = new Int32Array(buf, c.graphics(), 2400 * 9);
    this.audio = new Int32Array(buf, c.sounds(), 400);
    this.old = new Snapshot();
    this.current = new Snapshot();
    this.reset(seed, best, gems, levels);
  }
  reset(seed, best = 0, gems = 0, levels = 0) {
    this.unknown = 0;
    this.core.ready(seed, best, gems, levels);
    this.refresh();
    this.advance();
    this.old.capture(this);
    this.current.link(this.old);
  }
  refresh() {
    this.core.status();
    if (this.state[17])
      throw Error(
        '游戏逻辑停止 ' +
          this.state[17] +
          ' / ' +
          (this.state[18] >>> 0).toString(16) +
          ' / ' +
          this.state[19].toString(16),
      );
  }
  pointer(what, x, y, field = false, multi = 0, x2 = 0, y2 = 0) {
    this.core.pointer(
      what,
      Math.round(x),
      Math.round(y),
      Number(field),
      multi,
      Math.round(x2),
      Math.round(y2),
    );
    this.refresh();
  }
  cancel() {
    this.core.cancel();
    this.refresh();
  }
  advance() {
    if (this.state[15]) return;
    this.core.frame(DT);
    this.refresh();
    if (this.state[15]) return;
    const tmp = this.old;
    this.old = this.current;
    this.current = tmp.capture(this);
    this.current.link(this.old);
  }
  drain(cb) {
    for (let i = 0; i < this.state[22] * 4; i += 4)
      cb(this.audio[i], this.audio[i + 1], this.audio[i + 2]);
    this.core.drain();
  }
}
