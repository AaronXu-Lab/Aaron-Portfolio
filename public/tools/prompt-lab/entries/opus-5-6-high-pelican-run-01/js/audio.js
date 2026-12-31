/** 全部用 WebAudio 合成：八音盒旋律 + 贝斯 + 和弦 + 铃铛，无音频文件。 */
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const CHORD = { C: [0, 4, 7], G: [-5, -1, 2], F: [-7, -3, 0], A: [-3, 0, 4] };

export function createAudio() {
  let ctx, master, wet, noise, windGain, muted = false;

  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(comp).connect(ctx.destination);
    // 自制混响脉冲
    const len = ctx.sampleRate * 1.9, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.26;
    wet.connect(conv).connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 420; lp.Q.value = 0.5;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(lp).connect(windGain).connect(master); wind.start();
    ctx.resume().catch(() => {});
  }
  const ready = () => ctx && ctx.state === 'running' && !muted;

  function tone({ f, type = 'sine', gain, attack = 0.004, decay, pan = 0, slide, send = 0.5, cut }) {
    const t = ctx.currentTime + 0.012, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + decay * 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    p.pan.value = pan;
    let node = o;
    if (cut) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); node = b; }
    node.connect(g).connect(p); p.connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; p.connect(s).connect(wet); }
    o.start(t); o.stop(t + attack + decay + 0.05);
  }
  function hiss(gain, decay, freq, type = 'highpass', send = 0.2) {
    const t = ctx.currentTime + 0.012, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; b.type = type; b.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    n.connect(b).connect(g); g.connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet); }
    n.start(t, Math.random()); n.stop(t + decay + 0.05);
  }

  return {
    start,
    get muted() { return muted; },
    get status() { return ctx ? ctx.state : 'none'; },
    setMuted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.85, ctx.currentTime, 0.03); },
    suspend(v) { if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    wind(speed) { if (ready()) windGain.gain.setTargetAtTime(Math.min(0.03, speed * 0.0022), ctx.currentTime, 0.2); },
    /** 旋律音：八音盒音色叠一声鸟鸣 */
    sing(midi, beats, pan) {
      if (!ready()) return;
      const f = hz(midi + 12), d = 0.5 + beats * 0.4;
      tone({ f, gain: 0.24, decay: d, pan });
      tone({ f: f * 2.003, gain: 0.07, decay: d * 0.55, pan });
      tone({ f: f * 5.41, gain: 0.03, decay: 0.12, pan });
      tone({ f: f / 2, type: 'triangle', gain: 0.1, decay: d * 0.9, pan, cut: 1800 });
      tone({ f: 2500 + Math.random() * 500, slide: 3600 + Math.random() * 700, gain: 0.022, decay: 0.09, pan, send: 0.8 });
    },
    miss() { if (ready()) hiss(0.02, 0.06, 900, 'bandpass', 0); },
    /** 落线：把脚下那根电线弹响 */
    pluck(midi, power, pan) {
      if (!ready()) return;
      tone({ f: hz(midi), type: 'triangle', gain: 0.1 * power, decay: 0.4, pan, cut: 1500 });
      tone({ f: hz(midi) * 3, gain: 0.018 * power, decay: 0.1, pan });
    },
    /** 伴奏：half 为歌内半拍序号 */
    backing(half, song) {
      if (!ready()) return;
      const bar = Math.floor(half / 8), pos = ((half % 8) + 8) % 8;
      const name = bar < 0 ? (bar % 2 ? 'G' : 'C') : song.chords[bar] || 'C';
      const ch = CHORD[name], root = song.root;
      const bass = () => tone({ f: hz(root - 24 + ch[0] + (ch[0] < -5 ? 12 : 0) + (pos >= 4 ? ch[2] - ch[0] - 12 : 0) + (pos >= 4 ? 12 : 0)), type: 'triangle', gain: 0.24, decay: 0.42, cut: 620, send: 0.12 });
      const stab = (v) => ch.forEach((n, i) => tone({ f: hz(root + n), type: 'triangle', gain: v, decay: 0.17, pan: (i - 1) * 0.35, cut: 1500, send: 0.5 }));
      if (pos % 4 === 0) { bass(); tone({ f: 118, slide: 46, gain: pos ? 0.15 : 0.24, decay: 0.15, send: 0.04 }); }
      if (song.feel === 'flow') {
        const order = [0, 2, 1, 2, 0, 2, 1, 2];
        tone({ f: hz(root + ch[order[pos]]), type: 'triangle', gain: 0.055, decay: 0.55, pan: pos % 2 ? 0.4 : -0.4, cut: 1400, send: 0.8 });
      } else if (pos % 4 === 2) stab(song.feel === 'bounce' ? 0.05 : 0.06);
      if (song.feel === 'sleigh') { hiss(pos % 2 ? 0.018 : 0.034, 0.07, 7200); if (pos % 2 === 0) tone({ f: 5200 + (pos % 4) * 90, gain: 0.012, decay: 0.12 }); }
      else if (pos % 2 === 1) hiss(song.feel === 'swing' ? 0.02 : 0.012, 0.035, 8000, 'highpass', 0.05);
      if (song.feel === 'swing' && pos % 4 === 2) hiss(0.045, 0.09, 1900, 'bandpass');
    },
    bell() {
      if (!ready()) return;
      for (const [d, v] of [[0, 1], [110, 0.8]]) setTimeout(() => ready() && [2093, 3520, 5274].forEach((f, i) => tone({ f, gain: (0.09 * v) / (i + 1), decay: 0.7 - i * 0.15, send: 0.6 })), d);
    },
    squawk() {
      if (!ready()) return;
      tone({ f: 330, slide: 190, type: 'sawtooth', gain: 0.1, decay: 0.24, cut: 950, send: 0.4 });
      tone({ f: 247, slide: 150, type: 'square', gain: 0.045, decay: 0.26, cut: 800, send: 0.3 });
    },
    finale(root) {
      if (!ready()) return;
      [0, 4, 7, 12, 16].forEach((n, i) => setTimeout(() => ready() && tone({ f: hz(root + 12 + n), gain: 0.11, decay: 1.2, pan: (i - 2) * 0.25, send: 1 }), i * 85));
    },
  };
}
