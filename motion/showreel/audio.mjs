/**
 * showreel 音轨：纯代码合成（不依赖任何采样），每个声音事件都对齐 index.html 的时间轴。
 *   node motion/showreel/audio.mjs out.wav
 * 声音设计：深色段是低频底噪 + 细碎的 UI 点击；按钮点下去翻成浅色时一记重音；
 * 收束成点时吸入 + 重击 + 和弦铺开；句点落下是一声清亮的钟音。
 */
import { writeFileSync } from 'node:fs';

const SR = 48000, DUR = 15, N = SR * DUR;
const dry = [new Float32Array(N), new Float32Array(N)];
const wet = new Float32Array(N); // 混响送出（单声道）
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const brand = (() => { // cubic-bezier(0.22,1,0.36,1)
  const cx = 0.66, bx = 3 * (0.36 - 0.22) - cx, ax = 1 - cx - bx, cy = 3, by = 3 * (1 - 1) - cy, ay = 1 - cy - by;
  const sx = (s) => ((ax * s + bx) * s + cx) * s, sy = (s) => ((ay * s + by) * s + cy) * s;
  return (x) => { let lo = 0, hi = 1, s = x; for (let i = 0; i < 40; i++) { s = (lo + hi) / 2; if (sx(s) < x) lo = s; else hi = s; } return sy(s); };
})();

function add(i, l, r, send = 0) {
  if (i < 0 || i >= N) return;
  dry[0][i] += l; dry[1][i] += r; wet[i] += (l + r) * 0.5 * send;
}
const panLR = (p) => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];

/** 正弦音（可滑音），指数衰减 */
function tone(t0, { f = 440, f2, dur = 0.4, amp = 0.2, att = 0.004, pan = 0, send = 0.3, harm = 0 }) {
  const [gl, gr] = panLR(pan);
  const s0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let ph = 0;
  for (let k = 0; k < n; k++) {
    const x = k / n;
    const fr = f2 ? f * Math.pow(f2 / f, x) : f;
    ph += (2 * Math.PI * fr) / SR;
    const env = Math.min(1, k / (att * SR)) * Math.pow(1 - x, 2.2) * Math.exp(-x * 3);
    const v = (Math.sin(ph) + harm * Math.sin(2 * ph) * 0.5 + harm * Math.sin(3 * ph) * 0.2) * env * amp;
    add(s0 + k, v * gl, v * gr, send);
  }
}
/** 短促的 UI 点击 */
function tick(t0, { f = 3200, amp = 0.06, pan = 0, send = 0.15 } = {}) {
  tone(t0, { f, dur: 0.035, amp, att: 0.0005, pan, send });
  noise(t0, { dur: 0.012, amp: amp * 0.5, lp: 0.6, pan, send });
}
/** 滤波噪声（一阶低通 + 可扫频），用于 whoosh */
function noise(t0, { dur = 0.5, amp = 0.1, lp = 0.1, lp2, shape = 'swell', pan = 0, pan2, send = 0.4, hp = 0 }) {
  const s0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let y = 0, yh = 0;
  for (let k = 0; k < n; k++) {
    const x = k / n;
    const a = lp2 != null ? lp * Math.pow(lp2 / lp, x) : lp;
    const v0 = rnd();
    y += a * (v0 - y);
    yh += 0.02 * (y - yh);
    const v = hp ? y - yh : y;
    let env;
    if (shape === 'swell') env = Math.pow(Math.sin(Math.PI * x), 1.6);
    else if (shape === 'rise') env = Math.pow(x, 2.4) * (1 - Math.pow(x, 40));
    else env = Math.pow(1 - x, 3);
    const p = pan2 != null ? pan + (pan2 - pan) * x : pan;
    const [gl, gr] = panLR(p);
    add(s0 + k, v * env * amp * gl, v * env * amp * gr, send);
  }
}
/** 低频重击 */
function thump(t0, { amp = 0.5, f = 110, f2 = 42, dur = 0.7, send = 0.25 } = {}) {
  tone(t0, { f, f2, dur, amp, att: 0.002, send });
  noise(t0, { dur: 0.05, amp: amp * 0.35, lp: 0.35, shape: 'decay', send });
}
/** 铺底和弦（慢起） */
function pad(t0, dur, freqs, amp, { att = 1.2, rel = 1.5, send = 0.6 } = {}) {
  const s0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  freqs.forEach((f, j) => {
    const det = [0.997, 1.003];
    det.forEach((d, c) => {
      let ph = rnd() * 6.28;
      for (let k = 0; k < n; k++) {
        const ts = k / SR;
        ph += (2 * Math.PI * f * d) / SR;
        const env = Math.min(1, ts / att) * Math.min(1, (dur - ts) / rel);
        const trem = 1 + 0.08 * Math.sin(2 * Math.PI * 0.3 * ts + j);
        const v = Math.sin(ph) * env * trem * amp / freqs.length;
        const i = s0 + k;
        if (i < N) { dry[c][i] += v; wet[i] += v * send; }
      }
    });
  });
}
const nt = (m) => 440 * Math.pow(2, (m - 69) / 12); // MIDI → Hz

/* ============ 时间轴 ============ */
// 底：暗场低频
pad(0, 9.6, [nt(38), nt(45), nt(50)], 0.045, { att: 1.5, rel: 0.6 });
// 浅色段：更亮的和声
pad(9.25, 3.0, [nt(50), nt(57), nt(62), nt(66)], 0.035, { att: 0.25, rel: 0.8 });

// 01 TOKEN
thump(0.12, { amp: 0.35, f: 90, f2: 45, dur: 0.9 });
tone(0.12, { f: nt(86), dur: 1.6, amp: 0.07, send: 0.7, harm: 0.3 });
for (let i = 0; i < 31; i++) tick(0.42 + (i * 0.82) / 31, { f: 2600 + (i % 5) * 140, amp: 0.035, pan: -0.3 + (i / 31) * 0.6 });
for (let i = 0; i < 14; i++) tick(1.3 + i * 0.016, { f: 4200 + rnd() * 1500, amp: 0.018 });
noise(1.32, { dur: 0.7, amp: 0.22, lp: 0.03, lp2: 0.4, pan: -0.6, pan2: 0.6 });
noise(1.95, { dur: 0.8, amp: 0.12, lp: 0.05, lp2: 0.15, pan: 0.4, pan2: -0.2 });

// 02 MOTION
tone(2.55, { f: nt(79), dur: 0.25, amp: 0.05, send: 0.4 });
tone(2.63, { f: nt(83), dur: 0.25, amp: 0.05, send: 0.4 });
for (let i = 0; i <= 24; i++) {
  const t = 3.35 + (i / 24) * 1.0;
  tick(t, { f: 900 + 1500 * brand(i / 24), amp: 0.04, pan: -0.5 + brand(i / 24) * 1.0 });
}
tone(3.35, { f: 260, f2: 520, dur: 1.0, amp: 0.025, send: 0.5 });
noise(4.4, { dur: 0.75, amp: 0.14, lp: 0.04, lp2: 0.2, pan: 0.3, pan2: -0.3 });

// 03 SYSTEM：色板落下是一串五声音阶拨弦
const PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98, 100];
for (let i = 0; i < 12; i++) {
  const t = 4.98 + Math.abs(i - 4) * 0.035;
  tone(t, { f: nt(PENTA[11 - i]), dur: 0.3, amp: 0.03, pan: -0.8 + i * 0.14, send: 0.5, harm: 0.4 });
}
for (let i = 0; i < 4; i++) tick(5.28 + i * 0.06, { f: 1800, amp: 0.03, pan: -0.7 + i * 0.1 });
for (let i = 0; i < 6; i++) tick(5.42 + i * 0.055, { f: 2200 + i * 200, amp: 0.025, pan: 0.2 + i * 0.1 });
for (let i = 0; i < 9; i++) tone(5.6 + i * 0.045, { f: nt(62 + i * 2), dur: 0.18, amp: 0.025, pan: -0.8 + i * 0.2, send: 0.4 });
noise(6.2, { dur: 0.85, amp: 0.08, lp: 0.3, hp: 1, pan: -0.9, pan2: 0.9, send: 0.5 });
tone(6.2, { f: 1200, f2: 2400, dur: 0.85, amp: 0.012, send: 0.6 });
noise(6.95, { dur: 1.0, amp: 0.2, lp: 0.02, lp2: 0.25, pan: -0.4, pan2: 0.2 });
thump(7.9, { amp: 0.22, f: 140, f2: 60, dur: 0.4 });

// 04 PRODUCT
for (let k = 1; k <= 20; k++) {
  const y = k / 20, x = 1 - Math.pow(1 - y, 0.25);
  tick(8.08 + x * 1.0, { f: 3000, amp: 0.025, pan: -0.3 });
}
noise(8.45, { dur: 0.7, amp: 0.05, lp: 0.08, lp2: 0.2, pan: 0.8, pan2: 0.2 });
tick(9.16, { f: 1700, amp: 0.09, pan: 0.2 });
tick(9.3, { f: 2400, amp: 0.07, pan: 0.2 });
thump(9.3, { amp: 0.55, f: 120, f2: 38, dur: 1.1, send: 0.4 });
noise(9.3, { dur: 0.9, amp: 0.2, lp: 0.5, lp2: 0.04, shape: 'decay', pan: 0.2, pan2: -0.4, send: 0.6 });
tone(9.36, { f: 420, f2: 840, dur: 0.62, amp: 0.02, send: 0.4 });
tone(10.0, { f: nt(88), dur: 0.6, amp: 0.06, send: 0.6, harm: 0.3 });
tone(10.09, { f: nt(95), dur: 0.9, amp: 0.05, send: 0.7, harm: 0.3 });

// 05 CODE
noise(10.05, { dur: 0.6, amp: 0.1, lp: 0.05, lp2: 0.2, pan: 0.2, pan2: -0.6 });
noise(10.35, { dur: 0.6, amp: 0.08, lp: 0.05, lp2: 0.2, pan: 0.9, pan2: 0.4 });
const LENS = [7, 16, 35, 27, 30, 46, 1];
LENS.forEach((len, i) => {
  for (let c = 0; c < len; c += 3) tick(10.55 + i * 0.13 + c / 92, { f: 2800 + rnd() * 600, amp: 0.016, pan: 0.45 });
});
tone(11.1, { f: nt(81), dur: 0.35, amp: 0.035, pan: 0.1, send: 0.5 });
tone(11.42, { f: nt(85), dur: 0.35, amp: 0.035, pan: 0.1, send: 0.5 });
tone(11.72, { f: nt(90), dur: 0.4, amp: 0.035, pan: 0.5, send: 0.5 });

// 06 SIGNATURE：吸入 → 重击 → 和弦 → 句点落下
noise(11.55, { dur: 0.95, amp: 0.2, lp: 0.02, lp2: 0.45, shape: 'rise', send: 0.3 });
tone(11.55, { f: 180, f2: 720, dur: 0.95, amp: 0.03, send: 0.3 });
thump(12.45, { amp: 0.7, f: 100, f2: 34, dur: 1.4, send: 0.5 });
noise(12.45, { dur: 1.6, amp: 0.12, lp: 0.6, lp2: 0.02, shape: 'decay', send: 0.8 });
pad(12.45, 2.55, [nt(38), nt(50), nt(57), nt(64), nt(66), nt(73)], 0.13, { att: 0.08, rel: 1.6, send: 0.7 });
for (let i = 0; i < 8; i++) tick(12.68 + i * 0.05, { f: 1500 + i * 120, amp: 0.02, pan: -0.5 + i * 0.13 });
tone(13.44, { f: nt(93), dur: 1.5, amp: 0.08, send: 0.8, harm: 0.25 });
tone(13.44, { f: nt(100), dur: 1.2, amp: 0.035, send: 0.8 });
thump(13.44, { amp: 0.16, f: 160, f2: 80, dur: 0.3 });

/* ============ 混响（Schroeder：4 梳状 + 2 全通） ============ */
function reverb(inp) {
  const out = [new Float32Array(N), new Float32Array(N)];
  const combs = [[1557, 1617], [1617, 1557], [1491, 1422], [1422, 1491], [1277, 1356], [1356, 1277]];
  for (let c = 0; c < 2; c++) {
    const acc = new Float32Array(N);
    for (const pair of combs) {
      const d = Math.round(pair[c] * 1.6);
      const buf = new Float32Array(d);
      let idx = 0, lp = 0;
      for (let i = 0; i < N; i++) {
        const y = buf[idx];
        lp = y * 0.7 + lp * 0.3;
        buf[idx] = inp[i] + lp * 0.84;
        acc[i] += y;
        idx = (idx + 1) % d;
      }
    }
    for (const d0 of [556, 441, 341]) {
      const d = d0 + c * 23;
      const buf = new Float32Array(d);
      let idx = 0;
      for (let i = 0; i < N; i++) {
        const b = buf[idx];
        const y = -acc[i] + b;
        buf[idx] = acc[i] + b * 0.5;
        acc[i] = y;
        idx = (idx + 1) % d;
      }
    }
    out[c] = acc;
  }
  return out;
}
const rv = reverb(wet);
const mix = [new Float32Array(N), new Float32Array(N)];
let peak = 0;
for (let c = 0; c < 2; c++) {
  for (let i = 0; i < N; i++) {
    const fadeOut = Math.min(1, (N - i) / (SR * 0.25));
    const v = Math.tanh((dry[c][i] + rv[c][i] * 0.09) * 1.1) * fadeOut;
    mix[c][i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
}
const gain = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(clamp16(mix[0][i] * gain) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(clamp16(mix[1][i] * gain) * 32767), 46 + i * 4);
}
function clamp16(v) { return Math.max(-1, Math.min(1, v)); }
writeFileSync(process.argv[2] ?? 'soundtrack.wav', buf);
console.log('音轨已生成', process.argv[2]);
