import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _c = new THREE.Color();

/** 把几何体转成带顶点色的非索引几何体，便于合批。 */
export function paint(geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  _c.set(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = _c.r;
    arr[i * 3 + 1] = _c.g;
    arr[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

export function matrixOf(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  const sv = typeof s === 'number' ? V(s, s, s) : V(...s);
  return new THREE.Matrix4().compose(V(...p), _q.clone(), sv);
}

/** 上色并摆放，返回新几何体。 */
export function part(geometry, color, p, r, s) {
  const g = paint(geometry, color);
  if (p || r || s) g.applyMatrix4(matrixOf(p, r, s));
  return g;
}

export function merge(list) {
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  return g;
}

/** 按空间分区合批：少量 draw call，同时保留视锥裁剪。 */
export class Batch {
  constructor(cell = 0) {
    this.cell = cell;
    this.map = new Map();
    this.base = null;
  }
  /** 之后 add 的几何体都先叠加这个整体变换。 */
  at(matrix) {
    this.base = matrix;
    return this;
  }
  add(geometry, color, p, r, s) {
    const g = part(geometry, color, p, r, s);
    if (this.base) g.applyMatrix4(this.base);
    this.push(g);
    return this;
  }
  push(g) {
    let key = 0;
    if (this.cell) {
      g.computeBoundingBox();
      const b = g.boundingBox;
      key = `${Math.floor((b.min.x + b.max.x) / 2 / this.cell)},${Math.floor((b.min.z + b.max.z) / 2 / this.cell)}`;
    }
    if (!this.map.has(key)) this.map.set(key, []);
    this.map.get(key).push(g);
  }
  build(material, { cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const list of this.map.values()) {
      const mesh = new THREE.Mesh(merge(list), material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.map.clear();
    return group;
  }
}

/** 两点之间的圆柱。 */
export function strut(a, b, r1, r2 = r1, seg = 8) {
  const d = V().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** 参数曲面：fn(u, v, target)，u、v 均在 [0,1]。 */
export function loft(nu, nv, fn, flip = false) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const idx = [];
  const t = V();
  let k = 0;
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      fn(i / nu, j / nv, t);
      pos[k++] = t.x;
      pos[k++] = t.y;
      pos[k++] = t.z;
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
      else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 可每帧重写顶点的 loft 网格。 */
export function updateLoft(g, nu, nv, fn) {
  const p = g.attributes.position;
  const t = V();
  let k = 0;
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      fn(i / nu, j / nv, t);
      p.setXYZ(k++, t.x, t.y, t.z);
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
