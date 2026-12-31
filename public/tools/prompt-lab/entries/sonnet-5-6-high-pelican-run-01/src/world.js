import * as THREE from 'three';
import { V, TAU, clamp, lerp, smooth, rng, part, merge, Batch, strut, loft, matrixOf, canvasTexture } from './util.js';
import { groundHeight, roadHeight, riverDistance, WATER_Y, RIVER_ANGLE, POND_R } from './track.js';

const rand = rng(20261230);
const rr = (a, b) => a + (b - a) * rand();
const pick = (list) => list[Math.floor(rand() * list.length)];

/** 带风摆的材质：顶点越高摆得越多。 */
function swayMaterial(shared, amp, opts = {}, light = null) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime;
    if (light) {
      // 让花色自己透一点光，逆光时也保持明亮
      s.uniforms.uBloom = light;
      s.fragmentShader = 'uniform float uBloom;\n' + s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n      totalEmissiveRadiance += diffuseColor.rgb * uBloom;',
      );
    }
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = position;
      #endif
      float sw = sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.27) + 0.4 * sin(uTime * 3.1 + ip.z * 0.9);
      transformed.x += sw * ${amp.toFixed(3)} * abs(position.y);
      transformed.z += cos(uTime * 1.3 + ip.x * 0.5) * ${(amp * 0.6).toFixed(3)} * abs(position.y);`,
    );
  };
  m.customProgramCacheKey = () => `sway${amp}${light ? 'b' : ''}`;
  return m;
}

/** 按方位角分扇区的实例化网格。 */
function scatter(scene, geometry, material, items, sectors = 12) {
  const buckets = Array.from({ length: sectors }, () => []);
  items.forEach((it) => {
    const a = (Math.atan2(it.z, it.x) + Math.PI) / TAU;
    buckets[Math.min(sectors - 1, Math.floor(a * sectors))].push(it);
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  buckets.forEach((list) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((it, i) => {
      q.setFromAxisAngle(V(0, 1, 0), it.ry || 0);
      m.compose(V(it.x, it.y, it.z), q, V(it.s, it.sy || it.s, it.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(it.c || '#ffffff'));
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    scene.add(mesh);
  });
}

export class World {
  constructor(scene, track, shared) {
    this.scene = scene;
    this.track = track;
    this.shared = shared;
    const L = track.length;
    this.nestS = L * 0.2;
    this.villageS = L * 0.83;
    this.groveS = [L * 0.48, L * 0.6];
    this.nestPos = track.road(this.nestS, -4.6);
    this.villagePos = track.pos(this.villageS, -19);
    this.spinners = [];
    this.bloomLight = { value: 0.3 };
    this.kites = [];

    this.flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.smoothMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.glowMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb24a', emissiveIntensity: 0 });
    this.solid = new Batch(36);
    this.windows = new Batch(60);
    this.lanterns = new Batch(60);

    this.buildGround();
    this.buildRoad();
    this.buildWater();
    this.buildFields();
    this.buildTrees();
    this.buildVillage();
    this.buildLandmarks();
    this.buildSkyLife();

    scene.add(this.solid.build(this.flat));
    scene.add(this.windows.build(this.glowMat, { cast: false }));
    scene.add(this.lanterns.build(this.glowMat, { cast: false }));
  }

  fieldType(x, z) {
    const c = Math.cos(0.4);
    const s = Math.sin(0.4);
    const u = (x * c - z * s) / 13;
    const v = (x * s + z * c) / 13;
    const iu = Math.floor(u);
    const iv = Math.floor(v);
    const h = Math.abs(Math.sin(iu * 127.1 + iv * 311.7) * 43758.5453) % 1;
    const edge = Math.min(u - iu, 1 - (u - iu), v - iv, 1 - (v - iv)) * 13;
    return { type: h < 0.56 ? 'rape' : h < 0.8 ? 'meadow' : 'paddy', edge, row: (u - iu) * 13 };
  }

  buildGround() {
    const size = 300;
    const n = 220;
    const g = new THREE.PlaneGeometry(size, size, n, n);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const h = groundHeight(x, z);
      p.setY(i, h);
      const f = this.fieldType(x, z);
      const noise = Math.sin(x * 0.9) * Math.sin(z * 1.1) * 0.5 + Math.sin(x * 0.23 + z * 0.31) * 0.5;
      if (f.edge < 0.75) c.set('#c9b06a');
      else if (f.type === 'rape') c.set('#9db23a');
      else if (f.type === 'meadow') c.set('#86bd4c');
      else c.set(Math.floor(f.row * 0.9) % 2 ? '#5f9e4a' : '#7cb852');
      const near = this.track.nearest(x, z);
      if (near.dist < 4.6) c.set('#8cbb4a').lerp(new THREE.Color('#b9a064'), 1 - smooth(2, 3.4, near.dist));
      if (h < WATER_Y + 0.35) c.set('#cdb98a').lerp(new THREE.Color('#3f6258'), smooth(0, 0.7, WATER_Y + 0.1 - h));
      c.offsetHSL(0, 0, noise * 0.025);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.smoothMat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  buildRoad() {
    const tr = this.track;
    const L = tr.length;
    const n = Math.round(L / 0.7);
    const across = [-1.95, -1.72, -1.1, -0.55, 0, 0.55, 1.1, 1.72, 1.95];
    const cols = ['#a89a7c', '#e3c896', '#d6b47e', '#ddbd87', '#e6c997', '#ddbd87', '#d6b47e', '#e3c896', '#a89a7c'];
    const pos = [];
    const col = [];
    const idx = [];
    const c = new THREE.Color();
    const q = V();
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * L;
      const center = tr.pos(s, 0);
      const y = roadHeight(center.x, center.z);
      const onBridge = riverDistance(center.x, center.z) < 7.5;
      across.forEach((d, j) => {
        tr.pos(s, d, q);
        pos.push(q.x, y - (Math.abs(d) > 1.9 ? 0.05 : 0), q.z);
        c.set(cols[j]);
        if (onBridge) c.set(j === 0 || j === 8 ? '#8d8a82' : (i + j) % 2 ? '#c2bdb0' : '#b3aea2');
        else c.offsetHSL(0, 0, (rand() - 0.5) * 0.05);
        col.push(c.r, c.g, c.b);
      });
      if (i < n) {
        const w = across.length;
        for (let j = 0; j < w - 1; j++) {
          const a = i * w + j;
          idx.push(a, a + 1, a + w, a + w, a + 1, a + w + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // 右侧灌溉水渠的石沿与鹅卵石
    for (let s = 0; s < L; s += 1.05) {
      const c0 = tr.pos(s, 0);
      if (riverDistance(c0.x, c0.z) < 9) continue;
      const y = roadHeight(c0.x, c0.z);
      const yaw = tr.yaw(s);
      for (const d of [2.45, 4.05]) {
        tr.pos(s, d + rr(-0.03, 0.03), q);
        this.solid.add(new THREE.BoxGeometry(0.3, 0.2, 1), pick(['#b8b2a2', '#a9a496', '#c4bdaa']), [q.x, y + 0.02, q.z], [0, yaw, 0]);
      }
      if (rand() < 0.5) {
        tr.pos(s + rr(0, 1), -rr(2.05, 2.5), q);
        this.solid.add(new THREE.DodecahedronGeometry(rr(0.07, 0.16), 0), pick(['#c9c3b0', '#a7a292']), [q.x, y, q.z], [rr(0, 3), rr(0, 3), 0], [1, 0.6, 1]);
      }
    }

    // 拱桥：两侧桥身与栏杆
    const stone = ['#b9b4a6', '#a8a396', '#c6c0b0'];
    for (let s = 0; s < L; s += 0.55) {
      const c0 = tr.pos(s, 0);
      const rd = riverDistance(c0.x, c0.z);
      if (rd > 8.5) continue;
      const y = roadHeight(c0.x, c0.z);
      const yaw = tr.yaw(s);
      const k = Math.min(1, rd / 4.2);
      const bottom = rd < 4.2 ? WATER_Y - 0.1 + (y - WATER_Y - 0.35) * Math.sqrt(1 - k * k) : groundHeight(c0.x, c0.z) - 0.2;
      for (const d of [-1.95, 1.95]) {
        tr.pos(s, d, q);
        const h = Math.max(0.12, y - bottom);
        this.solid.add(new THREE.BoxGeometry(0.34, h, 0.57), pick(stone), [q.x, y - h / 2 - 0.02, q.z], [0, yaw, 0]);
        if (rd < 8) this.solid.add(new THREE.BoxGeometry(0.2, 0.09, 0.57), '#d8d2c2', [q.x, y + 0.5, q.z], [0, yaw, 0]);
      }
    }
    for (let s = 0; s < L; s += 1.4) {
      const c0 = tr.pos(s, 0);
      if (riverDistance(c0.x, c0.z) > 8) continue;
      const y = roadHeight(c0.x, c0.z);
      for (const d of [-1.95, 1.95]) {
        tr.pos(s, d, q);
        this.solid.add(new THREE.BoxGeometry(0.16, 0.56, 0.16), '#cfc8b6', [q.x, y + 0.26, q.z], [0, tr.yaw(s), 0]);
        this.solid.add(new THREE.SphereGeometry(0.11, 8, 6), '#ddd6c4', [q.x, y + 0.62, q.z]);
      }
    }
  }

  waterMaterial() {
    const u = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    u.uTime = this.shared.uTime;
    u.uColor = { value: new THREE.Color('#4aa0a8') };
    u.uSky = { value: new THREE.Color('#ffffff') };
    this.waterUniforms = u;
    return new THREE.ShaderMaterial({
      uniforms: u,
      fog: true,
      transparent: true,
      vertexShader: `
        #include <fog_pars_vertex>
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform vec3 uColor, uSky;
        varying vec3 vW;
        void main() {
          vec2 p = vW.xz;
          float a = sin(p.x * 1.3 + uTime * 1.2) + sin(p.y * 1.7 - uTime * 0.9) + sin((p.x + p.y) * 0.8 + uTime * 0.7);
          float b = sin(p.x * 3.7 - uTime * 2.1 + a) * sin(p.y * 4.1 + uTime * 1.6);
          vec3 view = normalize(cameraPosition - vW);
          float fres = pow(1.0 - clamp(view.y, 0.0, 1.0), 3.0);
          vec3 col = mix(uColor, uSky, 0.18 + fres * 0.6 + a * 0.025);
          col += uSky * smoothstep(0.82, 1.0, b) * 0.35;
          gl_FragColor = vec4(col, 0.92);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
  }

  buildWater() {
    const mat = this.waterMaterial();
    const pond = new THREE.Mesh(new THREE.CircleGeometry(POND_R, 72), mat);
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = WATER_Y;
    this.scene.add(pond);
    const river = new THREE.Mesh(new THREE.PlaneGeometry(112, 12.4), mat);
    river.rotation.set(-Math.PI / 2, 0, -RIVER_ANGLE);
    river.position.set(Math.cos(RIVER_ANGLE) * 94, WATER_Y - 0.004, Math.sin(RIVER_ANGLE) * 94);
    this.scene.add(river);

    // 水渠
    const tr = this.track;
    const n = Math.round(tr.length / 0.8);
    const pos = [];
    const idx = [];
    const q = V();
    let prevOk = false;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * tr.length;
      const c0 = tr.pos(s, 0);
      const y = roadHeight(c0.x, c0.z) + 0.03;
      const ok = riverDistance(c0.x, c0.z) > 8.5;
      for (const d of [2.55, 3.95]) {
        tr.pos(s, d, q);
        pos.push(q.x, y, q.z);
      }
      if (i > 0 && ok && prevOk) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
      prevOk = ok;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.scene.add(new THREE.Mesh(g, mat));

    // 荷叶与荷花
    const leaf = merge([part(new THREE.CircleGeometry(0.62, 12, 0.35, TAU - 0.7), '#4f9a55', [0, 0, 0], [-Math.PI / 2, 0, 0])]);
    const leaves = [];
    for (let i = 0; i < 300; i++) {
      const a = rand() * TAU;
      const r = 18 + Math.sqrt(rand()) * 20;
      const x = Math.cos(a) * r + rr(-2, 2);
      const z = Math.sin(a) * r + rr(-2, 2);
      if (Math.hypot(x, z) > 39) continue;
      leaves.push({ x, y: WATER_Y + 0.02 + rand() * 0.02, z, s: rr(0.5, 1.5), ry: rand() * TAU, c: pick(['#ffffff', '#d8ffd0', '#b8e8c0']) });
      if (rand() < 0.12) {
        for (let k = 0; k < 7; k++) {
          const b = (k / 7) * TAU;
          this.solid.add(new THREE.SphereGeometry(0.17, 6, 4), k % 2 ? '#ffb3c6' : '#ff97b4',
            [x + Math.cos(b) * 0.13, WATER_Y + 0.42, z + Math.sin(b) * 0.13], [0, -b, 0.8], [0.45, 1.15, 0.8]);
        }
        this.solid.add(new THREE.SphereGeometry(0.08, 8, 6), '#ffd257', [x, WATER_Y + 0.43, z]);
        this.solid.add(strut(V(x, WATER_Y - 0.2, z), V(x, WATER_Y + 0.35, z), 0.025), '#5c8f4a');
      }
    }
    scatter(this.scene, leaf, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), leaves, 6);
  }

  blocked(x, z) {
    const h = groundHeight(x, z);
    if (h < WATER_Y + 0.45) return true;
    if (riverDistance(x, z) < 7.5) return true;
    if (Math.hypot(x - this.villagePos.x, z - this.villagePos.z) < 15) return true;
    if (Math.hypot(x - this.nestPos.x, z - this.nestPos.z) < 4) return true;
    return false;
  }

  buildFields() {
    // 油菜花丛：一根主茎 + 几团小花，花团挨着花团连成一片金黄
    const blooms = [part(new THREE.CylinderGeometry(0.014, 0.022, 0.62, 3, 1, true), '#6f9b33', [0, 0.31, 0])];
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4;
      const r = k ? 0.2 : 0;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = k ? 0.55 + (k % 3) * 0.08 : 0.8;
      blooms.push(part(new THREE.OctahedronGeometry(0.15, 0), k % 2 ? '#ffd814' : '#ffe63a', [x, y, z], [0, a, 0], [1, 0.55, 1]));
    }
    blooms.push(part(new THREE.ConeGeometry(0.06, 0.3, 3, 1, true), '#7fae38', [0.07, 0.24, 0.03], [0, 0, -0.8]));
    const rape = merge(blooms);
    const flower = [];
    const grass = [];
    const tufts = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      tufts.push(part(new THREE.ConeGeometry(0.035, 0.34, 3), k % 2 ? '#7fb446' : '#97c653',
        [Math.cos(a) * 0.08, 0.14, Math.sin(a) * 0.08], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45]));
    }
    const tuft = merge(tufts);
    const daisy = merge([
      part(strut(V(0, 0, 0), V(0, 0.22, 0), 0.01, 0.01, 3), '#679a3a'),
      part(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 7), '#ffffff', [0, 0.23, 0]),
      part(new THREE.SphereGeometry(0.035, 5, 4), '#ffc93c', [0, 0.25, 0]),
    ]);

    const step = 0.92;
    for (let x = -122; x < 122; x += step) {
      for (let z = -122; z < 122; z += step) {
        const px = x + rr(-0.4, 0.4);
        const pz = z + rr(-0.4, 0.4);
        const near = this.track.nearest(px, pz);
        if (near.dist > 30) continue;
        const f = this.fieldType(px, pz);
        if (f.type !== 'rape' || f.edge < 0.8) continue;
        if (near.side > -4.4 && near.side < 4.7 && near.dist < 5) continue;
        // 远处稀疏一些
        if (near.dist > 17 && rand() < 0.5) continue;
        if (this.blocked(px, pz)) continue;
        flower.push({ x: px, y: groundHeight(px, pz), z: pz, s: rr(0.8, 1.35), ry: rand() * TAU, c: pick(['#ffffff', '#fff2c0', '#ffffff', '#f4ffd0']) });
      }
    }
    const tr = this.track;
    const q = V();
    const daisies = [];
    for (let s = 0; s < tr.length; s += 0.34) {
      const side = rand() < 0.5 ? -1 : 1;
      const d = side < 0 ? -rr(2.1, 4.4) : rr(4.3, 5.2);
      tr.pos(s, d, q);
      if (this.blocked(q.x, q.z)) continue;
      const item = { x: q.x, y: groundHeight(q.x, q.z), z: q.z, s: rr(0.7, 1.4), ry: rand() * TAU };
      if (rand() < 0.28) daisies.push({ ...item, c: pick(['#ffffff', '#ffd1e0', '#d9d0ff']) });
      else grass.push(item);
    }
    scatter(this.scene, rape, swayMaterial(this.shared, 0.09, {}, this.bloomLight), flower, 16);
    scatter(this.scene, tuft, swayMaterial(this.shared, 0.2), grass, 10);
    scatter(this.scene, daisy, swayMaterial(this.shared, 0.14), daisies, 8);
  }

  tree(x, z, kind, s = 1) {
    const y = groundHeight(x, z) - 0.1;
    const B = this.solid;
    B.add(strut(V(x, y, z), V(x + rr(-0.2, 0.2), y + 2 * s, z + rr(-0.2, 0.2)), 0.22 * s, 0.11 * s), '#7a5a40');
    if (kind === 'round') {
      const col = pick(['#5c9a48', '#6fac4f', '#4f8a4a']);
      B.add(new THREE.IcosahedronGeometry(1.3 * s, 1), col, [x, y + 2.7 * s, z]);
      B.add(new THREE.IcosahedronGeometry(0.85 * s, 1), col, [x + 0.8 * s, y + 2.3 * s, z + 0.3 * s]);
      B.add(new THREE.IcosahedronGeometry(0.8 * s, 1), col, [x - 0.7 * s, y + 2.4 * s, z - 0.4 * s]);
    } else if (kind === 'peach') {
      for (let i = 0; i < 6; i++) {
        const a = rand() * TAU;
        const r = rr(0.2, 1.15) * s;
        const top = V(x + Math.cos(a) * r, y + rr(2.1, 3.3) * s, z + Math.sin(a) * r);
        B.add(strut(V(x, y + 1.6 * s, z), top, 0.07 * s, 0.03 * s, 5), '#7a5a40');
        B.add(new THREE.IcosahedronGeometry(rr(0.55, 0.85) * s, 1), pick(['#ffb7c9', '#ff9fba', '#ffd0dc', '#f98caa']), [top.x, top.y, top.z], [rand(), rand(), rand()], [1, 0.75, 1]);
      }
    } else if (kind === 'bamboo') {
      for (let i = 0; i < 6; i++) {
        const bx = x + rr(-0.9, 0.9);
        const bz = z + rr(-0.9, 0.9);
        const h = rr(3, 4.8) * s;
        const lean = rr(-0.3, 0.3);
        B.add(strut(V(bx, y, bz), V(bx + lean, y + h, bz), 0.05, 0.035, 5), '#8fb04a');
        for (let k = 0; k < 4; k++) {
          B.add(new THREE.ConeGeometry(0.28, 0.9, 4), pick(['#6ea63f', '#89bd4c']),
            [bx + lean * (0.6 + k * 0.1) + rr(-0.3, 0.3), y + h * (0.62 + k * 0.12), bz + rr(-0.3, 0.3)], [rr(-1.2, 1.2), rand(), rr(-1.2, 1.2)], [1, 1, 0.3]);
        }
      }
    }
  }

  willow(x, z, strands) {
    const y = groundHeight(x, z) - 0.1;
    const B = this.solid;
    B.add(strut(V(x, y, z), V(x + 0.2, y + 2.6, z), 0.3, 0.15), '#6e5a44');
    B.add(new THREE.IcosahedronGeometry(1.25, 1), '#8dbb4c', [x + 0.2, y + 3.3, z], [0, 0, 0], [1.2, 0.7, 1.2]);
    for (let i = 0; i < 34; i++) {
      const a = rand() * TAU;
      const r = rr(0.6, 1.6);
      strands.push({ x: x + 0.2 + Math.cos(a) * r, y: y + 3.4 - r * 0.2, z: z + Math.sin(a) * r, s: 1, sy: rr(0.7, 1.35), ry: rand() * TAU, c: pick(['#ffffff', '#e8ffc8', '#c8e8b0']) });
    }
  }

  buildTrees() {
    const tr = this.track;
    const q = V();
    const strands = [];
    // 池塘边的垂柳
    for (let a = 0; a < TAU; a += 0.27) {
      const r = 43.5 + rr(-0.6, 1.5);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (riverDistance(x, z) < 8 || tr.nearest(x, z).dist < 7) continue;
      if (rand() < 0.75) this.willow(x, z, strands);
    }
    // 桃花林（夹道成拱）
    for (let s = this.groveS[0]; s < this.groveS[1]; s += 3.1) {
      for (const d of [-6.4, 6.2]) {
        tr.pos(s + rr(-0.8, 0.8), d + rr(-0.4, 0.4), q);
        if (riverDistance(q.x, q.z) < 8) continue;
        this.tree(q.x, q.z, 'peach', rr(0.95, 1.2));
      }
    }
    // 零散树与竹丛
    let placed = 0;
    while (placed < 170) {
      const s = rand() * tr.length;
      const d = (rand() < 0.55 ? -1 : 1) * rr(9, 36);
      tr.pos(s, d, q);
      const near = tr.nearest(q.x, q.z);
      if (near.dist < 8 || this.blocked(q.x, q.z)) continue;
      const bamboo = near.s > tr.length * 0.66 && near.s < tr.length * 0.76;
      this.tree(q.x, q.z, bamboo ? 'bamboo' : rand() < 0.16 ? 'peach' : 'round', rr(0.75, 1.3));
      placed++;
    }
    for (let s = tr.length * 0.66; s < tr.length * 0.76; s += 2.2) {
      tr.pos(s, -rr(6.2, 8), q);
      if (!this.blocked(q.x, q.z)) this.tree(q.x, q.z, 'bamboo', rr(0.9, 1.15));
    }

    const strand = loft(8, 1, (u, v, t) => {
      const w = 0.075 * (1 - u * 0.8) * (1 + 0.5 * Math.sin(u * 30));
      t.set((v - 0.5) * w * 2, -u * 2.3, Math.sin(u * 2) * 0.12);
    });
    scatter(this.scene, part(strand, '#a5cd55'), swayMaterial(this.shared, 0.11), strands, 8);
  }

  house(x, z, yaw, w, d, h) {
    const y = groundHeight(x, z) - 0.15;
    const base = matrixOf([x, y, z], [0, yaw, 0]);
    const B = this.solid.at(base);
    B.add(new THREE.BoxGeometry(w, h, d), pick(['#f6f1e6', '#eee9dc', '#fbf7ee']), [0, h / 2, 0]);
    B.add(new THREE.BoxGeometry(w + 0.06, 0.34, d + 0.06), '#9a968c', [0, 0.17, 0]);
    const rh = d * 0.34;
    const slope = Math.atan2(rh, d / 2);
    const len = Math.hypot(rh, d / 2) + 0.28;
    for (const side of [-1, 1]) {
      const cz = side * (d / 4 + 0.08);
      B.add(new THREE.BoxGeometry(w - 0.1, 0.12, len), '#3d444d', [0, h + rh / 2, cz], [side * slope, 0, 0]);
      for (let i = -w / 2 + 0.25; i < w / 2 - 0.2; i += 0.32) {
        B.add(new THREE.BoxGeometry(0.09, 0.07, len), '#565f6a', [i, h + rh / 2 + 0.08, cz], [side * slope, 0, 0]);
      }
    }
    B.add(new THREE.BoxGeometry(w, 0.14, 0.16), '#2c3138', [0, h + rh + 0.06, 0]);
    // 马头墙
    for (const sx of [-w / 2, w / 2]) {
      [[0, d * 0.34, rh], [-d * 0.33, d * 0.34, rh * 0.45], [d * 0.33, d * 0.34, rh * 0.45]].forEach(([cz, cw, ch]) => {
        B.add(new THREE.BoxGeometry(0.24, ch + 0.25, cw), '#f6f1e6', [sx, h + (ch + 0.25) / 2, cz]);
        B.add(new THREE.BoxGeometry(0.38, 0.13, cw + 0.14), '#30363e', [sx, h + ch + 0.3, cz]);
        for (const e of [-1, 1]) B.add(new THREE.BoxGeometry(0.34, 0.1, 0.22), '#30363e', [sx, h + ch + 0.4, cz + e * cw * 0.5], [-e * 0.45, 0, 0]);
      });
    }
    B.add(new THREE.BoxGeometry(0.85, 1.35, 0.08), '#6b3b2a', [0, 0.68, d / 2 + 0.03]);
    B.add(new THREE.BoxGeometry(1.15, 0.14, 0.3), '#30363e', [0, 1.55, d / 2 + 0.12]);
    for (const sx of [-w * 0.3, w * 0.3]) {
      B.add(new THREE.BoxGeometry(0.62, 0.66, 0.05), '#2f3a44', [sx, h * 0.66, d / 2 + 0.02]);
      this.windows.at(base).add(new THREE.BoxGeometry(0.46, 0.5, 0.05), '#8a7050', [sx, h * 0.66, d / 2 + 0.045]);
      B.add(new THREE.BoxGeometry(0.05, 0.56, 0.06), '#2f3a44', [sx, h * 0.66, d / 2 + 0.07]);
      this.lanterns.at(base).add(new THREE.SphereGeometry(0.17, 10, 8), '#d8392c', [sx * 0.6, 1.4, d / 2 + 0.24], [0, 0, 0], [1, 0.85, 1]);
      B.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), '#d9a441', [sx * 0.6, 1.57, d / 2 + 0.24]);
      B.add(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5), '#d9a441', [sx * 0.6, 1.17, d / 2 + 0.24]);
    }
    this.solid.at(null);
    this.windows.at(null);
    this.lanterns.at(null);
  }

  buildVillage() {
    const tr = this.track;
    const spots = [
      [-15, -10, 4.2, 3.2, 2.6], [-7, -11, 3.4, 3, 2.3], [2, -9.5, 4.6, 3.4, 2.8], [11, -12, 3.6, 3, 2.4],
      [-12, -19, 4, 3.2, 3.2], [-1, -18, 5.2, 3.6, 2.6], [9, -21, 4.2, 3.2, 3], [18, -17, 3.4, 2.8, 2.2], [-22, -15, 3.6, 3, 2.4],
    ];
    const q = V();
    spots.forEach(([ds, d, w, dp, h]) => {
      const s = this.villageS + ds;
      tr.pos(s, d + rr(-0.6, 0.6), q);
      // 门朝向道路
      const t = tr.tangent(s);
      const yaw = Math.atan2(-t.z, t.x) + rr(-0.2, 0.2);
      this.house(q.x, q.z, yaw, w, dp, h);
    });
    // 散落在远处的农舍
    for (const [f, d] of [[0.05, -18], [0.36, -20], [0.42, -26], [0.7, -22], [0.93, 22]]) {
      tr.pos(tr.length * f, d, q);
      if (this.blocked(q.x, q.z)) continue;
      const t = tr.tangent(tr.length * f);
      const yaw = d < 0 ? Math.atan2(-t.z, t.x) : Math.atan2(t.z, -t.x);
      this.house(q.x, q.z, yaw, 4, 3.2, 2.5);
    }
    // 村口牌坊
    const s = this.villageS - 26;
    const y = tr.road(s).y;
    const yaw = tr.yaw(s);
    const c = tr.pos(s, 0);
    const B = this.solid.at(matrixOf([c.x, y, c.z], [0, yaw, 0]));
    for (const sx of [-2.25, 2.25]) {
      B.add(new THREE.CylinderGeometry(0.14, 0.18, 3.5, 10), '#a8432f', [sx, 1.75, 0]);
      B.add(new THREE.BoxGeometry(0.5, 0.35, 0.5), '#b4afa2', [sx, 0.15, 0]);
    }
    B.add(new THREE.BoxGeometry(5.2, 0.24, 0.3), '#a8432f', [0, 3.0, 0]);
    B.add(new THREE.BoxGeometry(5.6, 0.16, 0.75), '#3d444d', [0, 3.62, 0]);
    B.add(new THREE.BoxGeometry(3.4, 0.16, 0.65), '#3d444d', [0, 4.02, 0]);
    for (const sx of [-2.85, 2.85]) B.add(new THREE.BoxGeometry(0.55, 0.12, 0.75), '#3d444d', [sx, 3.73, 0], [0, 0, sx > 0 ? 0.45 : -0.45]);
    for (const sx of [-1.55, 1.55]) this.lanterns.at(B.base).add(new THREE.SphereGeometry(0.24, 10, 8), '#d8392c', [sx, 2.62, 0], [0, 0, 0], [1, 0.85, 1]);
    this.solid.at(null);
    this.lanterns.at(null);
    this.sign(V(c.x, y + 3.33, c.z), yaw, '花田村', 1.8, 0.5);
  }

  sign(pos, yaw, text, w, h) {
    const tex = canvasTexture(256, Math.round((256 * h) / w), (g, cw, ch) => {
      g.fillStyle = '#4a3020';
      g.fillRect(0, 0, cw, ch);
      g.strokeStyle = '#e8b85a';
      g.lineWidth = 6;
      g.strokeRect(6, 6, cw - 12, ch - 12);
      g.fillStyle = '#ffe9b8';
      g.font = `bold ${ch * 0.62}px "Kaiti SC", "STKaiti", "PingFang SC", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, cw / 2, ch / 2 + 2);
    });
    const front = new THREE.MeshLambertMaterial({ map: tex });
    const group = new THREE.Group();
    for (const side of [0, Math.PI]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front);
      m.rotation.y = side;
      m.position.z = side ? -0.17 : 0.17;
      group.add(m);
    }
    group.position.copy(pos);
    group.rotation.y = yaw;
    this.scene.add(group);
  }

  buildLandmarks() {
    const tr = this.track;
    // 鹈鹕窝：木台、大巢（雏鸟由 critters 添加）
    const n = this.nestPos;
    const B = this.solid;
    const ground = groundHeight(n.x, n.z);
    const top = n.y + 0.55;
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      B.add(strut(V(n.x + dx, ground - 0.2, n.z + dz), V(n.x + dx, top, n.z + dz), 0.09), '#8a6440');
    }
    B.add(new THREE.CylinderGeometry(1.25, 1.2, 0.14, 12), '#a87c4e', [n.x, top, n.z]);
    for (let i = 0; i < 90; i++) {
      const a = rand() * TAU;
      const r = rr(0.78, 1.08);
      B.add(new THREE.CylinderGeometry(0.035, 0.035, rr(0.5, 0.9), 4), pick(['#b8864a', '#8f6436', '#d0a35c']),
        [n.x + Math.cos(a) * r, top + rr(0.1, 0.42), n.z + Math.sin(a) * r], [Math.PI / 2 + rr(-0.3, 0.3), -a + rr(-0.4, 0.4), 0, ]);
    }
    B.add(new THREE.CylinderGeometry(0.9, 0.7, 0.2, 14), '#e3c27e', [n.x, top + 0.14, n.z]);
    this.nestTop = V(n.x, top + 0.24, n.z);
    const sp = tr.road(this.nestS - 4.5, -2.7);
    B.add(strut(V(sp.x, sp.y - 0.3, sp.z), V(sp.x, sp.y + 1.3, sp.z), 0.07), '#7a5a40');
    this.sign(V(sp.x, sp.y + 1.55, sp.z), tr.yaw(this.nestS) + Math.PI - 0.35, '鹈鹕窝', 1.2, 0.46);
    B.add(new THREE.BoxGeometry(1.26, 0.52, 0.3), '#6b4a2e', [sp.x, sp.y + 1.55, sp.z], [0, tr.yaw(this.nestS) + Math.PI - 0.35, 0]);

    // 风雨亭
    const pv = tr.pos(tr.length * 0.34, -8.4);
    const gy = groundHeight(pv.x, pv.z);
    this.solid.at(matrixOf([pv.x, gy, pv.z], [0, tr.yaw(tr.length * 0.34), 0]));
    this.solid.add(new THREE.CylinderGeometry(2, 2.1, 0.45, 6), '#b9b4a6', [0, 0.15, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      this.solid.add(new THREE.CylinderGeometry(0.09, 0.09, 2.3, 8), '#b0422e', [Math.cos(a) * 1.55, 1.5, Math.sin(a) * 1.55]);
    }
    this.solid.add(new THREE.ConeGeometry(2.6, 0.95, 6, 1, true), '#465058', [0, 3.1, 0]);
    this.solid.add(new THREE.CylinderGeometry(2.62, 2.62, 0.08, 6), '#313940', [0, 2.62, 0]);
    this.solid.add(new THREE.ConeGeometry(1.1, 0.75, 6), '#465058', [0, 3.75, 0]);
    this.solid.add(new THREE.SphereGeometry(0.17, 8, 6), '#d9a441', [0, 4.22, 0]);
    this.solid.add(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 10), '#c3bdae', [0, 0.95, 0]);
    this.solid.add(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), '#c3bdae', [0, 0.65, 0]);
    this.solid.at(null);

    // 水车
    const ra = RIVER_ANGLE;
    const along = 62;
    const off = 4.7;
    const wx = Math.cos(ra) * along + Math.sin(ra) * off;
    const wz = Math.sin(ra) * along - Math.cos(ra) * off;
    const parts = [];
    for (const zz of [-0.45, 0.45]) {
      parts.push(part(new THREE.TorusGeometry(2, 0.09, 6, 28), '#8a6440', [0, 0, zz]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        parts.push(part(strut(V(0, 0, zz), V(Math.cos(a) * 2, Math.sin(a) * 2, zz), 0.06, 0.06, 5), '#a87c4e'));
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      parts.push(part(new THREE.BoxGeometry(0.42, 0.08, 1.05), '#9b7048', [Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0], [0, 0, a]));
    }
    parts.push(part(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 10), '#5e4630', [0, 0, 0], [Math.PI / 2, 0, 0]));
    const wheel = new THREE.Mesh(merge(parts), this.flat);
    wheel.castShadow = true;
    wheel.position.set(wx, WATER_Y + 1.6, wz);
    wheel.rotation.y = -ra;
    const axle = new THREE.Group();
    axle.add(wheel);
    this.scene.add(axle);
    this.spinners.push({ obj: wheel, speed: 0.5 });

    // 稻草人
    for (const [f, d] of [[0.1, -7], [0.27, 8], [0.64, -8], [0.89, -6]]) {
      const p = tr.pos(tr.length * f, d);
      if (this.blocked(p.x, p.z)) continue;
      const y = groundHeight(p.x, p.z);
      this.solid.at(matrixOf([p.x, y, p.z], [0, tr.yaw(tr.length * f) + Math.PI * 0.75, rr(-0.1, 0.1)]));
      this.solid.add(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), '#7a5a40', [0, 0.9, 0]);
      this.solid.add(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), '#7a5a40', [0, 1.35, 0], [0, 0, Math.PI / 2]);
      this.solid.add(new THREE.ConeGeometry(0.42, 0.85, 8), pick(['#3f6f9f', '#b5533c']), [0, 1.15, 0]);
      this.solid.add(new THREE.SphereGeometry(0.24, 10, 8), '#e8cf96', [0, 1.78, 0]);
      this.solid.add(new THREE.ConeGeometry(0.48, 0.28, 12), '#c99b45', [0, 2.02, 0]);
      for (const sx of [-0.75, 0.75]) this.solid.add(new THREE.ConeGeometry(0.1, 0.3, 6), '#d9b35a', [sx, 1.35, 0], [0, 0, sx > 0 ? -1.57 : 1.57]);
      this.solid.at(null);
    }
  }

  buildSkyLife() {
    const tr = this.track;
    const colors = [['#e8483c', '#ffcf3f'], ['#2f8fd8', '#ffffff'], ['#8a5bd0', '#ff9fb8'], ['#2fa36b', '#ffe27a']];
    [0.06, 0.3, 0.55, 0.78].forEach((f, i) => {
      const [a, b] = colors[i];
      const g = new THREE.Group();
      const tri = (pts, c) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
        geo.computeVertexNormals();
        return part(geo, c);
      };
      const body = merge([
        tri([[0, 1, 0], [-0.75, 0.2, 0], [0, 0.2, 0.08]], a),
        tri([[0, 1, 0], [0, 0.2, 0.08], [0.75, 0.2, 0]], b),
        tri([[-0.75, 0.2, 0], [0, -0.9, 0], [0, 0.2, 0.08]], b),
        tri([[0, 0.2, 0.08], [0, -0.9, 0], [0.75, 0.2, 0]], a),
      ]);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      g.add(new THREE.Mesh(body, mat));
      const tails = [];
      for (let k = 0; k < 2; k++) {
        const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 3, 1, 16), new THREE.MeshBasicMaterial({ color: k ? b : a, side: THREE.DoubleSide }));
        tail.position.set(k ? 0.28 : -0.28, -2.2, 0);
        g.add(tail);
        tails.push(tail);
      }
      const anchor = tr.pos(tr.length * f, -14);
      anchor.y = groundHeight(anchor.x, anchor.z) + 1;
      const home = tr.pos(tr.length * f + 6, -18);
      home.y = 15 + i;
      g.position.copy(home);
      g.scale.setScalar(1.25);
      this.scene.add(g);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([anchor, home]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3 }));
      line.frustumCulled = false;
      this.scene.add(line);
      this.kites.push({ g, tails, line, home, phase: i * 1.7 });
    });

    // 远处飞鸟
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.18, 0.9, 0, -0.12, 0, 0, -0.14], 3));
    wing.computeVertexNormals();
    this.birdMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    this.birds = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const l = new THREE.Mesh(wing, this.birdMat);
      const r = new THREE.Mesh(wing, this.birdMat);
      r.scale.x = -1;
      g.add(l, r);
      this.scene.add(g);
      this.birds.push({ g, l, r, off: V(rr(-4, 4), rr(-1.5, 1.5), rr(-4, 4)), phase: rand() * TAU });
    }
  }

  update(t, dt, sky) {
    this.glowMat.emissiveIntensity = sky.glow * 1.15;
    this.bloomLight.value = 0.34 - Math.min(1, sky.glow) * 0.27;
    if (this.waterUniforms) {
      this.waterUniforms.uColor.value.copy(sky.water);
      this.waterUniforms.uSky.value.copy(sky.u.uHorizon.value);
    }
    for (const s of this.spinners) s.obj.rotation.z -= s.speed * dt;
    for (const k of this.kites) {
      const p = t * 0.55 + k.phase;
      k.g.position.set(k.home.x + Math.sin(p) * 2.2, k.home.y + Math.sin(p * 1.7) * 1.1, k.home.z + Math.cos(p * 0.8) * 2.2);
      k.g.rotation.set(-0.35, t * 0.1 + k.phase, Math.sin(p * 1.3) * 0.25);
      k.tails.forEach((tail, i) => {
        const a = tail.geometry.attributes.position;
        for (let v = 0; v < a.count; v++) {
          const y = a.getY(v);
          const down = (1.5 - y) / 3;
          a.setX(v, (v % 2 ? 0.05 : -0.05) + Math.sin(t * 6 - down * 7 + i * 2) * 0.28 * down);
        }
        a.needsUpdate = true;
      });
      const la = k.line.geometry.attributes.position;
      la.setXYZ(1, k.g.position.x, k.g.position.y, k.g.position.z);
      la.needsUpdate = true;
    }
    const cx = Math.cos(t * 0.07) * 45;
    const cz = Math.sin(t * 0.07) * 45;
    this.birdMat.color.set(sky.glow > 0.8 ? '#8fa6d8' : '#ffffff');
    this.birds.forEach((b) => {
      b.g.position.set(cx + b.off.x, 14 + b.off.y + Math.sin(t + b.phase) * 0.6, cz + b.off.z);
      b.g.rotation.y = -t * 0.07;
      const f = Math.sin(t * 5 + b.phase) * 0.55;
      b.l.rotation.z = f;
      b.r.rotation.z = -f;
    });
  }
}
