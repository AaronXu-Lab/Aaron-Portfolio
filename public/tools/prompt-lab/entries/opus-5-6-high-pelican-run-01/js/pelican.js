/**
 * 鹈鹕：从尾尖到头是一整张逐帧放样的皮，脖子因此能连续弯曲；
 * 腿和翅膀用两段 IK 接到踏板与车把，羽毛按展开度在骨骼上重新排布。
 */
import * as THREE from '../vendor/three.min.js';
import { Sculpt, Loft, spline, placeBone, solveJoint } from './geo.js';
import { atmos } from './shade.js';
import { GRIP } from './bike.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const WHITE = '#fffaf0', SKIN = '#f6a63a', SKIN_D = '#e67a2e', CHAR = '#34333f';

// y, z, 半宽, 上半径, 下半径
const BODY = [
  [0.985, -0.66, 0.012, 0.006, 0.006],
  [0.985, -0.56, 0.085, 0.018, 0.02],
  [0.985, -0.44, 0.13, 0.06, 0.06],
  [1.0, -0.3, 0.19, 0.135, 0.115],
  [1.06, -0.13, 0.225, 0.2, 0.165],
  [1.16, 0.03, 0.215, 0.205, 0.185],
  [1.29, 0.135, 0.165, 0.16, 0.165],
  [1.42, 0.175, 0.105, 0.105, 0.115],
  [1.545, 0.145, 0.073, 0.07, 0.078],
  [1.665, 0.105, 0.061, 0.06, 0.063],
  [1.775, 0.12, 0.06, 0.062, 0.06],
  [1.85, 0.185, 0.066, 0.07, 0.066],
  [1.87, 0.25, 0.058, 0.055, 0.05],
];
const HEAD = V(0, 1.862, 0.215);
const HIP = V(0.105, 0.985, -0.12);
const THIGH = 0.43, SHIN = 0.43;
const SHOULDER = V(0.185, 1.27, 0.04);
const UPPER = 0.27, FORE = 0.29;

function featherGeometry() {
  const l = new Loft(7, 6).shape((u) => {
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.9) ** 0.8), 0.6) * (u > 0.985 ? 0.25 : 1);
    return { y: -0.1 * u * u, z: u, rx: Math.max(0.02, w * 0.5), up: 0.045 * (1 - u * 0.6), down: 0.03 * (1 - u * 0.6) };
  });
  return l.geometry;
}

export function createPelican() {
  const group = new THREE.Group();
  const cloth = (color, rim = 0.34) => atmos(new THREE.MeshStandardMaterial({ color: color || '#ffffff', vertexColors: !color, roughness: 0.82, side: THREE.DoubleSide }), { rim, fog: 0.5 });
  const plumage = cloth();
  const skinMat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), { rim: 0.28, fog: 0.5 });
  const add = (geometry, material, parent = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };

  /* 身体 + 脖子 */
  const body = new Loft(46, 22);
  body.shape((u) => { const r = spline(BODY, u, [0, 0, 0, 0, 0]); return { y: r[0], z: r[1], rx: r[2], up: r[3], down: r[4] }; });
  const cream = new THREE.Color('#fbe3c4'), white = new THREE.Color(WHITE), blush = new THREE.Color('#ffe9bd'), mix = new THREE.Color();
  body.paint((u, s) => mix.copy(white).lerp(cream, Math.max(0, -s) * 0.75 * (u < 0.6 ? 1 : 0.25)).lerp(blush, Math.max(0, 1 - Math.abs(u - 0.56) * 9) * Math.max(0, -s) * 0.9));
  add(body.geometry, plumage);

  /* 尾羽 */
  const tail = new THREE.InstancedMesh(featherGeometry(), cloth('#fff6e8'), 7);
  tail.castShadow = true;
  tail.frustumCulled = false;
  group.add(tail);

  /* 头：头骨、长喙、喉囊、眼睛、冠羽 */
  const head = new THREE.Group();
  group.add(head);
  const skull = new Loft(16, 18).shape((u) => {
    const a = Math.PI * u, r = Math.sin(a);
    return { y: 0.012 * Math.sin(a), z: -0.115 + 0.25 * u - Math.cos(a) * 0.006, rx: 0.004 + r ** 0.75 * 0.083, up: 0.004 + r ** 0.7 * 0.088, down: 0.004 + r ** 0.7 * 0.078 };
  });
  skull.paint((u) => mix.copy(white).lerp(blush, Math.max(0, u - 0.5) * 0.6));
  add(skull.geometry, plumage, head);

  const orange = new THREE.Color(SKIN), deep = new THREE.Color(SKIN_D), pink = new THREE.Color('#ff8f6b'), pale = new THREE.Color('#ffd488');
  const bill = new Loft(26, 14).shape((u) => ({
    y: 0.014 - 0.03 * u - (u > 0.93 ? (u - 0.93) * 0.5 : 0), z: 0.075 + 0.56 * u,
    rx: lerp(0.058, 0.03, u ** 0.8) * (u > 0.94 ? Math.sqrt(Math.max(0.02, (1 - u) / 0.06)) : 1) + 0.006 * Math.sin(Math.PI * Math.max(0, u * 1.6 - 0.6)),
    up: lerp(0.047, 0.014, u ** 0.6) * (u > 0.96 ? 0.6 : 1), down: 0.01,
  }));
  bill.paint((u, s) => mix.copy(orange).lerp(pink, s > 0.6 ? 0.45 : 0.1).lerp(deep, Math.max(0, u - 0.8) * 4));
  add(bill.geometry, skinMat, head);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.012, 0.07);
  head.add(jaw);
  const pouch = new Loft(24, 16);
  const shapePouch = (full, sway) => pouch.shape((u) => {
    const sag = Math.sin(Math.PI * Math.min(1, u * 1.02) ** 0.72) ** 0.85;
    return {
      x: sway * sag, y: -0.012 - 0.028 * u, z: 0.005 + 0.535 * u,
      rx: lerp(0.054, 0.02, u ** 0.8) * (u > 0.96 ? 0.6 : 1) * (1 + sag * full * 0.18), up: 0.007,
      down: 0.008 + sag * 0.125 * full,
    };
  });
  shapePouch(1, 0);
  pouch.paint((u, s) => mix.copy(pale).lerp(orange, Math.max(0, -s) * 0.7 + 0.15).lerp(deep, Math.max(0, u - 0.86) * 5));
  add(pouch.geometry, skinMat, jaw);

  const face = new Sculpt(), eyes = new THREE.Group();
  for (const x of [-1, 1]) {
    const m = new THREE.Matrix4().compose(V(x * 0.066, 0.036, 0.055), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * 0.28, 0)), V(0.022, 0.046, 0.06));
    face.add(new THREE.SphereGeometry(1, 14, 10), '#ffc85a', m);
    const eye = new THREE.Group();
    eye.position.set(x * 0.079, 0.046, 0.061);
    const ball = new Sculpt();
    ball.ball([0, 0, 0], 0.021, '#1d1a22');
    ball.ball([x * 0.012, 0.009, 0.0115], 0.0068, '#ffffff');
    ball.ball([x * 0.0165, -0.006, 0.004], 0.0036, '#ffffff');
    add(ball.build(), new THREE.MeshBasicMaterial({ vertexColors: true }), eye).castShadow = false;
    eyes.add(eye);
  }
  add(face.build(), skinMat, head);
  head.add(eyes);
  const lids = [-1, 1].map((x) => {
    const lid = add(new THREE.SphereGeometry(0.0245, 14, 10), cloth('#ffdf9a', 0.1), head);
    lid.position.set(x * 0.0785, 0.046, 0.061);
    return lid;
  });
  const crest = new THREE.InstancedMesh(featherGeometry(), cloth('#fff3dc'), 5);
  crest.frustumCulled = false;
  head.add(crest);

  /* 腿 */
  const thighGeo = new Loft(14, 14).shape((u) => ({ y: 0, z: u, rx: lerp(0.098, 0.026, smooth(u)) * (u < 0.06 ? 0.7 : 1), up: lerp(0.115, 0.028, smooth(u)), down: lerp(0.105, 0.028, smooth(u)) }));
  thighGeo.paint((u) => mix.copy(white).lerp(cream, u * 0.6));
  const shinGeo = new Sculpt();
  shinGeo.tube([0, 0, 0], [0, 0, 1], 0.0205, SKIN_D, 0.0165, 10);
  const footGeo = (() => {
    const s = new Sculpt(), top = 0.012;
    const heel = [0, top, -0.05], tips = [[-0.062, 0, 0.11], [-0.022, 0.004, 0.14], [0.022, 0.004, 0.14], [0.062, 0, 0.11]];
    for (let i = 0; i < 3; i++) {
      const mid = [(tips[i][0] + tips[i + 1][0]) / 2, 0.001, (tips[i][2] + tips[i + 1][2]) / 2 - 0.02];
      s.tri(heel, mid, tips[i], SKIN).tri(heel, tips[i + 1], mid, SKIN);
    }
    for (const t of tips) { s.tube(heel, t, 0.0105, SKIN_D, 0.007, 6); s.ball(t, 0.009, SKIN_D); }
    s.ball([0, 0.012, -0.045], 0.021, SKIN_D);
    return s.build();
  })();
  const legs = [1, -1].map((side) => ({
    side,
    thigh: add(thighGeo.geometry, plumage), shin: add(shinGeo.build(), skinMat),
    knee: add(new THREE.SphereGeometry(0.029, 12, 8), cloth(SKIN_D, 0.2)), foot: add(footGeo, skinMat),
    hip: V(), ankle: V(), joint: V(),
  }));

  /* 翅膀：上臂 / 前臂 / 掌，三级飞羽 + 覆羽 */
  const FEATHERS = [];
  // bone 0 上臂 1 前臂 2 掌；u 沿骨位置；a0/a1 折叠与展开时偏离骨向的角度；l0/l1 长度；w 宽；c 颜色层
  for (let i = 0; i < 4; i++) FEATHERS.push({ bone: 0, u: 0.1 + i * 0.26, a0: 1.05, a1: 1.62, l0: 0.24, l1: 0.3, w: 0.1, c: 0, lift: 0 });
  for (let i = 0; i < 7; i++) FEATHERS.push({ bone: 1, u: i / 6.4, a0: 0.98 - i * 0.03, a1: 1.6 - i * 0.045, l0: 0.24 - i * 0.012, l1: 0.35, w: 0.088, c: i > 4 ? 1 : 0, lift: 0 });
  for (let i = 0; i < 8; i++) FEATHERS.push({ bone: 2, u: 0.05 + i * 0.125, a0: 1.5 - i * 0.07, a1: 1.35 - i * 0.165, l0: 0.075, l1: 0.4 + Math.sin(i * 0.5) * 0.07, w: 0.066, c: 2, lift: 0 });
  for (let i = 0; i < 6; i++) FEATHERS.push({ bone: 0, u: i / 6, a0: 0.75, a1: 1.35, l0: 0.17, l1: 0.18, w: 0.105, c: 3, lift: 0.018 });
  for (let i = 0; i < 7; i++) FEATHERS.push({ bone: 1, u: i / 7, a0: 0.62, a1: 1.3, l0: 0.145, l1: 0.18, w: 0.09, c: 3, lift: 0.018 });
  for (let i = 0; i < 4; i++) FEATHERS.push({ bone: 2, u: i / 5, a0: 0.8, a1: 1.05, l0: 0.1, l1: 0.17, w: 0.07, c: 3, lift: 0.015 });
  const TINT = ['#fff4e4', '#d9d2d0', CHAR, WHITE].map((x) => new THREE.Color(x));
  const plumes = new THREE.InstancedMesh(featherGeometry(), cloth('#ffffff', 0.26), FEATHERS.length * 2);
  plumes.castShadow = plumes.receiveShadow = true;
  plumes.frustumCulled = false;
  FEATHERS.forEach((f, i) => { plumes.setColorAt(i, TINT[f.c]); plumes.setColorAt(i + FEATHERS.length, TINT[f.c]); });
  group.add(plumes);
  const armGeo = (r0, r1) => { const l = new Loft(8, 12).shape((u) => ({ y: 0, z: u, rx: lerp(r0, r1, u), up: lerp(r0, r1, u) * 0.85, down: lerp(r0, r1, u) * 0.85 })); return l.geometry; };
  const armMat = cloth(WHITE);
  const wings = [1, -1].map((side) => ({
    side, upper: add(armGeo(0.082, 0.052), armMat), fore: add(armGeo(0.052, 0.034), armMat), hand: add(armGeo(0.036, 0.016), armMat),
    shoulderBall: add(new THREE.SphereGeometry(0.081, 14, 10), armMat), elbowBall: add(new THREE.SphereGeometry(0.051, 12, 8), armMat), wristBall: add(new THREE.SphereGeometry(0.035, 12, 8), armMat),
    s: V(), e: V(), w: V(), t: V(),
  }));

  /* 围巾：颈圈 + 两条用弹簧链驱动的飘带 */
  const RED = '#e2483d', STRIPE = '#fff1da';
  const scarfMat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), { rim: 0.25, fog: 0.5 });
  const collar = new Sculpt();
  collar.add(new THREE.TorusGeometry(0.098, 0.034, 10, 26), RED, new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.12).scale(V(1, 1, 1)));
  collar.add(new THREE.TorusGeometry(0.099, 0.0355, 10, 26, 0.5), STRIPE, new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.12).multiply(new THREE.Matrix4().makeRotationZ(-2.3)));
  collar.ball([0.045, -0.01, -0.105], 0.038, RED);
  const collarMesh = add(collar.build(), scarfMat);
  const N = 11;
  const ribbons = [{ len: 0.062, off: V(0.05, -0.01, -0.13), seed: 0 }, { len: 0.046, off: V(0.035, -0.02, -0.125), seed: 2.4 }].map((r) => {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3), col = new Float32Array(N * 2 * 3), idx = [];
    const c0 = new THREE.Color(RED), c1 = new THREE.Color(STRIPE);
    for (let i = 0; i < N; i++) {
      (i === N - 2 || i === N - 4 ? c1 : c0).toArray(col, i * 6);
      (i === N - 2 || i === N - 4 ? c1 : c0).toArray(col, i * 6 + 3);
      if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    g.setAttribute('position', pos);
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    add(g, scarfMat);
    return { ...r, g, pos, p: Array.from({ length: N }, (_, i) => V(0, 1.4, -0.1 - i * r.len)), o: Array.from({ length: N }, (_, i) => V(0, 1.4, -0.1 - i * r.len)) };
  });

  /* ---- 逐帧 ---- */
  const spring = { pouch: 0, pouchV: 0, sway: 0, swayV: 0, headY: 0, headV: 0 };
  const m = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), p = V(), d = V(), back = V(), nrm = V(), sc = V(), q = new THREE.Quaternion(), pole = V();
  const e0 = new THREE.Euler();
  const bone = [V(), V(), V()], boneA = [null, null, null], boneB = [null, null, null];

  function feather(mesh, i, base, dirn, normal, width, length) {
    Z.copy(dirn).normalize();
    X.crossVectors(normal, Z).normalize();
    Y.crossVectors(Z, X);
    m.makeBasis(X, Y, Z);
    m.scale(sc.set(width, Math.max(0.12, length * 0.7), length));
    m.setPosition(base);
    mesh.setMatrixAt(i, m);
  }

  return {
    group, head,
    /**
     * phase 曲柄相位；power 0-1 蹬踏力度；spread 0-1 展翅；flap 扇动角；look 头部偏航；
     * open 张嘴；jolt 竖直加速度；side 横向速度；speed 车速
     */
    update(dt, t, s, bike) {
      const { phase, power, spread, flap, look, nod, open, blink, jolt, side, speed, crouch, calm } = s;
      const live = calm ? 0.35 : 1;
      /* 每半圈蹬踏身体起伏一次，左右骨盆随踩下的一侧轻沉 */
      const bob = Math.cos(phase * 2 + 0.5) * 0.011 * power * live - crouch * 0.075;
      const hipRoll = Math.sin(phase) * 0.05 * power * live;
      const shift = Math.sin(phase) * 0.014 * power * live;

      /* 头部稳像：身体上下颠时，头用弹簧滞后跟随 */
      spring.headV += (-jolt * 0.012 - spring.headY * 160 - spring.headV * 15) * dt;
      spring.headY += spring.headV * dt;
      spring.headY = Math.max(-0.09, Math.min(0.09, spring.headY));
      const headLift = spring.headY - bob * 0.6 + nod * 0.012 - crouch * 0.05;
      const push = nod * 0.028 * live + crouch * 0.05;
      const breathe = Math.sin(t * 2.1) * 0.004;

      body.shape((u) => {
        const r = spline(BODY, u, [0, 0, 0, 0, 0]);
        const neck = smooth(Math.min(1, Math.max(0, (u - 0.52) / 0.42)));
        const torso = 1 - neck;
        const curl = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.5) / 0.5)));
        return {
          x: shift * torso + (hipRoll * 0.12) * torso + Math.sin(look) * 0.03 * neck,
          y: r[0] + bob * torso + headLift * neck, z: r[1] + push * neck - curl * (push * 0.6 + spring.headY * 0.35) - crouch * 0.02 * torso,
          rx: r[2] * (1 + breathe * 3 * torso + crouch * 0.08 * torso), up: r[3] * (1 + breathe * 2 * torso), down: r[4] * (1 + breathe * 2 * torso),
        };
      });

      head.position.set(Math.sin(look) * 0.03, HEAD.y + headLift, HEAD.z + push);
      head.rotation.set(0.1 - open * 0.2 + spring.headY * 1.4 + crouch * 0.1, look, -side * 0.02, 'YXZ');
      jaw.rotation.x = 0.015 + open * 0.42;

      /* 喉囊：竖直颠簸 + 横移惯性 */
      spring.pouchV += (-jolt * 0.16 - spring.pouch * 210 - spring.pouchV * 9) * dt;
      spring.pouch += spring.pouchV * dt;
      spring.swayV += (-side * 0.9 - spring.sway * 150 - spring.swayV * 9) * dt;
      spring.sway += spring.swayV * dt;
      shapePouch(Math.max(0.55, Math.min(1.7, 1 + spring.pouch * 2.2 + open * 0.28)), Math.max(-0.05, Math.min(0.05, spring.sway)));
      lids.forEach((lid) => { lid.scale.set(0.9, Math.max(0.02, blink), 1.05); lid.visible = blink > 0.05; });
      eyes.children.forEach((eye) => (eye.scale.y = 1 - blink * 0.8));

      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.24, w = Math.sin(t * 9 + i) * 0.05 * Math.min(1, speed / 7);
        feather(crest, i, p.set(a * 0.05, 0.07 - Math.abs(a) * 0.02, -0.075), d.set(a * 0.8, 0.42 - i % 2 * 0.2 + w, -1), nrm.set(0, 1, 0.3), 0.034, 0.13 + (i % 2) * 0.035);
      }
      crest.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * (0.13 + spread * 0.13);
        feather(tail, i, p.set(shift + a * 0.12, 0.985 + bob - Math.abs(a) * 0.02, -0.46), d.set(a, 0.06 + spread * 0.12 + Math.sin(t * 8 + i) * 0.012, -1), nrm.set(0, 1, 0), 0.085, 0.29 - Math.abs(i - 3) * 0.018);
      }
      tail.instanceMatrix.needsUpdate = true;

      /* 腿 */
      legs.forEach((leg, i) => {
        const a = phase + (leg.side > 0 ? 0 : Math.PI);
        bike.pedalAt(leg.side, phase, leg.ankle);
        // 踝关节：踩下时脚跟略沉，提起时脚尖略垂
        const tilt = 0.16 + Math.sin(a + 0.5) * 0.24;
        s.footTilt[i] = tilt;
        leg.foot.position.set(leg.ankle.x, leg.ankle.y + 0.012, leg.ankle.z);
        leg.foot.rotation.set(tilt, leg.side * 0.1, 0);
        leg.ankle.y += 0.03 + Math.sin(tilt) * 0.045;
        leg.ankle.z -= 0.045;
        leg.hip.set(leg.side * HIP.x + shift, HIP.y + bob - Math.sin(a) * 0.012 * power, HIP.z);
        solveJoint(leg.hip, leg.ankle, THIGH, SHIN, pole.set(leg.side * 0.28, 0.1, 1), leg.joint);
        placeBone(leg.thigh, leg.hip, leg.joint, Y.set(0, 1, 0.2));
        placeBone(leg.shin, leg.joint, leg.ankle, Z.set(0, 0, 1));
        leg.knee.position.copy(leg.joint);
      });

      /* 翅膀 */
      const k = smooth(Math.min(1, Math.max(0, spread)));
      wings.forEach((w, wi) => {
        const sd = w.side;
        w.s.set(sd * SHOULDER.x + shift, SHOULDER.y + bob, SHOULDER.z);
        // 车把随前叉转动
        p.set(sd * GRIP.x, GRIP.y + 0.022, GRIP.z).sub(bike.steerPivot).applyQuaternion(bike.steer.quaternion).add(bike.steerPivot);
        const lift = flap;
        const reach = (UPPER + FORE) * 0.93;
        d.set(sd * Math.cos(lift), Math.sin(lift) + 0.12, -0.08).normalize().multiplyScalar(reach).add(w.s);
        w.w.lerpVectors(p, d, k);
        w.w.y += Math.sin(Math.PI * k) * 0.1;
        w.w.x += sd * Math.sin(Math.PI * k) * 0.08;
        solveJoint(w.s, w.w, UPPER, FORE, pole.set(sd * lerp(0.62, 0.1, k), lerp(-0.55, 0.5, k), lerp(-0.6, 0.55, k)), w.e);
        // 掌：握把时包住把套，展开时顺着翼展，略滞后于拍动
        const drag = s.flapLag;
        d.set(sd * lerp(0.1, Math.cos(drag), k), lerp(-0.35, Math.sin(drag), k), lerp(-0.55, -0.16, k)).normalize();
        w.t.copy(w.w).addScaledVector(d, lerp(0.09, 0.26, k));
        placeBone(w.upper, w.s, w.e, Y.set(0, 1, 0.1));
        placeBone(w.fore, w.e, w.w, Y.set(0, 1, 0.1));
        placeBone(w.hand, w.w, w.t, Y.set(0, 1, 0.1));
        w.shoulderBall.position.copy(w.s);
        w.elbowBall.position.copy(w.e);
        w.wristBall.position.copy(w.w);
        boneA[0] = w.s; boneB[0] = w.e; boneA[1] = w.e; boneB[1] = w.w; boneA[2] = w.w; boneB[2] = w.t;
        for (let b = 0; b < 3; b++) bone[b].subVectors(boneB[b], boneA[b]).normalize();
        FEATHERS.forEach((f, i) => {
          const B = bone[f.bone];
          // 后缘方向：握把时向后下方垂覆，展开时朝车尾
          back.set(sd * lerp(0.12, 0, k), lerp(-0.42, 0.02, k), -1);
          back.addScaledVector(B, -back.dot(B)).normalize();
          nrm.crossVectors(B, back).multiplyScalar(sd).normalize();
          if (nrm.y < 0 && k > 0.5) nrm.negate();
          const flutter = Math.sin(t * 17 + i * 1.3 + wi) * 0.03 * Math.min(1, speed / 7) * (0.4 + k);
          const a = lerp(f.a0, f.a1, k) + flutter;
          d.copy(B).multiplyScalar(Math.cos(a)).addScaledVector(back, Math.sin(a));
          p.lerpVectors(boneA[f.bone], boneB[f.bone], f.u).addScaledVector(nrm, f.lift + (i % 2) * 0.003);
          feather(plumes, i + wi * FEATHERS.length, p, d, nrm, f.w, lerp(f.l0, f.l1, k));
        });
      });
      plumes.instanceMatrix.needsUpdate = true;

      /* 围巾 */
      collarMesh.position.set(shift * 0.4, 1.455 + headLift * 0.45 + bob * 0.4, 0.162 + push * 0.3);
      const h = Math.min(dt, 1 / 40);
      for (const r of ribbons) {
        r.p[0].copy(collarMesh.position).add(r.off);
        for (let i = 1; i < N; i++) {
          const a = r.p[i], o = r.o[i], w = t * 9 + r.seed - i * 0.85;
          const vx = (a.x - o.x) * 0.955, vy = (a.y - o.y) * 0.955, vz = (a.z - o.z) * 0.955;
          o.copy(a);
          a.x += vx + (Math.sin(w) * 9 * live - side * 5) * h * h * (0.4 + speed / 9);
          a.y += vy + (-5.5 + Math.cos(w * 0.8 + 1) * 8 * live - jolt * 0.3) * h * h * (0.4 + speed / 9);
          a.z += vz - speed * 3.4 * h * h;
        }
        for (let it = 0; it < 4; it++) for (let i = 1; i < N; i++) {
          d.subVectors(r.p[i], r.p[i - 1]);
          const l = d.length() || 1e-4, c = (l - r.len) / l;
          if (i === 1) r.p[i].addScaledVector(d, -c);
          else { r.p[i].addScaledVector(d, -c * 0.5); r.p[i - 1].addScaledVector(d, c * 0.5); }
          // 不穿进后背
          const px = r.p[i], dy = px.y - 1.12, dz = px.z + 0.12, rr = Math.hypot(dy, dz * 0.62);
          if (rr < 0.27 && Math.abs(px.x) < 0.2) { px.y = 1.12 + (dy / rr) * 0.27; px.z = -0.12 + (dz / rr) * 0.27; }
        }
        for (let i = 0; i < N; i++) {
          const a = r.p[i], w = 0.036 + 0.016 * (i / N), roll = Math.sin(t * 7 - i * 0.6 + r.seed) * 0.5;
          r.pos.setXYZ(i * 2, a.x - Math.cos(roll) * w, a.y - Math.sin(roll) * w, a.z);
          r.pos.setXYZ(i * 2 + 1, a.x + Math.cos(roll) * w, a.y + Math.sin(roll) * w, a.z);
        }
        r.pos.needsUpdate = true;
        r.g.computeVertexNormals();
      }
    },
  };
}
