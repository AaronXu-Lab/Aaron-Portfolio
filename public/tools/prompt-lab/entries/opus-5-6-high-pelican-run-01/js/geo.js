/** 造型工具：放样、分色合并、骨骼摆放 */
import * as THREE from '../vendor/three.min.js';

const tmpColor = new THREE.Color();

/** 收集若干几何体，烘焙顶点色后合并成一个；extra 为附加的逐顶点标量属性名 */
export class Sculpt {
  constructor(extra = []) {
    this.pos = []; this.nor = []; this.col = []; this.idx = [];
    this.extra = Object.fromEntries(extra.map((name) => [name, []]));
  }
  /** color 可为颜色或 (x,y,z) => 颜色 */
  add(geometry, color, matrix, extra = {}) {
    const g = geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position, n = g.attributes.normal, base = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      this.pos.push(x, y, z);
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      tmpColor.set(typeof color === 'function' ? color(x, y, z) : color);
      this.col.push(tmpColor.r, tmpColor.g, tmpColor.b);
      for (const name in this.extra) this.extra[name].push(extra[name] ?? 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    g.dispose();
    return this;
  }
  /** 四边形面片，a b c d 逆时针 */
  quad(a, b, c, d, color, extra = {}, shade = [1, 1, 1, 1]) {
    const base = this.pos.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    tmpColor.set(color);
    [a, b, c, d].forEach((p, i) => {
      this.pos.push(...p); this.nor.push(nx / l, ny / l, nz / l);
      this.col.push(tmpColor.r * shade[i], tmpColor.g * shade[i], tmpColor.b * shade[i]);
      for (const name in this.extra) this.extra[name].push(extra[name] ?? 0);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }
  tri(a, b, c, color, extra = {}) { return this.quad(a, b, c, c, color, extra); }
  /** 圆管：a → b */
  tube(a, b, r, color, r2 = r, seg = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const m = new THREE.Matrix4().compose(A.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r2, r, d.length(), seg), color, m);
  }
  /** 折线弯管 */
  bend(points, r, color, seg = 8) {
    for (let i = 0; i < points.length - 1; i++) {
      this.tube(points[i], points[i + 1], r, color, r, seg);
      if (i) this.ball(points[i], r * 1.02, color);
    }
    return this;
  }
  ball(p, r, color, scale = [1, 1, 1], extra) {
    return this.add(new THREE.SphereGeometry(r, r < 0.03 ? 8 : 12, r < 0.03 ? 6 : 9), color, new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion(), new THREE.Vector3(...scale)), extra);
  }
  box(p, size, color, extra, rot = [0, 0, 0]) {
    return this.add(new THREE.BoxGeometry(...size), color, new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)), extra);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    for (const name in this.extra) g.setAttribute(name, new THREE.Float32BufferAttribute(this.extra[name], 1));
    g.setIndex(this.idx);
    return g;
  }
}

/**
 * 矢状面放样：截面沿 y-z 平面内的曲线排布，横轴恒为 x，截面不会拧转。
 * ring: { y, z, x?, rx, up, down }，up / down 分别是上下半径。
 */
export class Loft {
  constructor(rings, seg) {
    this.rings = rings; this.seg = seg;
    const g = (this.geometry = new THREE.BufferGeometry());
    const count = (rings + 1) * (seg + 1);
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    const idx = [];
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    g.setIndex(idx);
  }
  /** at(u) → ring */
  shape(at) {
    const { rings, seg, pos, nor } = this, P = pos.array, N = nor.array, w = seg + 1;
    const list = [];
    for (let i = 0; i <= rings; i++) list.push(at(i / rings));
    for (let i = 0; i <= rings; i++) {
      const r = list[i], p = list[Math.max(0, i - 1)], n = list[Math.min(rings, i + 1)];
      const ty = n.y - p.y, tz = n.z - p.z, l = Math.hypot(ty, tz) || 1;
      const ny = tz / l, nz = -ty / l;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), h = sa > 0 ? r.up : r.down;
        const o = (i * w + j) * 3;
        P[o] = (r.x || 0) + r.rx * ca; P[o + 1] = r.y + ny * h * sa; P[o + 2] = r.z + nz * h * sa;
      }
    }
    // 由相邻差分求法线，接缝处首尾同值
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const o = (i * w + j) * 3;
      const l = (i * w + ((j - 1 + seg) % seg)) * 3, r = (i * w + ((j + 1) % seg)) * 3;
      const d = (Math.max(0, i - 1) * w + j) * 3, u = (Math.min(rings, i + 1) * w + j) * 3;
      const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2];
      const bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const k = Math.hypot(x, y, z) || 1;
      N[o] = x / k; N[o + 1] = y / k; N[o + 2] = z / k;
    }
    pos.needsUpdate = nor.needsUpdate = true;
    return this;
  }
  paint(fn) {
    const P = this.pos.array, out = new Float32Array(P.length), w = this.seg + 1;
    for (let i = 0; i <= this.rings; i++) for (let j = 0; j <= this.seg; j++) {
      const o = (i * w + j) * 3;
      tmpColor.set(fn(i / this.rings, Math.sin((j / this.seg) * Math.PI * 2)));
      out[o] = tmpColor.r; out[o + 1] = tmpColor.g; out[o + 2] = tmpColor.b;
    }
    this.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
    return this;
  }
}

/** 一维 Catmull-Rom 采样，keys 为等长数组的数组 */
export function spline(keys, u, out) {
  const n = keys.length - 1, f = Math.min(Math.max(u, 0), 0.99999) * n, i = Math.floor(f), t = f - i;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n, i + 2)];
  for (let k = 0; k < p1.length; k++) {
    const a = p0[k], b = p1[k], c = p2[k], d = p3[k];
    out[k] = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  }
  return out;
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
/** 单位长骨骼（沿 +z）摆到 a → b */
export function placeBone(mesh, a, b, hint) {
  _z.subVectors(b, a);
  const len = _z.length() || 1e-4;
  _z.divideScalar(len);
  _x.crossVectors(hint, _z).normalize();
  _y.crossVectors(_z, _x);
  _m.makeBasis(_x, _y, _z);
  mesh.quaternion.setFromRotationMatrix(_m);
  mesh.position.copy(a);
  mesh.scale.set(1, 1, len);
}
const _d = new THREE.Vector3(), _p = new THREE.Vector3();
/** 两段骨骼 IK：返回关节位置写入 out；够不着时沿直线伸直 */
export function solveJoint(a, target, l1, l2, pole, out) {
  _d.subVectors(target, a);
  const d = Math.min(Math.max(_d.length(), 0.02), (l1 + l2) * 0.999);
  _d.normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return out.copy(a).addScaledVector(_d, l1 * c).addScaledVector(_p, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
}
