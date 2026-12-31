import { sprites, cues, sequence } from './story-frames.mjs';

// The opening has its own timeline. Android advances its 622 ticks in about
// 16.8 seconds. Its clock must never advance the game or depend on screen Hz.
export const STORY_TICKS = 622;
export const STORY_TICK_MS = 27;
export function drawStory(ctx, atlas, layers) {
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, 640, 1340);
  for (const [sprite, x, y, w, h, alpha = 255, scale = 100, px = 0, py = 0, angle = 0] of layers) {
    ctx.save();
    if (alpha !== 255) ctx.globalAlpha = alpha / 255;
    if (angle || scale !== 100) {
      ctx.translate(px, py);
      if (angle) ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(scale / 100, scale / 100);
      ctx.translate(-px, -py);
    }
    if (sprite < 0) ctx.fillRect(x, y, w, h);
    else ctx.drawImage(atlas, ...sprites[sprite], w / 2, h / 2, x, y, w, h);
    ctx.restore();
  }
}
export function playStory(canvas, atlas, sound, done) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let request,
    last = null,
    time = 0,
    picture = -1,
    soundIndex = 0,
    stopped = false;
  function frame(now) {
    if (stopped || !canvas.isConnected) return;
    if (last !== null) time += Math.max(0, now - last);
    last = now;
    const tick = Math.floor(time / STORY_TICK_MS);
    if (tick >= STORY_TICKS) {
      stop();
      done();
      return;
    }
    const before = picture;
    while (picture + 1 < sequence.length && sequence[picture + 1][0] <= tick) picture++;
    if (before !== picture) drawStory(ctx, atlas, sequence[picture][1]);
    while (soundIndex < cues.length && cues[soundIndex][0] <= tick) {
      const [at, id] = cues[soundIndex++];
      if (tick - at < 8) sound.cue(id);
    }
    request = requestAnimationFrame(frame);
  }
  function visibility() {
    last = null;
    cancelAnimationFrame(request);
    if (!document.hidden && !stopped) request = requestAnimationFrame(frame);
  }
  function stop() {
    stopped = true;
    cancelAnimationFrame(request);
    document.removeEventListener('visibilitychange', visibility);
    for (const [, id] of cues) sound.halt(id);
  }
  document.addEventListener('visibilitychange', visibility);
  visibility();
  return stop;
}
