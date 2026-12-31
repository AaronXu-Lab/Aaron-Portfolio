/** 电线、电线杆和线下的小镇：每小节一段，循环复用；整段随路线做剪切变形，衔接处始终对齐。 */
import * as THREE from '../vendor/three.min.js';
import { Sculpt } from './geo.js';
import { atmos } from './shade.js';
import { BAR, WIRE_H, SAG, LANES, laneX, poleX, poleY } from './score.js';

const BEHIND = 2, AHEAD = 10;
export const SPANS = BEHIND + AHEAD + 1;

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 小镇在谷底，两侧房子沿山坡往上叠 */
const rise = (x) => step(12, 62, Math.abs(x)) * 13;

const WALLS = ['#fbeed6', '#f7dcc0', '#f3c9b0', '#e9e4da', '#f6d58f', '#cfe0dc', '#e7b7a2'];
const ROOFS = ['#d8674a', '#c9563f', '#e08a55', '#3f7f8c', '#2f6478', '#b9504a', '#55688f'];
const GREENS = ['#5f9e5a', '#7bb05a', '#4c8a60', '#93b954', '#3f7d63'];

function house(s, rand, x, z, w, d, h, face) {
  const y = rise(x) - 0.4;
  const wall = WALLS[(rand() * WALLS.length) | 0], roof = ROOFS[(rand() * ROOFS.length) | 0];
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = y + h, k = [0.7, 0.7, 1, 1];
  s.quad([x1, y, z1], [x1, y, z0], [x1, t, z0], [x1, t, z1], wall, {}, k);
  s.quad([x0, y, z0], [x0, y, z1], [x0, t, z1], [x0, t, z0], wall, {}, k);
  s.quad([x0, y, z1], [x1, y, z1], [x1, t, z1], [x0, t, z1], wall, {}, k);
  s.quad([x1, y, z0], [x0, y, z0], [x0, t, z0], [x1, t, z0], wall, {}, k);
  const o = 0.42, r = t + 1.1 + rand() * 0.9;
  if (rand() < 0.8) {
    if (rand() < 0.5) {
      // 屋脊沿 x
      s.quad([x0 - o, t - 0.22, z1 + o], [x1 + o, t - 0.22, z1 + o], [x1 + o, r, z], [x0 - o, r, z], roof, {}, [0.86, 0.86, 1.08, 1.08]);
      s.quad([x1 + o, t - 0.22, z0 - o], [x0 - o, t - 0.22, z0 - o], [x0 - o, r, z], [x1 + o, r, z], roof, {}, [0.86, 0.86, 1.08, 1.08]);
      s.tri([x1, t, z1], [x1, t, z0], [x1, r - 0.1, z], wall).tri([x0, t, z0], [x0, t, z1], [x0, r - 0.1, z], wall);
      s.box([x, r, z], [w + o * 2, 0.14, 0.2], '#fff0dc');
      for (let i = 1; i < 4; i++) for (const e of [-1, 1]) { const u = i / 4; s.box([x, r + (t - 0.22 - r) * u + 0.03, z + e * (d / 2 + o) * u], [w + o * 2, 0.05, 0.09], roof); }
    } else {
      s.quad([x1 + o, t - 0.22, z1 + o], [x1 + o, t - 0.22, z0 - o], [x, r, z0 - o], [x, r, z1 + o], roof, {}, [0.86, 0.86, 1.08, 1.08]);
      s.quad([x0 - o, t - 0.22, z0 - o], [x0 - o, t - 0.22, z1 + o], [x, r, z1 + o], [x, r, z0 - o], roof, {}, [0.86, 0.86, 1.08, 1.08]);
      s.tri([x0, t, z1], [x1, t, z1], [x, r - 0.1, z1], wall).tri([x1, t, z0], [x0, t, z0], [x, r - 0.1, z0], wall);
      s.box([x, r, z], [0.2, 0.14, d + o * 2], '#fff0dc');
      for (let i = 1; i < 4; i++) for (const e of [-1, 1]) { const u = i / 4; s.box([x + e * (w / 2 + o) * u, r + (t - 0.22 - r) * u + 0.03, z], [0.09, 0.05, d + o * 2], roof); }
    }
    if (rand() < 0.7) { const cx = x + w * 0.24, cz = z + d * 0.2; s.box([cx, r - 0.1, cz], [0.5, 1.3, 0.5], '#e8d2b8').box([cx, r + 0.58, cz], [0.64, 0.12, 0.64], '#b0604a'); }
  } else {
    // 平顶：女儿墙、水箱、晾衣绳
    s.quad([x0, t, z1], [x1, t, z1], [x1, t, z0], [x0, t, z0], '#cdbfae');
    for (const [bx, bz, bw, bd] of [[x, z1, w, 0.2], [x, z0, w, 0.2], [x0, z, 0.2, d], [x1, z, 0.2, d]]) s.box([bx, t + 0.22, bz], [bw + 0.1, 0.5, bd + 0.1], wall);
    s.tube([x - w * 0.25, t, z - d * 0.2], [x - w * 0.25, t + 1.2, z - d * 0.2], 0.55, '#7fb3b8', 0.55, 12);
    s.tube([x - w * 0.25, t + 1.2, z - d * 0.2], [x - w * 0.25, t + 1.55, z - d * 0.2], 0.62, '#5d8f97', 0.08, 12);
    s.tube([x + w * 0.4, t, z - d * 0.3], [x + w * 0.4, t + 1.5, z - d * 0.3], 0.04, '#6b5d58').tube([x + w * 0.4, t, z + d * 0.35], [x + w * 0.4, t + 1.5, z + d * 0.35], 0.04, '#6b5d58');
    const cl = ['#ffffff', '#f0604d', '#4a93ee', '#f5cf4a'];
    for (let i = 0; i < 4; i++) s.box([x + w * 0.4, t + 1.08, z - d * 0.22 + i * d * 0.15], [0.03, 0.7, d * 0.11], cl[(rand() * 4) | 0]);
  }
  // 窗：街面、车头与车尾三个方向
  const floors = Math.max(1, Math.floor(h / 2.5)), win = (px, py, pz, axis, dirn) => {
    const g = rand() < 0.62 ? 0.6 + rand() * 0.5 : 0, hw = 0.42, hh = 0.55, e = 0.03 * dirn, col = g ? '#6d8fa0' : '#55788c';
    if (axis === 'x') {
      s.box([px + e, py - hh - 0.06, pz], [0.18, 0.1, hw * 2 + 0.24], '#fffaf0');
      dirn > 0 ? s.quad([px + e, py - hh, pz + hw], [px + e, py - hh, pz - hw], [px + e, py + hh, pz - hw], [px + e, py + hh, pz + hw], col, { aGlow: g }) : s.quad([px + e, py - hh, pz - hw], [px + e, py - hh, pz + hw], [px + e, py + hh, pz + hw], [px + e, py + hh, pz - hw], col, { aGlow: g });
    } else {
      s.box([px, py - hh - 0.06, pz + e], [hw * 2 + 0.24, 0.1, 0.18], '#fffaf0');
      dirn > 0 ? s.quad([px - hw, py - hh, pz + e], [px + hw, py - hh, pz + e], [px + hw, py + hh, pz + e], [px - hw, py + hh, pz + e], col, { aGlow: g }) : s.quad([px + hw, py - hh, pz + e], [px - hw, py - hh, pz + e], [px - hw, py + hh, pz + e], [px + hw, py + hh, pz + e], col, { aGlow: g });
    }
  };
  for (let f = 0; f < floors; f++) {
    const wy = y + 1.75 + f * 2.45;
    if (wy + 0.6 > t) break;
    for (const u of [-0.27, 0.27]) {
      win(face > 0 ? x1 : x0, wy, z + d * u, 'x', face);
      win(x + w * u, wy, z0, 'z', -1);
      win(x + w * u, wy, z1, 'z', 1);
    }
  }
  if (Math.abs(x) < 14) {
    const fx = face > 0 ? x1 : x0, aw = ['#f0604d', '#3f9b96', '#f5b84a'][(rand() * 3) | 0];
    s.quad([fx, y + 3.0, z - 1.3], [fx, y + 3.0, z + 1.3], [fx + face * 1.0, y + 2.55, z + 1.3], [fx + face * 1.0, y + 2.55, z - 1.3], aw);
  }
}

const blob = new THREE.IcosahedronGeometry(1, 1);
function tree(s, rand, x, z, size, y = rise(x)) {
  const g = new THREE.Color(GREENS[(rand() * GREENS.length) | 0]), c = new THREE.Color();
  s.tube([x, y - 0.3, z], [x, y + size * 1.3, z], size * 0.13, '#8a6248', size * 0.08, 6);
  const top = y + size * 2.6;
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = rand() * 7, r = size * (0.95 - i * 0.18);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * size * 0.4, y + size * (1.45 + i * 0.52), z + Math.sin(a) * size * 0.4), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, a * 2, 0)), new THREE.Vector3(r, r * 0.86, r));
    s.add(blob, (px, py) => c.copy(g).multiplyScalar(0.62 + 0.6 * step(y + size * 0.7, top, py)), m, { aLeaf: 1 });
  }
}

function chunkGeometry(seed) {
  const rand = rng(seed * 977 + 13), s = new Sculpt(['aGlow', 'aLeaf']);
  // 地面：中央绿化带、两侧车道、人行道、山坡草地
  const strip = (x0, x1, color, y0 = 0, y1 = y0, leaf = 0) => s.quad([x0, y0, BAR], [x1, y1, BAR], [x1, y1, 0], [x0, y0, 0], color, { aLeaf: leaf });
  strip(-1.5, 1.5, '#8cba62', 0.12, 0.12, 0.6);
  for (const e of [-1, 1]) {
    const S = (a, b, c, ya, yb, leaf) => (e > 0 ? strip(a, b, c, ya, yb, leaf) : strip(-b, -a, c, yb, ya, leaf));
    S(1.5, 1.7, '#f0e6d4', 0.14, 0.14);
    S(1.7, 5.2, '#8d8794', 0, 0);
    S(5.2, 6.8, '#e6d3bb', 0.12, 0.12);
    S(6.8, 12, '#a3c06f', 0.05, 0, 0.6);
    let a = 12;
    for (const b of [20, 28, 36, 44, 52, 62, 80, 130]) { S(a, b, ['#9dbb6c', '#94b56a', '#8aae68', '#7fa666', '#749c64', '#6a9262', '#628a60', '#5c8460'][[20, 28, 36, 44, 52, 62, 80, 130].indexOf(b)], rise(a), rise(b), 0.7); a = b; }
    for (let i = 0; i < 4; i++) s.quad([e * 3.45 - 0.06, 0.02, i * 4 + 2.6], [e * 3.45 + 0.06, 0.02, i * 4 + 2.6], [e * 3.45 + 0.06, 0.02, i * 4 + 0.8], [e * 3.45 - 0.06, 0.02, i * 4 + 0.8], '#fff6e0');
  }
  if (seed % 3 === 0) for (const e of [-1, 1]) for (let i = 0; i < 5; i++) s.quad([e * 3.45 - 1.55 + i * 0.7, 0.025, 9.6], [e * 3.45 - 1.2 + i * 0.7, 0.025, 9.6], [e * 3.45 - 1.2 + i * 0.7, 0.025, 7], [e * 3.45 - 1.55 + i * 0.7, 0.025, 7], '#fffaf0');
  // 绿化带里的灌木与花
  for (let i = 0; i < 9; i++) {
    const x = (rand() - 0.5) * 2.1, z = 1 + rand() * 14, r = 0.24 + rand() * 0.3, c = new THREE.Color(GREENS[(rand() * 5) | 0]);
    s.add(blob, c, new THREE.Matrix4().compose(new THREE.Vector3(x, 0.2, z), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.8, r)), { aLeaf: 1 });
    for (let j = 0; j < 3; j++) s.box([x + (rand() - 0.5) * r * 1.4, 0.2 + r * 0.72, z + (rand() - 0.5) * r * 1.4], [0.1, 0.1, 0.1], ['#ff8f7a', '#ffd35c', '#ffffff'][(rand() * 3) | 0]);
  }
  for (const e of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = 4 + i * 8;
      if (rand() < 0.84) house(s, rand, e * (10.2 + rand() * 0.8), z, 5.6 + rand(), 5.6 + rand() * 1.2, 3.4 + rand() * 2.9, -e);
      else for (let t = 0; t < 3; t++) tree(s, rand, e * (8.6 + rand() * 4), z - 3 + t * 2.6, 0.95 + rand() * 0.6);
      if (rand() < 0.72) tree(s, rand, e * 6.2, i * 8 + 0.2, 0.62 + rand() * 0.3, 0.05);
      house(s, rand, e * (19.5 + rand() * 2), z + rand() * 1.6 - 0.8, 6 + rand() * 1.5, 5.4 + rand() * 1.4, 3.6 + rand() * 3, -e);
      if (rand() < 0.66) house(s, rand, e * (30 + rand() * 3), z + rand() * 2 - 1, 6.5, 5.6 + rand(), 3.6 + rand() * 2.6, -e);
      if (rand() < 0.4) house(s, rand, e * (42 + rand() * 4), z + rand() * 2 - 1, 7, 6, 4 + rand() * 2, -e);
      tree(s, rand, e * (15 + rand() * 1.4), z + rand() * 6 - 3, 1 + rand() * 0.8);
      tree(s, rand, e * (25.4 + rand() * 1.8), z + rand() * 6 - 3, 1.2 + rand() * 0.9);
      for (let t = 0; t < 3; t++) tree(s, rand, e * (36 + rand() * 40), z + rand() * 8 - 4, 1.6 + rand() * 1.4);
    }
    // 路灯
    const lx = e * 5.5, lz = 8;
    s.tube([lx, 0, lz], [lx, 4.1, lz], 0.07, '#4a5560', 0.05, 6).bend([[lx, 4.1, lz], [lx - e * 0.4, 4.45, lz], [lx - e * 1.0, 4.5, lz]], 0.045, '#4a5560', 6);
    s.ball([lx - e * 1.05, 4.38, lz], 0.2, '#fff2cc', [1, 0.7, 1], { aGlow: 1.6 });
  }
  return s.build();
}

function poleGeometry() {
  const s = new Sculpt(['aGlow', 'aLeaf']), H = WIRE_H, wood = '#8d6b55', woodD = '#6f5243';
  s.tube([0, -0.5, 0], [0, H - 0.2, 0], 0.17, wood, 0.115, 12);
  s.box([0, H - 0.29, 0], [4.1, 0.17, 0.15], woodD);
  s.box([0, H - 1.25, 0], [2.5, 0.13, 0.13], woodD);
  for (const e of [-1, 1]) s.tube([0, H - 1.0, 0.08], [e * 1.15, H - 0.36, 0.08], 0.035, '#5b6470', 0.035, 6);
  for (const y of [H - 0.29, H - 1.25]) s.tube([0, y, 0], [0, y + 0.001, 0], 0.16, '#5b6470');
  LANES.forEach((lane, i) => {
    const x = laneX(i);
    s.tube([x, H - 0.21, 0], [x, H - 0.13, 0], 0.045, '#f7f2ea', 0.045, 10);
    s.ball([x, H - 0.105, 0], 0.088, lane.color, [1, 0.62, 1]);
    s.tube([x, H - 0.09, 0], [x, H - 0.03, 0], 0.052, lane.color, 0.04, 10);
  });
  for (const x of [-1.05, 1.05]) s.ball([x, H - 1.12, 0], 0.07, '#f7f2ea');
  // 变压器与脚钉
  s.tube([0.34, H - 3.1, 0], [0.34, H - 2.1, 0], 0.25, '#9fb0b4', 0.25, 14).tube([0.34, H - 2.1, 0], [0.34, H - 2.02, 0], 0.27, '#7f9296', 0.27, 14);
  for (let i = 0; i < 9; i++) s.tube([i % 2 ? 0.14 : -0.14, 2 + i * 0.42, 0], [i % 2 ? 0.32 : -0.32, 2 + i * 0.42, 0], 0.016, '#5b6470', 0.016, 5);
  s.box([0, 1.7, 0.17], [0.3, 0.4, 0.02], '#f5cf4a');
  return s.build();
}

const WIRE_SEG = 28, WIRE_RAD = 6;
function wireGeometry() {
  const pos = [], nor = [], col = [], lane = [], idx = [], c = new THREE.Color(), dark = new THREE.Color('#2a2735');
  LANES.forEach((L, i) => {
    c.set(L.color).lerp(dark, 0.42);
    const base = pos.length / 3;
    for (let a = 0; a <= WIRE_SEG; a++) for (let b = 0; b <= WIRE_RAD; b++) {
      const t = a / WIRE_SEG, r = (b / WIRE_RAD) * Math.PI * 2;
      pos.push(laneX(i), WIRE_H - SAG * 4 * t * (1 - t), t * BAR);
      nor.push(Math.cos(r), Math.sin(r), 0);
      col.push(c.r, c.g, c.b);
      lane.push(i);
    }
    const w = WIRE_RAD + 1;
    for (let a = 0; a < WIRE_SEG; a++) for (let b = 0; b < WIRE_RAD; b++) { const o = base + a * w + b; idx.push(o, o + 1, o + w, o + w, o + 1, o + w + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 1));
  g.setIndex(idx);
  return g;
}

export function createTown(scene, low) {
  const solid = atmos(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { snow: true, glow: true, leaf: true });
  const uWire = {
    uSpan: { value: 0 },                            // 骑行所在的跨
    uPress: { value: new THREE.Vector3(0.5, 0, 2) }, // 承重点 t、深度、线号（可为小数）
    uPluck: { value: new Array(5).fill(0) },
    uPluckT: { value: new Array(5).fill(0) },
  };
  const wireMat = atmos(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    rim: 0.3, fog: 0.55, uniforms: uWire, key: 'wire',
    vertexHead: 'attribute float aLane; uniform float uPluck[5]; uniform float uPluckT[5]; uniform vec3 uPress; uniform float uSpan;',
    vertex: `{
      float t = position.z / ${BAR.toFixed(1)};
      vec4 w = modelMatrix * vec4(position, 1.0);
      transformed += normal * (0.0135 + distance(w.xyz, cameraPosition) * 0.00085);
      float here = 1.0 - step(0.5, abs(modelMatrix[3][2] / ${BAR.toFixed(1)} - uSpan));
      float c = clamp(uPress.x, 0.001, 0.999);
      transformed.y -= here * uPress.y * 4.0 * c * (1.0 - c) * min(t / c, (1.0 - t) / (1.0 - c)) * max(0.0, 1.0 - abs(aLane - uPress.z));
      int L = int(aLane + 0.5);
      transformed.y += uPluck[L] * sin(uPluckT[L]) * sin(t * 3.14159 * 3.0) * (0.35 + 0.65 * here);
    }`,
  });
  const variants = Array.from({ length: low ? 5 : 7 }, (_, i) => chunkGeometry(i + 1));
  const pole = poleGeometry(), wire = wireGeometry();
  const spans = Array.from({ length: SPANS }, () => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const ground = new THREE.Mesh(variants[0], solid), post = new THREE.Mesh(pole, solid), lines = new THREE.Mesh(wire, wireMat);
    ground.receiveShadow = ground.castShadow = true;
    post.castShadow = post.receiveShadow = true;
    // 电线会被压弯和拨动，不参与视锥剔除
    lines.frustumCulled = false;
    group.add(ground, post, lines);
    scene.add(group);
    return { group, ground, post, k: null };
  });

  /* 街上的小车 */
  const car = new Sculpt(['aGlow', 'aLeaf']);
  car.box([0, 0.55, 0], [1.5, 0.55, 3.0], '#ffffff').box([0, 1.02, -0.15], [1.3, 0.5, 1.7], '#ffffff').box([0, 1.02, -0.15], [1.34, 0.32, 1.45], '#4b6a7c').box([0, 1.02, -0.15], [1.1, 0.32, 1.74], '#4b6a7c').box([0, 1.29, -0.15], [1.25, 0.06, 1.6], '#ffffff');
  for (const x of [-0.72, 0.72]) for (const z of [-0.95, 0.95]) car.tube([x - 0.1, 0.32, z], [x + 0.1, 0.32, z], 0.32, '#2b2a33', 0.32, 12);
  for (const x of [-0.5, 0.5]) { car.box([x, 0.6, 1.5], [0.28, 0.16, 0.05], '#fff3cf', { aGlow: 2 }); car.box([x, 0.6, -1.5], [0.28, 0.14, 0.05], '#ff5a48', { aGlow: 0.5 }); }
  const CARS = 9;
  const carMesh = new THREE.InstancedMesh(car.build(), atmos(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: true, leaf: true }), CARS);
  carMesh.frustumCulled = false;
  const cars = Array.from({ length: CARS }, (_, i) => {
    carMesh.setColorAt(i, new THREE.Color(['#f0604d', '#f5cf4a', '#4a93ee', '#fff4e0', '#4fb88a', '#f59a3c'][i % 6]));
    return { z: -20 + i * 21, dir: i % 2 ? -1 : 1, v: 4 + (i * 1.7) % 4.5 };
  });
  scene.add(carMesh);

  /* 云 */
  const cloudGeo = (() => {
    const s = new Sculpt();
    for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -0.12, 0.1, 0.74], [-1.05, -0.15, 0, 0.7], [0.45, 0.38, -0.1, 0.72], [-0.5, 0.25, 0.1, 0.62], [1.8, -0.28, 0, 0.45], [-1.75, -0.3, 0, 0.42]]) s.add(new THREE.SphereGeometry(r, 16, 11), '#ffffff', new THREE.Matrix4().makeScale(1, 0.72, 0.8).setPosition(x, y, z));
    return s.build();
  })();
  const cloudMat = atmos(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.28 }), { fog: 0.42, rim: 0.3 });
  const CLOUDS = 13, r0 = rng(5);
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUDS);
  clouds.frustumCulled = false;
  const puffs = Array.from({ length: CLOUDS }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (9 + r0() * 62), y: 21 + r0() * 24, z: (i / CLOUDS) * 260, s: 2.2 + r0() * 3.4, v: 0.3 + r0() * 0.6 }));
  scene.add(clouds);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const wrap = (v, n) => ((v % n) + n) % n;

  return {
    wire: uWire, solid, cloudMat,
    update(s, dt) {
      const k0 = Math.floor(s / BAR) - BEHIND;
      for (let i = 0; i < SPANS; i++) {
        const k = k0 + i, span = spans[wrap(k, SPANS)];
        // 阴影范围只有身前身后约 17 米，远处的房子不必再画一遍
        span.ground.castShadow = span.post.castShadow = k >= k0 + 1 && k <= k0 + 4;
        if (span.k === k) continue;
        span.k = k;
        const x = poleX(k), y = poleY(k);
        span.group.matrix.set(1, 0, (poleX(k + 1) - x) / BAR, x, 0, 1, (poleY(k + 1) - y) / BAR, y, 0, 0, 1, k * BAR, 0, 0, 0, 1);
        span.group.updateMatrixWorld(true);
        span.ground.geometry = variants[wrap(k * 3 + Math.floor(k / 5), variants.length)];
      }
      cars.forEach((c, i) => {
        c.z += c.dir * c.v * dt;
        const rel = wrap(c.z - s + 30, 190) - 30, z = s + rel, k = Math.floor(z / BAR), t = z / BAR - k;
        c.z = z;
        const ax = poleX(k), bx = poleX(k + 1), ay = poleY(k), by = poleY(k + 1), yaw = Math.atan2(bx - ax, BAR);
        q.setFromAxisAngle(up, yaw + (c.dir < 0 ? Math.PI : 0));
        carMesh.setMatrixAt(i, m.compose(p.set(ax + (bx - ax) * t - c.dir * (i % 4 < 2 ? 2.6 : 4.2), ay + (by - ay) * t + 0.02, z), q, sc.set(1, 1, 1)));
      });
      carMesh.instanceMatrix.needsUpdate = true;
      puffs.forEach((c, i) => {
        c.z += c.v * dt;
        const z = s + wrap(c.z - s * 0.72 + 40, 260) - 40;
        clouds.setMatrixAt(i, m.compose(p.set(c.x, c.y, z), q.identity(), sc.set(c.s, c.s * 0.8, c.s)));
      });
      clouds.instanceMatrix.needsUpdate = true;
    },
  };
}
