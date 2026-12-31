/** 电线五线谱：主循环、骑行物理、玩法、输入与界面 */
import * as THREE from '../vendor/three.min.js';
import { BEAT, BAR, REST_BARS, SONGS, LANES, laneX, locate, noteS, track, press, noteShape } from './score.js';
import { live, uniforms, createSky, driftTo, atmos } from './shade.js';
import { createBike, WHEEL_R, REAR_Z, FRONT_Z } from './bike.js';
import { createPelican } from './pelican.js';
import { createBirds } from './birds.js';
import { createTown } from './town.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const STORE = 'opus-5-6-high-pelican-run-01:';
const load = (k) => { try { return localStorage.getItem(STORE + k); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(STORE + k, v); } catch { /* 隐私模式下忽略 */ } };

/* ---------- 渲染器 ---------- */
const canvas = $('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  $('fail').hidden = false;
  throw error;
}
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 0.5, 0.1, 460);
scene.add(createSky());
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const SH = 17;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 90 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.025;
scene.add(hemi, sun, sun.target);

const town = createTown(scene, false);
const birds = createBirds();
scene.add(birds.mesh);
const rider = new THREE.Group();
rider.rotation.order = 'YXZ';
const bike = createBike(), pelican = createPelican();
rider.add(bike.group, pelican.group);
scene.add(rider);
const audio = createAudio();

/* 花瓣 / 蒲公英 / 金尘 / 雪 */
const FLAKES = 230;
const flakes = (() => {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(FLAKES * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uC: { value: live.fall }, uN: { value: 1 }, uO: { value: new THREE.Vector3() }, uPx: { value: 1 }, uSnow: uniforms.uSnow },
    vertexShader: `uniform float uT, uN, uPx, uSnow; uniform vec3 uO; varying float vA; varying float vR;
      void main() { vec3 box = vec3(22., 15., 36.); vec3 p = position * box;
        float f = 0.5 + position.x; p.y -= uT * mix(0.45, 1.5, uSnow) * f; p.x += sin(uT * f + position.z * 30.) * 0.9 + uT * 0.4;
        vec3 o = uO - box * vec3(.5, .45, .06); p = o + mod(p - o, box);
        vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; vR = uT * f * 2. + position.y * 20.;
        vA = step(position.y * .999, uN) * smoothstep(.8, 3., -v.z) * smoothstep(34., 18., -v.z);
        gl_PointSize = uPx * mix(70., 52., uSnow) * (.6 + position.z * .8) / -v.z; }`,
    fragmentShader: `uniform vec3 uC; uniform float uSnow; varying float vA, vR;
      void main() { vec2 q = gl_PointCoord - .5; float c = cos(vR), s = sin(vR); vec2 r = vec2(q.x * c - q.y * s, (q.x * s + q.y * c) * mix(1.9, 1., uSnow));
        float a = smoothstep(.48, .36, length(r)) * vA; if (a < .01) discard; gl_FragColor = vec4(uC, a * .9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  scene.add(p);
  return mat;
})();

/* 接到音符时的声波圈 */
const rings = Array.from({ length: 8 }, () => {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 44), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, life: 1 };
});
let ringAt = 0;
function ripple(x, y, z, color) {
  const r = rings[ringAt++ % rings.length];
  r.life = 0;
  r.mesh.visible = true;
  r.mesh.position.set(x, y, z);
  r.mesh.material.color.copy(color);
}

/* ---------- 状态 ---------- */
const COLORS = LANES.map((l) => new THREE.Color(l.color));
const CHICK = new THREE.Color('#ffd84d');
const state = {
  s: BAR * 0.9, v: 6.4, bpm: calmQuery.matches ? 80 : 96, paused: false, auto: true, touched: false,
  lane: 2, x: laneX(2), vx: 0, y: 0, vy: 0, grounded: true, height: 0, hv: 0,
  load: 0.15, loadV: 0, spin: 0, phase: 0.6, power: 1, spread: 0, flap: 0.2, flapT: 0, flapLag: 0.2,
  look: 0, open: 0, nod: 0, blink: 0, blinkT: 2, crouch: 0, steer: 0, roll: 0, pitch: 0, yaw: 0, jolt: 0, view: 0,
  time: 0, brake: false,
};
const footTilt = [0, 0];
const pluckAmp = [0, 0, 0, 0, 0];
const rounds = new Map();
const flying = [];

function round(cycle) {
  if (rounds.has(cycle)) return rounds.get(cycle);
  const index = ((cycle % SONGS.length) + SONGS.length) % SONGS.length, song = SONGS[index], slots = noteShape(song.notes.length);
  const r = {
    cycle, index, song, hits: 0, done: false, left: false,
    notes: song.notes.map((n, i) => {
      const rand = Math.abs(Math.sin(i * 12.9898 + cycle * 4.1) * 43758.5453) % 1;
      return {
        ...n, i, s: noteS(cycle, n), state: 'perch', slot: slots[i], seed: rand,
        bird: { x: 0, y: 0, z: 0, yaw: Math.PI + (rand - 0.5) * 1.3, pitch: 0, roll: 0, size: 0.94 + Math.min(n.length, 4) * 0.085, color: COLORS[n.lane], open: 0, flap: 0, twist: 0, squash: 0, vx: 0, vy: 0, vz: 0, age: 0 },
      };
    }),
  };
  rounds.set(cycle, r);
  return r;
}

/* ---------- 操作 ---------- */
function toLane(i, byUser = true) {
  i = clamp(Math.round(i), 0, 4);
  if (byUser) takeOver();
  if (i === state.lane) return;
  const from = state.x, dist = Math.abs(laneX(i) - from) / 0.8;
  state.lane = i;
  // 相邻线是贴线小跳，跨得越远跳得越高、翅膀张得越开
  state.reach = clamp((dist - 0.85) * 0.75, 0.1, 1);
  hop(0.2 + 0.065 * dist);
  $('pads').querySelectorAll('.pad').forEach((p, k) => p.setAttribute('aria-pressed', String(k === i)));
}
const G = 21;
function hop(T) {
  const need = G * T * 0.5;
  if (state.grounded) { state.hv = need; state.grounded = false; pluckAmp[nearLane()] = Math.max(pluckAmp[nearLane()], 0.035); state.loadV -= 0.6; }
  else state.hv = Math.max(state.hv, need * (state.height > 0.25 ? 0.35 : 0.8));
}
const nearLane = () => clamp(Math.round(2 - state.x / 0.8), 0, 4);
const pan = (i) => (i - 2) * 0.28;
function jump() {
  if (state.grounded) { state.reach = 1; hop(0.5); state.flapT = 0; }
  dismissHint();
}
function setTempo(bpm) {
  state.bpm = clamp(Math.round(bpm / 4) * 4, 56, 152);
  $('tempo-value').textContent = state.bpm;
  $('tempo').setAttribute('aria-label', `速度每分钟 ${state.bpm} 拍，点按切换`);
}
function setAuto(v) {
  state.auto = v;
  $('auto').setAttribute('aria-pressed', String(v));
}
function takeOver() {
  if (state.auto) { setAuto(false); if (!state.touched) toast('你来骑，接住线上的小鸟'); }
  state.touched = true;
  dismissHint();
}
function dismissHint() { $('hint').classList.add('gone'); }
function setPaused(v) {
  state.paused = v;
  $('pause').setAttribute('aria-pressed', String(v));
  $('pause').setAttribute('aria-label', v ? '继续骑行' : '暂停');
  audio.suspend(v);
}
function setMuted(v) {
  audio.setMuted(v);
  $('sound').setAttribute('aria-pressed', String(v));
  $('sound').setAttribute('aria-label', v ? '打开声音' : '关闭声音');
  save('muted', v ? '1' : '0');
}
const VIEWS = [
  { name: '跟随视角', az: 0.27, el: 0.235, dist: 6.1, t: [0, 1.15, 0], aim: [0.5, 0.35, 10] },
  { name: '侧面视角', az: 1.42, el: 0.1, dist: 4.9, t: [0, 1.0, 0.15], aim: [0, 1.0, 0.15] },
  { name: '迎面视角', az: 2.55, el: 0.14, dist: 4.7, t: [0, 1.1, 0.1], aim: [0, 1.12, 0.1] },
];
const cam = { az: VIEWS[0].az, el: VIEWS[0].el, dist: 5, t: new THREE.Vector3(...VIEWS[0].t), aim: new THREE.Vector3(...VIEWS[0].aim), dAz: 0, dEl: 0, zoom: 1, x: 0, y: 0, yaw: 0, init: false };
function nextView() {
  state.view = (state.view + 1) % VIEWS.length;
  cam.dAz = cam.dEl = 0; cam.zoom = 1;
  toast(VIEWS[state.view].name);
}
function bell() { audio.bell(); state.open = Math.max(state.open, 0.5); for (const r of rounds.values()) for (const n of r.notes) if (n.state === 'perch' && n.s - state.s < 40 && n.s > state.s) n.bird.squash = 0.3; }
function squawk() { audio.squawk(); state.open = 1.25; state.flapT = 0; state.spreadKick = 0.7; }

let toastTimer;
function toast(text, ms = 1900) {
  const el = $('toast');
  dismissHint();
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

/* ---------- 界面 ---------- */
$('pads').append(...LANES.map((l, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pad';
  b.dataset.lane = i;
  b.style.setProperty('--c', l.color);
  b.setAttribute('aria-label', `换到 ${l.name} 线`);
  b.setAttribute('aria-pressed', String(i === state.lane));
  b.innerHTML = `<b>${i + 1}</b><span>${l.name}</span>`;
  b.addEventListener('click', (e) => { if (e.detail === 0) { audio.start(); toLane(i); } });
  return b;
}));
const pads = [...$('pads').children];
const NS = 'http://www.w3.org/2000/svg';
let staffDots = [], staffHead, staffRound = null;
function drawStaff(r) {
  staffRound = r;
  const svg = $('staff'), W = 640, L = 7;
  svg.replaceChildren();
  const el = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); svg.append(n); return n; };
  for (let i = 0; i < 5; i++) el('line', { x1: 0, x2: W, y1: 9 + i * L, y2: 9 + i * L, class: 'line' });
  for (let b = 0; b <= 16; b += 4) el('line', { x1: clamp((b / 16) * W, 1, W - 1), x2: clamp((b / 16) * W, 1, W - 1), y1: 9, y2: 9 + 4 * L, class: 'line' });
  staffHead = el('line', { x1: 0, x2: 0, y1: 2, y2: 44, class: 'head' });
  // 五线谱从下往上：do 在最低一线
  staffDots = r.song.notes.map((n) => el('circle', { cx: (n.beat / 64) * W + 5, cy: 9 + (4 - n.lane) * L, r: 4.1, class: 'dot', style: `--c:${LANES[n.lane].color}` }));
  $('song').textContent = r.song.title;
  $('from').textContent = r.song.from;
  $('count').textContent = `0/${r.song.notes.length}`;
  document.body.dataset.scene = r.song.scene;
}

$('sound').onclick = () => { audio.start(); setMuted(!audio.muted); };
$('view').onclick = nextView;
$('pause').onclick = () => setPaused(!state.paused);
$('auto').onclick = () => { setAuto(!state.auto); state.touched = true; dismissHint(); toast(state.auto ? '鹈鹕自己骑' : '你来骑'); };
$('tempo').onclick = () => { const steps = [72, 96, 120, 144]; setTempo(steps.find((x) => x > state.bpm) || steps[0]); };
let resumeAfterHelp = false;
$('help').onclick = () => { resumeAfterHelp = !state.paused; setPaused(true); $('sheet').showModal(); };
$('sheet').addEventListener('close', () => { if (resumeAfterHelp) setPaused(false); });
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) $('sheet').close(); });
$('close').onclick = () => $('sheet').close();
for (const b of document.querySelectorAll('.icon, .pill')) b.addEventListener('pointerup', () => setTimeout(() => b.blur(), 0));

/* 手势：沿电线排列方向拖 = 换线，垂直方向拖 = 变速，轻点 = 跳，双指 = 转镜头 */
const pointers = new Map();
let gesture = null, pinch = null;
const axis = { x: 1, y: 0 }, va = new THREE.Vector3(), vb = new THREE.Vector3();
function laneAxis() {
  va.set(rider.position.x, rider.position.y, rider.position.z).project(camera);
  vb.set(rider.position.x - 0.8, rider.position.y, rider.position.z).project(camera);
  const x = (vb.x - va.x) * innerWidth, y = -(vb.y - va.y) * innerHeight, l = Math.hypot(x, y) || 1;
  axis.x = x / l; axis.y = y / l;
}
addEventListener('pointerdown', () => { audio.start(); window.focus(); }, { capture: true });
// 触屏上浏览器在抬手时才授予发声权限
for (const type of ['pointerup', 'touchend', 'click']) addEventListener(type, () => { if (!state.paused) audio.start(); }, { capture: true });
canvas.addEventListener('pointerdown', (e) => {
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 指针可能已抬起 */ }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.button === 2) { gesture = null; pinch = { orbit: true, x: e.clientX, y: e.clientY, az: cam.dAz, el: cam.dEl }; return; }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = null;
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, az: cam.dAz, el: cam.dEl, zoom: cam.zoom };
  } else if (pointers.size === 1) {
    laneAxis();
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), mode: null, lane: state.lane, bpm: state.bpm };
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) {
    const pts = [...pointers.values()], a = pts[0], b = pts[1] || a, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    cam.dAz = pinch.az + (x - pinch.x) * 0.008;
    cam.dEl = pinch.el + (y - pinch.y) * 0.005;
    if (pts[1]) cam.zoom = clamp((pinch.zoom * pinch.d) / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 0.6, 2);
    return;
  }
  if (!gesture || gesture.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
  const along = dx * axis.x + dy * axis.y, across = -dx * axis.y + dy * axis.x;
  if (!gesture.mode && Math.hypot(dx, dy) > 9) {
    gesture.mode = Math.abs(along) >= Math.abs(across) * 0.8 ? 'lane' : 'tempo';
    if (gesture.mode === 'lane') gesture.off = Math.sign(along) * 9;
  }
  if (gesture.mode === 'lane') toLane(gesture.lane + (along - gesture.off * 0.4) / clamp(innerWidth * 0.125, 38, 62));
  // 上滑加速；镜头侧看时电线轴在屏幕上是竖的，此时右滑加速
  if (gesture.mode === 'tempo') { setTempo(gesture.bpm + (Math.abs(axis.x) > Math.abs(axis.y) ? -dy : dx) * 0.35); $('tempo').classList.add('hot'); dismissHint(); }
});
const ray = new THREE.Raycaster(), hitBox = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
hitBox.position.set(0, 1.6, 0.25);
rider.add(hitBox);
function pointerEnd(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pinch) { if (!pointers.size) pinch = null; return; }
  if (gesture && gesture.id === e.pointerId) {
    if (!gesture.mode && e.type === 'pointerup' && performance.now() - gesture.t < 400) {
      ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
      if (ray.intersectObject(hitBox).length) { squawk(); bell(); dismissHint(); } else jump();
    }
    $('tempo').classList.remove('hot');
    gesture = null;
  }
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * 0.0012), 0.6, 2); }, { passive: false });
/* 五线键：按下或滑过即换线 */
$('pads').addEventListener('pointerdown', (e) => {
  const pad = e.target.closest('.pad');
  if (!pad) return;
  e.preventDefault();
  $('pads').setPointerCapture(e.pointerId);
  $('pads').dataset.held = e.pointerId;
  toLane(+pad.dataset.lane);
});
$('pads').addEventListener('pointermove', (e) => {
  if ($('pads').dataset.held !== String(e.pointerId)) return;
  const r = $('pads').getBoundingClientRect();
  toLane(clamp(Math.floor(((e.clientX - r.left) / r.width) * 5), 0, 4));
});
for (const t of ['pointerup', 'pointercancel']) $('pads').addEventListener(t, () => delete $('pads').dataset.held);

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('sheet').open) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ((k === ' ' || k === 'Enter') && document.activeElement?.matches('button:focus-visible')) return;
  // 迎面视角里左右颠倒，方向键始终按画面方向走
  const flip = state.view === 2 ? -1 : 1;
  const act = {
    ArrowLeft: () => toLane(state.lane - flip), a: () => toLane(state.lane - flip), ArrowRight: () => toLane(state.lane + flip), d: () => toLane(state.lane + flip),
    ArrowUp: () => setTempo(state.bpm + 8), w: () => setTempo(state.bpm + 8), ArrowDown: () => setTempo(state.bpm - 8), s: () => setTempo(state.bpm - 8),
    ' ': jump, b: bell, h: squawk, c: nextView, r: () => $('auto').click(), m: () => $('sound').click(), p: () => $('pause').click(),
    q: () => (cam.dAz -= 0.2), e: () => (cam.dAz += 0.2), '?': () => $('help').click(), '/': () => $('help').click(),
  }[k] || (/^[1-5]$/.test(k) ? () => toLane(+k - 1) : null);
  if (!act) return;
  e.preventDefault();
  if (e.repeat && !['ArrowUp', 'ArrowDown', 'w', 's', 'q', 'e'].includes(k)) return;
  audio.start();
  act();
});
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden || state.paused); last = 0; });

/* ---------- 玩法：音符与小鸟 ---------- */
const PERCH = 1.35;
const tr = {}, tr2 = {};
function surface(s, lane = null) {
  track(s, tr);
  const b = track(state.s, tr2);
  if (tr.k === b.k && (lane === null || lane === state.lane)) tr.y -= press(tr.t, b.t, state.load);
  return tr;
}
function playNotes(prev, now) {
  const here = locate(now);
  for (let c = here.cycle; c <= here.cycle + 1; c++) round(c);
  for (const r of rounds.values()) {
    for (const n of r.notes) {
      if (n.state !== 'perch' || n.s > now || n.s < prev - 20) continue;
      if (n.s <= prev) continue;
      const ok = Math.abs(state.x - laneX(n.lane)) < 0.46;
      const b = n.bird;
      if (ok) {
        n.state = 'fly'; r.hits++;
        flying.push(n);
        b.age = 0; b.vx = (n.seed - 0.5) * 5; b.vy = 5.2 + n.seed * 1.6; b.vz = state.v * 1.35 + 2; b.open = 0.3; b.twist = 0; b.squash = 0;
        audio.sing(r.song.root + n.semitone, n.length, pan(n.lane));
        ripple(b.x, b.y + 0.2, b.z, b.color);
        state.open = 1; pluckAmp[n.lane] = Math.max(pluckAmp[n.lane], 0.03);
        pads[n.lane].classList.remove('ping'); void pads[n.lane].offsetWidth; pads[n.lane].classList.add('ping');
      } else { n.state = 'missed'; audio.miss(); }
      if (staffRound === r) { staffDots[n.i].classList.add(ok ? 'hit' : 'miss'); $('count').textContent = `${r.hits}/${r.notes.length}`; }
    }
    if (!r.done && here.cycle > r.cycle) {
      r.done = true;
      const rate = r.hits / r.notes.length;
      toast(rate === 1 ? `${r.song.title}：一个音都没漏` : `${r.song.title}：${r.hits} 只小鸟归队`, 3200);
      if (rate > 0.6) { audio.finale(r.song.root); state.spreadKick = 1; state.flapT = 0; }
    }
    if (r.done && !r.left && (here.cycle > r.cycle + 1 || here.beat > -1.2)) { r.left = true; for (const n of r.notes) if (n.state === 'fly') { n.state = 'leave'; n.bird.age = 0; } }
    if (here.cycle > r.cycle + 1) rounds.delete(r.cycle);
  }
  if (staffRound?.cycle !== here.cycle) drawStaff(round(here.cycle));
  staffHead.setAttribute('transform', `translate(${clamp(here.beat / 64, 0, 1) * 640 + 5} 0)`);
}
function nextNote() {
  const here = locate(state.s);
  for (let c = here.cycle; c <= here.cycle + 1; c++) for (const n of round(c).notes) if (n.state === 'perch' && n.s > state.s) return n;
  return null;
}
const drawList = [];
const chick = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, size: 0.58, color: CHICK, open: 0, flap: 0, twist: 0, squash: 0 };
function moveBirds(dt) {
  drawList.length = 0;
  const t = state.time, beat = state.s / BEAT;
  for (const r of rounds.values()) for (const n of r.notes) {
    if (n.state !== 'perch' && n.state !== 'missed') continue;
    const z = n.s + PERCH, d = z - state.s;
    if (d > 118 || d < -14) continue;
    const b = n.bird, p = surface(z, n.lane);
    b.x = p.x + laneX(n.lane); b.y = p.y + 0.02; b.z = z;
    const hopK = Math.max(0, Math.sin(beat * Math.PI * 2 + 0.4)) ** 3;
    b.squash += (hopK * 0.09 * (d < 45 ? 1 : 0.3) - b.squash) * ease(14, dt);
    // 等鹈鹕骑近时转头看它；错过的小鸟目送
    const want = d < 26 ? clamp(Math.atan2(rider.position.x - b.x, rider.position.z - b.z) - b.yaw + (b.yaw > Math.PI ? Math.PI * 2 : 0), -4, 4) : Math.sin(t * 0.7 + n.seed * 20) * 0.7;
    const near = Math.atan2(Math.sin(want), Math.cos(want));
    b.twist += (clamp(near, -1.5, 1.5) - b.twist) * ease(5, dt);
    b.roll = Math.sin(t * 1.7 + n.seed * 9) * 0.05;
    b.open += ((n.state === 'perch' && d < 5 && n.lane === state.lane ? 0.35 : 0) - b.open) * ease(10, dt);
    b.flap = Math.sin(t * 30) * 0.7;
    drawList.push(b);
  }
  track(state.s + 25, tr);
  const ax = tr.x * 0.7 + track(state.s, tr2).x * 0.3, ay = tr2.y * 0.6 + tr.y * 0.4 + 3.7, az = state.s + 25;
  for (let i = flying.length - 1; i >= 0; i--) {
    const n = flying[i], b = n.bird;
    b.age += dt;
    let tx, ty, tz, k, c;
    if (n.state === 'fly') {
      const sway = Math.sin(t * 1.1 + n.slot[1] * 0.35) * 0.22;
      tx = ax - n.slot[0] * 0.66 + sway; ty = ay + n.slot[1] * 0.66 + Math.sin(t * 2.2 + n.seed * 9) * 0.1; tz = az + n.seed * 0.9;
      k = 7 * clamp(b.age / 0.9, 0.05, 1); c = 4.4;
    } else {
      const a = n.seed * Math.PI * 2 + b.age * 1.4;
      tx = ax + Math.cos(a) * (4 + b.age * 5); ty = ay + 3 + b.age * 4 + Math.sin(a) * 3; tz = az + b.age * 9; k = 3; c = 2.2;
      b.size *= 1 - ease(b.age > 2.2 ? 1.6 : 0, dt);
      if (b.age > 5) { flying.splice(i, 1); continue; }
    }
    b.vx += ((tx - b.x) * k - b.vx * c) * dt;
    b.vy += ((ty - b.y) * k - b.vy * c) * dt;
    b.vz += ((tz - b.z) * k - (b.vz - state.v) * c) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.open += (1 - b.open) * ease(12, dt);
    const effort = clamp(Math.abs(b.vy) * 0.25 + 0.35, 0.35, 1), glide = n.state === 'fly' && b.age > 2 ? clamp(Math.sin(t * 0.9 + n.seed * 30) * 3, -1, 1) * 0.5 + 0.5 : 1;
    b.flap = 0.18 + Math.sin(t * (13 + effort * 9) + n.seed * 40) * 0.85 * lerp(0.12, 1, glide);
    let dy = Math.atan2(b.vx, Math.max(2, b.vz)) - b.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    b.yaw += dy * ease(9, dt);
    b.pitch += (-clamp(b.vy * 0.1, -0.5, 0.8) - b.pitch) * ease(8, dt);
    b.roll += (-clamp(b.vx * 0.12, -0.7, 0.7) - b.roll) * ease(6, dt);
    drawList.push(b);
  }
  // 车筐里的小乘客，跟着拍子点头
  va.set(0, 0.885 - bike.steerPivot.y, 0.575 - bike.steerPivot.z).applyMatrix4(bike.steer.matrixWorld);
  chick.x = va.x; chick.y = va.y + Math.max(0, state.jolt * -0.0025); chick.z = va.z;
  chick.yaw = state.yaw + Math.sin(t * 0.5) * 0.5; chick.pitch = -state.pitch; chick.roll = state.roll + Math.sin(beat * Math.PI) * 0.1;
  chick.twist = Math.sin(t * 0.9) * 0.6; chick.squash = Math.max(0, Math.cos(beat * Math.PI * 2)) ** 2 * 0.12;
  chick.open += ((state.grounded ? 0 : 0.8) - chick.open) * ease(10, dt); chick.flap = Math.sin(t * 34) * 0.8;
  drawList.unshift(chick);
  birds.draw(drawList, Math.floor(state.s));
}

/* ---------- 骑行 ---------- */
let lastVy = 0, lastY = null;
function ride(dt) {
  const st = state, prev = st.s;
  st.v += ((st.bpm / 60) * BEAT - st.v) * ease(1.6, dt);
  const accel = (st.bpm / 60) * BEAT - st.v;
  st.s += st.v * dt;
  playNotes(prev, st.s);
  const h0 = Math.floor(prev / (BEAT / 2)), h1 = Math.floor(st.s / (BEAT / 2));
  if (h1 !== h0) { const at = locate(st.s); audio.backing(Math.floor(at.beat * 2 + 0.001), SONGS[at.song]); }

  // 自动骑行：放过当前音后，提前约一拍换到下一只小鸟的线上
  const next = nextNote();
  if (st.auto && next && next.s - st.s < BEAT * 0.92) toLane(next.lane, false);
  pads.forEach((p, i) => p.classList.toggle('next', !!next && next.lane === i && next.s - st.s < BEAT * 6));

  /* 换线：横向弹簧 + 抛物线小跳 */
  const tx = laneX(st.lane), ox = st.x;
  st.x += (tx - st.x) * ease(13.5, dt);
  st.vx = (st.x - ox) / dt;
  if (!st.grounded) {
    st.hv -= G * dt * (st.spread > 0.5 && st.hv < 0 ? 0.8 : 1);
    st.height += st.hv * dt;
    if (st.height <= 0) {
      if (Math.abs(tx - st.x) > 0.16) { st.height = 0.001; st.hv = 0.9; } else {
        const impact = clamp(-st.hv / 5, 0.3, 1.2);
        st.height = 0; st.grounded = true; st.loadV += impact * 1.5; st.crouchV = impact;
        pluckAmp[st.lane] = 0.075 * impact;
        audio.pluck(SONGS[locate(st.s).song].root - 12 + [0, 2, 4, 5, 7][st.lane], impact, pan(st.lane));
      }
    }
  }
  /* 电线承重弹簧 */
  st.loadV += ((st.grounded ? 0.15 : 0) - st.load) * 190 * dt - st.loadV * 9 * dt;
  st.load = clamp(st.load + st.loadV * dt, -0.06, 0.36);

  /* 车身姿态由前后轮各自的接触点决定 */
  const r = surface(st.s + REAR_Z), rx = r.x, ry = r.y, f = surface(st.s + FRONT_Z), base = FRONT_Z - REAR_Z;
  const slope = Math.atan2(f.y - ry, base), head = Math.atan2(f.x - rx, base);
  const k = -REAR_Z / base;
  const gx = lerp(rx, f.x, k), gy = lerp(ry, f.y, k) + 0.02;
  const air = clamp(st.height * 2.2, 0, 1);
  st.pitch = slope + air * clamp(st.hv * 0.05, -0.16, 0.2);
  st.yaw = head + clamp(st.vx * 0.045, -0.3, 0.3);
  const wobble = calmQuery.matches ? 0 : Math.sin(st.time * 1.3) * 0.012 + Math.sin(st.time * 2.17) * 0.009;
  const sway = Math.sin(st.phase) * -0.022 * st.power;
  st.roll += (-clamp(st.vx * 0.055, -0.4, 0.4) + wobble + sway - st.roll) * ease(12, dt);
  rider.position.set(gx + st.x, gy + st.height, st.s);
  rider.rotation.set(-st.pitch, st.yaw, st.roll);
  if (lastY === null) lastY = rider.position.y;
  const vy = (rider.position.y - lastY) / dt;
  lastY = rider.position.y;
  st.jolt += (clamp((vy - lastVy) / dt, -70, 70) - st.jolt) * ease(26, dt);
  lastVy = vy;

  /* 曲柄锁在拍子上：每拍踩下一只脚。换线小跳时脚不停，只有减速时停踏滑行 */
  const drive = accel > -0.55 ? 1 : 0;
  st.power += ((drive ? clamp(0.75 + accel * 0.4 + slope * 1.6, 0.35, 1.5) : 0) - st.power) * ease(7, dt);
  st.spin += (st.v * dt) / WHEEL_R;
  const ideal = (st.s / (BEAT * 2)) * Math.PI * 2 + 0.6, rate = (st.v * dt) / (BEAT * 2) * Math.PI * 2;
  let lag = (ideal - st.phase) % (Math.PI * 2);
  if (lag > Math.PI) lag -= Math.PI * 2; if (lag < -Math.PI) lag += Math.PI * 2;
  st.phase += clamp(rate + lag * ease(2.5, dt), 0, rate * 1.9) * clamp(st.power * 2.4, 0, 1);

  /* 翅膀：腾空时张开平衡，收尾时庆祝 */
  st.spreadKick = Math.max(0, (st.spreadKick || 0) - dt * 0.75);
  const wantSpread = Math.max(st.grounded ? 0 : st.reach || 0, Math.min(1, st.spreadKick * 2.2));
  st.spread += (wantSpread - st.spread) * ease(wantSpread > st.spread ? 15 : 6.5, dt);
  st.flapT += dt;
  const flap = 0.28 + Math.cos(st.flapT * 12.5) * 0.5 * (st.spreadKick > 0.1 || !st.grounded ? 1 : 0.2);
  st.flap += (flap - st.flap) * ease(20, dt);
  st.flapLag += (st.flap - st.flapLag) * ease(13, dt);
  if (st.grounded && !st.spreadKick) st.flapT = 0;

  /* 头：看向下一只小鸟，跟拍前送，唱歌时张嘴 */
  const dx = next && next.s - st.s < 30 ? laneX(next.lane) - st.x : 0;
  const wantLook = clamp(dx * 0.42, -0.65, 0.65) + Math.sin(st.time * 0.43) * 0.1 + (state.view === 1 ? -0.2 : 0);
  st.look += (wantLook - st.look) * ease(6, dt);
  st.nod = Math.cos((st.s / BEAT) * Math.PI * 2 - 0.5);
  st.open += (0.05 - st.open) * ease(5.5, dt);
  st.crouchV = (st.crouchV || 0) - (st.crouch * 170 + (st.crouchV || 0) * 15) * dt * 1;
  st.crouch = clamp(st.crouch + st.crouchV * dt * 6, -0.3, 1);
  st.blinkT -= dt;
  if (st.blinkT < 0) st.blinkT = 1.6 + Math.random() * 3;
  st.blink = clamp(1 - Math.abs(st.blinkT - 0.1) / 0.09, 0, 1);
  st.steer += (clamp(-st.vx * 0.05 + wobble * 2.4, -0.4, 0.4) - st.steer) * ease(12, dt);
  return { accel };
}
function pose(dt) {
  const st = state;
  bike.pose({ spin: st.spin, phase: st.phase, steerAngle: -st.steer, footTilt });
  pelican.update(dt, st.time, {
    phase: st.phase, power: st.power, spread: st.spread, flap: st.flap, flapLag: st.flapLag, look: st.look, nod: st.nod, open: st.open, blink: st.blink,
    jolt: st.jolt, side: st.vx * 0.4, speed: st.v, crouch: st.crouch, calm: calmQuery.matches, footTilt,
  }, bike);
  rider.updateMatrixWorld(true);
  const w = town.wire, b = track(st.s, tr2);
  w.uSpan.value = b.k;
  w.uPress.value.set(b.t, st.load, clamp(2 - st.x / 0.8, 0, 4));
  for (let i = 0; i < 5; i++) {
    pluckAmp[i] *= Math.exp(-dt * 3.6);
    w.uPluck.value[i] = calmQuery.matches ? 0 : pluckAmp[i];
    w.uPluckT.value[i] += dt * (30 + i * 5);
  }
}

/* ---------- 镜头 ---------- */
const look = new THREE.Vector3(), camT = new THREE.Vector3();
function film(dt) {
  const v = VIEWS[state.view], k = cam.init ? ease(4.2, dt) : 1, aspect = innerWidth / innerHeight;
  cam.az += (v.az + cam.dAz - cam.az) * k;
  cam.dEl = clamp(cam.dEl, -0.5 - v.el * 0.6, 1.2 - v.el);
  cam.el += (v.el + cam.dEl - cam.el) * k;
  const narrow = clamp(0.62 / aspect, 0.82, 1.42);
  cam.dist += (v.dist * cam.zoom * lerp(1, narrow, 0.62) - cam.dist) * k;
  cam.t.lerp(va.set(...v.t), k);
  cam.aim.lerp(va.set(...v.aim), k);
  track(state.s, tr);
  const px = tr.x, py = tr.y;
  track(state.s + 9, tr2);
  const follow = cam.init ? ease(5, dt) : 1;
  const wantX = state.x * (state.view === 0 ? 0.96 : 1);
  cam.x += (wantX - cam.x) * follow;
  const wantY = py * 0.72 + tr2.y * 0.28 + state.height * 0.2;
  cam.y += (wantY - cam.y) * (cam.init ? ease(6, dt) : 1);
  cam.yaw += (Math.atan2(tr2.x - px, 9) - cam.yaw) * (cam.init ? ease(2.2, dt) : 1);
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), T = cam.t;
  look.set(px + cam.x + T.x * cy + T.z * sy, cam.y + T.y, state.s - T.x * sy + T.z * cy);
  const a = cam.az, ce = Math.cos(cam.el);
  const ox = -Math.sin(a) * ce, oz = -Math.cos(a) * ce;
  camera.position.set(look.x + (ox * cy + oz * sy) * cam.dist, look.y + Math.sin(cam.el) * cam.dist, look.z + (-ox * sy + oz * cy) * cam.dist);
  // 绕行时视线收回到鹈鹕身上，避免它转出画面
  const orbit = clamp((Math.abs(cam.az - v.az) + Math.abs(cam.el - v.el)) * 1.6, 0, 1);
  const A = va.copy(cam.aim).lerp(vb.copy(cam.t), orbit);
  look.set(px + cam.x + A.x * cy + A.z * sy, cam.y + A.y, state.s - A.x * sy + A.z * cy);
  camera.lookAt(look);
  cam.init = true;
}
function light() {
  hemi.color.copy(live.hemiSky); hemi.groundColor.copy(live.hemiGround); hemi.intensity = live.hemiI;
  sun.color.copy(live.keyColor); sun.intensity = live.keyI;
  // 阴影相机按整米步进，减少边缘闪动
  camT.set(Math.round(rider.position.x), Math.round(rider.position.y - 3), Math.round(state.s + 5));
  sun.target.position.copy(camT);
  sun.position.copy(camT).addScaledVector(live.key, 45);
  const glow = live.night;
  bike.beam.uniforms.uI.value = glow * 0.34;
  uniforms.uTime.value = state.time;
  uniforms.uFloor.value = track(state.s, tr2).ground;
  flakes.uniforms.uT.value = state.time;
  flakes.uniforms.uN.value = calmQuery.matches ? live.fallN * 0.25 : live.fallN;
  flakes.uniforms.uO.value.copy(camera.position);
}

/* ---------- 尺寸与画质 ---------- */
let dpr = Math.min(devicePixelRatio || 1, 2);
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), a = w / h;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = a;
  camera.fov = a > 1.2 ? 40 : a > 0.8 ? 48 : 57;
  // 底部按键占位，把构图中心上移
  const bar = $('dock').offsetHeight;
  camera.setViewOffset(w, h, 0, Math.round(bar * 0.42), w, h);
  camera.updateProjectionMatrix();
  flakes.uniforms.uPx.value = (h * dpr) / 800;
}
new ResizeObserver(resize).observe(document.documentElement);
let slow = 0, frames = 0, quality = 0;
function watch(ms) {
  if (document.hidden || ms > 200) return;
  slow += ms; frames++;
  if (frames < 90) return;
  const avg = slow / frames;
  slow = frames = 0;
  if (avg > 23 && quality < 4) {
    quality++;
    if (quality === 3) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    else if (quality === 4) sun.castShadow = false;
    else dpr = Math.max(1, dpr * 0.76);
    resize();
  }
}

/* ---------- 循环 ---------- */
let last = 0;
function step(dt) {
  state.time += dt;
  ride(dt);
  pose(dt);
  moveBirds(dt);
  town.update(state.s, dt);
  driftTo(SONGS[locate(state.s).song].scene, ease(0.75, dt));
  for (const r of rings) {
    if (r.life >= 1) { r.mesh.visible = false; continue; }
    r.life = Math.min(1, r.life + dt * 2.1);
    const o = 1 - (1 - r.life) ** 3;
    r.mesh.scale.setScalar(0.12 + o * 0.45);
    r.mesh.material.opacity = (1 - r.life) ** 1.4 * 0.9;
    r.mesh.quaternion.copy(camera.quaternion);
  }
}
function render(dt) { film(dt); light(); audio.wind(state.paused ? 0 : state.v); renderer.render(scene, camera); }
function frame(now) {
  requestAnimationFrame(frame);
  const ms = last ? now - last : 16;
  last = now;
  const dt = clamp(ms / 1000, 0.001, 0.05);
  if (!state.paused) { if (dt > 0.024) { step(dt / 2); step(dt / 2); } else step(dt); watch(ms); }
  render(dt);
}

setTempo(state.bpm);
setMuted(load('muted') === '1');
setAuto(true);
driftTo(SONGS[0].scene, 1);
if (params.has('song')) state.s += (REST_BARS + 16) * BAR * clamp(+params.get('song') - 1 || 0, 0, 3);
driftTo(SONGS[locate(state.s).song].scene, 1);
resize();
step(1 / 60);
render(1 / 60);
$('boot').remove();
if (params.has('dev')) window.__lab = { audio, state, cam, step, render, renderer, setPaused, toLane, jump, VIEWS, bike, rider, scene, camera, rounds, flying, locate };
requestAnimationFrame(frame);
setTimeout(dismissHint, 9000);
