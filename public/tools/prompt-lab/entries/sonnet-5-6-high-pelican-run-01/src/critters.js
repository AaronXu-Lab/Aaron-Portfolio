import * as THREE from 'three';
import { V, TAU, clamp, lerp, smooth, part, merge, strut, loft, canvasTexture } from './util.js';
import { groundHeight, roadHeight, riverDistance, WATER_Y } from './track.js';

const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

function mesh(parts, material, cast = true) {
  const m = new THREE.Mesh(merge(parts), material);
  m.castShadow = cast;
  return m;
}

// ---------------- 鱼 ----------------

function makeFish(color, belly, material) {
  const body = loft(16, 14, (u, v, t) => {
    const r = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.75))), 0.8);
    const a = v * TAU;
    t.set(Math.cos(a) * 0.062 * r, Math.sin(a) * 0.145 * r, lerp(-0.24, 0.25, u));
  }, true);
  const g = part(body, color);
  const p = g.attributes.position;
  const c = g.attributes.color;
  const b = new THREE.Color(belly);
  for (let i = 0; i < p.count; i++) {
    const k = smooth(0.02, -0.07, p.getY(i));
    c.setXYZ(i, lerp(c.getX(i), b.r, k), lerp(c.getY(i), b.g, k), lerp(c.getZ(i), b.b, k));
  }
  const parts = [g];
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.SphereGeometry(0.034, 8, 6), '#ffffff', [s * 0.055, 0.035, 0.15]));
    parts.push(part(new THREE.SphereGeometry(0.019, 8, 6), '#17161c', [s * 0.082, 0.035, 0.158]));
  }
  parts.push(part(new THREE.ConeGeometry(0.07, 0.14, 4), color, [0, 0.14, -0.02], [-0.6, 0, 0], [0.25, 1, 1]));
  const fish = new THREE.Group();
  fish.add(mesh(parts, material));
  const tail = new THREE.Group();
  tail.position.z = -0.22;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.08, 0.07, -0.22, 0.17);
  shape.quadraticCurveTo(-0.13, 0, -0.22, -0.17);
  shape.quadraticCurveTo(-0.08, -0.06, 0, 0);
  const tg = new THREE.ShapeGeometry(shape);
  tg.rotateY(-Math.PI / 2);
  tail.add(mesh([part(tg, color)], material));
  fish.add(tail);
  fish.userData.tail = tail;
  return fish;
}

/** 鱼身自带一点本色光，天色再暗也看得清。 */
function fishMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.28;',
    );
  };
  m.customProgramCacheKey = () => 'fish';
  return m;
}

export class FishSchool {
  constructor(scene, track, fx) {
    this.scene = scene;
    this.track = track;
    this.fx = fx;
    const m = fishMaterial();
    const kinds = [['#ff7a3c', '#fff1d0'], ['#4aa3e8', '#e8f6ff'], ['#ffc933', '#fff8d8']];
    this.pool = Array.from({ length: 7 }, (_, i) => {
      const obj = makeFish(...kinds[i % 3], m);
      obj.visible = false;
      obj.scale.setScalar(1.15);
      scene.add(obj);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.34, 0.45, 32),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      scene.add(ring);
      return { obj, ring, state: 'idle', t: 0, from: V(), at: V() };
    });
    this.timer = 1.2;
  }

  reset() {
    for (const f of this.pool) {
      f.state = 'idle';
      f.obj.visible = f.ring.visible = false;
    }
  }

  spawn(s, speed, onSplash) {
    const f = this.pool.find((x) => x.state === 'idle');
    if (!f) return;
    const tr = this.track;
    f.s = s + clamp(speed * 2.3, 9, 19);
    const c = tr.pos(f.s, 0);
    f.d = [-1.05, 0, 1.05][Math.floor(Math.random() * 3)];
    f.high = Math.random() < 0.26;
    f.h = f.high ? 2.82 : 1.93;
    const bridge = riverDistance(c.x, c.z) < 9;
    tr.pos(f.s, bridge ? 4.6 : 3.25, f.from);
    f.from.y = bridge ? WATER_Y : roadHeight(c.x, c.z);
    tr.pos(f.s, f.d, f.at);
    f.base = roadHeight(c.x, c.z);
    f.at.y = f.base + f.h;
    f.state = 'leap';
    f.t = 0;
    f.obj.visible = f.ring.visible = true;
    f.ring.position.set(f.at.x, f.base + 0.04, f.at.z);
    f.ring.material.color.set(f.high ? '#ffd23f' : '#ffffff');
    this.fx.splash(f.from, 14);
    onSplash?.();
  }

  /** 返回本帧被吃到的鱼数。 */
  update(dt, time, rider) {
    let caught = 0;
    const tr = this.track;
    for (const f of this.pool) {
      if (f.state === 'idle') continue;
      f.t += dt;
      const o = f.obj;
      const tail = o.userData.tail;
      if (f.state === 'leap') {
        const k = Math.min(1, f.t / 0.95);
        o.position.lerpVectors(f.from, f.at, k);
        o.position.y += Math.sin(Math.PI * k) * 1.15;
        o.rotation.set((1 - k) * -1.1 + k * 0, tr.yaw(f.s) + Math.PI * 0.5 * (1 - k) + Math.PI * k, 0);
        tail.rotation.y = Math.sin(time * 22) * 0.6;
        if (k >= 1) f.state = 'hover';
      } else if (f.state === 'hover') {
        o.position.copy(f.at);
        o.position.y += Math.sin(time * 4 + f.d) * 0.07;
        o.rotation.set(Math.sin(time * 3) * 0.2, tr.yaw(f.s) + Math.PI + Math.sin(time * 2.4 + f.d) * 0.7, Math.sin(time * 5) * 0.12);
        tail.rotation.y = Math.sin(time * 14) * 0.55;
        if (Math.random() < dt * 9) this.fx.spark(o.position, 1, f.high ? '#ffe36b' : '#d8f6ff', 0.35);
      } else if (f.state === 'fall') {
        f.v.y -= 9 * dt;
        o.position.addScaledVector(f.v, dt);
        o.rotation.x += dt * 5;
        if (o.position.y < f.base + 0.05) {
          this.fx.splash(o.position, 10);
          f.state = 'idle';
          o.visible = false;
        }
        continue;
      }
      const pulse = 1 + Math.sin(time * 6) * 0.1;
      f.ring.scale.setScalar(pulse);
      const ds = tr.delta(rider.mouthS, f.s);
      f.ring.material.opacity = clamp(0.85 - Math.abs(ds) * 0.02, 0.35, 0.85);
      const dy = o.position.y - rider.mouthY;
      if (Math.abs(ds) < 0.55 && Math.abs(f.d - rider.d) < 0.68 && Math.abs(dy) < 0.55 && rider.count < 6 && f.t > 0.5) {
        f.state = 'idle';
        o.visible = f.ring.visible = false;
        this.fx.spark(o.position, 16, '#fff3a6', 1.6);
        rider.count++;
        caught++;
      } else if (ds < -1.6) {
        f.state = 'fall';
        f.v = V().subVectors(f.from, o.position).multiplyScalar(0.7);
        f.v.y = 2.5;
        f.ring.visible = false;
      }
    }
    return caught;
  }

  /** 找到最近的待吃鱼，用于张嘴和注视。 */
  nearest(rider) {
    let best = null;
    let bd = 1e9;
    for (const f of this.pool) {
      if (f.state !== 'hover' && f.state !== 'leap') continue;
      const ds = this.track.delta(rider.mouthS, f.s);
      if (ds > -0.5 && ds < bd) {
        bd = ds;
        best = f;
      }
    }
    return best ? { fish: best, ds: bd } : null;
  }
}

// ---------------- 鸭子 ----------------

function makeDuck(scale, material, duckling) {
  const body = duckling ? '#ffe36b' : '#fdfaf2';
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  inner.add(mesh([
    part(new THREE.SphereGeometry(0.22, 16, 12), body, [0, 0.27, -0.02], [0, 0, 0], [0.9, 0.82, 1.3]),
    part(new THREE.ConeGeometry(0.11, 0.22, 8), body, [0, 0.36, -0.3], [-1.0, 0, 0]),
    part(strut(V(0, 0.32, 0.15), V(0, 0.52, 0.2), 0.08, 0.065), body),
    part(new THREE.SphereGeometry(0.11, 14, 10), body, [0, 0.55, 0.22]),
    part(new THREE.SphereGeometry(0.06, 10, 8), '#ff9b24', [0, 0.53, 0.34], [0, 0, 0], [1, 0.42, 1.4]),
    part(new THREE.SphereGeometry(0.02, 8, 6), '#1c1a20', [0.082, 0.58, 0.28]),
    part(new THREE.SphereGeometry(0.02, 8, 6), '#1c1a20', [-0.082, 0.58, 0.28]),
    part(new THREE.SphereGeometry(0.15, 12, 8), duckling ? '#f2cf49' : '#ece6d6', [0.16, 0.3, -0.04], [0, 0, 0], [0.35, 0.7, 1.15]),
    part(new THREE.SphereGeometry(0.15, 12, 8), duckling ? '#f2cf49' : '#ece6d6', [-0.16, 0.3, -0.04], [0, 0, 0], [0.35, 0.7, 1.15]),
  ], material));
  const feet = [-1, 1].map((s) => {
    const f = mesh([
      part(strut(V(0, 0, 0), V(0, -0.12, 0), 0.022), '#ff9b24'),
      part(new THREE.BoxGeometry(0.09, 0.02, 0.12), '#ff9b24', [0, -0.125, 0.03]),
    ], material);
    f.position.set(s * 0.09, 0.14, 0);
    inner.add(f);
    return f;
  });
  g.scale.setScalar(scale);
  g.userData = { inner, feet };
  return g;
}

export class Ducks {
  constructor(scene, track, fx) {
    this.track = track;
    this.fx = fx;
    const m = mat();
    this.list = [0, 1, 2, 3].map((i) => {
      const obj = makeDuck(i ? 0.68 : 1.15, m, i > 0);
      obj.visible = false;
      scene.add(obj);
      return { obj, i };
    });
    this.active = false;
    this.timer = 9;
  }

  spawn(s) {
    this.active = true;
    this.s = s + 30;
    this.d = -3.4;
    this.hurry = false;
    this.fled = 0;
    for (const k of this.list) {
      k.obj.visible = true;
      k.d = -3.4 - k.i * 0.62;
      k.s = this.s - k.i * 0.14;
      k.bump = 0;
    }
  }

  scare(riderS) {
    if (this.active && this.track.delta(riderS, this.s) < 30) {
      this.hurry = true;
      return true;
    }
    return false;
  }

  /** 返回撞到时为 true。 */
  update(dt, time, rider) {
    if (!this.active) return false;
    let hit = false;
    let alive = false;
    for (const k of this.list) {
      const rate = this.hurry ? 2.2 : 0.62;
      k.d += rate * dt;
      const o = k.obj;
      if (k.d > 3.3) o.visible = false;
      else alive = true;
      this.track.pos(k.s, k.d, o.position);
      o.position.y = roadHeight(o.position.x, o.position.z);
      if (Math.abs(k.d) > 2.1) o.position.y = Math.min(o.position.y, Math.max(groundHeight(o.position.x, o.position.z), o.position.y - 0.05));
      if (k.bump > 0) {
        k.bump -= dt;
        o.position.y += Math.sin(clamp(k.bump / 0.7, 0, 1) * Math.PI) * 0.8;
      }
      const t = this.track.tangent(k.s);
      o.rotation.y = Math.atan2(-t.z, t.x);
      const w = time * (this.hurry ? 18 : 8) + k.i * 1.7;
      o.userData.inner.rotation.z = Math.sin(w) * 0.16;
      o.userData.feet[0].rotation.x = Math.sin(w) * 0.7;
      o.userData.feet[1].rotation.x = -Math.sin(w) * 0.7;
      const ds = this.track.delta(rider.s, k.s);
      if (o.visible && k.bump <= 0 && ds > -0.5 && ds < 0.95 && Math.abs(k.d - rider.d) < 0.42 && rider.jump < 0.3 && rider.speed > 0.6) {
        k.bump = 0.7;
        this.hurry = true;
        hit = true;
        this.fx.spark(o.position, 10, '#ffffff', 1.2);
      }
    }
    if (!alive || this.track.delta(rider.s, this.s) < -14) {
      this.active = false;
      for (const k of this.list) k.obj.visible = false;
    }
    return hit;
  }
}

// ---------------- 雏鸟与喂食 ----------------

export class Nest {
  constructor(scene, track, world, fx) {
    this.scene = scene;
    this.fx = fx;
    this.track = track;
    this.s = world.nestS;
    const m = mat();
    const top = world.nestTop;
    this.chicks = [[0.0, -0.3], [0.36, 0.22], [-0.38, 0.2]].map(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(top.x + x, top.y, top.z + z);
      const down = '#eceae4';
      g.add(mesh([
        part(new THREE.SphereGeometry(0.24, 16, 12), down, [0, 0.2, 0], [0, 0, 0], [1, 0.95, 1.05]),
        part(new THREE.SphereGeometry(0.1, 8, 6), '#d7d5d0', [0.18, 0.2, -0.04], [0, 0, 0], [0.5, 0.8, 1.2]),
        part(new THREE.SphereGeometry(0.1, 8, 6), '#d7d5d0', [-0.18, 0.2, -0.04], [0, 0, 0], [0.5, 0.8, 1.2]),
      ], m));
      const head = new THREE.Group();
      head.position.set(0, 0.45, 0.06);
      head.add(mesh([
        part(new THREE.SphereGeometry(0.14, 14, 10), down),
        part(new THREE.ConeGeometry(0.03, 0.12, 5), '#d7d5d0', [0, 0.16, -0.02], [-0.4, 0, 0]),
        part(new THREE.SphereGeometry(0.028, 8, 6), '#1d1b22', [0.09, 0.035, 0.1]),
        part(new THREE.SphereGeometry(0.028, 8, 6), '#1d1b22', [-0.09, 0.035, 0.1]),
      ], m));
      const up = mesh([part(new THREE.ConeGeometry(0.055, 0.28, 8), '#ffa62b', [0, 0, 0.14], [Math.PI / 2, 0, 0], [1, 1, 0.55])], m);
      const lo = mesh([part(new THREE.ConeGeometry(0.05, 0.24, 8), '#ffc370', [0, 0, 0.12], [Math.PI / 2, 0, 0], [1, 1, 0.6])], m);
      up.position.set(0, -0.015, 0.1);
      lo.position.set(0, -0.045, 0.1);
      head.add(up, lo);
      g.add(head);
      scene.add(g);
      return { g, head, up, lo, i, joy: 0, baseY: top.y };
    });
    this.flying = [];
    this.fishMat = fishMaterial();
    this.cool = 0;
    this.turn = 0;
  }

  /** 靠近鸟窝时把喉囊里的鱼一条条抛出去。返回本帧送出的条数。 */
  update(dt, time, rider, riderMouthWorld, onFed) {
    const ds = this.track.delta(rider.s, this.s);
    const near = Math.abs(ds) < 8;
    this.cool -= dt;
    let sent = 0;
    if (near && rider.count > 0 && this.cool <= 0) {
      this.cool = 0.24;
      rider.count--;
      sent = 1;
      const chick = this.chicks[this.turn++ % 3];
      const obj = makeFish(['#ff7a3c', '#4aa3e8', '#ffc933'][this.turn % 3], '#fff4dc', this.fishMat);
      this.scene.add(obj);
      this.flying.push({ obj, from: riderMouthWorld.clone(), chick, t: 0 });
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 0.75;
      const k = Math.min(1, f.t);
      const to = _to.copy(f.chick.g.position);
      to.y += 0.55;
      f.obj.position.lerpVectors(f.from, to, k);
      f.obj.position.y += Math.sin(Math.PI * k) * 1.6;
      f.obj.lookAt(to);
      f.obj.rotation.z = time * 9;
      f.obj.scale.setScalar(1 - k * 0.35);
      if (k >= 1) {
        this.scene.remove(f.obj);
        f.obj.traverse((o) => o.geometry?.dispose());
        f.chick.joy = 1.2;
        this.fx.hearts(to);
        this.flying.splice(i, 1);
        onFed();
      }
    }
    const excited = Math.abs(ds) < 26;
    for (const c of this.chicks) {
      c.joy = Math.max(0, c.joy - dt);
      const hop = excited || c.joy > 0 ? Math.max(0, Math.sin(time * (c.joy > 0 ? 12 : 7) + c.i * 2)) : 0;
      c.g.position.y = c.baseY + hop * 0.12;
      const look = Math.atan2(riderMouthWorld.x - c.g.position.x, riderMouthWorld.z - c.g.position.z);
      c.g.rotation.y = excited ? look : look * 0.3 + Math.sin(time * 0.6 + c.i * 2);
      const gape = excited ? 0.45 + Math.sin(time * 10 + c.i) * 0.2 : c.joy > 0 ? 0.1 : 0.02;
      c.up.rotation.x = -gape;
      c.lo.rotation.x = gape;
      c.head.rotation.x = excited ? -0.3 : 0;
    }
    return sent;
  }
}

const _to = V();

// ---------------- 粒子与气氛 ----------------

export class Effects {
  constructor(scene, shared) {
    this.scene = scene;
    const MAX = (this.max = 420);
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.base = new Float32Array(MAX);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uScale: (this.scale = { value: 600 }) },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float size; attribute vec3 color; uniform float uScale; varying vec3 vC;
        void main() {
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vC;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vC, smoothstep(0.5, 0.2, d));
          #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);

    // 爱心
    const tex = canvasTexture(64, 64, (c) => {
      c.fillStyle = '#ff5c7a';
      c.beginPath();
      c.moveTo(32, 56);
      c.bezierCurveTo(-8, 30, 8, 0, 32, 20);
      c.bezierCurveTo(56, 0, 72, 30, 32, 56);
      c.fill();
    });
    this.heartPool = Array.from({ length: 16 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      s.visible = false;
      s.scale.setScalar(0.3);
      scene.add(s);
      return { s, t: 0 };
    });
    this.heartNext = 0;

    // 铃声波纹
    this.waves = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.94, 1, 48),
        new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      return { m, t: 9 };
    });

    // 花瓣（跟随镜头周围循环）
    const petal = new THREE.CircleGeometry(0.045, 5);
    petal.scale(1, 0.68, 1);
    this.petals = new THREE.InstancedMesh(petal, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#553338' }), 130);
    this.petalData = Array.from({ length: 130 }, () => ({
      p: V((Math.random() - 0.5) * 18, Math.random() * 6, (Math.random() - 0.5) * 18),
      a: Math.random() * TAU,
      r: 1 + Math.random() * 3,
      v: 0.25 + Math.random() * 0.45,
    }));
    const pc = new THREE.Color();
    this.petalData.forEach((_, i) => this.petals.setColorAt(i, pc.set(i % 3 === 0 ? '#ffe35c' : i % 3 === 1 ? '#ffc2d2' : '#ffffff')));
    this.petals.frustumCulled = false;
    scene.add(this.petals);

    // 蝴蝶
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.01);
    shape.bezierCurveTo(0.03, 0.13, 0.15, 0.14, 0.14, 0.05);
    shape.quadraticCurveTo(0.12, 0, 0.05, -0.005);
    shape.bezierCurveTo(0.13, -0.03, 0.09, -0.11, 0.03, -0.085);
    shape.quadraticCurveTo(0, -0.06, 0, -0.02);
    const wg = new THREE.ShapeGeometry(shape, 8);
    wg.rotateX(-Math.PI / 2);
    const colors = ['#ffffff', '#ffb02e', '#8fd0ff', '#ffe34d', '#ff8fb0'];
    this.butterflies = Array.from({ length: 9 }, (_, i) => {
      const g = new THREE.Group();
      const m = new THREE.MeshLambertMaterial({ color: colors[i % 5], emissive: colors[i % 5], emissiveIntensity: 0.25, side: THREE.DoubleSide });
      const l = new THREE.Mesh(wg, m);
      const r = new THREE.Mesh(wg, m);
      r.scale.x = -1;
      g.add(l, r);
      scene.add(g);
      return { g, l, r, home: V((Math.random() - 0.5) * 14, 0.7 + Math.random(), (Math.random() - 0.5) * 14), ph: Math.random() * 9 };
    });

    // 萤火虫
    const n = 90;
    const fp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) fp.set([(Math.random() - 0.5) * 24, 0.3 + Math.random() * 2.6, (Math.random() - 0.5) * 24], i * 3);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.fireflies = new THREE.Points(fg, new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uK: (this.fireK = { value: 0 }), uScale: this.scale },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uScale; varying float vA;
        void main() {
          vec3 p = position;
          float i = position.x * 3.1 + position.z * 7.7;
          p += vec3(sin(uTime * 0.7 + i), sin(uTime * 1.1 + i * 1.3) * 0.4, cos(uTime * 0.6 + i)) * 0.7;
          vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.4 + i * 2.0), 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 0.14 * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uK; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float g = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(0.85, 1.0, 0.4, g * g * vA * uK * 1.5);
        }`,
    }));
    this.fireflies.frustumCulled = false;
    scene.add(this.fireflies);
  }

  emit(x, y, z, vx, vy, vz, color, size, life, grav) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    _col.set(color);
    this.col.set([_col.r, _col.g, _col.b], i * 3);
    this.base[i] = size;
    this.life[i] = life;
    this.grav[i] = grav;
  }

  splash(p, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = Math.random() * 1.2;
      this.emit(p.x, p.y + 0.05, p.z, Math.cos(a) * v, 1.2 + Math.random() * 2.2, Math.sin(a) * v, '#e4f7ff', 0.07 + Math.random() * 0.05, 0.7, 8);
    }
  }

  spark(p, n, color, speed) {
    for (let i = 0; i < n; i++) {
      this.emit(p.x, p.y, p.z, (Math.random() - 0.5) * speed * 2, (Math.random() - 0.3) * speed * 1.6, (Math.random() - 0.5) * speed * 2, color, 0.05 + Math.random() * 0.06, 0.45 + Math.random() * 0.4, 1);
    }
  }

  dust(p, dx, dz) {
    this.emit(p.x, p.y + 0.06, p.z, dx + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.4, dz + (Math.random() - 0.5) * 0.6, '#f2dcae', 0.1 + Math.random() * 0.12, 0.55, 0.3);
  }

  hearts(p) {
    for (let i = 0; i < 2; i++) {
      const h = this.heartPool[this.heartNext++ % this.heartPool.length];
      h.s.position.set(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.2 + i * 0.2, p.z + (Math.random() - 0.5) * 0.5);
      h.t = 1.3;
      h.s.visible = true;
    }
  }

  ring(p) {
    this.waves.forEach((w, i) => {
      w.m.position.copy(p);
      w.t = -i * 0.14;
    });
  }

  update(dt, time, focus, night, petalDensity, eye) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        this.size[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      this.size[i] = this.base[i] * clamp(this.life[i] * 3, 0, 1);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = true;

    for (const h of this.heartPool) {
      if (h.t <= 0) continue;
      h.t -= dt;
      h.s.position.y += dt * 0.8;
      h.s.material.opacity = clamp(h.t * 1.5, 0, 1);
      if (h.t <= 0) h.s.visible = false;
    }
    for (const w of this.waves) {
      w.t += dt;
      w.m.visible = w.t > 0 && w.t < 0.8;
      w.m.scale.setScalar(0.3 + Math.max(0, w.t) * 7);
      w.m.material.opacity = clamp(1 - w.t / 0.8, 0, 1) * 0.85;
    }

    const count = Math.round(40 + petalDensity * 90);
    this.petals.count = count;
    for (let i = 0; i < count; i++) {
      const d = this.petalData[i];
      d.p.y -= d.v * dt;
      d.p.x += Math.sin(time * 0.8 + d.a) * 0.35 * dt + 0.25 * dt;
      d.p.z += Math.cos(time * 0.6 + d.a * 2) * 0.3 * dt;
      if (d.p.y < -0.2) d.p.y += 5.5;
      // 以镜头焦点为中心环绕复用
      _v.set(wrapAround(d.p.x - focus.x), d.p.y, wrapAround(d.p.z - focus.z)).add(_f.set(focus.x, focus.y - 0.6, focus.z));
      _e.set(time * d.r + d.a, time * 0.7 * d.r, d.a);
      _q.setFromEuler(_e);
      // 贴近镜头的花瓣缩小，避免糊住画面
      _m.compose(_v, _q, _size.setScalar(smooth(1, 3.2, _v.distanceTo(eye))));
      this.petals.setMatrixAt(i, _m);
    }
    this.petals.instanceMatrix.needsUpdate = true;

    for (const b of this.butterflies) {
      const t = time * 0.55 + b.ph;
      const x = wrapAround(b.home.x - focus.x, 16) + focus.x + Math.sin(t * 1.3) * 1.6;
      const z = wrapAround(b.home.z - focus.z, 16) + focus.z + Math.cos(t) * 1.6;
      b.g.position.set(x, Math.max(groundHeight(x, z), WATER_Y) + b.home.y + Math.sin(t * 3) * 0.3, z);
      b.g.rotation.y = Math.atan2(Math.cos(t * 1.3) * 1.3, -Math.sin(t));
      const flap = Math.sin(time * 17 + b.ph) * 1.05;
      b.l.rotation.z = flap;
      b.r.rotation.z = -flap;
      b.g.visible = night < 0.5 && b.g.position.distanceToSquared(eye) > 3;
    }
    this.fireflies.position.set(focus.x, focus.y - 0.9, focus.z);
    this.fireK.value = night;
    this.fireflies.visible = night > 0.05;
  }
}

function wrapAround(x, size = 18) {
  return ((((x + size / 2) % size) + size) % size) - size / 2;
}

const _col = new THREE.Color();
const _v = V();
const _f = V();
const _size = V();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
