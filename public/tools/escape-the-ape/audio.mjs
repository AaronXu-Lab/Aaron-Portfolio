// Short effects from the supplied APK. The Android sound table has multiple
// variants for some cues, separate from the random stream for level layouts.
const sounds = {
  3: 'banana_gauge',
  4: 'obstacle_catch',
  5: 'item_lamp',
  6: 'item_waterdrop',
  7: 'item_balloon',
  8: 'jump_combo',
  9: 'item_banana',
  10: 'item_jewel',
  11: 'jump_banana',
  12: 'jump_set',
  13: 'jump_spin',
  14: 'jump_trampoline',
  15: 'jump_wall',
  16: 'obstacle_branch',
  17: 'obstacle_cut',
  18: 'item_greenbanana',
  19: 'obstacle_mine',
  20: 'item_waterdrop_explode',
  21: 'item_waterdrop',
  22: 'jump_normal',
  23: 'jump_perfect',
  24: 'kingkong_quake',
  25: 'kingkong_attack',
  26: 'menu_choice',
  27: 'menu_back',
  28: 'menu_move',
  29: 'newrecord',
  31: 'store_exp',
  32: 'dead_ending',
  33: 'gameover_kingkong_laugh',
  34: 'gameover_whoosh',
  35: 'gameover_stamp_newrecord',
  36: 'intro_map',
  37: 'intro_footstep',
  38: 'intro_pencil',
  39: 'intro_diamond1',
  40: 'intro_diamond2',
  41: 'intro_kingkong_surprised',
};
const variation = { 8: 3, 13: 2, 15: 3, 17: 2, 18: 2, 19: 3, 32: 3 };
const paths = new Set();
for (const [id, name] of Object.entries(sounds)) {
  if (!variation[id] || id === '8') paths.add(name);
  for (let i = 1; i <= variation[id]; i++) paths.add(name + i);
}
const menu = { menu: 'menu_choice', close: 'menu_back', gem: 'item_jewel' };
export class Effects {
  constructor(enabled) {
    this.enabled = enabled;
    this.buffers = new Map();
    this.sources = new Map();
    this.last = new Map();
    this.pending = new Map();
    this.looping = false;
  }
  cue(id) {
    const name = sounds[id];
    if (!name) return;
    if (id === 7) {
      this.halt(7);
      this.looping = true;
      this.play(name);
      return;
    }
    if (!variation[id] || id === 8) this.play(name);
    if (variation[id]) this.play(name + (1 + Math.floor(Math.random() * variation[id])));
  }
  halt(id) {
    const name = sounds[id];
    if (id === 7) this.looping = false;
    this.pending.delete(name);
    for (const [n, path] of this.sources)
      if (path === name) {
        n.stop();
        this.sources.delete(n);
      }
  }
  unlock() {
    if (!this.enabled) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      if (!this.context) {
        const ctx = (this.context = new Context());
        this.bus = ctx.createGain();
        this.bus.gain.value = 0.44;
        this.bus.connect(ctx.destination);
        // Decode after a user gesture. Each asset is fetched only once.
        for (const path of paths) {
          const url = new URL('./assets/sfx/' + path + '.mp3', import.meta.url);
          fetch(url)
            .then((r) => r.arrayBuffer())
            .then((b) => ctx.decodeAudioData(b))
            .then((buffer) => {
              this.buffers.set(path, buffer);
              const t = this.pending.get(path);
              this.pending.delete(path);
              if (
                t !== undefined &&
                (performance.now() - t < 350 || (this.looping && path === sounds[7]))
              )
                this.play(path);
            })
            .catch(() => {
              this.pending.delete(path);
            });
        }
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }
  play(key) {
    if (!this.enabled || document.hidden || !this.context) return;
    const path = menu[key] || key,
      buf = this.buffers.get(path),
      ctx = this.context;
    if (!buf) {
      this.pending.set(path, performance.now());
      return;
    }
    const t = ctx.currentTime;
    if (t - (this.last.get(path) ?? -1) < 0.045 && path !== sounds[7]) return;
    this.last.set(path, t);
    if (this.sources.size >= 12) {
      for (const [src, playing] of this.sources) {
        if (playing === sounds[7]) continue;
        src.stop();
        this.sources.delete(src);
        break;
      }
    }
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.loop = path === sounds[7];
    node.connect(this.bus);
    this.sources.set(node, path);
    node.onended = () => {
      node.disconnect();
      this.sources.delete(node);
    };
    node.start();
  }
  stop() {
    for (const node of this.sources.keys()) node.stop();
    this.sources.clear();
    this.pending.clear();
    this.last.clear();
    this.looping = false;
  }
  set(on) {
    this.enabled = on;
    if (!on) this.stop();
    else this.unlock();
  }
}
