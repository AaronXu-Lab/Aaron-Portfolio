/** 自行车：车架、可转向前叉、辐条轮、按齿比联动的曲柄和逐节链条。车头朝 +z，+x 是骑手左手边。 */
import * as THREE from '../vendor/three.min.js';
import { Sculpt } from './geo.js';
import { atmos } from './shade.js';

export const WHEEL_R = 0.34;
export const REAR_Z = -0.5;
export const FRONT_Z = 0.56;
export const BB = new THREE.Vector3(0, 0.31, -0.05);
export const CRANK = 0.16;
export const PEDAL_X = 0.135;
export const GRIP = new THREE.Vector3(0.25, 1.04, 0.2);
const RING_R = 0.1;
const COG_R = 0.028;
const DRIVE_X = -0.062;

const PAINT = '#1f8a8c', PAINT_2 = '#f4ead6', METAL = '#c9ced6', DARK = '#2a2c36', LEATHER = '#a4582f', TIRE = '#efe2c6';

function wheel(material) {
  const s = new Sculpt();
  const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  s.add(new THREE.TorusGeometry(WHEEL_R - 0.021, 0.021, 10, 56), TIRE, turn);
  s.add(new THREE.TorusGeometry(WHEEL_R - 0.046, 0.011, 8, 56), METAL, turn);
  s.tube([-0.045, 0, 0], [0.045, 0, 0], 0.017, METAL, 0.017, 12);
  s.tube([-0.028, 0, 0], [-0.034, 0, 0], 0.034, METAL, 0.034, 14);
  s.tube([0.028, 0, 0], [0.034, 0, 0], 0.034, METAL, 0.034, 14);
  // 八组成对交叉辐条：间距够大，常速下不会出现车轮倒转的错觉
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const d of [-0.13, 0.13]) {
      const side = d > 0 ? 0.03 : -0.03;
      s.tube([side, Math.sin(a + d * 5) * 0.03, Math.cos(a + d * 5) * 0.03], [0, Math.sin(a + d) * 0.292, Math.cos(a + d) * 0.292], 0.0028, '#e6e9ee', 0.0028, 4);
    }
  }
  s.tube([0, 0.255, 0.02], [0, 0.29, 0.02], 0.006, DARK);
  s.box([0, -0.19, 0.0], [0.016, 0.035, 0.062], '#ff8b3d');
  const mesh = new THREE.Mesh(s.build(), material);
  mesh.castShadow = true;
  return mesh;
}

function fender(s, cz, cy, from, to, color) {
  const R = WHEEL_R + 0.028, n = 18, w = 0.034;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n;
    const at = (t, r, x) => [x, cy + Math.sin(t) * r, cz + Math.cos(t) * r];
    for (const [x0, x1, r0, r1] of [[-w, 0, R - 0.008, R + 0.006], [0, w, R + 0.006, R - 0.008]]) {
      s.quad(at(a, r0, x0), at(b, r0, x0), at(b, r1, x1), at(a, r1, x1), color);
    }
  }
}

export function createBike() {
  const group = new THREE.Group();
  const paint = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05, side: THREE.DoubleSide }), { rim: 0.22, fog: 0.5 });
  const add = (sculpt, parent = group) => {
    const mesh = new THREE.Mesh(sculpt.build(), paint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  /* 车架 */
  const seatTop = [0, 0.8, -0.235], bb = [0, BB.y, BB.z], headTop = [0, 0.84, 0.335], headLow = [0, 0.68, 0.39], rear = [0, WHEEL_R, REAR_Z];
  const f = new Sculpt();
  f.tube(bb, [0, 0.76, -0.222], 0.02, PAINT);
  f.tube([0, 0.735, -0.21], [0, 0.795, 0.345], 0.018, PAINT);
  f.tube(bb, [0, 0.695, 0.38], 0.023, PAINT);
  f.tube(headLow, headTop, 0.027, PAINT_2, 0.027, 14);
  for (const x of [-0.05, 0.05]) {
    f.tube([x * 0.7, bb[1], bb[2] - 0.02], [x, rear[1], rear[2]], 0.011, PAINT);
    f.tube([x * 0.45, 0.72, -0.21], [x, rear[1], rear[2]], 0.01, PAINT);
    f.ball([x, rear[1], rear[2]], 0.02, METAL);
  }
  for (const p of [bb, headLow, headTop, [0, 0.735, -0.21]]) f.ball(p, 0.031, PAINT_2);
  f.tube([-0.05, bb[1], bb[2]], [0.05, bb[1], bb[2]], 0.027, METAL, 0.027, 14);
  f.tube([0, 0.74, -0.217], seatTop, 0.013, METAL);
  // 皮座：前窄后宽
  f.ball([0, 0.835, -0.3], 0.1, LEATHER, [1.05, 0.34, 0.92]);
  f.ball([0, 0.838, -0.19], 0.072, LEATHER, [0.72, 0.38, 1.75]);
  for (const x of [-0.045, 0.045]) f.tube([x, 0.775, -0.33], [x, 0.808, -0.32], 0.019, METAL, 0.019, 10);
  fender(f, REAR_Z, WHEEL_R, 0.55, 3.25, PAINT_2);
  // 后货架与卷起的乐谱筒
  for (const x of [-0.055, 0.055]) {
    f.tube([x, 0.745, -0.3], [x, 0.745, -0.72], 0.007, METAL);
    f.tube([x, 0.745, -0.64], [x * 0.95, WHEEL_R, REAR_Z], 0.006, METAL);
  }
  for (const z of [-0.42, -0.54, -0.66]) f.tube([-0.055, 0.745, z], [0.055, 0.745, z], 0.006, METAL);
  f.tube([-0.15, 0.8, -0.56], [0.15, 0.8, -0.56], 0.047, '#fbf4e4', 0.047, 16);
  f.tube([-0.152, 0.8, -0.56], [0.152, 0.8, -0.56], 0.026, '#d8c8a6', 0.026, 12);
  for (const x of [-0.07, 0.07]) f.tube([x - 0.011, 0.8, -0.56], [x + 0.011, 0.8, -0.56], 0.0495, '#d8493c', 0.0495, 16);
  f.ball([0, 0.62, -0.845], 0.024, '#ff4c3b', [1, 1, 0.6]);
  add(f);

  /* 前叉总成：绕头管转向 */
  const steer = new THREE.Group();
  const axis = new THREE.Vector3(0, headTop[1] - headLow[1], headTop[2] - headLow[2]).normalize();
  const pivot = new THREE.Vector3(...headLow);
  steer.position.copy(pivot);
  group.add(steer);
  const s = new Sculpt();
  const L = (p) => [p[0], p[1] - pivot.y, p[2] - pivot.z];
  for (const x of [-0.047, 0.047]) s.bend([L([x * 0.75, 0.695, 0.39]), L([x, 0.52, 0.45]), L([x, 0.41, 0.505]), L([x, WHEEL_R, FRONT_Z])], 0.012, PAINT);
  s.tube(L([-0.045, 0.7, 0.388]), L([0.045, 0.7, 0.388]), 0.018, PAINT_2);
  s.tube(L(headTop), L([0, 0.965, 0.292]), 0.013, METAL);
  s.tube(L([0, 0.96, 0.294]), L([0, 0.985, 0.36]), 0.014, METAL);
  for (const m of [-1, 1]) {
    s.bend([L([0, 0.985, 0.36]), L([m * 0.12, 1.0, 0.365]), L([m * 0.21, 1.035, 0.31]), L([m * 0.25, 1.04, 0.24])], 0.0115, METAL);
    s.tube(L([m * 0.25, 1.04, 0.25]), L([m * 0.25, 1.035, 0.13]), 0.019, LEATHER, 0.019, 10);
    s.tube(L([m * 0.21, 1.02, 0.33]), L([m * 0.23, 1.0, 0.2]), 0.006, METAL);
  }
  // 铃铛
  s.ball(L([0.13, 1.032, 0.355]), 0.032, '#f0b63c', [1, 0.72, 1]);
  s.ball(L([0.13, 1.058, 0.355]), 0.008, METAL);
  // 藤编车筐
  const wicker = '#c98f4e', wickerD = '#a86f35';
  const bx = 0.16, z0 = 0.44, z1 = 0.72, y0 = 0.8, y1 = 1.0;
  for (let i = 0; i <= 5; i++) {
    const y = y0 + ((y1 - y0) * i) / 5, g = 0.84 + 0.16 * (i / 5), cz = (z0 + z1) / 2, hz = ((z1 - z0) / 2) * g, hx = bx * g, col = i === 5 ? wickerD : wicker, r = i === 5 ? 0.013 : 0.0085;
    s.bend([[-hx, y, cz - hz], [hx, y, cz - hz], [hx, y, cz + hz], [-hx, y, cz + hz], [-hx, y, cz - hz]].map(L), r, col, 6);
  }
  for (let i = 0; i <= 6; i++) {
    const u = i / 6 - 0.5;
    for (const e of [-1, 1]) {
      s.tube(L([u * 2 * bx * 0.84, y0, 0.58 + e * 0.1176]), L([u * 2 * bx, y1, 0.58 + e * 0.14]), 0.0065, wickerD, 0.0065, 5);
      s.tube(L([e * bx * 0.84, y0, 0.58 + u * 0.235]), L([e * bx, y1, 0.58 + u * 0.28]), 0.0065, wickerD, 0.0065, 5);
    }
  }
  s.box(L([0, y0, 0.58]), [0.27, 0.012, 0.236], wicker);
  s.box(L([0, 0.86, 0.58]), [0.25, 0.08, 0.21], '#e9d9b3');
  s.tube(L([0, 0.9, 0.36]), L([0, 0.86, 0.45]), 0.009, METAL);
  s.tube(L([0, 0.7, 0.42]), L([0, 0.8, 0.5]), 0.009, METAL);
  fender(s, FRONT_Z - pivot.z, WHEEL_R - pivot.y, 0.95, 3.35, PAINT_2);
  // 车灯
  s.tube(L([0, 0.735, 0.44]), L([0, 0.74, 0.53]), 0.03, METAL, 0.043, 14);
  add(s, steer);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 8), lampMat);
  lens.scale.z = 0.4;
  lens.position.set(0, 0.74 - pivot.y, 0.532 - pivot.z);
  steer.add(lens);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uI: { value: 0 } },
    vertexShader: 'varying float v; varying vec3 n, e; void main(){ v = uv.y; vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uI; varying float v; varying vec3 n, e; void main(){ float a = pow(abs(dot(normalize(n), normalize(e))), 1.6) * v * v; gl_FragColor = vec4(vec3(1.0,0.86,0.58) * a * uI, 1.0); }',
  });
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.75, 4.2, 28, 1, true).translate(0, -2.1, 0).rotateX(-Math.PI / 2 + 0.07);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.copy(lens.position);
  steer.add(beam);

  /* 车轮 */
  const wheelR = wheel(paint), wheelF = wheel(paint);
  wheelR.position.set(0, WHEEL_R, REAR_Z);
  wheelF.position.set(0, WHEEL_R - pivot.y, FRONT_Z - pivot.z);
  group.add(wheelR);
  steer.add(wheelF);
  const cog = new Sculpt();
  cog.tube([DRIVE_X - 0.004, WHEEL_R, REAR_Z], [DRIVE_X + 0.004, WHEEL_R, REAR_Z], COG_R + 0.004, '#9aa0aa', COG_R + 0.004, 14);
  add(cog);

  /* 曲柄与牙盘 */
  const crank = new THREE.Group();
  crank.position.copy(BB);
  group.add(crank);
  const c = new Sculpt();
  c.add(new THREE.TorusGeometry(RING_R - 0.006, 0.0065, 6, 40), METAL, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(DRIVE_X, 0, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    c.tube([DRIVE_X, 0, 0], [DRIVE_X, Math.sin(a) * 0.094, Math.cos(a) * 0.094], 0.007, METAL, 0.005, 6);
  }
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    c.box([DRIVE_X, Math.sin(a) * RING_R, Math.cos(a) * RING_R], [0.005, 0.009, 0.009], METAL, undefined, [-a, 0, 0]);
  }
  // 左脚曲柄（+x）相位 0 指向 -y；右脚相差 180°
  c.tube([0.045, 0, 0], [0.083, 0, 0], 0.014, METAL);
  c.tube([-0.083, 0, 0], [-0.045, 0, 0], 0.014, METAL);
  c.tube([0.08, 0, 0], [0.086, -CRANK, 0], 0.015, '#dfe3e8', 0.011, 8);
  c.tube([-0.08, 0, 0], [-0.086, CRANK, 0], 0.015, '#dfe3e8', 0.011, 8);
  add(c, crank);
  const pedals = [1, -1].map((side) => {
    const p = new Sculpt();
    p.box([0, 0, 0], [0.085, 0.016, 0.085], DARK);
    p.box([0, 0, 0.044], [0.05, 0.012, 0.008], '#ff8b3d');
    p.tube([-side * 0.05, 0, 0], [side * 0.03, 0, 0], 0.007, METAL);
    const mesh = add(p);
    mesh.position.x = side * PEDAL_X;
    return mesh;
  });

  /* 链条：沿牙盘与飞轮的外公切线走一圈 */
  const A = new THREE.Vector2(BB.z, BB.y), B = new THREE.Vector2(REAR_Z, WHEEL_R);
  const dx = B.x - A.x, dy = B.y - A.y, D = Math.hypot(dx, dy), base = Math.atan2(dy, dx), off = Math.acos((RING_R - COG_R) / D);
  const span = Math.sqrt(D * D - (RING_R - COG_R) ** 2);
  const arcBig = (2 * Math.PI - 2 * off) * RING_R, arcSmall = 2 * off * COG_R;
  const total = arcBig + arcSmall + span * 2;
  const chainAt = (d, out) => {
    d = ((d % total) + total) % total;
    // 从上切点出发 → 大盘前侧 → 下切点 → 下链 → 飞轮后侧 → 上链
    const up = base - off, low = base + off;
    const pt = (o, r, a) => [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r];
    if (d < arcBig) { const a = up - d / RING_R; const p = pt(A, RING_R, a); return out.set(p[0], p[1], a - Math.PI / 2); }
    d -= arcBig;
    if (d < span) { const p = pt(A, RING_R, low), q = pt(B, COG_R, low), t = d / span; return out.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0])); }
    d -= span;
    if (d < arcSmall) { const a = low - d / COG_R; const p = pt(B, COG_R, a); return out.set(p[0], p[1], a - Math.PI / 2); }
    d -= arcSmall;
    const p = pt(B, COG_R, up), q = pt(A, RING_R, up), t = d / span;
    return out.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0]));
  };
  const LINKS = 66;
  const chain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.0095, (total / LINKS) * 0.72), atmos(new THREE.MeshStandardMaterial({ color: '#7d828c', roughness: 0.4 }), { fog: 0.5 }), LINKS);
  chain.frustumCulled = false;
  group.add(chain);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), link = new THREE.Vector3();

  return {
    group, steer, steerAxis: axis, steerPivot: pivot, pedals, lens, beam: beamMat,
    /** 踏板中心（车架坐标），side: 1 左脚 / -1 右脚 */
    pedalAt(side, phase, out) {
      const a = phase + (side > 0 ? 0 : Math.PI);
      // 正转：曲柄从下 → 后 → 上 → 前
      return out.set(side * PEDAL_X, BB.y - Math.cos(a) * CRANK, BB.z - Math.sin(a) * CRANK);
    },
    pose({ spin, phase, steerAngle, footTilt }) {
      wheelR.rotation.x = spin;
      wheelF.rotation.x = spin * 1.0 + 0.7;
      crank.rotation.x = phase;
      steer.quaternion.setFromAxisAngle(axis, steerAngle);
      pedals.forEach((p, i) => {
        this.pedalAt(i ? -1 : 1, phase, p.position);
        p.rotation.x = footTilt[i];
      });
      const travel = phase * RING_R;
      for (let i = 0; i < LINKS; i++) {
        chainAt(travel + (i / LINKS) * total, link);
        m.compose(v.set(DRIVE_X, link.y, link.x), q.setFromEuler(e.set(-link.z, 0, 0)), one);
        chain.setMatrixAt(i, m);
      }
      chain.instanceMatrix.needsUpdate = true;
    },
  };
}
