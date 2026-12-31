import * as THREE from 'three';
import { V, TAU, clamp, lerp, smooth, damp, part, merge, strut, loft, updateLoft } from './util.js';

const WHITE = '#fbf8f1';
const CREAM = '#f3ead8';
const BLACK = '#33343c';
const SKIN = '#ffb05c';
const BILL = '#ffa62b';
const LEG = '#f7902c';

export class Pelican {
  constructor() {
    this.group = new THREE.Group();
    this.rim = { value: new THREE.Color('#ffffff') };
    this.mat = this.makeMat({ vertexColors: true, roughness: 0.82 });
    this.mat2 = this.makeMat({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
    this.featherMat = this.makeMat({ roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
    this.billMat = this.makeMat({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });

    this.open = 0;
    this.fill = 0;
    this.fillVel = 0;
    this.spread = 0;
    this.blink = 0;
    this.blinkAt = 2;
    this.headOffset = V();
    this.headYaw = 0;
    this.headPitch = 0;

    this.buildBody();
    this.buildNeck();
    this.buildHead();
    this.buildWings();
    this.buildLegs();
    this.buildScarf();
    this.group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
  }

  makeMat(opts) {
    const m = new THREE.MeshStandardMaterial({ metalness: 0, ...opts });
    m.onBeforeCompile = (s) => {
      s.uniforms.uRim = this.rim;
      s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight += uRim * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
        #include <opaque_fragment>`,
      );
    };
    m.customProgramCacheKey = () => 'rim';
    return m;
  }

  featherGeometry(color, tip) {
    const g = loft(8, 2, (u, v, t) => {
      const w = Math.pow(Math.sin(Math.PI * (0.14 + 0.86 * u)), 0.55);
      t.set((v - 0.5) * w, u, (v === 0.5 ? 0.014 : 0) - u * u * 0.03);
    });
    const painted = part(g, color);
    if (tip) {
      const p = painted.attributes.position;
      const c = painted.attributes.color;
      const tc = new THREE.Color(tip);
      for (let i = 0; i < p.count; i++) {
        const k = smooth(0.45, 0.85, p.getY(i));
        c.setXYZ(i, lerp(c.getX(i), tc.r, k), lerp(c.getY(i), tc.g, k), lerp(c.getZ(i), tc.b, k));
      }
    }
    return painted;
  }

  buildBody() {
    this.body = new THREE.Group();
    this.body.position.set(0, 1.34, -0.2);
    this.body.rotation.x = -0.38;
    this.group.add(this.body);
    const shape = loft(36, 32, (u, v, t) => {
      const r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.62);
      const a = v * TAU;
      const lift = u < 0.3 ? Math.pow(0.3 - u, 2) * 1.4 : 0;
      t.set(Math.cos(a) * 0.285 * r, Math.sin(a) * 0.262 * r + lift, lerp(-0.57, 0.37, u));
    }, true);
    const painted = part(shape, WHITE);
    const p = painted.attributes.position;
    const c = painted.attributes.color;
    const belly = new THREE.Color(CREAM);
    for (let i = 0; i < p.count; i++) {
      const k = smooth(0.05, -0.22, p.getY(i));
      c.setXYZ(i, lerp(c.getX(i), belly.r, k), lerp(c.getY(i), belly.g, k), lerp(c.getZ(i), belly.b, k));
    }
    this.body.add(new THREE.Mesh(painted, this.mat));

    // 尾羽与背部蓬羽
    const feathers = [];
    const add = (geo, pos, dir, width, len) => {
      const d = V(...dir).normalize();
      const n = V(0, 1, 0).addScaledVector(d, -d.y).normalize();
      const x = V().crossVectors(d, n);
      const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(width), d.multiplyScalar(len), n).setPosition(...pos);
      geo.applyMatrix4(m);
      geo.computeVertexNormals();
      feathers.push(geo);
    };
    for (let i = -3; i <= 3; i++) {
      add(this.featherGeometry(WHITE, Math.abs(i) > 1 ? '#c9c5bd' : null), [i * 0.025, 0.08, -0.44], [i * 0.13, 0.18, -1], 0.1, 0.3 - Math.abs(i) * 0.02);
    }
    for (let i = -2; i <= 2; i++) {
      add(this.featherGeometry(WHITE), [i * 0.07, 0.232 - Math.abs(i) * 0.03, -0.12], [i * 0.08, -0.05, -1], 0.13, 0.3);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        add(this.featherGeometry(i % 2 ? CREAM : WHITE, i > 1 ? '#8c8b90' : null), [s * (0.245 - i * 0.018), 0.07 - i * 0.045, 0.02 - i * 0.07], [s * 0.04, -0.02 - i * 0.04, -1], 0.14, 0.36);
      }
    }
    this.body.add(new THREE.Mesh(merge(feathers), this.featherMat));
  }

  buildNeck() {
    this.neckCurve = new THREE.CubicBezierCurve3(V(0, 1.42, 0.02), V(0, 1.6, 0.35), V(0, 1.7, -0.22), V(0, 1.95, 0.12));
    const g = loft(26, 18, (u, v, t) => t.set(u, v, 0), true);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const c = new THREE.Color(WHITE);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.neck = new THREE.Mesh(g, this.mat);
    this.neck.frustumCulled = false;
    this.group.add(this.neck);
  }

  updateNeck() {
    const c = this.neckCurve;
    const n = _n;
    const b = _b;
    updateLoft(this.neck.geometry, 26, 18, (u, v, t) => {
      c.getPoint(u, t);
      c.getTangent(u, _tan);
      n.set(1, 0, 0).addScaledVector(_tan, -_tan.x).normalize();
      b.crossVectors(_tan, n);
      const r = lerp(0.175, 0.078, smooth(0, 0.62, u)) + smooth(0.82, 1, u) * 0.018;
      const a = -v * TAU;
      t.addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
    });
  }

  buildHead() {
    const head = (this.head = new THREE.Group());
    this.group.add(head);
    const skull = [part(new THREE.SphereGeometry(0.135, 28, 20), WHITE, [0, 0, 0], [0, 0, 0], [0.96, 0.95, 1.1])];
    for (const s of [-1, 1]) {
      skull.push(part(new THREE.SphereGeometry(0.066, 16, 12), '#ffd35a', [s * 0.097, 0.026, 0.063], [0, s * 0.35, 0], [0.45, 0.85, 1.12]));
      skull.push(part(new THREE.SphereGeometry(0.036, 12, 8), '#ff9d86', [s * 0.102, -0.048, 0.075], [0, s * 0.5, 0], [0.35, 0.65, 1]));
    }
    head.add(new THREE.Mesh(merge(skull), this.mat));

    this.eyes = [-1, 1].map((s) => {
      const eye = new THREE.Group();
      eye.position.set(s * 0.122, 0.038, 0.072);
      eye.rotation.y = s * 0.28;
      eye.add(new THREE.Mesh(merge([
        part(new THREE.SphereGeometry(0.038, 16, 12), '#ffffff', [0, 0, 0], [0, 0, 0], [0.55, 1, 1]),
        part(new THREE.SphereGeometry(0.026, 14, 10), '#1d1b22', [s * 0.012, 0, 0.006], [0, 0, 0], [0.7, 1, 1]),
        part(new THREE.SphereGeometry(0.0085, 8, 6), '#ffffff', [s * 0.029, 0.01, 0.015]),
      ]), this.mat));
      head.add(eye);
      return eye;
    });

    // 冠羽
    this.crest = new THREE.Group();
    this.crest.position.set(0, 0.06, -0.12);
    const crest = [];
    for (let i = -1; i <= 1; i++) {
      const g = this.featherGeometry(i ? CREAM : WHITE);
      g.scale(0.05, 0.19 - Math.abs(i) * 0.04, 1);
      g.rotateX(-1.95 + Math.abs(i) * 0.25);
      g.rotateY(i * 0.45);
      crest.push(g);
    }
    this.crest.add(new THREE.Mesh(merge(crest), this.featherMat));
    head.add(this.crest);

    // 斗笠
    const profile = [[0.002, 0.135], [0.05, 0.11], [0.11, 0.068], [0.19, 0.028], [0.25, 0.0], [0.235, -0.004]].map((p) => new THREE.Vector2(...p));
    const hatParts = [part(new THREE.LatheGeometry(profile, 28), '#e5bd6a')];
    for (const [r, y] of [[0.075, 0.095], [0.15, 0.05], [0.22, 0.015]]) {
      hatParts.push(part(new THREE.TorusGeometry(r, 0.0055, 5, 32), '#b88a3e', [0, y, 0], [Math.PI / 2, 0, 0]));
    }
    hatParts.push(part(new THREE.TorusGeometry(0.112, 0.012, 6, 32), '#d94a37', [0, 0.07, 0], [Math.PI / 2, 0, 0]));
    hatParts.push(part(new THREE.SphereGeometry(0.018, 8, 6), '#d94a37', [0, 0.14, 0]));
    this.hat = new THREE.Mesh(merge(hatParts), this.mat2);
    this.hat.position.set(0, 0.098, -0.03);
    this.hat.rotation.x = -0.26;
    head.add(this.hat);

    this.buildBill();
  }

  buildBill() {
    const bill = (this.bill = new THREE.Group());
    bill.position.set(0, -0.008, 0.1);
    bill.rotation.x = 0.27;
    this.head.add(bill);
    this.upper = new THREE.Group();
    this.lower = new THREE.Group();
    bill.add(this.upper, this.lower);
    const L = 0.7;
    this.billLength = L;

    const up = loft(30, 14, (u, v, t) => {
      const end = u > 0.93 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((u - 0.93) / 0.075, 2))) : 1;
      const w = lerp(0.082, 0.032, Math.pow(u, 0.6)) * end;
      const h = lerp(0.058, 0.021, Math.pow(u, 0.7)) * end;
      const a = v * TAU;
      const s = Math.sin(a);
      const hook = u > 0.84 ? -Math.pow((u - 0.84) / 0.16, 2) * 0.052 : 0;
      t.set(Math.cos(a) * w, (s > 0 ? s * h : s * h * 0.28) + 0.01 + hook, u * L);
    }, true);
    const upP = part(up, BILL);
    const p = upP.attributes.position;
    const col = upP.attributes.color;
    const base = new THREE.Color('#ffc85a');
    const mid = new THREE.Color('#ff9d2e');
    const tip = new THREE.Color('#e8482c');
    const ridge = new THREE.Color('#ffe08a');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const u = p.getZ(i) / L;
      c.copy(base).lerp(mid, smooth(0.1, 0.55, u)).lerp(tip, smooth(0.82, 0.93, u));
      if (Math.abs(p.getX(i)) < 0.016 && p.getY(i) > 0.02 && u < 0.85) c.lerp(ridge, 0.75);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    this.upper.add(new THREE.Mesh(upP, this.billMat));

    const rimW = (u) => lerp(0.078, 0.022, Math.pow(u, 0.7));
    const rims = [];
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 0.96].map((u) => V(s * rimW(u), -0.008, u * L)));
      rims.push(part(new THREE.TubeGeometry(curve, 24, 0.012, 6), '#f27f24'));
    }
    this.lower.add(new THREE.Mesh(merge(rims), this.billMat));
    this.rimW = rimW;

    const pouch = loft(28, 18, (u, v, t) => t.set(u, v, 0), true);
    const pc = new Float32Array(pouch.attributes.position.count * 3);
    const a = new THREE.Color('#ffb45a');
    const b = new THREE.Color('#ffcf8c');
    let k = 0;
    for (let i = 0; i <= 28; i++) {
      for (let j = 0; j <= 18; j++) {
        c.copy(a).lerp(b, Math.sin((j / 18) * Math.PI));
        pc.set([c.r, c.g, c.b], k);
        k += 3;
      }
    }
    pouch.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    this.pouchMat = this.makeMat({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#ff8a3c', emissiveIntensity: 0.09 });
    this.pouch = new THREE.Mesh(pouch, this.pouchMat);
    this.pouch.frustumCulled = false;
    this.lower.add(this.pouch);
  }

  updatePouch(time, count) {
    const fill = clamp(this.fill, 0, 1.3);
    updateLoft(this.pouch.geometry, 28, 18, (u, v, t) => {
      const phi = Math.PI * v;
      const bag = Math.exp(-Math.pow((u - 0.34) / 0.23, 2));
      let depth = 0.012 + 0.1 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.8) * (1 - 0.45 * u) + fill * 0.21 * bag;
      for (let i = 0; i < count; i++) {
        const at = 0.18 + ((i * 0.23) % 0.5);
        depth += 0.016 * Math.exp(-Math.pow((u - at) / 0.06, 2)) * Math.max(0, Math.sin(time * 6 + i * 2.1));
      }
      const w = this.rimW(u) + fill * 0.055 * bag * Math.sin(phi);
      const s = Math.sin(phi);
      t.set(Math.cos(phi) * w, -0.008 - depth * Math.pow(Math.max(0, s), 0.82), u * this.billLength * 0.96);
    });
  }

  buildWings() {
    this.wings = [1, -1].map((side) => {
      // 手臂由几层叠压的扇贝形羽片组成，从任何角度看都是羽毛而不是圆管
      const limb = (r1, r2) => {
        const layers = [part(new THREE.CylinderGeometry(r2 * 0.8, r1 * 0.8, 1, 10, 1, true), WHITE, [0, 0.5, 0]), part(new THREE.SphereGeometry(r1 * 0.95, 12, 8), WHITE)];
        for (let n = 0; n < 4; n++) {
          const g = loft(4, 28, (u, v, t) => {
            const a = v * TAU + n * 0.45;
            const scallop = Math.abs(Math.sin(v * Math.PI * 5));
            const r = lerp(r1, r2, (n + u) / 4) * lerp(0.9, 1.09, u);
            t.set(Math.cos(a) * r, n * 0.245 + u * (0.25 + 0.07 * scallop) - 0.02, Math.sin(a) * r);
          });
          layers.push(part(g, n % 2 ? CREAM : WHITE));
        }
        return new THREE.Mesh(merge(layers), this.mat2);
      };
      const upper = limb(0.09, 0.062);
      const fore = limb(0.064, 0.042);
      const hand = new THREE.Mesh(merge([
        part(new THREE.SphereGeometry(0.052, 12, 10), WHITE, [0, 0, 0], [0, 0, 0], [1.05, 0.85, 1.15]),
        part(new THREE.SphereGeometry(0.022, 8, 6), CREAM, [0, -0.035, 0.035], [0, 0, 0], [1.7, 0.8, 1]),
        part(new THREE.SphereGeometry(0.022, 8, 6), CREAM, [0, 0.038, 0.028], [0, 0, 0], [1.7, 0.8, 1]),
      ]), this.mat);
      this.group.add(upper, fore, hand);

      const list = [];
      const add = (seg, at, len, width, color, tip, fold, spread, lift = 0, foldScale = 1) =>
        list.push({ seg, at, len, width, color, tip, fold: V(...fold), spread: V(...spread), lift, foldScale });
      for (let i = 0; i < 5; i++) {
        add(0, 0.04 + i * 0.22, 0.3, 0.15, WHITE, null, [0.1, -0.55, -0.82], [-0.05, -0.04, -1], 0.078);
        add(0, 0.1 + i * 0.2, 0.2, 0.13, CREAM, null, [0.16, -0.45, -0.85], [0.02, 0, -1], 0.096, 0.9);
      }
      for (let i = 0; i < 6; i++) {
        add(1, 0.05 + i * 0.18, 0.34, 0.11, CREAM, '#55565f', [0.16, -0.7, -0.7], [0.08 + i * 0.03, -0.04, -1], 0.046, 0.82);
        add(1, 0.04 + i * 0.17, 0.22, 0.11, WHITE, null, [0.14, -0.6, -0.75], [0.08, -0.02, -1], 0.066, 0.85);
      }
      for (let i = 0; i < 8; i++) {
        const k = i / 7;
        add(2, k, 0.3 + 0.14 * Math.sin(Math.PI * (0.25 + 0.6 * (1 - k))), 0.078, BLACK, null,
          [0.3 - k * 0.2, -0.5 - k * 0.2, -0.85], [1 - k * 0.8, -0.02, -0.15 - k * 0.85], -0.012 - k * 0.002, 0.52);
      }
      const geo = this.featherGeometry('#ffffff');
      const feathers = new THREE.InstancedMesh(geo, this.featherMat, list.length);
      const tipGeo = this.featherGeometry('#ffffff', '#8f9099');
      const tipped = list.filter((f) => f.tip);
      const plain = list.filter((f) => !f.tip);
      feathers.count = plain.length;
      const dark = new THREE.InstancedMesh(tipGeo, this.featherMat, tipped.length);
      plain.forEach((f, i) => feathers.setColorAt(i, new THREE.Color(f.color)));
      tipped.forEach((f, i) => dark.setColorAt(i, new THREE.Color(f.color)));
      feathers.frustumCulled = dark.frustumCulled = false;
      this.group.add(feathers, dark);
      return { side, upper, fore, hand, sets: [[feathers, plain], [dark, tipped]] };
    });
  }

  updateWing(w, grip, flap, time, bodyY) {
    const side = w.side;
    const sp = this.spread;
    const S = _s.set(side * 0.23, 1.47 + bodyY, -0.05);
    const wrist = _w.set(side * (0.9 - Math.abs(flap) * 0.1), 1.66 + bodyY + flap * 0.42, -0.14);
    wrist.lerp(grip, 1 - sp);
    const L1 = lerp(0.31, 0.43, sp);
    const L2 = L1;
    const u = _u.subVectors(wrist, S);
    let d = u.length();
    u.normalize();
    const max = L1 + L2 - 0.004;
    if (d > max) {
      d = max;
      wrist.copy(S).addScaledVector(u, d);
    }
    const bend = _bend.set(side * lerp(1, 0.05, sp), lerp(-0.15, 0.3 - flap * 0.3, sp), lerp(-0.35, -0.6, sp));
    bend.addScaledVector(u, -bend.dot(u)).normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const E = _e.copy(S).addScaledVector(u, a).addScaledVector(bend, h);
    place(w.upper, S, E);
    place(w.fore, E, wrist);
    w.hand.position.copy(wrist);

    const armUp = _a1.subVectors(E, S).normalize();
    const armFo = _a2.subVectors(wrist, E).normalize();
    const handDir = _a3.copy(armFo).lerp(_tmp.set(0, -0.2, -1), 0.35 * (1 - sp)).normalize();
    for (const [mesh, list] of w.sets) {
      list.forEach((f, i) => {
        const pos = _fp;
        let arm;
        if (f.seg === 0) {
          pos.copy(S).lerp(E, f.at);
          arm = armUp;
        } else if (f.seg === 1) {
          pos.copy(E).lerp(wrist, f.at);
          arm = armFo;
        } else {
          pos.copy(wrist).addScaledVector(handDir, lerp(-0.02, 0.05 + f.at * 0.02, sp) - f.at * 0.05 * (1 - sp));
          arm = handDir;
        }
        const dir = _fd.copy(f.fold).lerp(f.spread, sp);
        dir.x *= side;
        // 展翅时后缘下垂（正面也看得到翼面），扑动带动羽尖
        dir.y += flap * 0.28 * sp * (f.seg + 1) * 0.5 - f.lift * 0.2 - sp * 0.42;
        dir.y += Math.sin(time * 9 + i * 0.7) * 0.015;
        dir.normalize();
        const normal = _fn.crossVectors(arm, dir);
        if (normal.lengthSq() < 0.02) normal.set(side, 0.3, 0);
        normal.normalize();
        if (normal.y * sp + normal.x * side * (1 - sp) < 0) normal.negate();
        const x = _fx.crossVectors(dir, normal);
        // 覆羽要浮在翼骨外侧，展翅时收薄
        pos.addScaledVector(normal, f.lift * lerp(1, 0.45, sp));
        const len = f.len * lerp(f.foldScale, 1.36, sp);
        _m.makeBasis(x.multiplyScalar(f.width * (1 + sp * 0.55)), dir.multiplyScalar(len), normal);
        _m.setPosition(pos);
        mesh.setMatrixAt(i, _m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  buildLegs() {
    this.legs = [1, -1].map((side) => {
      const thighGeo = loft(14, 14, (u, v, t) => {
        const r = lerp(0.115, 0.04, Math.pow(u, 0.85)) * (u < 0.15 ? Math.sqrt(u / 0.15) * 0.7 + 0.3 : 1) * (1 + 0.05 * Math.sin(v * TAU * 7) * u);
        const a = v * TAU;
        t.set(Math.cos(a) * r, u, Math.sin(a) * r);
      });
      const thigh = new THREE.Mesh(part(thighGeo, WHITE), this.mat2);
      const shin = new THREE.Mesh(merge([
        part(new THREE.CylinderGeometry(0.027, 0.033, 1, 10), LEG, [0, 0.5, 0]),
      ]), this.mat);
      const knee = new THREE.Mesh(part(new THREE.SphereGeometry(0.043, 12, 10), LEG), this.mat);
      const shape = new THREE.Shape();
      shape.moveTo(-0.026, -0.04);
      shape.lineTo(0.026, -0.04);
      shape.quadraticCurveTo(0.055, 0.04, 0.092, 0.13);
      shape.quadraticCurveTo(0.045, 0.105, 0.005, 0.165);
      shape.quadraticCurveTo(-0.04, 0.105, -0.092, 0.13);
      shape.quadraticCurveTo(-0.055, 0.04, -0.026, -0.04);
      const web = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
      web.rotateX(Math.PI / 2);
      const toes = [part(web, LEG)];
      for (const [x, z] of [[-0.085, 0.127], [0.004, 0.16], [0.085, 0.127]]) {
        toes.push(part(strut(V(0, 0.008, -0.01), V(x, 0.004, z), 0.022, 0.012, 7), '#ffa23a'));
      }
      toes.push(part(new THREE.SphereGeometry(0.034, 10, 8), LEG, [0, 0.025, -0.012]));
      const foot = new THREE.Mesh(merge(toes), this.mat2);
      this.group.add(thigh, shin, knee, foot);
      return { side, thigh, shin, knee, foot };
    });
  }

  updateLeg(leg, pedal, phase, bodyY) {
    const side = leg.side;
    const hip = _s.set(side * 0.135, 1.15 + bodyY, -0.27);
    const a0 = side > 0 ? phase + Math.PI : phase;
    const tilt = 0.14 + 0.24 * Math.sin(a0);
    const foot = leg.foot;
    foot.position.set(pedal.x * 1.02, pedal.y + 0.038, pedal.z - 0.02);
    foot.rotation.set(tilt, side * 0.08, 0);
    const ankle = _w.set(pedal.x * 1.02, pedal.y + 0.085, pedal.z - 0.045 - tilt * 0.02);
    const L1 = 0.45;
    const L2 = 0.43;
    const u = _u.subVectors(ankle, hip);
    const d = clamp(u.length(), 0.08, L1 + L2 - 0.003);
    u.normalize();
    const bend = _bend.set(side * 0.22, 0.05, 1);
    bend.addScaledVector(u, -bend.dot(u)).normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const knee = _e.copy(hip).addScaledVector(u, a).addScaledVector(bend, h);
    place(leg.thigh, hip, knee);
    place(leg.shin, knee, ankle);
    leg.knee.position.copy(knee);
  }

  buildScarf() {
    const N = 12;
    this.scarf = [0, 1].map((k) => {
      const points = Array.from({ length: N }, (_, i) => V(0, 1.6 - i * 0.02, -0.1 - i * 0.05));
      const prev = points.map((p) => p.clone());
      const g = loft(N - 1, 1, (u, v, t) => t.set(v, -u, 0));
      const mesh = new THREE.Mesh(g, this.makeMat({ color: '#e23f33', roughness: 0.9, side: THREE.DoubleSide }));
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { points, prev, mesh, k, seg: k ? 0.05 : 0.062 };
    });
    this.knot = new THREE.Mesh(
      merge([part(new THREE.TorusGeometry(0.105, 0.03, 8, 22), '#e23f33', [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1.08, 1])]),
      this.mat,
    );
    this.group.add(this.knot);
  }

  updateScarf(dt, time, speed) {
    this.neckCurve.getPoint(0.37, _s);
    this.neckCurve.getTangent(0.37, _tan);
    this.knot.position.copy(_s);
    this.knot.quaternion.setFromUnitVectors(_up, _tan);
    const step = Math.min(dt, 1 / 40);
    const wind = 2 + speed * 2.6;
    for (const sc of this.scarf) {
      const { points, prev, seg, k } = sc;
      points[0].set(_s.x + (k ? -0.05 : 0.05), _s.y, _s.z - 0.12);
      for (let i = 1; i < points.length; i++) {
        const p = points[i];
        _tmp.copy(p).sub(prev[i]).multiplyScalar(0.9);
        prev[i].copy(p);
        p.add(_tmp);
        const flutter = Math.sin(time * 13 - i * 0.9 + k * 2);
        p.y += (-4.2 + flutter * speed * 1.1) * step * step;
        p.z -= wind * step * step;
        p.x += (Math.sin(time * 7 - i * 0.6 + k * 3) * (0.6 + speed * 0.35) + (k ? -0.9 : 0.9)) * step * step;
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1];
          const b = points[i];
          _tmp.subVectors(b, a);
          const l = _tmp.length() || 1e-4;
          b.copy(a).addScaledVector(_tmp, seg / l);
          // 别穿进身体
          const dx = b.x;
          const dy = b.y - 1.38;
          const dz = b.z + 0.2;
          const e = Math.sqrt((dx / 0.31) ** 2 + (dy / 0.3) ** 2 + (dz / 0.46) ** 2);
          if (e < 1) b.set(dx / e, 1.38 + dy / e, -0.2 + dz / e);
        }
      }
      updateLoft(sc.mesh.geometry, points.length - 1, 1, (u, v, t) => {
        const i = Math.round(u * (points.length - 1));
        const w = 0.085 - u * 0.03;
        const twist = Math.sin(time * 9 - i * 0.7 + k) * 0.5 * u;
        t.copy(points[i]);
        t.x += (v - 0.5) * w * Math.cos(twist);
        t.y += (v - 0.5) * w * Math.sin(twist);
      });
    }
  }

  gulp() {
    this.fillVel += 3.2;
  }

  /**
   * s: { time, phase, speed, spreadTarget, flap, open, count, lookYaw, lookPitch,
   *      grips:[Vector3,Vector3], pedals:[Vector3,Vector3], effort, airborne }
   */
  update(dt, s) {
    this.spread = damp(this.spread, s.spreadTarget, 9, dt);
    this.open = damp(this.open, s.open, 14, dt);
    const target = s.count / 6;
    this.fillVel += (target - this.fill) * 90 * dt;
    this.fillVel *= Math.exp(-6 * dt);
    this.fill += this.fillVel * dt;

    const moving = clamp(s.speed / 4, 0, 1);
    const bob = Math.sin(s.phase * 2) * (0.008 + s.effort * 0.02) * moving + Math.sin(s.time * 1.8) * 0.004;
    this.body.position.set(Math.sin(s.phase) * 0.014 * moving, 1.34 + bob, -0.2);
    this.body.rotation.set(-0.38 + s.effort * 0.1, Math.sin(s.phase) * 0.035 * moving, Math.sin(s.phase) * 0.04 * moving);
    const breathe = 1 + Math.sin(s.time * 2.4) * 0.012;
    this.body.scale.set(breathe, breathe, 1);

    this.headYaw = damp(this.headYaw, s.lookYaw, 5, dt);
    this.headPitch = damp(this.headPitch, s.lookPitch, 6, dt);
    const nod = Math.sin(s.phase * 2 - 0.9) * (0.012 + s.effort * 0.012) * moving;
    this.headOffset.x = damp(this.headOffset.x, this.headYaw * 0.14, 6, dt);
    const H = _h.set(
      this.headOffset.x + Math.sin(s.time * 0.9) * 0.008,
      1.955 + bob * 0.5 + nod * 0.5 - s.effort * 0.06 + s.airborne * 0.04,
      0.13 + nod + s.effort * 0.09,
    );
    const c = this.neckCurve;
    c.v0.set(this.body.position.x * 0.5, 1.43 + bob, 0.01);
    c.v1.set(H.x * 0.1, 1.62 + bob, 0.36 + s.effort * 0.05);
    c.v2.set(H.x * 0.5, H.y - 0.27, H.z - 0.33);
    c.v3.set(H.x, H.y - 0.015, H.z - 0.015);
    this.updateNeck();
    this.head.position.copy(H);
    this.head.rotation.set(this.headPitch + nod * 0.8, this.headYaw, -this.headYaw * 0.15);

    this.blinkAt -= dt;
    if (this.blinkAt < 0) {
      this.blink = 0.16;
      this.blinkAt = 2 + Math.random() * 3.5;
    }
    this.blink = Math.max(0, this.blink - dt);
    const lid = s.happy > 0 ? 0.3 : this.blink > 0 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.y = damp(e.scale.y, lid, 40, dt);
    this.crest.rotation.x = -0.1 - moving * 0.15 + Math.sin(s.time * 11) * 0.06 * moving;
    this.hat.rotation.z = Math.sin(s.phase * 2) * 0.012 * moving;

    this.upper.rotation.x = -this.open * 0.2;
    this.lower.rotation.x = this.open * 0.48;
    this.updatePouch(s.time, s.count);

    this.wings.forEach((w, i) => this.updateWing(w, s.grips[i], s.flap, s.time, bob));
    this.legs.forEach((l, i) => this.updateLeg(l, s.pedals[i], s.phase, bob * 0.5));
    this.updateScarf(dt, s.time, s.speed);
  }

  /** 喉囊大致中心（车身局部坐标）。 */
  mouth(out) {
    return out.set(this.head.position.x + this.headYaw * 0.35, this.head.position.y - 0.12, this.head.position.z + 0.42);
  }
}

function place(mesh, a, b) {
  _tmp.subVectors(b, a);
  const len = _tmp.length();
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(_up, _tmp.multiplyScalar(1 / (len || 1)));
  mesh.scale.set(1, len, 1);
}

const _up = V(0, 1, 0);
const _s = V();
const _w = V();
const _u = V();
const _e = V();
const _h = V();
const _n = V();
const _b = V();
const _tan = V();
const _tmp = V();
const _bend = V();
const _a1 = V();
const _a2 = V();
const _a3 = V();
const _fp = V();
const _fd = V();
const _fn = V();
const _fx = V();
const _m = new THREE.Matrix4();
