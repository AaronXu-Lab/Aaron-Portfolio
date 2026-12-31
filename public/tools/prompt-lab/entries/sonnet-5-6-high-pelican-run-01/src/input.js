import { clamp } from './util.js';

/** 触控（摇杆、按住按钮、拖动环视、双指缩放）与键盘。 */
export function createInput({ canvas, stick, knob, pedal, jump, actions, unlock }) {
  // 部分手机只在手指抬起时才算用户手势，补一次以免声音一直被拦着
  for (const type of ['pointerup', 'touchend']) addEventListener(type, unlock, { passive: true });
  const keys = new Set();
  const state = { stickX: 0, stickY: 0, pedalBtn: false, jumpBtn: false };
  const look = { dx: 0, dy: 0, zoom: 1, dragging: false };

  // ---- 摇杆 ----
  let stickId = null;
  const moveStick = (e) => {
    const r = stick.getBoundingClientRect();
    const max = r.width * 0.34;
    let x = e.clientX - (r.left + r.width / 2);
    let y = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(x, y);
    if (l > max) {
      x *= max / l;
      y *= max / l;
    }
    knob.style.transform = `translate(${x}px, ${y}px)`;
    const dead = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    state.stickX = dead(x / max);
    state.stickY = dead(y / max);
  };
  const endStick = () => {
    stickId = null;
    state.stickX = state.stickY = 0;
    knob.style.transform = '';
    stick.classList.remove('on');
  };
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlock();
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    stick.classList.add('on');
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === stickId && moveStick(e));
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, (e) => e.pointerId === stickId && endStick());
  }

  // ---- 按住按钮 ----
  const hold = (el, key, onDown) => {
    const ids = new Set();
    const set = (v) => {
      state[key] = v;
      el.classList.toggle('on', v);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      ids.add(e.pointerId);
      el.setPointerCapture(e.pointerId);
      set(true);
      onDown?.();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, (e) => {
        ids.delete(e.pointerId);
        if (!ids.size) set(false);
      });
    }
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold(pedal, 'pedalBtn');
  hold(jump, 'jumpBtn', actions.jump);

  // ---- 画面：拖动环视、双指缩放 ----
  const pts = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    unlock();
    window.focus();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    look.dragging = true;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pts.size === 1) {
      look.dx += dx;
      look.dy += dy;
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) look.zoom = clamp(look.zoom * (pinch / d), 0.45, 2.2);
      pinch = d;
    }
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    pinch = 0;
    look.dragging = pts.size > 0;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, end);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    look.zoom = clamp(look.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 2.2);
  }, { passive: false });

  // ---- 键盘 ----
  const once = {
    Space: actions.jump, KeyK: actions.jump, KeyB: actions.bell, KeyE: actions.bell, KeyC: actions.camera,
    KeyT: actions.time, KeyP: actions.pause, KeyM: actions.mute, KeyH: actions.help, Slash: actions.help,
    KeyR: actions.resetView, Escape: actions.close,
  };
  const held = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Space', 'KeyK'];
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const focused = document.activeElement;
    // 让 Tab + Enter 照常操作按钮
    if (e.code === 'Enter' && focused === pedal) {
      state.pedalBtn = true;
      return;
    }
    if (e.code === 'Enter' && focused === jump && !e.repeat) {
      actions.jump();
      return;
    }
    if (!once[e.code] && !held.includes(e.code)) return;
    e.preventDefault();
    unlock();
    keys.add(e.code);
    if (!e.repeat) once[e.code]?.();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Enter') state.pedalBtn = false;
    if (e.code === 'Space') e.preventDefault();
  });
  const clear = () => {
    keys.clear();
    state.pedalBtn = state.jumpBtn = false;
    pedal.classList.remove('on');
    jump.classList.remove('on');
    endStick();
    pts.clear();
    look.dragging = false;
  };
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => document.hidden && clear());

  const has = (...c) => c.some((k) => keys.has(k));
  return {
    look,
    get steer() {
      return clamp(state.stickX + (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0), -1, 1);
    },
    get pedal() {
      return state.pedalBtn || has('KeyW', 'ArrowUp') || state.stickY < -0.55;
    },
    get brake() {
      return has('KeyS', 'ArrowDown') || state.stickY > 0.55;
    },
    get jumpHeld() {
      return state.jumpBtn || has('Space', 'KeyK');
    },
    clear,
  };
}
