/** 音符小鸟：一个 InstancedMesh 装下停在线上的、飞向 ♪ 队形的和散场的所有小鸟。 */
import * as THREE from '../vendor/three.min.js';
import { Sculpt, Loft } from './geo.js';
import { atmos } from './shade.js';

const DARK = '#2b2733', CREAM = '#fff4de';

/** aPart 0 身体 1 左翅 2 右翅；aTint 1 = 用实例色 */
function birdGeometry() {
  const s = new Sculpt(['aPart', 'aTint']);
  const shell = new THREE.SphereGeometry(0.17, 16, 11);
  s.add(shell, '#ffffff', new THREE.Matrix4().compose(new THREE.Vector3(0, 0.165, 0), new THREE.Quaternion(), new THREE.Vector3(0.95, 0.97, 1.04)), { aTint: 1 });
  s.ball([0, 0.142, 0.036], 0.15, CREAM, [0.93, 0.93, 1], {});
  s.add(new THREE.ConeGeometry(0.027, 0.062, 8), '#ff9b2f', new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.185, 0.2));
  for (const x of [-1, 1]) {
    s.ball([x * 0.088, 0.223, 0.137], 0.0205, DARK);
    s.ball([x * 0.095, 0.231, 0.152], 0.007, '#ffffff');
    s.ball([x * 0.115, 0.18, 0.13], 0.022, '#ff9d86', [0.7, 0.6, 0.5]);
    s.tube([x * 0.045, 0.02, 0.02], [x * 0.045, -0.012, 0.03], 0.009, '#e98a3a', 0.009, 5);
  }
  s.box([0, 0.17, -0.24], [0.075, 0.016, 0.2], '#ffffff', { aTint: 1 }, [0.35, 0, 0]);
  s.ball([0, 0.335, -0.02], 0.026, '#ffffff', [0.6, 1.2, 1.4], { aTint: 1 });
  const wing = new Loft(8, 8).shape((u) => ({ y: 0, z: -0.02 - 0.24 * u, rx: 0.012, up: 0.075 * Math.sin(Math.PI * (0.16 + u * 0.82)), down: 0.075 * Math.sin(Math.PI * (0.16 + u * 0.82)) }));
  for (const [x, part] of [[1, 1], [-1, 2]]) s.add(wing.geometry, '#e4e0ea', new THREE.Matrix4().makeTranslation(x * 0.168, 0.185, 0.1), { aPart: part, aTint: 1 });
  return s.build();
}

const VERTEX_HEAD = `attribute float aPart, aTint; attribute vec3 iCol; attribute vec4 iAnim;`;
// iAnim: x 展翅 y 拍翅角 z 头身扭转 w 压扁
const VERTEX = `
  vColor.rgb = mix(vColor.rgb, vColor.rgb * iCol, aTint);
  if (aPart > 0.5) {
    float sd = aPart < 1.5 ? 1.0 : -1.0;
    vec3 q = transformed - vec3(sd * 0.15, 0.215, 0.07);
    vec3 open = vec3(sd * (0.02 - q.z * 1.55), 0.0, q.y * 1.7 - 0.02);
    float c = cos(iAnim.y), n = sin(iAnim.y);
    open = vec3(open.x * c, abs(open.x) * n + q.x * sd * 0.6, open.z);
    transformed = vec3(sd * 0.15, 0.215, 0.07) + mix(q, open, iAnim.x);
  }
  { float a = iAnim.z * (1.0 - iAnim.x) * smoothstep(0.02, 0.2, transformed.y); float c = cos(a), n = sin(a);
    transformed.xz = vec2(transformed.x * c + transformed.z * n, -transformed.x * n + transformed.z * c); }
  transformed.y *= 1.0 - iAnim.w; transformed.xz *= 1.0 + iAnim.w * 0.45;`;

export const MAX_BIRDS = 170;

export function createBirds() {
  const geometry = birdGeometry();
  const iCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BIRDS * 3), 3);
  const iAnim = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BIRDS * 4), 4);
  iAnim.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('iCol', iCol);
  geometry.setAttribute('iAnim', iAnim);
  const material = atmos(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: 0.35, fog: 0.62, vertexHead: VERTEX_HEAD, vertex: VERTEX, key: 'bird' });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_BIRDS);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    mesh,
    /** list: { x,y,z, yaw,pitch,roll, size, color:Color, open, flap, twist, squash } */
    draw(list, oz) {
      const n = Math.min(list.length, MAX_BIRDS);
      mesh.position.z = oz;
      for (let i = 0; i < n; i++) {
        const b = list[i];
        m.compose(p.set(b.x, b.y, b.z - oz), q.setFromEuler(e.set(b.pitch, b.yaw, b.roll)), sc.setScalar(b.size));
        mesh.setMatrixAt(i, m);
        iCol.setXYZ(i, b.color.r, b.color.g, b.color.b);
        iAnim.setXYZW(i, b.open, b.flap, b.twist, b.squash);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      iCol.needsUpdate = iAnim.needsUpdate = true;
    },
  };
}
