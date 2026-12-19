// Gentle procedural Web Audio soundscape (no external audio files)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.master = null;
    this.surfGain = null;
    this.surfFilter = null;
    this.tickTimer = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.48;
      this.master.connect(this.ctx.destination);

      // Soft pink-ish ocean breeze / surf bed
      const bufLen = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        b3 = 0.800 * b3 + white * 0.080;
        data[i] = (b0 + b1 + b2 + b3) * 0.35;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      this.surfFilter = this.ctx.createBiquadFilter();
      this.surfFilter.type = 'lowpass';
      this.surfFilter.frequency.value = 420;
      this.surfFilter.Q.value = 0.6;

      this.surfGain = this.ctx.createGain();
      this.surfGain.gain.value = 0.05;

      noise.connect(this.surfFilter);
      this.surfFilter.connect(this.surfGain);
      this.surfGain.connect(this.master);
      noise.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(muted ? 0 : 0.48, now, 0.04);
    }
  }

  updateAmbient(dt, speed, isCoasting, isPaused, timeNow) {
    if (!this.unlocked || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const normSpeed = Math.min(1, Math.max(0, speed / 9));
    // Gentle rhythmic ocean wash + breeze reacting to bike speed
    const wave = 0.5 + 0.5 * Math.sin(timeNow * 0.42);
    const targetGain = isPaused ? 0.025 : 0.035 + wave * 0.03 + normSpeed * 0.045;
    const targetFreq = isPaused ? 260 : 300 + wave * 180 + normSpeed * 520;
    this.surfGain.gain.setTargetAtTime(targetGain, now, 0.12);
    this.surfFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);

    // Subtle vintage bicycle freehub tick when coasting
    if (isCoasting && !isPaused && speed > 1.8) {
      this.tickTimer -= dt;
      if (this.tickTimer <= 0) {
        this.tickTimer = Math.max(0.055, 0.24 / Math.max(1, speed * 0.55));
        this._playFreehubTick();
      }
    }
  }

  _playFreehubTick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 + Math.random() * 120, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.014);
    g.gain.setValueAtTime(0.016, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  playBell() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const strike = (offset, amp) => {
      const t0 = this.ctx.currentTime + offset;
      const partials = [
        [2093, 1.0, 0.85],
        [4186, 0.45, 0.6],
        [5274, 0.28, 0.4],
        [6350, 0.14, 0.28],
      ];
      for (const [freq, relAmp, dur] of partials) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.16 * relAmp * amp, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      }
    };
    strike(0, 1.0);
    strike(0.17, 0.82);
  }

  playHonk() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(240, t0);
    osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.06);
    osc.frequency.exponentialRampToValueAtTime(195, t0 + 0.24);
    osc2.frequency.setValueAtTime(244, t0);
    osc2.frequency.exponentialRampToValueAtTime(192, t0 + 0.24);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(820, t0);
    filter.frequency.exponentialRampToValueAtTime(1180, t0 + 0.07);
    filter.frequency.exponentialRampToValueAtTime(600, t0 + 0.25);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.22, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc2.start(t0);
    osc.stop(t0 + 0.3);
    osc2.stop(t0 + 0.3);
  }

  playFishToss() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t0);
    osc.frequency.exponentialRampToValueAtTime(860, t0 + 0.14);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.11, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  playFishCatch() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    // Playful gulp bloop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t0);
    osc.frequency.exponentialRampToValueAtTime(480, t0 + 0.09);
    osc.frequency.exponentialRampToValueAtTime(150, t0 + 0.18);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.24);
  }

  playJump() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t0);
    osc.frequency.exponentialRampToValueAtTime(420, t0 + 0.16);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.15, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.21);
  }

  playLand() {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t0);
    osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.1);
    g.gain.setValueAtTime(0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  }

  playCollect() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t0 = this.ctx.currentTime + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.13, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }
}
