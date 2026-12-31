import { clamp, W } from './runtime.mjs';

// Track mouse positions in fractions of the canvas so a resize mid-drag
// doesn't invalidate the last visible point. Touch inputs stay in the game.
const inside = ({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

// Clip one reported movement, not the entire stroke. The cursor can enter
// and leave between two events, or follow a curve before crossing an edge.
function clip(a, b) {
  let lo = 0,
    hi = 1;
  for (const k of ['x', 'y']) {
    const delta = b[k] - a[k];
    if (!delta) {
      if (a[k] < 0 || a[k] > 1) return null;
      continue;
    }
    const t0 = -a[k] / delta,
      t1 = (1 - a[k]) / delta;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
    if (lo > hi) return null;
  }
  const at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return [at(lo), at(hi)];
}

class MousePath {
  constructor(id, point) {
    this.id = id;
    this.previous = point;
    this.enteredFromSide = !inside(point);
    this.start = this.end = this.enteredFromSide ? null : point;
  }

  move(point) {
    const a = this.previous;
    this.previous = point;
    if (this.start && inside(point)) {
      this.end = point;
    } else if (!this.start || inside(a)) {
      const segment = clip(a, point);
      if (segment) {
        this.start ??= segment[0];
        this.end = segment[1];
      }
    }
    // Once outside, moving along the margin cannot change the angle.
    // Reentering with the button held resumes the same stroke.
    return this.end;
  }
}

// Bind once to the playfield. Return a cancellation hook for pause, loss of
// focus, end of a round, or changing scenes. A cancel must never fire a tap.
export function bindDrawing({ canvas, cup, getRun, blocked, unlock, useJuice }) {
  const page = canvas.ownerDocument;
  const surface = page.defaultView;
  let mousePath = null,
    cupPointer = null;
  function relative(e, rect = canvas.getBoundingClientRect()) {
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  }
  function pointOnCanvas(p) {
    const h = getRun().h;
    return { x: clamp(p.x * W, 6, W - 6), y: clamp(p.y * h, 16, h - 12) };
  }
  function releaseMouse() {
    const path = mousePath;
    mousePath = null;
    // Firefox can keep capture after a release outside its viewport. Without
    // releasing it explicitly the next click can be routed to the old canvas.
    if (path && canvas.hasPointerCapture?.(path.id)) canvas.releasePointerCapture(path.id);
  }
  function cancelInput(id) {
    if (id == null || mousePath?.id === id) releaseMouse();
    if (id == null || cupPointer?.id === id) cupPointer = null;
    getRun()?.cancelStroke(id);
  }
  function begin(e) {
    const run = getRun();
    if (!run?.playing || blocked() || e.button !== 0) return;
    const mouse = e.pointerType === 'mouse';
    const dual = e.pointerType === 'touch' && !!run.stroke && !cupPointer && !mousePath;
    if (e.isPrimary === false && !dual) return;
    const fromCup = e.target === cup;
    const background = e.target === page.body || e.target === page.documentElement;
    if (e.target !== canvas && !fromCup && !(mouse && background)) return;
    const pos = relative(e);
    if (background && (pos.y < 0 || pos.y > 1 || (pos.x >= 0 && pos.x <= 1))) return;
    e.preventDefault();
    if (!dual) cancelInput();
    if (mouse) mousePath = new MousePath(e.pointerId, pos);
    if (!mousePath?.enteredFromSide) {
      unlock();
      const { x, y } = pointOnCanvas(pos);
      if (fromCup && !dual) cupPointer = { id: e.pointerId, x, y };
      if (!cupPointer && !run.beginStroke(x, y, e.pointerId, dual)) {
        if (mouse) releaseMouse();
        return;
      }
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* window still receives events within the page */
    }
  }
  surface.addEventListener('pointerdown', begin);
  cup.addEventListener('click', (e) => {
    if (e.detail === 0) useJuice();
  });
  function activePointer(id) {
    const run = getRun();
    return (
      run?.playing &&
      !blocked() &&
      (mousePath?.id === id ||
        run.stroke?.id === id ||
        run.stroke?.other === id ||
        cupPointer?.id === id)
    );
  }
  function sample(e, hover = false) {
    if (!mousePath) return pointOnCanvas(relative(e));
    const rect = canvas.getBoundingClientRect();
    const pending = !mousePath.start;
    // Browsers may batch several positions into one frame. Include the
    // held samples when finding the boundary, without sending extra game ticks.
    if (e.type === 'pointermove' && e.getCoalescedEvents) {
      for (const sample of e.getCoalescedEvents()) {
        if (sample.buttons & 1) mousePath.move(relative(sample, rect));
      }
    }
    const last = hover ? mousePath.end : mousePath.move(relative(e, rect));
    if (!last) return null;
    if (pending) {
      // A press in a side margin becomes a stroke only when it crosses the game.
      const first = pointOnCanvas(mousePath.start);
      unlock();
      if (!getRun().beginStroke(first.x, first.y, mousePath.id)) {
        releaseMouse();
        return null;
      }
    }
    return pointOnCanvas(last);
  }
  function trackStroke(e) {
    if (!activePointer(e.pointerId)) return;
    const run = getRun();
    if (mousePath && !(e.buttons & 1)) {
      // A missed mouse-up may surface as a hover over a different position.
      // Its coordinates are unrelated to where the player let go.
      finishMouse(e, true);
      return;
    }
    const pos = sample(e);
    if (!pos) return;
    const { x, y } = pos;
    if (cupPointer) {
      if (Math.hypot(x - cupPointer.x, y - cupPointer.y) < 15) return;
      run.beginStroke(cupPointer.x, cupPointer.y, e.pointerId);
      cupPointer = null;
    }
    run.moveStroke(x, y, e.pointerId);
  }
  function finishPoint(id, { x, y }) {
    const run = getRun();
    if (cupPointer?.id === id) {
      const from = cupPointer;
      cupPointer = null;
      if (Math.hypot(x - from.x, y - from.y) < 15) useJuice();
      else run.place(from.x, from.y, x, y);
      return;
    }
    run.endStroke(x, y, id);
  }
  function finishMouse(e, hover = false) {
    const path = mousePath;
    if (!path || !activePointer(path.id)) return;
    const run = getRun();
    const pos = e ? sample(e, hover) : path.end && pointOnCanvas(path.end);
    releaseMouse();
    if (!pos) return;
    const from = pointOnCanvas(path.start);
    const tap = Math.abs(pos.x - from.x) < 8 && Math.abs(pos.y - from.y) < 23;
    // A button-up with no reported travel still has fixed mode's regular
    // tap behavior. A lost capture alone, an outside press or a hover over
    // the drink must not activate a control or invent a line in strict mode.
    if (tap && (path.enteredFromSide || !e || (hover && (cupPointer || run.stroke?.direct)))) {
      cancelInput(path.id);
      return;
    }
    // A fast drag can have down and up but no delivered move in between.
    if (run.stroke?.direct && run.stroke.movedAt == null && !tap)
      run.moveStroke(pos.x, pos.y, path.id);
    finishPoint(path.id, pos);
  }
  surface.addEventListener('pointermove', trackStroke);
  surface.addEventListener('pointerup', (e) => {
    if (!activePointer(e.pointerId)) return;
    if (mousePath) finishMouse(e);
    else finishPoint(e.pointerId, pointOnCanvas(relative(e)));
  });
  surface.addEventListener('mouseup', (e) => {
    if (e.button === 0 && mousePath) finishMouse(e);
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    // While held, capture may just have moved to another element.
    if (mousePath?.id === e.pointerId && !(e.buttons & 1)) finishMouse();
  });
  surface.addEventListener('pointercancel', (e) => cancelInput(e.pointerId));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return cancelInput;
}
