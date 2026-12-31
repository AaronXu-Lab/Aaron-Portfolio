import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Run,
  FixedClock,
  STEP,
  METER,
  START_Y,
  GRAVITY,
  BALLOON_TIME,
  BALLOON_SPEED,
  CAPACITY,
  CUP_SIZE,
  cleanSave,
  equip,
  spring,
  crossing,
} from '../public/tools/escape-the-ape/engine.mjs';
import { frames, ATLAS_HEIGHT } from '../public/tools/escape-the-ape/sprites.mjs';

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
    assert.equal(r.y, START_Y);
    assert.equal(r.place(20, 50, 20, 50), true);
    steps(r, 300);
    assert.equal(r.score, 23);
    assert.equal(r.bounces, 1);
    steps(r, 440);
    assert.equal(r.phase, 'play');
    assert.ok(r.groundBounces >= 2, 'the Android practice floor must catch a miss');
    assert.equal(r.bounces, 1);
    assert.equal(r.score, 23);
    line(r);
    steps(r, 360);
    assert.ok(r.bounces >= 2, 'a new line must still work after a missed opening');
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
    assert.equal(r.vx, 0);
    assert.equal(r.x, 180);
    assert.equal(r.bounces, 1);
    line(r, 26 * sign);
    for (let i = 0; i < 400 && r.bounces === 1; i++) r.step(STEP);
    assert.equal(r.bounces, 2);
    assert.equal(Math.sign(r.vx), sign);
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
  assert.equal(r.vy, 0);
  assert.ok(r.web > 0);
  assert.equal(r.shakeWeb(), true);
  assert.ok(r.web > 0);
  assert.equal(r.shakeWeb(), true);
  assert.equal(r.web, 0);
  for (let n = 0; n < 8; n++) r.collect({ kind: 'banana' });
  assert.equal(r.charge, 8);
  assert.equal(r.boost, 0);
  assert.equal(r.drink(), true);
  assert.equal(r.jump, 'juice');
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
  steps(r, 130);
  line(r);
  steps(r, 1400);
  assert.equal(r.phase, 'over');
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
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1024 && y + h <= ATLAS_HEIGHT, id);
  }
});

const quiet = (height = 808) => {
  const r = new Run({ seed: 12, height });
  r.items = [];
  r.fill = () => {};
  return r;
};
function fly() {
  const r = quiet();
  r.phase = 'play';
  r.bounces = 2;
  r.x = 180;
  r.y = 1800;
  r.camera = 1558;
  r.vy = 900;
  r.peak = r.y;
  r.sync();
  r.collect({ kind: 'balloon' });
  return r;
}
test('An early second stroke suffices at 6,000 combinations of height, timing and screen row', () => {
  let cases = 0;
  for (const h of [576, 720, 808, 920])
    for (const row of [0.61, 0.67, 0.69, 0.76, 0.85]) {
      for (let n = 3; n < 1200; n += 4) {
        const r = new Run({ height: h, seed: n });
        assert.ok(r.place(108, r.hint, 252, r.hint));
        steps(r, n);
        const x = n % 8 === 3 ? [291, 69] : [69, 291];
        assert.ok(r.place(x[0], h * row, x[1], h * row));
        for (let i = 0; i < 4 * 120 && r.bounces < 2; i++) r.step(STEP);
        assert.equal(r.bounces, 2, JSON.stringify({ h, row, n }));
        assert.equal(r.phase, 'play');
        cases++;
      }
    }
  assert.equal(cases, 6000);
});
test('A queued second line survives contact, bend and takeoff without repeated input', () => {
  for (const delay of [1, 10, 26, 31, 45, 57, 65, 86, 108, 120, 189, 245, 277]) {
    const events = [];
    const r = new Run({ height: 808, seed: 123, emit: (t) => events.push(t) });
    assert.ok(r.place(109, 550, 253, 550));
    steps(r, delay);
    assert.ok(r.beginStroke(292, 537, 22));
    r.moveStroke(78, 537, 22);
    assert.ok(r.endStroke(68, 537, 22));
    for (let j = delay; j < 552; j++) {
      r.step(STEP);
      if (r.bounces === 1 && r.line && r.vy > 0)
        assert.ok(Math.abs(r.toScreen(r.line.mid) - 537) < 0.0001);
    }
    assert.equal(r.bounces, 2);
    assert.equal(events.filter((t) => t === 'line').length, 2);
    assert.equal(events.filter((t) => t === 'land').length, 2);
    assert.ok(r.score >= 41 && r.score <= 44);
  }
});
test('Second stroke keeps following the finger through descent and activates only at release', () => {
  for (const direction of [-1, 1]) {
    const r = quiet();
    let lines = 0,
      hits = 0;
    r.emit = (event) => {
      if (event === 'line') lines++;
      if (event === 'land') hits++;
    };
    r.quick();
    steps(r, 270);
    assert.equal(r.bounces, 1);
    const x1 = 180 - direction * 118,
      x2 = 180 + direction * 118;
    const row = 551;
    assert.ok(r.beginStroke(x1, row, 21));
    const camera = r.camera;
    for (let i = 1; i <= 14; i++) {
      const x = x1 + ((x2 - x1) * i) / 14;
      r.moveStroke(x, row, 21);
      steps(r, 6);
      assert.deepEqual([r.stroke.ax, r.stroke.ay, r.stroke.x, r.stroke.y], [x1, row, x, row]);
      assert.equal(r.bounces, 1);
      assert.equal(r.bend, 0);
      assert.equal(r.spent, null);
      assert.equal(hits, 1);
    }
    assert.ok(
      r.camera < camera - 200,
      'the camera must actually have moved through the held gesture',
    );
    assert.equal(lines, 1);
    assert.ok(r.endStroke(x2, row, 21));
    assert.equal(lines, 2);
    assert.equal(r.stroke, null);
    const s = r.line || r.spent;
    assert.deepEqual([s.x1, s.x2], [62, 298]);
    assert.ok(Math.abs(r.toScreen(s.y1) - row) < 0.001);
    assert.ok(Math.abs(r.toScreen(s.y2) - row) < 0.001);
    assert.equal(r.endStroke(x2, row, 21), false);
    steps(r, 90);
    assert.equal(r.bounces, 2);
    assert.equal(hits, 2);
    assert.equal(r.chain, 2);
    assert.ok(r.score > 23);
    steps(r, 900);
    assert.equal(r.bounces, 2);
    assert.equal(r.phase, 'over');
  }
});
test('A cancelled falling stroke never bounces, and the following swipe starts normally', () => {
  const r = quiet();
  r.quick();
  steps(r, 254);
  r.beginStroke(90, 540, 10);
  r.moveStroke(290, 540, 10);
  steps(r, 68);
  r.cancelStroke(10);
  assert.equal(r.bounces, 1);
  assert.equal(r.bend, 0);
  assert.equal(r.line, null);
  assert.ok(r.beginStroke(286, 555, 11));
  r.moveStroke(68, 555, 11);
  r.endStroke(68, 555, 11);
  steps(r, 90);
  assert.equal(r.bounces, 2);
  assert.equal(r.line, null);
});
test('A short deliberate drag retains its endpoints; a stationary tap still receives its shortcut', () => {
  const r = quiet();
  r.quick();
  steps(r, 100);
  r.beginStroke(170, 545, 1);
  r.moveStroke(190, 545, 1);
  r.endStroke(190, 545, 1);
  assert.deepEqual([r.line.x1, r.line.x2], [170, 190]);
  r.beginStroke(180, 555, 2);
  r.endStroke(180, 555, 2);
  assert.deepEqual([r.line.x1, r.line.x2], [112, 248]);
});
test('A late release bends only at contact and never translates the entire line', () => {
  const r = quiet();
  r.quick();
  steps(r, 319);
  assert.ok(r.vy < 0 && r.bounces === 1);
  const sy = r.toScreen(r.y) - 15;
  r.beginStroke(72, sy, 1);
  r.moveStroke(280, sy, 1);
  const y = r.y;
  r.endStroke(280, sy, 1);
  assert.equal(r.y, y);
  assert.ok(r.bend > 0);
  assert.deepEqual([r.spent.x1, r.spent.x2], [72, 280]);
  assert.ok(Math.abs(r.toScreen(r.spent.y1) - sy) < 0.001);
  assert.ok(Math.abs(r.toScreen(r.spent.y2) - sy) < 0.001);
  steps(r, 60);
  assert.equal(r.bounces, 2);
});
test('Draft cancellation, a second pointer and resizing do not corrupt the last valid line', () => {
  const r = quiet(780);
  r.quick();
  steps(r, 92);
  assert.ok(r.place(88, 500, 269, 520));
  const s = r.line;
  r.beginStroke(48, 515, 4);
  assert.equal(r.beginStroke(67, 533, 5), false);
  assert.equal(r.endStroke(299, 600, 5), false);
  r.moveStroke(290, 520, 4);
  r.resize(654);
  assert.equal(r.stroke.id, 4);
  r.cancelStroke(5);
  assert.equal(r.stroke.id, 4);
  r.cancelStroke(4);
  assert.equal(r.stroke, null);
  assert.equal(r.line, s);
  assert.ok(Math.abs(r.toScreen(s.mid) / 654 - 510 / 780) < 0.001);
  assert.equal(r.place(30, 50, 31, 400), false);
  assert.equal(r.line, s);
  r.beginStroke(42, 431, 6);
  assert.ok(r.endStroke(271, 442, 6));
  steps(r, 240);
  assert.equal(r.bounces, 2);
});
test('Only nearby feet get input tolerance. A distant or deliberately missed line cannot teleport the player', () => {
  const r = quiet();
  r.phase = 'play';
  r.bounces = 2;
  r.y = r.peak = 3000;
  r.camera = 2758;
  r.vy = -460;
  r.sync();
  const foot = r.toScreen(r.y);
  r.beginStroke(30, foot + 10, 1);
  steps(r, 8);
  const y = r.y;
  r.moveStroke(330, foot + 10, 1);
  r.endStroke(330, foot + 10, 1);
  assert.ok(Math.abs(r.y - y) < 0.001);
  steps(r, 40);
  assert.equal(r.bounces, 3);
  const miss = quiet();
  miss.quick();
  steps(miss, 115);
  assert.ok(miss.place(14, 529, 98, 529));
  steps(miss, 530);
  assert.equal(miss.bounces, 1);
  assert.ok(miss.groundBounces > 0);
});
test('Three consecutive center hits trigger a combo without spending the banana gauge', () => {
  const r = quiet();
  for (let i = 0; i < 3; i++) {
    assert.ok(r.place(68, 538, 292, 538));
    for (let j = 0; j < 600 && r.bounces < i + 1; j++) r.step(STEP);
    assert.equal(r.bounces, i + 1);
  }
  assert.equal(r.chain, 3);
  assert.equal(r.comboCount, 1);
  assert.equal(r.jump, 'combo');
  assert.equal(r.boost, 0);
  steps(r, 400);
  assert.ok(r.score >= 134 && r.score <= 150, r.score);
});
test('Balloon pickup and release advance smoothly at 30-144 Hz and keep a waiting line', () => {
  for (const hz of [30, 48, 60, 90, 120, 144]) {
    const r = fly(),
      clock = new FixedClock();
    assert.ok(r.place(65, 528, 295, 528));
    let previous = r.camera,
      speed;
    for (let f = 0; f <= Math.floor((BALLOON_TIME + 0.23) * hz); f++) {
      const a = clock.advance((1000 * f) / hz, (dt) => r.step(dt));
      const pos = r.pc + (r.camera - r.pc) * a;
      const velocity = (pos - previous) * hz;
      if (f > 1) {
        assert.ok(velocity > 0.5, 'frozen camera ' + hz + ' ' + f);
        assert.ok(velocity < 560, 'camera jumped ' + velocity);
        if (speed !== undefined)
          assert.ok(Math.abs(velocity - speed) < 100, JSON.stringify({ hz, f, velocity, speed }));
        speed = velocity;
      }
      previous = pos;
      assert.ok(Math.abs(r.toScreen(r.line.mid) - 528) < 0.00001);
    }
    assert.equal(r.boost, 0);
    assert.equal(r.score, Math.floor(r.peak / METER));
    steps(r, 162);
    assert.equal(r.bounces, 3);
  }
});
test('Balloon uses the Android 210 × 32 ms timer and 23-unit travel, including the fractional last step', () => {
  const r = fly();
  const y = r.y;
  assert.ok(Math.abs(BALLOON_TIME - 6.72) < 1e-8);
  assert.ok(Math.abs(BALLOON_SPEED - 404.296875) < 1e-8);
  steps(r, 242);
  assert.ok(Math.abs(r.y - (y + BALLOON_SPEED * 242 * STEP)) < 1e-5);
  r.collect({ kind: 'balloon' });
  assert.ok(Math.abs(r.boost - BALLOON_TIME) < 1e-8);
  const base = r.y;
  steps(r, 806);
  assert.ok(r.boost > 0 && r.boost < STEP);
  assert.ok(Math.abs(r.y - r.camera - (242 + 54)) < 0.005);
  steps(r, 1);
  assert.equal(r.boost, 0);
  const t = 807 * STEP - BALLOON_TIME;
  assert.ok(Math.abs(r.y - (base + 807 * STEP * BALLOON_SPEED - 0.5 * GRAVITY * t * t)) < 1e-5);
  assert.ok(Math.abs(r.vy - (BALLOON_SPEED - GRAVITY * t)) < 1e-4);
});
test('A drink is deliberate, never double-spent, preserves the reserved line, and does not count as a landing', () => {
  const r = quiet();
  r.quick();
  steps(r, 140);
  r.quick();
  const next = r.line;
  for (let i = 0; i < CUP_SIZE - 1; i++) r.collect({ kind: 'banana' });
  assert.ok(!r.cupReady);
  assert.equal(r.drink(), false);
  const bunch = { kind: 'bunch' };
  r.collect(bunch);
  r.collect(bunch);
  assert.equal(r.bananas, 6);
  for (let i = 0; i < 10; i++) r.collect({ kind: 'bunch' });
  assert.equal(r.charge, CAPACITY);
  assert.ok(r.cupReady);
  assert.equal(r.drink(), true);
  assert.equal(r.drink(), false);
  assert.equal(r.charge, 0);
  assert.equal(r.bounces, 1);
  assert.equal(r.line, next);
  assert.equal(r.jump, 'juice');
  steps(r, 250);
  assert.ok(r.score > 55);
});
test('Web escape requires two strokes or releases on timeout. A shield and branches keep separate effects', () => {
  const r = quiet();
  r.quick();
  steps(r, 165);
  r.collect({ kind: 'web' });
  const y = r.y;
  steps(r, 96);
  assert.equal(r.y, y);
  for (let i = 0; i < 2; i++) {
    r.beginStroke(230, 480, i);
    r.moveStroke(92, 481, i);
    r.endStroke(92, 481, i);
  }
  assert.equal(r.web, 0);
  assert.ok(r.vy > 0);
  assert.equal(r.line, null);
  r.guard = 0;
  r.collect({ kind: 'web' });
  steps(r, 250);
  assert.equal(r.web, 0);
  assert.ok(r.vy < 0);
  r.guard = 0;
  r.collect({ kind: 'branch' });
  assert.ok(r.shock > 0);
  assert.ok(r.vy > 0);
  r.collect({ kind: 'bubble' });
  const v = r.vy;
  r.collect({ kind: 'mine' });
  assert.equal(r.vy, v);
});
test('100 seconds of practice and 30 long sessions keep the item pool bounded', () => {
  const r = new Run({ seed: 187 });
  r.quick();
  steps(r, 120 * 100);
  assert.equal(r.phase, 'play');
  assert.equal(r.score, 23);
  assert.equal(r.bounces, 1);
  assert.ok(r.groundBounces > 55);
  assert.ok(r.items.length < 40);
  for (let n = 0; n < 30; n++) {
    const z = new Run({ seed: n, height: [576, 666, 720, 780, 808, 921][n % 6] });
    for (let i = 0; i < 120 * 90 && z.playing; i++) {
      if (i % 175 === 0) z.place(60, z.h * 0.66, 300, z.h * 0.66);
      if (i % 371 === 0 && z.cupReady) z.drink();
      z.step(STEP);
      assert.ok(Number.isFinite(z.x + z.y + z.camera + z.score + z.chaser));
      assert.ok(z.items.length < 60);
    }
    assert.ok(z.bounces >= 3);
    assert.ok(z.score >= 90);
  }
});

test('Replay four Android recordings: tutorial locks the first stroke, then tilt controls direction and height', () => {
  for (const [coords, metres, vx] of [
    [[837, 1650, 243, 1650], 42, 0],
    [[820, 1628, 234, 1684], 38, -265],
    [[230, 1570, 862, 1730], 34, 575],
    [[820, 1510, 260, 1780], 30, -860],
  ]) {
    let speed;
    const r = new Run({
      height: 808,
      seed: 31,
      emit(evt) {
        if (evt === 'bounce' && r.bounces === 2) speed = r.vx;
      },
    });
    r.place(114, 533, 250, 577);
    assert.equal(r.line.y1, r.line.y2);
    steps(r, 202);
    assert.equal(r.x, 180);
    assert.equal(r.vx, 0);
    r.place(...coords.map((x) => x / 3));
    steps(r, 805);
    assert.ok(Math.abs(speed - vx) < 16, String(speed));
    assert.equal(r.score, metres);
    assert.equal(r.bounces, 2);
  }
});

test('Every deployed offline cache entry matches the shipped game bytes', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const { createHash } = await import('node:crypto');
  const directory = new URL('../public/tools/escape-the-ape/', import.meta.url);
  const script = await readFile(new URL('sw.js', directory), 'utf8');
  const files = JSON.parse(script.match(/const files = (\{[\s\S]*?\});/)[1]);
  const wanted = (await readdir(directory, { recursive: true, withFileTypes: true })).filter(
    (d) =>
      d.isFile() && !d.name.startsWith('.') && d.name !== 'sw.js' && !d.name.startsWith('card-'),
  );
  const { fileURLToPath } = await import('node:url');
  const path = await import('node:path');
  const expected = wanted
    .map((d) =>
      path
        .relative(fileURLToPath(directory), path.join(d.parentPath, d.name))
        .split(path.sep)
        .join('/'),
    )
    .sort();
  assert.deepEqual(Object.keys(files).sort(), expected);
  for (const [name, integrity] of Object.entries(files)) {
    const bytes = await readFile(new URL(name, directory));
    assert.equal(integrity, 'sha256-' + createHash('sha256').update(bytes).digest('base64'), name);
  }
});

test('Desktop mouse-up leaves both endpoints at their drawn coordinates through the downswing', () => {
  for (const h of [540, 576, 620, 780, 808])
    for (const [ax, ay, bx, by] of [
      [76, 0.83, 284, 0.83],
      [281, 0.82, 71, 0.72],
      [116, 0.53, 230, 0.88],
      [66, 0.69, 294, 0.69],
    ]) {
      const r = quiet(h);
      r.quick();
      steps(r, 188);
      r.beginStroke(ax, ay * h, 21);
      r.moveStroke(bx, by * h, 21);
      assert.ok(r.endStroke(bx, by * h, 21));
      const line = r.line;
      const sy = ax < bx ? [ay * h, by * h] : [by * h, ay * h];
      const check = () => {
        assert.ok(Math.abs(r.toScreen(line.y1) - sy[0]) < 1e-6, 'left anchor moved');
        assert.ok(Math.abs(r.toScreen(line.y2) - sy[1]) < 1e-6, 'right anchor moved');
      };
      for (let i = 0; i < 300 && r.line; i++) {
        check();
        r.step(STEP);
      }
      assert.equal(r.spent, line, 'the actual released line must be hit');
      check();
      assert.ok(Math.abs(r.toScreen(r.y) - h * (ay + ((by - ay) * (r.x - ax)) / (bx - ax))) < 1e-6);
      steps(r, 60);
      assert.equal(r.bounces, 2);
    }
});
test('An off-centre line remains visible through a practice-floor miss until replaced', () => {
  const r = quiet(576);
  r.quick();
  steps(r, 236);
  r.place(15, 385, 126, 444);
  const missed = r.line;
  const start = r.camera;
  for (let i = 0; i < 590; i++) {
    r.step(STEP);
    assert.equal(r.line, missed);
    assert.ok(Math.abs(r.toScreen(missed.y1) - 385) < 1e-6);
    assert.ok(Math.abs(r.toScreen(missed.y2) - 444) < 1e-6);
  }
  assert.equal(r.bounces, 1);
  assert.ok(r.groundBounces > 1 && start - r.camera > 300);
  r.place(95, 405, 265, 405);
  assert.notEqual(r.line, missed);
  steps(r, 270);
  assert.equal(r.bounces, 2);
});
test('A steep released line retains its angle and a resize scales the two rows independently', () => {
  const r = quiet(576);
  r.quick();
  steps(r, 107);
  r.place(232, 485, 130, 307);
  const s = r.line;
  for (const next of [808, 640, 900, 576]) {
    r.resize(next);
    steps(r, 5);
    assert.ok(Math.abs(r.toScreen(s.y1) - (307 * next) / 576) < 0.001);
    assert.ok(Math.abs(r.toScreen(s.y2) - (485 * next) / 576) < 0.001);
    assert.deepEqual([s.x1, s.x2], [130, 232]);
  }
});
