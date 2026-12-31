/** 天空、雾、雪、灯光：四首曲子对应四个时段，所有材质共用同一套大气 uniform。 */
import * as THREE from '../vendor/three.min.js';

const c = (hex) => new THREE.Color(hex);
const dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const SCENES = {
  morning: {
    top: c('#3aa6d6'), hor: c('#ffe2bf'), mist: c('#ffe6cf'), glow: c('#ffbe7a'), ridge: c('#8fb8b4'),
    disc: c('#fff3d2'), discSize: 0.035, sun: dir(0.24, 0.15, 1), key: dir(-0.75, 0.75, -0.15), keyColor: c('#ffe2b8'), keyI: 2.7,
    hemiSky: c('#cfe9f2'), hemiGround: c('#d9b48c'), hemiI: 1.55, rim: c('#ffe7bf'), night: 0.0, snow: 0, star: 0, leaf: c('#ffffff'), fall: c('#ffb9c4'), fallN: 0.8, density: 0.0088, cloud: c('#fff3e2'),
  },
  noon: {
    top: c('#2f8fd8'), hor: c('#d6f0fb'), mist: c('#e6f4ec'), glow: c('#fff4cf'), ridge: c('#6fb3b8'),
    disc: c('#ffffff'), discSize: 0.03, sun: dir(0.5, 0.42, 1), key: dir(0.55, 1, -0.35), keyColor: c('#fff6df'), keyI: 3.1,
    hemiSky: c('#c9e8ff'), hemiGround: c('#c9c08c'), hemiI: 1.5, rim: c('#ffffff'), night: 0, snow: 0, star: 0, leaf: c('#f2ffd8'), fall: c('#ffffff'), fallN: 0.35, density: 0.0062, cloud: c('#ffffff'),
  },
  dusk: {
    top: c('#46438f'), hor: c('#ffb07c'), mist: c('#f2a792'), glow: c('#ffcb68'), ridge: c('#7d4f86'),
    disc: c('#ffe9a8'), discSize: 0.075, sun: dir(0.03, 0.1, 1), key: dir(-0.85, 0.55, 0.12), keyColor: c('#ffb27a'), keyI: 2.7,
    hemiSky: c('#c3a2e6'), hemiGround: c('#d08f7d'), hemiI: 1.75, rim: c('#ffc98a'), night: 0.55, snow: 0, star: 0.15, leaf: c('#ffd9ae'), fall: c('#ffd27a'), fallN: 0.55, density: 0.0082, cloud: c('#ffb6a0'),
  },
  night: {
    top: c('#0c1640'), hor: c('#5168a8'), mist: c('#4a609c'), glow: c('#9db8f0'), ridge: c('#26376f'),
    disc: c('#fff8e0'), discSize: 0.05, sun: dir(0.23, 0.17, 1), key: dir(0.6, 0.9, -0.1), keyColor: c('#b9ccff'), keyI: 1.7,
    hemiSky: c('#8ea6ea'), hemiGround: c('#6670a0'), hemiI: 1.8, rim: c('#c3d4ff'), night: 1, snow: 1, star: 1, leaf: c('#a9bbd6'), fall: c('#ffffff'), fallN: 1, density: 0.0112, cloud: c('#7387c0'),
  },
};

export const live = {};
for (const [key, value] of Object.entries(SCENES.morning)) live[key] = value.clone ? value.clone() : value;

const U = {
  uTop: { value: live.top }, uHor: { value: live.hor }, uMist: { value: live.mist }, uGlow: { value: live.glow },
  uRidge: { value: live.ridge }, uDisc: { value: live.disc }, uSun: { value: live.sun }, uRim: { value: live.rim }, uLeaf: { value: live.leaf },
  uDiscSize: { value: 0.03 }, uNight: { value: 0 }, uSnow: { value: 0 }, uStar: { value: 0 }, uDensity: { value: 0.01 },
  uTime: { value: 0 }, uFloor: { value: 0 },
};
export const uniforms = U;

const SKY = /* glsl */ `
uniform vec3 uTop, uHor, uMist, uGlow, uSun; uniform float uDensity, uFloor;
vec3 skyColor(vec3 d) {
  float h = max(d.y, 0.0);
  float k = 1.0 - exp(-h * 3.4);
  vec3 col = mix(uHor, uTop, k) * (1.0 + 0.9 * k * (1.0 - k)); // 中段提亮，避免暖冷相混发灰
  float s = max(dot(d, uSun), 0.0);
  return col + uGlow * (pow(s, 7.0) * 0.26 + pow(s, 60.0) * 0.4) * (1.0 - h * 0.5);
}`;
const FOG = /* glsl */ `
vec3 airy(vec3 col, vec3 wp, float amount) {
  vec3 v = wp - cameraPosition;
  float d = length(v);
  float f = 1.0 - exp(-pow(d * uDensity * amount, 1.7));
  float low = 1.0 - smoothstep(uFloor - 1.0, uFloor + 7.5, wp.y);
  float m = low * smoothstep(8.0, 58.0, d) * 0.62 * amount;
  col = mix(col, uMist, m);
  return mix(col, skyColor(normalize(vec3(v.x, max(v.y, 0.0) , v.z))), f);
}`;

/** 给 three 内置材质接上大气雾，并按需叠加边缘光 / 积雪 / 窗灯 / 自定义顶点动画 */
export function atmos(material, { rim = 0, snow = false, glow = false, leaf = false, fog = 1, uniforms: extra = {}, vertexHead = '', vertex = '', key = '' } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, extra);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn;
        ${glow ? 'attribute float aGlow; varying float vGlow;' : ''}
        ${leaf ? 'attribute float aLeaf; varying float vLeaf;' : ''}
        uniform float uTime; ${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${glow ? 'vGlow = aGlow;' : ''}${leaf ? 'vLeaf = aLeaf;' : ''}
        ${vertex}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
          #ifdef USE_INSTANCING
            wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
          #endif
          vWp = (modelMatrix * wq).xyz; vWn = mat3(modelMatrix) * wn; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn; uniform vec3 uRim, uLeaf; uniform float uNight, uSnow;
        ${glow ? 'varying float vGlow;' : ''}${leaf ? 'varying float vLeaf;' : ''}
        ${SKY}${FOG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${leaf ? 'diffuseColor.rgb *= mix(vec3(1.0), uLeaf, vLeaf);' : ''}
        ${snow ? `{ float n = sin(vWp.x * 1.7 + sin(vWp.z * 1.3) * 1.4) * 0.12;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 1.0), smoothstep(0.42, 0.72, normalize(vWn).y + n) * uSnow * 0.93); }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${glow ? 'totalEmissiveRadiance += vec3(1.0, 0.56, 0.2) * max(vGlow, 0.0) * uNight * 2.4;' : ''}`)
      .replace('#include <opaque_fragment>', `
        ${rim ? `{ float r = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
          outgoingLight += uRim * r * ${rim.toFixed(2)}; }` : ''}
        #include <opaque_fragment>
        gl_FragColor.rgb = airy(gl_FragColor.rgb, vWp, ${fog.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => ['atmos', rim, snow, glow, leaf, fog, key].join('|');
  return material;
}

/** 天穹：渐变、日月、星星、三层远山 */
export function createSky() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: U,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uRidge, uDisc; uniform float uDiscSize, uStar, uTime, uNight;
        ${SKY}
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float ridge(float a, float f, float o) { return sin(a * f + o) * 0.5 + sin(a * f * 2.3 + o * 1.7) * 0.28 + sin(a * f * 5.1 + o * 0.6) * 0.11; }
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = skyColor(d);
          float ang = acos(clamp(dot(d, uSun), -1.0, 1.0));
          col = mix(col, uDisc, smoothstep(uDiscSize, uDiscSize * 0.94, ang));
          if (uStar > 0.01 && d.y > 0.0) {
            vec2 g = vec2(atan(d.x, d.z) * 34.0, d.y * 38.0); vec2 id = floor(g); float h = hash(id);
            vec2 q = fract(g) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
            float tw = 0.65 + 0.35 * sin(uTime * (1.0 + h * 2.0) + h * 40.0);
            col += vec3(1.0, 0.95, 0.85) * smoothstep(0.11, 0.0, length(q)) * step(0.72, h) * uStar * tw * smoothstep(0.03, 0.3, d.y);
          }
          float a = atan(d.x, d.z); vec3 base = skyColor(normalize(vec3(d.x, 0.0, d.z)));
          col = mix(col, mix(base, uRidge, 0.38), smoothstep(0.0, 0.004, 0.062 + ridge(a, 3.0, 1.0) * 0.034 - d.y));
          col = mix(col, mix(base, uRidge, 0.62), smoothstep(0.0, 0.004, 0.034 + ridge(a, 4.0, 4.2) * 0.022 - d.y));
          col = mix(col, mix(base, uRidge, 0.2), smoothstep(0.06, -0.02, d.y));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** 向目标时段平滑过渡 */
export function driftTo(name, k) {
  const goal = SCENES[name];
  for (const key in goal) {
    if (typeof goal[key] === 'number') live[key] += (goal[key] - live[key]) * k;
    else live[key].lerp(goal[key], k);
  }
  live.sun.normalize();
  live.key.normalize();
  U.uDiscSize.value = live.discSize;
  U.uNight.value = live.night;
  U.uSnow.value = live.snow;
  U.uStar.value = live.star;
  U.uDensity.value = live.density;
}
