import * as THREE from 'three';
import { V, damp } from './util.js';

export const TIMES = [
  {
    name: '清晨',
    top: '#5cade0', horizon: '#ffe3c4', sun: '#ffd9a8', sunPower: 2.5, sunDir: [-0.7, 0.42, 0.5],
    hemiSky: '#d8ecff', hemiGround: '#a9a36a', hemi: 1.45, cloud: '#fff4ea', stars: 0, glow: 0.05,
    far: '#7b97a8', water: '#5fa8a6', fogNear: 30, fogFar: 180,
  },
  {
    name: '晌午',
    top: '#3f9be0', horizon: '#cdeeff', sun: '#fff6df', sunPower: 2.5, sunDir: [-0.35, 0.85, 0.3],
    hemiSky: '#cfe6ff', hemiGround: '#b4a862', hemi: 1.3, cloud: '#ffffff', stars: 0, glow: 0,
    far: '#5f8a9c', water: '#3f9ab0', fogNear: 55, fogFar: 240,
  },
  {
    name: '黄昏',
    top: '#5a5a9e', horizon: '#ffad78', sun: '#ff9a52', sunPower: 2.3, sunDir: [0.75, 0.22, 0.45],
    hemiSky: '#c7b4ee', hemiGround: '#a2744f', hemi: 1.15, cloud: '#ffc3a0', stars: 0.15, glow: 0.6,
    far: '#68507c', water: '#8a6c8e', fogNear: 35, fogFar: 200,
  },
  {
    name: '月夜',
    top: '#0b1636', horizon: '#2c4570', sun: '#a9c4ff', sunPower: 0.9, sunDir: [0.3, 0.6, -0.6],
    hemiSky: '#5f7cc0', hemiGround: '#2b3340', hemi: 0.95, cloud: '#3d5484', stars: 1, glow: 1,
    far: '#1a2a4c', water: '#18365a', fogNear: 25, fogFar: 170,
  },
];

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `
uniform vec3 uTop, uHorizon, uSunColor, uCloud, uSunDir;
uniform float uStars, uTime;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.13; a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(s, 8.0) * 0.16 + pow(s, 64.0) * 0.3);
  col = mix(col, uSunColor * 1.2, smoothstep(0.9988, 0.9993, s));
  if (uStars > 0.01) {
    vec2 sp = vec2(atan(d.z, d.x) * 90.0, d.y * 130.0);
    vec2 id = floor(sp);
    float r = hash(id);
    float star = step(0.965, r) * smoothstep(0.35, 0.05, length(fract(sp) - 0.5));
    col += vec3(1.0, 0.97, 0.88) * star * uStars * smoothstep(0.05, 0.3, d.y) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 80.0));
  }
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.18) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);
    float c = smoothstep(0.52, 0.78, fbm(uv));
    col = mix(col, uCloud, c * smoothstep(0.02, 0.22, d.y) * 0.85);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const RIDGE_VERT = `
attribute float aH;
varying float vH;
void main() {
  vH = aH;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RIDGE_FRAG = `
uniform vec3 uHorizon, uFar;
uniform float uMix;
varying float vH;
void main() {
  gl_FragColor = vec4(mix(uHorizon, uFar, uMix * smoothstep(0.0, 1.0, vH)), 1.0);
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene, shared) {
    this.scene = scene;
    this.index = 0;
    this.u = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uCloud: { value: new THREE.Color() },
      uSunDir: { value: V(0, 1, 0) },
      uStars: { value: 0 },
      uTime: shared.uTime,
    };
    this.farColor = { value: new THREE.Color() };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 18),
      new THREE.ShaderMaterial({
        uniforms: this.u, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        side: THREE.BackSide, depthWrite: false,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    // 三层远山
    this.ridges = new THREE.Group();
    [
      { r: 200, h: 16, mix: 0.92, seed: 1.3 },
      { r: 265, h: 34, mix: 0.62, seed: 4.1 },
      { r: 340, h: 62, mix: 0.36, seed: 7.7 },
    ].forEach((c) => {
      const n = 240;
      const pos = [];
      const hs = [];
      const idx = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const k =
          0.45 + 0.28 * Math.sin(a * 5 + c.seed) + 0.18 * Math.sin(a * 11 + c.seed * 2) +
          0.12 * Math.abs(Math.sin(a * 23 + c.seed * 3));
        const y = c.h * Math.max(0.15, k);
        const x = Math.cos(a) * c.r;
        const z = Math.sin(a) * c.r;
        pos.push(x, -12, z, x, y, z);
        hs.push(0, 1);
        if (i < n) {
          const b = i * 2;
          idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aH', new THREE.Float32BufferAttribute(hs, 1));
      g.setIndex(idx);
      const m = new THREE.ShaderMaterial({
        uniforms: { uHorizon: this.u.uHorizon, uFar: this.farColor, uMix: { value: c.mix } },
        vertexShader: RIDGE_VERT, fragmentShader: RIDGE_FRAG, side: THREE.DoubleSide,
      });
      this.ridges.add(new THREE.Mesh(g, m));
    });
    scene.add(this.ridges);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888855, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const c = this.sun.shadow.camera;
    c.left = -11;
    c.right = 11;
    c.top = 11;
    c.bottom = -11;
    c.near = 1;
    c.far = 70;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = new THREE.Fog(0xffffff, 40, 200);

    this.cur = {};
    this.target = TIMES[0];
    this.apply(1e3);
  }

  set(i) {
    this.index = ((i % TIMES.length) + TIMES.length) % TIMES.length;
    this.target = TIMES[this.index];
  }

  apply(dt) {
    const t = this.target;
    const c = this.cur;
    const k = 1 - Math.exp(-2.2 * dt);
    const color = (key) => {
      if (!c[key]) c[key] = new THREE.Color(t[key]);
      return c[key].lerp(_c.set(t[key]), k);
    };
    const num = (key) => {
      c[key] = c[key] === undefined ? t[key] : damp(c[key], t[key], 2.2, dt);
      return c[key];
    };
    this.u.uTop.value.copy(color('top'));
    this.u.uHorizon.value.copy(color('horizon'));
    this.u.uSunColor.value.copy(color('sun'));
    this.u.uCloud.value.copy(color('cloud'));
    this.u.uStars.value = num('stars');
    this.farColor.value.copy(color('far'));
    if (!c.dir) c.dir = V(...t.sunDir).normalize();
    c.dir.lerp(_v.set(...t.sunDir).normalize(), k).normalize();
    this.u.uSunDir.value.copy(c.dir);
    this.sun.color.copy(c.sun);
    this.sun.intensity = num('sunPower');
    this.hemi.color.copy(color('hemiSky'));
    this.hemi.groundColor.copy(color('hemiGround'));
    this.hemi.intensity = num('hemi');
    this.scene.fog.color.copy(c.horizon);
    this.scene.fog.near = num('fogNear');
    this.scene.fog.far = num('fogFar');
    this.glow = num('glow');
    this.water = color('water');
  }

  update(dt, camera, focus) {
    this.apply(dt);
    this.dome.position.copy(camera.position);
    this.ridges.position.set(camera.position.x * 0.6, 0, camera.position.z * 0.6);
    const d = this.cur.dir;
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(_v.copy(d).setY(Math.max(d.y, 0.35)).normalize(), 30);
  }
}

const _c = new THREE.Color();
const _v = V();
