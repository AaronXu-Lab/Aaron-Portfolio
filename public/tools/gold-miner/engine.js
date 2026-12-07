const identity = [1, 0, 0, 1, 0, 0];

function multiply([a,b,c,d,x,y], [e,f,g,h,u,v]) {
  return [a*e+c*f,b*e+d*f,a*g+c*h,b*g+d*h,a*u+c*v+x,b*u+d*v+y];
}

function transformBounds([l,t,r,b], [a,h,c,d,x,y]) {
  const xs = [a*l,a*r], ys = [c*t,c*b], us = [h*l,h*r], vs = [d*t,d*b];
  return [x+Math.min(...xs)+Math.min(...ys), y+Math.min(...us)+Math.min(...vs),
    x+Math.max(...xs)+Math.max(...ys), y+Math.max(...us)+Math.max(...vs)];
}

for (const symbol of Object.values(symbols)) {
  if (!symbol.frames) continue;
  let layers = {};
  for (const frame of symbol.frames) {
    if (frame.ops) {
      layers = {...layers};
      for (const [depth, change] of frame.ops) {
        if (!change) delete layers[depth];
        else layers[depth] = {...(change.key && !change.replace ? {} : layers[depth]), ...change};
      }
    }
    frame.layers = layers;
  }
}

class Movie {
  constructor(random = Math.random, sound = () => {}) {
    this.random = random;
    this.sound = sound;
    this.queue = [];
    this.root = new Clip(this, null, {id:0});
    this.root.seek(1);
    this.flush();
  }
  flush() {
    for (let i = 0; i < this.queue.length; i++) this.queue[i]();
    this.queue.length = 0;
  }
  step() {
    const clips = [];
    this.root.walk(c => clips.push(c));
    for (const c of clips) {
      if (!c.active()) continue;
      c.run(c.place.enterFrame);
      if (c.playing && c.def.frames?.length > 1 && c.active()) {
        c.seek(c._currentframe % c.def.frames.length + 1);
      }
      this.flush();
    }
  }
  key(key) {
    const targets = [];
    this.root.walk(c => {
      if (c.def.events?.['keyPress '+key] !== undefined) targets.push(c);
    });
    for (const c of targets) c.event('keyPress '+key);
  }
}

class Clip {
  constructor(movie, parent, place) {
    this.movie = movie;
    this._parent = parent;
    this._root = parent?._root || this;
    this.place = place;
    this.def = symbols[place.id] || {};
    this.matrix = [...(place.m || identity)];
    this.alpha = place.alpha ?? 1;
    this.children = {};
    this.playing = true;
    this._currentframe = 0;
    this._framesloaded = this.def.frames?.length || 1;
  }
  active() { return !this.removed && (!this._parent || this._parent.active()); }
  walk(fn) { fn(this); for (const child of Object.values(this.children)) child.walk(fn); }
  run(index) { if (index !== undefined) actions[index](this); }
  event(name) {
    if (!this.active()) return;
    if (name === 'press' && [87,104,110,115,119].includes(this.place.id)) this.movie.sound(86);
    this._parent.run(this.def.events?.[name]);
    this.movie.flush();
  }
  random(max) { return Math.floor(this.movie.random()*max); }
  int(value) { return Math.trunc(value); }
  getBytesLoaded() { return 182768; }
  get _x() { return this.matrix[4]; }
  set _x(value) { this.matrix[4] = value; }
  get _y() { return this.matrix[5]; }
  set _y(value) { this.matrix[5] = value; }
  set _alpha(value) { this.alpha = value / 100; }
  set _xscale(value) { this.matrix[0] = value / 100; }
  set _yscale(value) { this.matrix[3] = value / 100; }
  set(path,value) { this._root[path.slice(2)] = value; }
  resolve(path) {
    if (path.startsWith('/:')) return this._root[path.slice(2)];
    return path.split('.').reduce((clip,key) => clip?.[key],this);
  }
  world() { return this._parent ? multiply(this._parent.world(),this.matrix) : this.matrix; }
  bounds(matrix=this.world()) {
    if (this.def.bounds) return transformBounds(this.def.bounds,matrix);
    const boxes = this.def.HitTest
      ? this.def.HitTest.filter(([id]) => symbols[id]?.bounds).map(([id,m]) => transformBounds(symbols[id].bounds,multiply(matrix,m)))
      : Object.values(this.children).map(c => c.bounds(multiply(matrix,c.matrix))).filter(Boolean);
    if (!boxes.length) return null;
    return [0,1,2,3].map(i => (i<2 ? Math.min : Math.max)(...boxes.map(b => b[i])));
  }
  hitTest(target) {
    const a=this.bounds(), b=(typeof target==='string' ? this.resolve(target) : target)?.bounds();
    return !!(a && b && a[0]<=b[2] && b[0]<=a[2] && a[1]<=b[3] && b[1]<=a[3]);
  }
  removeSelf() { this.removed=true; }
  stop() { this.playing=false; }
  play() { this.playing=true; }
  gotoAndStop(n) { this.stop(); this.seek(n); }
  gotoAndPlay(n) { this.play(); this.seek(n); }
  nextFrame() { this.gotoAndStop(this._currentframe+1); }
  prevFrame() { this.gotoAndStop(this._currentframe-1); }
  seek(target) {
    const frames=this.def.frames;
    if (!frames) return;
    const n=typeof target==='string' ? this.def.labels[target.toLowerCase()] : Math.min(frames.length, Math.max(1,target));
    if (!n || n===this._currentframe) return;
    this._currentframe=n;
    const frame=frames[n-1];
    for (const [depth,child] of Object.entries(this.children)) {
      if (frame.layers[depth]?.key===child.place.key) continue;
      child.removed=true;
      if (child.place.name && this[child.place.name]===child) delete this[child.place.name];
      delete this.children[depth];
    }
    for (const [depth,place] of Object.entries(frame.layers)) {
      const child=this.children[depth];
      if (child) {
        if (child.place.m!==place.m) child.matrix=[...(place.m || identity)];
        if (child.place.alpha!==place.alpha) child.alpha=place.alpha ?? 1;
        child.place=place;
      } else {
        const added=new Clip(this.movie,this,place);
        this.children[depth]=added;
        if (place.name) this[place.name]=added;
        added.seek(1);
        if (place.load!==undefined) this.movie.queue.push(() => added.active() && added.run(place.load));
      }
    }
    this.movie.queue.push(() => {
      if (!this.active() || this._currentframe!==n) return;
      for (const id of frame.sounds || []) this.movie.sound(id);
      this.run(frame.action);
    });
  }
}
