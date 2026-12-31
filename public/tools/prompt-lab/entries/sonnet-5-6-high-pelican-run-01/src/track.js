import * as THREE from 'three';
import { V, TAU, clamp, lerp, smooth } from './util.js';

export const WATER_Y = -0.65;
export const RIVER_ANGLE = 2.36;
export const POND_R = 41;
const riverDir = { x: Math.cos(RIVER_ANGLE), z: Math.sin(RIVER_ANGLE) };

export function riverDistance(x, z) {
  const along = x * riverDir.x + z * riverDir.z;
  if (along < 20) return 999;
  return Math.abs(x * riverDir.z - z * riverDir.x);
}

function baseHeight(x, z) {
  return (
    0.55 +
    0.72 * Math.sin(x * 0.055 + 1.1) * Math.cos(z * 0.047) +
    0.34 * Math.sin((x - z) * 0.036 + 2)
  );
}

export function groundHeight(x, z) {
  let h = baseHeight(x, z);
  const r = Math.hypot(x, z);
  h = lerp(h, -1.6, 1 - smooth(34, 43, r));
  const rd = riverDistance(x, z);
  if (rd < 7) h = lerp(h, -1.6, 1 - smooth(3.4, 6.6, rd));
  return h;
}

/** 路面高度：过河处抬起成拱桥。 */
export function roadHeight(x, z) {
  const rd = riverDistance(x, z);
  const bump = rd < 10 ? 0.5 + 0.5 * Math.cos((Math.PI * rd) / 10) : 0;
  return baseHeight(x, z) + 1.55 * bump + 0.04;
}

export class Track {
  constructor() {
    const radii = [72, 66, 80, 77, 59, 68, 84, 78, 62, 70, 83, 71];
    const pts = radii.map((r, i) => {
      const a = (i / radii.length) * TAU;
      return V(Math.cos(a) * r, 0, Math.sin(a) * r);
    });
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    curve.arcLengthDivisions = 2400;
    this.length = curve.getLength();
    this.N = 1600;
    this.pts = curve.getSpacedPoints(this.N).slice(0, this.N);
    this.tan = this.pts.map((_, i) =>
      V().subVectors(this.pts[(i + 1) % this.N], this.pts[(i - 1 + this.N) % this.N]).normalize(),
    );
  }

  wrap(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  /** 从 a 到 b 的最短有向距离。 */
  delta(a, b) {
    const L = this.length;
    let d = this.wrap(b - a);
    if (d > L / 2) d -= L;
    return d;
  }

  tangent(s, out = V()) {
    const u = (this.wrap(s) / this.length) * this.N;
    const i = Math.floor(u) % this.N;
    return out.copy(this.tan[i]).lerp(this.tan[(i + 1) % this.N], u - Math.floor(u)).normalize();
  }

  /** 沿路程 s、横向偏移 d（右为正）的水平坐标。 */
  pos(s, d = 0, out = V()) {
    const u = (this.wrap(s) / this.length) * this.N;
    const i = Math.floor(u) % this.N;
    const f = u - Math.floor(u);
    out.copy(this.pts[i]).lerp(this.pts[(i + 1) % this.N], f);
    const t = this.tangent(s, _t);
    out.x += -t.z * d;
    out.z += t.x * d;
    return out;
  }

  yaw(s) {
    const t = this.tangent(s, _t);
    return Math.atan2(t.x, t.z);
  }

  /** 路面上的世界坐标。 */
  road(s, d = 0, out = V()) {
    this.pos(s, d, out);
    const cx = out.x;
    const cz = out.z;
    out.y = roadHeight(cx, cz);
    return out;
  }

  /** 到路中线的最近距离和有向偏移。 */
  nearest(x, z) {
    let best = 1e9;
    let bi = 0;
    for (let i = 0; i < this.N; i += 8) {
      const p = this.pts[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    for (let k = -8; k <= 8; k++) {
      const i = (bi + k + this.N) % this.N;
      const p = this.pts[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    const p = this.pts[bi];
    const t = this.tan[bi];
    const side = (x - p.x) * -t.z + (z - p.z) * t.x;
    return { dist: Math.sqrt(best), side: clamp(side, -999, 999), s: (bi / this.N) * this.length };
  }
}

const _t = V();
