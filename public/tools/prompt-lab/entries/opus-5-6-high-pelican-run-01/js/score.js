/**
 * 曲谱与路线：五根电线 = 五线谱，一根电线杆 = 一条小节线，一只小鸟 = 一个音符。
 * 纯数据与纯函数，不依赖 three 和 DOM。
 */
export const BEAT = 4;            // 一拍走 4 米，音乐由位置驱动：骑多快，曲子就多快
export const BAR = BEAT * 4;      // 杆距
export const REST_BARS = 2;       // 每首曲子前的空小节
export const SONG_BARS = 16;
export const CYCLE = REST_BARS + SONG_BARS;

export const LANE_GAP = 0.8;
export const LANES = [
  { name: 'do', color: '#f0604d' },
  { name: 're', color: '#f59a3c' },
  { name: 'mi', color: '#f5cf4a' },
  { name: 'fa', color: '#4fb88a' },
  { name: 'sol', color: '#4a93ee' },
];
/** 第 i 根线的横向位置：do 在骑手左手边（+x），sol 在右手边 */
export const laneX = (i) => (2 - i) * LANE_GAP;

// 音名后的数字是拍数；r 休止；小写 g 是低八度的 sol（仍站在 sol 线上）
const SONGS_RAW = [
  {
    title: '小蜜蜂', from: '德国童谣', scene: 'morning', root: 62, feel: 'bounce',
    notes: 'G1 E1 E2|F1 D1 D2|C1 D1 E1 F1|G1 G1 G2|G1 E1 E2|F1 D1 D2|C1 E1 G1 G1|C4|D1 D1 D1 D1|D1 E1 F2|E1 E1 E1 E1|E1 F1 G2|G1 E1 E2|F1 D1 D2|C1 E1 G1 G1|C4',
    chords: 'C G C C C G C C G G C C C G C C',
  },
  {
    title: '圣者进行曲', from: '美国传统民歌', scene: 'noon', root: 60, feel: 'swing',
    notes: 'r1 C1 E1 F1|G4|r1 C1 E1 F1|G4|r1 C1 E1 F1|G2 E2|C2 E2|D4|r1 E1 E1 D1|C3 C1|E2 G2|F2 E1 F1|G2 E2|C2 D2|C4|r4',
    chords: 'C C C C C C C G G C C F C G C C',
  },
  {
    title: '欢乐颂', from: '贝多芬', scene: 'dusk', root: 62, feel: 'flow',
    notes: 'E1 E1 F1 G1|G1 F1 E1 D1|C1 C1 D1 E1|E1.5 D.5 D2|E1 E1 F1 G1|G1 F1 E1 D1|C1 C1 D1 E1|D1.5 C.5 C2|D1 D1 E1 C1|D1 E.5 F.5 E1 C1|D1 E.5 F.5 E1 D1|C1 D1 g2|E1 E1 F1 G1|G1 F1 E1 D1|C1 C1 D1 E1|D1.5 C.5 C2',
    chords: 'C G A G C G A C G C G G C G A C',
  },
  {
    title: '铃儿响叮当', from: '皮尔庞特', scene: 'night', root: 60, feel: 'sleigh',
    notes: 'E1 E1 E2|E1 E1 E2|E1 G1 C1.5 D.5|E4|F1 F1 F1.5 F.5|F1 E1 E1 E.5 E.5|E1 D1 D1 E1|D2 G2|E1 E1 E2|E1 E1 E2|E1 G1 C1.5 D.5|E4|F1 F1 F1.5 F.5|F1 E1 E1 E.5 E.5|G1 G1 F1 D1|C4',
    chords: 'C C C C F C G G C C C C F C G C',
  },
];

const PITCH = { C: [0, 0], D: [1, 2], E: [2, 4], F: [3, 5], G: [4, 7], g: [4, -5] };

export const SONGS = SONGS_RAW.map((raw) => {
  const notes = [];
  raw.notes.split('|').forEach((bar, b) => {
    let beat = b * 4;
    for (const token of bar.split(' ')) {
      const length = Number(token.slice(1));
      const pitch = PITCH[token[0]];
      if (pitch) notes.push({ beat, length, lane: pitch[0], semitone: pitch[1] });
      beat += length;
    }
  });
  return { ...raw, notes, chords: raw.chords.split(' ') };
});

/** 路程 → 当前是第几轮、哪首歌、歌内第几拍（负数 = 前奏空小节） */
export function locate(s) {
  const bar = Math.floor(s / BAR);
  const cycle = Math.floor(bar / CYCLE);
  const song = ((cycle % SONGS.length) + SONGS.length) % SONGS.length;
  return { cycle, song, beat: s / BEAT - (cycle * CYCLE + REST_BARS) * 4 };
}
export const noteS = (cycle, note) => (cycle * CYCLE + REST_BARS) * BAR + note.beat * BEAT;

/* ---------- 路线 ---------- */
export const WIRE_H = 9;
export const SAG = 0.72;
export const poleX = (k) => 5 * Math.sin(k * 0.33) + 3 * Math.sin(k * 0.17 + 1);
export const poleY = (k) => 1.2 * Math.sin(k * 0.41 + 0.5) + 0.8 * Math.sin(k * 0.73);

/** 五线中心在路程 s 处的 x / y（不含骑行压弯） */
export function track(s, out = {}) {
  const k = Math.floor(s / BAR);
  const t = s / BAR - k;
  out.t = t;
  out.k = k;
  out.x = poleX(k) + (poleX(k + 1) - poleX(k)) * t;
  out.ground = poleY(k) + (poleY(k + 1) - poleY(k)) * t;
  out.y = out.ground + WIRE_H - SAG * 4 * t * (1 - t);
  return out;
}
/** 体重压弯：承重点 tb 处最深，向两端杆子线性收回；靠近杆子时自然变浅 */
export function press(t, tb, load) {
  const c = Math.min(Math.max(tb, 0.001), 0.999);
  return load * 4 * c * (1 - c) * Math.min(t / c, (1 - t) / (1 - c));
}

/** 归队的小鸟在天上拼出的 ♪ 字：返回 n 个二维点（约 5 宽 × 7 高） */
export function noteShape(n) {
  const area = [];
  const head = Math.round(n * 0.42);
  for (let i = 0; i < head; i++) {
    const r = Math.sqrt((i + 0.5) / head);
    const a = i * 2.39996;
    const x = Math.cos(a) * r * 1.55;
    const y = Math.sin(a) * r * 1.08;
    area.push([x * 0.94 - y * 0.34 - 1.2, x * 0.34 + y * 0.94]);
  }
  const stem = Math.round(n * 0.32);
  for (let i = 0; i < stem; i++) area.push([0.32, 0.55 + (i / Math.max(1, stem - 1)) * 5.9]);
  const flag = n - head - stem;
  for (let i = 0; i < flag; i++) {
    const u = (i + 1) / flag;
    area.push([0.32 + 2.1 * Math.sin(u * 1.9), 6.45 - 3.1 * u - 0.35 * Math.sin(u * 6)]);
  }
  return area;
}
