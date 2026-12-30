import assert from 'node:assert/strict';
import test from 'node:test';
import { Run, FixedClock, STEP, cleanSave, equip, spring, crossing } from '../public/tools/escape-the-ape/engine.mjs';
import { frames } from '../public/tools/escape-the-ape/sprites.mjs';

function steps(r, n) {
  for (let i = 0; i < n; i++) r.step(STEP);
}
const line = (r, tilt = 0) => r.place(32, r.hint - tilt, 328, r.hint + tilt);
function replay(hz, seconds = 30) {
  const events = [];
  const r = new Run({
    height: 700,
    seed: 12345,
    emit: (k, o) => events.push([k, o?.kind || '', r.score]),
  });
  const clock = new FixedClock();
  let ticks = 0;
  for (let f = 0; f <= hz * seconds; f++) {
    const alpha = clock.advance((f * 1000) / hz, (dt) => {
      if (ticks % 90 === 0) line(r);
      ticks++;
      r.step(dt);
    });
    assert.ok(alpha >= 0 && alpha <= 1);
  }
  return {
    ticks,
    bounces: r.bounces,
    score: r.score,
    x: r.x,
    y: r.y,
    items: r.taken,
    combo: r.maxChain,
    events,
  };
}

test('The same input history produces the same 120 Hz simulation at 30–144 Hz', () => {
  const baseline = replay(60);
  assert.equal(baseline.ticks, 3600);
  assert.ok(baseline.score > 200);
  assert.ok(baseline.items > 5);
  assert.ok(baseline.bounces >= 5);
  for (const hz of [30, 48, 59, 75, 90, 120, 144]) assert.deepEqual(replay(hz), baseline);
});
test('The opening spring is forgiving, reaches the 23 m reference and only launches once', () => {
  for (const h of [540, 620, 700, 780, 845]) {
    const r = new Run({ height: h });
    steps(r, 1200);
    assert.equal(r.phase, 'ready');
    assert.equal(r.y, 0);
    assert.equal(r.place(20, 50, 20, 50), true);
    steps(r, 300);
    assert.equal(r.score, 23);
    assert.equal(r.bounces, 1);
    steps(r, 440);
    assert.equal(r.phase, 'over');
    assert.equal(r.bounces, 1);
  }
});
test('Both drawing directions work and the lower endpoint determines reflected motion', () => {
  assert.deepEqual(spring(220, 0, 100, 30), spring(100, 30, 220, 0));
  assert.equal(spring(1, 1, 1, 21), null);
  assert.equal(spring(50, 50, NaN, 99), null);
  for (const sign of [1, -1]) {
    const r = new Run();
    line(r, 26 * sign);
    steps(r, 102);
    assert.equal(Math.sign(r.vx), sign);
    assert.equal(r.bounces, 1);
  }
});
test('Swept intersection catches fast descents, not ascent or a miss', () => {
  const s = spring(40, 5, 140, 5);
  assert.deepEqual(crossing(s, 80, 50, 100, -40), { x: 90, y: 5, ratio: 0.5 });
  assert.equal(crossing(s, 10, 30, 10, -30), null);
  assert.equal(crossing(s, 90, -30, 90, 30), null);
  s.hit = { time: 1 };
  assert.equal(crossing(s, 90, 30, 90, -30), null);
});
test('No huge catch-up after blur or long browser tasks', () => {
  const clock = new FixedClock();
  let ticks = 0;
  const tick = () => ticks++;
  clock.advance(0, tick);
  clock.advance(60100, tick);
  assert.equal(ticks, 14);
  clock.reset();
  clock.advance(300000, tick);
  assert.equal(ticks, 14);
});
test('Collectibles, bubble and danger have independent consequences', () => {
  const r = new Run();
  line(r);
  r.collect({ kind: 'gem' });
  assert.equal(r.gems, 1);
  r.collect({ kind: 'bubble' });
  r.vy = 720;
  r.collect({ kind: 'mine' });
  assert.equal(r.vy, 720);
  r.guard = 0;
  r.collect({ kind: 'web' });
  assert.ok(r.vy < 0);
  for (let n = 0; n < 8; n++) r.collect({ kind: 'banana' });
  assert.ok(r.boost > 0);
  assert.equal(r.charge, 0);
  assert.equal(r.stun, 0);
});
test('Length, tilt, landing and resizing remain bounded', () => {
  const r = new Run();
  assert.equal(r.place(36, 200, 37, 501), false);
  assert.equal(r.phase, 'ready');
  r.quick();
  r.resize(630);
  steps(r, 4);
  assert.equal(r.phase, 'play');
  for (let i = 0; i < 6000 && r.playing; i++) {
    if (i % 55 === 0) r.quick(i % 2 ? 1 : -1);
    r.step(STEP);
    assert.ok(r.x >= 0 && r.x <= 360);
    assert.ok(Number.isFinite(r.y));
    assert.ok(r.items.length < 50);
  }
});
test('A fall posts a single result, and saves reject invalid values and double charges', () => {
  const events = [];
  const r = new Run({ emit: (k) => events.push(k) });
  line(r);
  steps(r, 1200);
  r.finish();
  assert.equal(events.filter((k) => k === 'end').length, 1);
  assert.equal(events.filter((k) => k === 'results').length, 1);
  const save = cleanSave({ gems: 6, best: -5, selected: 'mint', owned: ['fake'], combo: NaN });
  assert.equal(save.best, 0);
  assert.equal(save.selected, 'river');
  assert.equal(equip(save, 'grape'), false);
  assert.equal(save.gems, 6);
  assert.ok(equip(save, 'citrus'));
  assert.equal(save.gems, 1);
  assert.ok(equip(save, 'river'));
  assert.ok(equip(save, 'citrus'));
  assert.equal(save.gems, 1);
  assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(save))), save);
});
test('All sprite rectangles fit the packed WebP atlas', () => {
  for (const [id, [x, y, w, h]] of Object.entries(frames)) {
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1024 && y + h <= 676, id);
  }
});

test('Balloon pickup and release scroll on every frame without a catch-up jump', () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    const r = new Run();
    const clock = new FixedClock();
    r.phase = 'play';
    r.y = 230;
    r.camera = 200;
    r.vy = 600;
    r.items = [];
    r.fill = () => {};
    r.sync();
    r.collect({ kind: 'balloon' });
    let last = r.camera;
    let previousSpeed;
    for (let i = 0; i <= 2 * hz; i++) {
      const alpha = clock.advance((i * 1000) / hz, (dt) => r.step(dt));
      const camera = r.pc + (r.camera - r.pc) * alpha;
      const speed = (camera - last) * hz;
      if (i > 1) {
        assert.ok(speed > 0, 'camera froze at ' + hz + ' Hz, frame ' + i);
        assert.ok(speed <= 1021, 'camera jumped at ' + hz + ' Hz, frame ' + i);
        if (previousSpeed !== undefined) {
          assert.ok(Math.abs(speed - previousSpeed) < 145, 'visible speed discontinuity');
        }
        previousSpeed = speed;
      }
      last = camera;
    }
    assert.equal(r.boost, 0);
    assert.equal(r.score, Math.floor(r.peak / 20));
  }
});

test('The camera lead does not accumulate across chained boosts or change flight time', () => {
  const r = new Run();
  r.phase = 'play';
  r.y = 230;
  r.camera = 200;
  r.items = [];
  r.fill = () => {};
  r.collect({ kind: 'balloon' });
  steps(r, 120);
  assert.ok(Math.abs(r.y - 1250) < 0.001);
  assert.ok(Math.abs(r.boost - 0.35) < 0.0001);
  r.collect({ kind: 'balloon' });
  assert.equal(r.boost, 1.35);
  steps(r, 120);
  assert.ok(Math.abs(r.y - 2270) < 0.001);
  assert.ok(Math.abs(r.y - r.camera - 84) < 0.05);
  steps(r, 42);
  // 162 full flight ticks, then the original release velocity on the next tick.
  assert.equal(r.y, 2627);
  assert.ok(r.boost < 1e-10);
  steps(r, 1);
  assert.equal(r.boost, 0);
  assert.ok(Math.abs(r.y - (2627 + 580 * STEP)) < 1e-9);
  assert.equal(r.vy, 580);
  assert.equal(r.score, 131);
});
