import * as THREE from 'three';
import { V, TAU, part, merge, strut, matrixOf } from './util.js';

export const WHEEL_R = 0.44;
export const BB = V(0, 0.4, -0.06);
export const CRANK_R = 0.155;
export const PEDAL_X = 0.16;
export const GEAR = 2.3;

const PAINT = '#1f8f86';
const DARK = '#2c2f33';
const CHROME = '#d9dee2';
const LEATHER = '#8a4f2b';

export class Bike {
  constructor() {
    this.group = new THREE.Group();
    this.matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    this.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.55 });
    this.lens = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffdf8a', emissiveIntensity: 0, roughness: 0.3 });

    const mesh = (list, material, parent = this.group) => {
      const m = new THREE.Mesh(merge(list), material);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // ---- 车架 ----
    const seatTop = V(0, 0.94, -0.27);
    const headTop = V(0, 1.02, 0.4);
    const headBot = V(0, 0.83, 0.485);
    const rear = V(0, WHEEL_R, -0.62);
    const frame = [];
    const tube = (a, b, r, c = PAINT) => frame.push(part(strut(a, b, r, r, 10), c));
    tube(BB, seatTop, 0.028);
    tube(V(0, 0.92, -0.262), V(0, 0.985, 0.415), 0.027);
    tube(BB, V(0, 0.855, 0.47), 0.03);
    tube(headBot, headTop, 0.038);
    for (const x of [-0.055, 0.055]) {
      tube(V(x, BB.y, BB.z), V(x, rear.y, rear.z), 0.017);
      tube(V(x * 0.6, 0.91, -0.262), V(x, rear.y, rear.z), 0.015);
    }
    tube(seatTop, V(0, 1.02, -0.29), 0.018, CHROME);
    frame.push(part(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 12), DARK, [0, BB.y, BB.z], [0, 0, Math.PI / 2]));
    // 车座
    const saddle = new THREE.SphereGeometry(1, 18, 12);
    const sp = saddle.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const z = sp.getZ(i);
      sp.setX(i, sp.getX(i) * (z > 0 ? 1 - z * 0.72 : 1));
    }
    saddle.computeVertexNormals();
    frame.push(part(saddle, LEATHER, [0, 1.04, -0.29], [0, 0, 0], [0.125, 0.04, 0.2]));
    // 后货架与花篮
    for (const x of [-0.11, 0.11]) {
      tube(V(x, rear.y, rear.z), V(x, 0.95, -0.74), 0.01, CHROME);
      tube(V(x, 0.95, -0.54), V(x, 0.95, -0.96), 0.012, CHROME);
    }
    tube(V(-0.11, 0.95, -0.96), V(0.11, 0.95, -0.96), 0.012, CHROME);
    tube(V(-0.11, 0.95, -0.54), V(0.11, 0.95, -0.54), 0.012, CHROME);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      tube(V(Math.cos(a) * 0.12, 0.965, -0.79 + Math.sin(a) * 0.12), V(Math.cos(a) * 0.16, 1.14, -0.79 + Math.sin(a) * 0.16), 0.012, i % 2 ? '#c28f4f' : '#a9773c');
    }
    for (const [y, r] of [[0.97, 0.122], [1.06, 0.143], [1.145, 0.163]]) {
      frame.push(part(new THREE.TorusGeometry(r, 0.014, 6, 24), '#b8854a', [0, y, -0.79], [Math.PI / 2, 0, 0]));
    }
    mesh(frame, this.matte);

    const bouquet = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 0.12 * Math.sqrt(i / 16);
      const top = V(Math.cos(a) * r * 1.5, 1.26 + (i % 4) * 0.035 - r * 0.4, -0.8 + Math.sin(a) * r * 1.5);
      bouquet.push(part(strut(V(Math.cos(a) * r * 0.5, 1.02, -0.79 + Math.sin(a) * r * 0.5), top, 0.006, 0.005, 4), '#6f9b33'));
      const c = ['#ffd91f', '#ffd91f', '#ffee6e', '#ff8fab', '#ffffff'][i % 5];
      bouquet.push(part(new THREE.IcosahedronGeometry(0.042, 0), c, [top.x, top.y, top.z], [a, a, 0], [1, 0.7, 1]));
    }
    this.bouquet = mesh(bouquet, this.matte);

    // ---- 挡泥板 ----
    const fender = (center, from, to) => {
      const g = new THREE.TorusGeometry(WHEEL_R + 0.055, 0.022, 6, 28, to - from);
      g.rotateZ(from);
      g.rotateY(-Math.PI / 2);
      g.scale(2.2, 1, 1);
      g.translate(center.x, center.y, center.z);
      return part(g, PAINT);
    };
    mesh([fender(rear, 0.35, 3.0)], this.matte);

    // ---- 车轮 ----
    const wheel = () => {
      const list = [
        part(new THREE.TorusGeometry(WHEEL_R - 0.035, 0.035, 10, 40), DARK, [0, 0, 0], [0, Math.PI / 2, 0]),
        part(new THREE.TorusGeometry(WHEEL_R - 0.078, 0.014, 6, 40), CHROME, [0, 0, 0], [0, Math.PI / 2, 0]),
        part(new THREE.TorusGeometry(WHEEL_R - 0.038, 0.012, 6, 40), '#f1e2bd', [0.028, 0, 0], [0, Math.PI / 2, 0]),
        part(new THREE.TorusGeometry(WHEEL_R - 0.038, 0.012, 6, 40), '#f1e2bd', [-0.028, 0, 0], [0, Math.PI / 2, 0]),
        part(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12), CHROME, [0, 0, 0], [0, 0, Math.PI / 2]),
      ];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU;
        const x = i % 2 ? 0.045 : -0.045;
        list.push(part(strut(V(x, 0, 0), V(0, Math.cos(a) * (WHEEL_R - 0.08), Math.sin(a) * (WHEEL_R - 0.08)), 0.0045, 0.0045, 3), CHROME));
      }
      // 辐条上的彩珠，让转动看得见
      list.push(part(new THREE.SphereGeometry(0.028, 8, 6), '#ff6b4a', [0, WHEEL_R - 0.17, 0]));
      list.push(part(new THREE.SphereGeometry(0.028, 8, 6), '#ffd23f', [0, -(WHEEL_R - 0.2), 0]));
      return merge(list);
    };
    const wg = wheel();
    this.rearWheel = new THREE.Mesh(wg, this.metal);
    this.rearWheel.position.copy(rear);
    this.rearWheel.castShadow = true;
    this.group.add(this.rearWheel);

    // ---- 转向组 ----
    this.pivot = V(0, 0.9, 0.455);
    this.axis = V(0, 0.58, -0.26).normalize();
    this.steer = new THREE.Group();
    this.steer.position.copy(this.pivot);
    this.group.add(this.steer);
    const local = (v) => v.clone().sub(this.pivot);
    const front = V(0, WHEEL_R, 0.67);
    this.frontWheel = new THREE.Mesh(wg, this.metal);
    this.frontWheel.position.copy(local(front));
    this.frontWheel.castShadow = true;
    this.steer.add(this.frontWheel);

    const fork = [];
    for (const x of [-0.06, 0.06]) {
      fork.push(part(strut(local(V(x * 0.6, 0.83, 0.485)), local(V(x, front.y, front.z)), 0.02, 0.016), PAINT));
    }
    fork.push(part(strut(local(headTop), local(V(0, 1.19, 0.34)), 0.018), CHROME));
    const bar = new THREE.CatmullRomCurve3(
      [V(-0.27, 1.19, 0.17), V(-0.25, 1.2, 0.31), V(-0.14, 1.19, 0.37), V(0, 1.19, 0.345), V(0.14, 1.19, 0.37), V(0.25, 1.2, 0.31), V(0.27, 1.19, 0.17)].map(local),
    );
    fork.push(part(new THREE.TubeGeometry(bar, 40, 0.018, 8), CHROME));
    this.gripLocal = [V(0.27, 1.19, 0.21), V(-0.27, 1.19, 0.21)].map(local);
    for (const g of this.gripLocal) {
      fork.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 10), LEATHER, [g.x, g.y, g.z - 0.01], [Math.PI / 2, 0, 0]));
    }
    // 车铃
    const bellPos = local(V(0.14, 1.225, 0.36));
    this.bell = new THREE.Mesh(
      merge([
        part(new THREE.SphereGeometry(0.05, 16, 8, 0, TAU, 0, Math.PI / 2), '#ffd66b'),
        part(new THREE.SphereGeometry(0.014, 8, 6), '#ffffff', [0, 0.052, 0]),
      ]),
      this.metal,
    );
    this.bell.position.copy(bellPos);
    this.steer.add(this.bell);
    // 车灯
    const lamp = local(V(0, 1.06, 0.52));
    fork.push(part(new THREE.CylinderGeometry(0.062, 0.04, 0.11, 14), CHROME, [lamp.x, lamp.y, lamp.z], [Math.PI / 2, 0, 0]));
    fork.push(part(strut(local(V(0, 1.02, 0.41)), lamp, 0.01), CHROME));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 14), this.lens);
    lens.position.set(lamp.x, lamp.y, lamp.z + 0.057);
    this.steer.add(lens);
    const ff = fender(V(0, 0, 0), 0.7, 2.75);
    ff.applyMatrix4(matrixOf([0, local(front).y, local(front).z]));
    fork.push(ff);
    mesh(fork, this.metal, this.steer);

    this.spot = new THREE.SpotLight('#ffe2a0', 0, 14, 0.5, 0.6, 1.4);
    this.spot.position.set(lamp.x, lamp.y, lamp.z + 0.08);
    this.spot.target.position.set(0, lamp.y - 0.9, lamp.z + 4);
    this.steer.add(this.spot, this.spot.target);

    // ---- 牙盘、曲柄、踏板、链条 ----
    this.crank = new THREE.Group();
    this.crank.position.copy(BB);
    this.group.add(this.crank);
    const ring = [part(new THREE.TorusGeometry(0.108, 0.011, 6, 36), CHROME, [-0.075, 0, 0], [0, Math.PI / 2, 0])];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      ring.push(part(new THREE.BoxGeometry(0.008, 0.026, 0.012), CHROME, [-0.075, Math.cos(a) * 0.121, Math.sin(a) * 0.121], [a, 0, 0]));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ring.push(part(strut(V(-0.075, 0, 0), V(-0.075, Math.cos(a) * 0.1, Math.sin(a) * 0.1), 0.01), CHROME));
    }
    ring.push(part(strut(V(-0.11, 0, 0), V(-0.11, CRANK_R, 0), 0.018, 0.014), CHROME));
    ring.push(part(strut(V(0.095, 0, 0), V(0.095, -CRANK_R, 0), 0.018, 0.014), CHROME));
    ring.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), CHROME, [0, 0, 0], [0, 0, Math.PI / 2]));
    mesh(ring, this.metal, this.crank);

    this.pedals = [1, -1].map((side) => {
      const m = mesh(
        [
          part(new THREE.BoxGeometry(0.11, 0.035, 0.085), DARK),
          part(new THREE.BoxGeometry(0.1, 0.022, 0.09), '#ffb53f'),
        ],
        this.matte,
      );
      m.userData.side = side;
      return m;
    });

    const link = new THREE.BoxGeometry(0.018, 0.014, 0.03);
    this.links = new THREE.InstancedMesh(link, new THREE.MeshStandardMaterial({ color: '#555b63', metalness: 0.6, roughness: 0.4 }), 46);
    this.links.frustumCulled = false;
    this.group.add(this.links);
    this.chainPath = this.makeChain();
    this.chainOffset = 0;
  }

  makeChain() {
    const pts = [];
    const rear = { y: WHEEL_R, z: -0.62, r: 0.052 };
    const ring = { y: BB.y, z: BB.z, r: 0.115 };
    const add = (y, z) => pts.push(V(-0.075, y, z));
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      add(ring.y + Math.cos(a) * ring.r, ring.z + Math.sin(a) * ring.r);
    }
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      add(rear.y + Math.cos(a) * rear.r, rear.z + Math.sin(a) * rear.r);
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.08);
    curve.arcLengthDivisions = 200;
    return curve;
  }

  /** 踏板中心（车身局部坐标）。 */
  pedalPos(side, phase, out) {
    const a = side > 0 ? phase + Math.PI : phase;
    return out.set(side * PEDAL_X, BB.y + Math.cos(a) * CRANK_R, BB.z + Math.sin(a) * CRANK_R);
  }

  /** 车把握点（车身局部坐标），index 0 为 +x 侧。 */
  gripPos(index, out) {
    return out.copy(this.gripLocal[index]).applyQuaternion(this.steer.quaternion).add(this.pivot);
  }

  update(wheelAngle, phase, steer, glow) {
    this.rearWheel.rotation.x = wheelAngle;
    this.frontWheel.rotation.x = wheelAngle;
    this.crank.rotation.x = phase;
    this.steer.quaternion.setFromAxisAngle(this.axis, steer);
    for (const p of this.pedals) this.pedalPos(p.userData.side, phase, p.position);
    const n = this.links.count;
    const offset = ((phase * 0.11) / this.chainPath.getLength()) % 1;
    for (let i = 0; i < n; i++) {
      let u = (i / n + offset) % 1;
      if (u < 0) u += 1;
      this.chainPath.getPointAt(u, _p);
      this.chainPath.getTangentAt(u, _t);
      _q.setFromUnitVectors(_z, _t);
      _m.compose(_p, _q, _s);
      this.links.setMatrixAt(i, _m);
    }
    this.links.instanceMatrix.needsUpdate = true;
    this.lens.emissiveIntensity = glow * 2;
    this.spot.intensity = glow * 26;
  }
}

const _p = V();
const _t = V();
const _z = V(0, 0, 1);
const _s = V(1, 1, 1);
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
