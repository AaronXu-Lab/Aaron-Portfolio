const effects = {
  menu: 'menu_choice',
  close: 'menu_back',
  line: 'jump_set',
  land: 'jump_trampoline',
  jump: 'jump_normal',
  good: 'jump_perfect',
  wall: 'jump_wall1',
  gem: 'item_jewel',
  banana: 'item_banana',
  bubble: 'item_waterdrop',
  boost: 'item_balloon',
  hit: 'obstacle_mine1',
  web: 'obstacle_branch',
  end: 'dead_ending1',
  record: 'newrecord',
};
export class Effects {
  constructor(enabled) {
    this.enabled = enabled;
    this.buffers = new Map();
    this.sources = new Set();
    this.last = new Map();
  }
  unlock() {
    if (!this.enabled) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      if (!this.context) {
        this.context = new Context();
        this.bus = this.context.createGain();
        this.bus.gain.value = 0.44;
        this.bus.connect(this.context.destination);
        for (const [key, path] of Object.entries(effects)) {
          const url = new URL('./assets/sfx/' + path + '.mp3', import.meta.url);
          fetch(url)
            .then((r) => r.arrayBuffer())
            .then((bytes) => this.context.decodeAudioData(bytes))
            .then((buffer) => this.buffers.set(key, buffer))
            .catch(() => {});
        }
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }
  play(key, rate = 1) {
    const ctx = this.context,
      buffer = this.buffers.get(key);
    if (!this.enabled || !ctx || !buffer || document.hidden || ctx.state !== 'running') return;
    const time = ctx.currentTime;
    if (time - (this.last.get(key) ?? -1) < (key === 'wall' ? 0.14 : 0.053)) return;
    this.last.set(key, time);
    if (this.sources.size >= 8) this.sources.values().next().value.stop();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(this.bus);
    this.sources.add(source);
    source.onended = () => {
      source.disconnect();
      this.sources.delete(source);
    };
    source.start();
  }
  stop() {
    for (const node of this.sources) node.stop();
    this.sources.clear();
  }
  set(on) {
    this.enabled = on;
    if (!on) this.stop();
    else this.unlock();
  }
}
