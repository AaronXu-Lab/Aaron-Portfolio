/** 全部用 WebAudio 现场合成，不加载任何音频文件。 */
export class Sound {
  constructor(muted) {
    this.muted = muted;
    this.ctx = null;
    this.ambientAt = 2;
    this.freewheel = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // 风声
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 450;
      this.windFilter.Q.value = 0.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(this.windFilter).connect(this.windGain).connect(this.master);
      src.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  get ready() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, to, delay = 0, attack = 0.005 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  hiss(dur, freq, gain, { delay = 0, q = 1 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
  }

  bell() {
    for (const d of [0, 0.17]) {
      this.tone(2093, 0.9, { gain: 0.22, delay: d });
      this.tone(2637, 0.7, { gain: 0.12, delay: d });
      this.tone(4186, 0.35, { gain: 0.05, delay: d });
    }
  }
  gulp() {
    this.tone(520, 0.16, { to: 130, gain: 0.35 });
    this.tone(180, 0.14, { to: 380, gain: 0.22, delay: 0.13 });
    this.tone(1318, 0.2, { type: 'triangle', gain: 0.12, delay: 0.2 });
  }
  splash() {
    this.hiss(0.28, 1400, 0.11);
  }
  honk() {
    this.tone(260, 0.22, { type: 'sawtooth', gain: 0.07, to: 210 });
    this.tone(392, 0.2, { type: 'square', gain: 0.03, to: 320 });
  }
  quack() {
    for (let i = 0; i < 3; i++) this.tone(640, 0.11, { type: 'sawtooth', to: 380, gain: 0.08, delay: i * 0.14 });
  }
  cheep() {
    for (let i = 0; i < 2; i++) this.tone(2400, 0.09, { to: 3400, gain: 0.09, delay: i * 0.1 });
  }
  hop() {
    this.tone(240, 0.22, { to: 620, gain: 0.12, type: 'triangle' });
  }
  flap() {
    this.hiss(0.14, 520, 0.16, { q: 0.8 });
  }
  land() {
    this.hiss(0.12, 240, 0.2);
  }
  chime() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.09 }));
  }

  update(dt, speed, night, coasting) {
    if (!this.ready) return;
    this.windGain.gain.value = Math.min(0.16, speed * speed * 0.0018);
    this.windFilter.frequency.value = 300 + speed * 90;
    if (coasting && speed > 1.5) {
      this.freewheel -= dt;
      if (this.freewheel <= 0) {
        this.freewheel = 0.24 / speed;
        this.hiss(0.015, 4200, 0.07, { q: 4 });
      }
    }
    this.ambientAt -= dt;
    if (this.ambientAt <= 0) {
      if (night > 0.6) {
        this.ambientAt = 0.6 + Math.random();
        for (let i = 0; i < 3; i++) this.tone(4300, 0.05, { gain: 0.016, delay: i * 0.07 });
      } else {
        this.ambientAt = 2.5 + Math.random() * 4;
        const base = 1900 + Math.random() * 900;
        for (let i = 0; i < 3; i++) this.tone(base + i * 130, 0.09, { to: base * 1.35, gain: 0.025, delay: i * 0.13 });
      }
    }
  }
}
