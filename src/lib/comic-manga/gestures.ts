import { useLayoutEffect, useRef, type RefObject } from 'react';

type Actions = {
  turn: (physical: number, swipe: boolean) => void;
  toggle: () => void;
  hide: () => void;
  preview: (side: number) => boolean;
};
const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

// Keep the focal point in the same place while resizing. The viewport itself pans
// using native scrolling, including momentum in a long vertical strip.
export function useGestures(ref: RefObject<HTMLDivElement | null>, vertical: boolean, actions: Actions) {
  const latest = useRef(actions);
  latest.current = actions;
  const reset = useRef(() => {});

  useLayoutEffect(() => {
    const view = ref.current!;
    const content = view.firstElementChild as HTMLElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let settle: Animation | undefined;
    let pendingSide = 0;
    function resetSlide() {
      settle?.cancel();
      settle = undefined;
      pendingSide = 0;
      content.style.transform = '';
      latest.current.preview(0);
    }
    let scale = 1,
      startScale = 1,
      span = 0,
      x = 0,
      y = 0,
      started = 0;
    let anchorX = 0,
      anchorY = 0,
      moved = false,
      pinching = false;
    let timer = 0,
      lastX = 0,
      lastY = 0,
      touched = 0;
    function cancelTap() {
      clearTimeout(timer);
      timer = 0;
    }
    function anchor(cx: number, cy: number) {
      anchorX = (view.scrollLeft + cx) / scale;
      anchorY = (view.scrollTop + cy) / scale;
    }
    function zoom(next: number, cx: number, cy: number) {
      scale = Math.max(1, Math.min(4, next));
      content.style.width = scale * 100 + '%';
      if (!vertical) content.style.height = scale * 100 + '%';
      view.classList.toggle('zoomed', scale > 1);
      view.scrollLeft = anchorX * scale - cx;
      view.scrollTop = anchorY * scale - cy;
    }
    reset.current = () => {
      cancelTap();
      if (pendingSide || settle) resetSlide();
      if (scale > 1) {
        anchor(0, 0);
        zoom(1, 0, 0);
      }
    };
    function tap(cx: number, cy: number) {
      if (timer && Math.hypot(lastX - cx, lastY - cy) < 48) {
        cancelTap();
        anchor(cx, cy);
        zoom(scale > 1 ? 1 : 2.4, cx, cy);
        return;
      }
      cancelTap();
      lastX = cx;
      lastY = cy;
      timer = window.setTimeout(() => {
        timer = 0;
        const side = cx / view.clientWidth;
        if (scale > 1 || (side > 0.2 && side < 0.8)) latest.current.toggle();
        else latest.current.turn(side <= 0.2 ? -1 : 1, false);
      }, 240);
    }
    function start(e: TouchEvent) {
      if (pendingSide || settle) resetSlide();
      if ((e.target as Element).closest('button')) {
        pinching = true;
        return;
      }
      const [a, b] = Array.from(e.touches);
      if (b) {
        cancelTap();
        pinching = moved = true;
        span = Math.max(1, distance(a, b));
        startScale = scale;
        anchor((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      } else {
        moved = pinching = false;
        x = a.clientX;
        y = a.clientY;
        started = performance.now();
      }
    }
    function move(e: TouchEvent) {
      const [a, b] = Array.from(e.touches);
      if (pinching && b) {
        if (e.cancelable) e.preventDefault();
        zoom((startScale * distance(a, b)) / span, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        return;
      }
      const dx = a.clientX - x;
      if (Math.hypot(dx, a.clientY - y) > 9) {
        if (!moved && scale === 1 && !pinching) latest.current.hide();
        moved = true;
        cancelTap();
      }
      if (!vertical && !pinching && scale === 1 && moved && !reduced.matches) {
        const side = dx < 0 ? 1 : -1;
        if (side !== pendingSide) pendingSide = latest.current.preview(side) ? side : 0;
        const distance = pendingSide ? dx : dx * 0.15;
        content.style.transform = 'translateX(' + distance + 'px)';
      }
    }
    function end(e: TouchEvent) {
      touched = performance.now();
      if (e.touches.length || pinching || e.type === 'touchcancel') {
        if (pendingSide || content.style.transform) resetSlide();
        return;
      }
      const a = e.changedTouches[0],
        dx = a.clientX - x,
        dy = a.clientY - y;
      if (!moved && Math.hypot(dx, dy) < 10 && touched - started < 550) {
        tap(x, y);
        return;
      }
      if (vertical || scale !== 1) return;
      const side = dx < 0 ? 1 : -1;
      const turn = Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.25);
      const finish = () => {
        resetSlide();
        if (turn) latest.current.turn(side, true);
      };
      if (!pendingSide || reduced.matches) {
        finish();
        return;
      }
      // Only the in-flight neighbour is decoded. Keep it mounted across the hand-off.
      const to = turn && side === pendingSide ? -side * view.clientWidth : 0;
      settle = content.animate(
        [{ transform: content.style.transform }, { transform: 'translateX(' + to + 'px)' }],
        { duration: 160, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' },
      );
      settle.onfinish = finish;
    }
    function click(e: MouseEvent) {
      if ((e.target as Element).closest('button')) return;
      if (performance.now() - touched > 600 || !touched) tap(e.clientX, e.clientY);
    }
    view.addEventListener('touchstart', start, { passive: true });
    view.addEventListener('touchmove', move, { passive: false });
    view.addEventListener('touchend', end);
    view.addEventListener('touchcancel', end);
    view.addEventListener('click', click);
    return () => {
      settle?.cancel();
      cancelTap();
      view.removeEventListener('touchstart', start);
      view.removeEventListener('touchmove', move);
      view.removeEventListener('touchend', end);
      view.removeEventListener('touchcancel', end);
      view.removeEventListener('click', click);
    };
  }, [vertical, ref]);
  return reset;
}
