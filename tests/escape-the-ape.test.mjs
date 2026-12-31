// Replay fixtures contain only input coordinates, game clocks and digests.
// The recording was made on an isolated Android 16 device. The long input
// stream was verified independently with the supplied APK's play routines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Run, FixedClock, STEP, lines, equip, cleanSave, upgrade, barAt } from '../public/tools/escape-the-ape/engine.mjs';
import { Machine, DT, SCALE } from '../public/tools/escape-the-ape/runtime.mjs';
import { rects, gfx } from '../public/tools/escape-the-ape/parts.mjs';
import { vector, definitions } from '../public/tools/escape-the-ape/ui.mjs';
import { Painter } from '../public/tools/escape-the-ape/renderer.mjs';
import { costs, milestones } from '../public/tools/escape-the-ape/progress.mjs';
import { bindDrawing } from '../public/tools/escape-the-ape/drawing.mjs';
import { Tilt, tiltSample } from '../public/tools/escape-the-ape/tilt.mjs';

import { buy, offer, landing, shopCount, unseen } from '../public/tools/escape-the-ape/menu-model.mjs';
import { menuArt, menuSize } from '../public/tools/escape-the-ape/menu-art.mjs';
import { gameLanguage, cycleLanguage, productText, medalText } from '../public/tools/escape-the-ape/language.mjs';
import { sprites, sequence, cues, storyScale } from '../public/tools/escape-the-ape/story-frames.mjs';
import { STORY_TICKS, drawStory } from '../public/tools/escape-the-ape/story.mjs';

const root = new URL('../public/tools/escape-the-ape/', import.meta.url);
const bytes = (f) => readFileSync(new URL(f, root));
const module = new WebAssembly.Module(bytes('scene.wasm'));
const start = (options) => new Run({ seed: 67, height: 720, module, ...options });
const advance = (run, n) => {
  for (let i = 0; i < n; i++) run.step();
};
const until = (run, ok, limit = 500) => {
  for (let i = 0; i < limit && !ok(); i++) run.step();
  assert.ok(ok(), 'State did not arrive at height ' + run.score + ' after ' + run.time + ' s');
};
const digest = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
function core() {
  return new WebAssembly.Instance(module, {
    env: {
      atan2: Math.atan2,
      service: () => {
        throw Error('Unexpected remote or platform call');
      },
    },
  }).exports;
}

test('The release exposes only the offline game API', () => {
  const api = core();
  assert.ok(api.memory instanceof WebAssembly.Memory);
  assert.equal(api.debug, undefined);
  assert.ok(
    WebAssembly.Module.imports(module).every(
      (x) => x.module === 'env' && ['atan2', 'service'].includes(x.name),
    ),
  );
  assert.equal(DT, 32);
  assert.equal(STEP, 0.032);
  assert.equal(SCALE, 360 / 640);
  assert.equal(typeof api.frame, 'function');
  assert.equal(typeof api.pointer, 'function');
});

test('A five-gesture Android recording matches all 542 displayed states and effect cues', () => {
  const reference = {
    seed: -919053220,
    dt: '02212222213221222122222231222222223221322222122222222222222212322212222222221222222222221222222222221222222212232222122221222222322212222322222122231222222222222221222222221222222232222222122222221222222221222213122222222222212222222122222221312221231222222222222222222212222222222222222222222213222122223122222132222212222222222222222122222221222131222212222322213212222222222122222222122222222222222222221222221222222222122212312232122222221222222122232222123122222222222212222122222222122222123222222222222213122222222222222221222222212223',
    gestures: [
      [67, 3, 200, 740],
      [68, 4, 214, 740],
      [68, 4, 236, 740],
      [69, 4, 256, 740],
      [70, 4, 276, 740],
      [70, 4, 292, 740],
      [71, 4, 312, 740],
      [71, 4, 330, 740],
      [72, 4, 346, 740],
      [73, 4, 366, 740],
      [73, 4, 384, 740],
      [73, 4, 402, 740],
      [74, 4, 420, 740],
      [75, 4, 440, 740],
      [75, 5, 432, 740],
      [133, 3, 480, 682],
      [134, 4, 464, 682],
      [134, 4, 438, 682],
      [134, 4, 416, 682],
      [135, 4, 398, 682],
      [136, 4, 376, 682],
      [136, 4, 356, 682],
      [137, 4, 336, 682],
      [137, 4, 316, 682],
      [138, 4, 294, 682],
      [138, 4, 276, 682],
      [139, 4, 254, 682],
      [139, 4, 234, 682],
      [140, 4, 212, 682],
      [140, 4, 194, 682],
      [141, 4, 172, 682],
      [141, 4, 154, 682],
      [141, 5, 162, 682],
      [200, 3, 162, 682],
      [201, 4, 178, 682],
      [202, 4, 190, 682],
      [202, 4, 214, 682],
      [203, 4, 234, 682],
      [203, 4, 254, 682],
      [204, 4, 276, 682],
      [204, 4, 296, 682],
      [205, 4, 316, 682],
      [205, 4, 336, 682],
      [206, 4, 358, 682],
      [207, 4, 376, 682],
      [207, 4, 398, 682],
      [207, 4, 416, 682],
      [208, 4, 438, 682],
      [208, 4, 458, 682],
      [209, 4, 478, 682],
      [209, 5, 480, 682],
      [339, 3, 192, 690],
      [339, 4, 208, 690],
      [340, 4, 222, 690],
      [341, 4, 244, 690],
      [341, 4, 262, 690],
      [342, 4, 282, 690],
      [342, 4, 304, 690],
      [343, 4, 322, 690],
      [344, 4, 342, 690],
      [345, 4, 360, 690],
      [345, 4, 378, 690],
      [346, 4, 398, 690],
      [346, 4, 416, 690],
      [347, 4, 438, 690],
      [347, 5, 444, 690],
      [412, 3, 176, 682],
      [413, 4, 192, 682],
      [413, 4, 218, 682],
      [414, 4, 236, 682],
      [414, 4, 260, 682],
      [415, 4, 282, 682],
      [415, 4, 302, 682],
      [416, 4, 324, 682],
      [416, 4, 346, 682],
      [417, 4, 368, 682],
      [418, 4, 392, 682],
      [418, 4, 410, 682],
      [419, 4, 432, 682],
      [419, 4, 454, 682],
      [419, 5, 462, 682],
    ],
    frames: 542,
    fields: 14,
    points: 81,
    strokes: 5,
    top: 232,
    gems: 3,
    chain: 1,
    soundEvents: 37,
    frameHash: 'df5f38ad766d5753772159c6032ea26316f305aa8b78d7a947bd2ec96d6be71c',
    soundHash: '4c414b604af4dbc3a07e514e9962e483cb71adb56063a5556e42b27f40e253ac',
  };
  const c = core();
  const v = new Int32Array(c.memory.buffer, c.status(), 40),
    audio = new Int32Array(c.memory.buffer, c.sounds(), 400);
  c.ready(reference.seed, 386, 47, 0);
  c.status();
  const rows = [],
    sound = [];
  let cursor = 0,
    clock = 0;
  for (let i = 0; i < reference.frames; i++) {
    while (reference.gestures[cursor]?.[0] === i) {
      const [, type, x, y] = reference.gestures[cursor++];
      c.pointer(type, x, y);
    }
    const ticks = parseInt(reference.dt[i], 16);
    if (ticks) c.frame(ticks * 16);
    clock += ticks;
    c.status();
    assert.equal(v[0], clock);
    assert.equal(v[17], 0, 'game error at step ' + i);
    // Android sampled the closing timer immediately before the draw call
    // advances it once. The browser exposes it immediately afterwards.
    rows.push([
      ...v.slice(1, 6),
      ...v.slice(26, 30),
      v[6],
      v[9],
      v[10],
      v[11] - (v[11] > 0 ? 1 : 0),
    ]);
    for (let j = 0; j < v[22]; j++) if (audio[j * 4] === 1) sound.push([i, audio[j * 4 + 1]]);
    c.drain();
  }
  assert.equal(cursor, reference.points);
  assert.equal(digest(rows), reference.frameHash);
  assert.equal(sound.length, reference.soundEvents);
  assert.equal(digest(sound), reference.soundHash);
  assert.equal(v[7], reference.top);
  assert.equal(v[8], reference.gems);
  assert.equal(v[12], reference.chain);
});

test('7,384 original gameplay frames match the independent Android logic run', () => {
  const reference = {
    seed: 2,
    frames: 7384,
    axis: [],
    input: [
      [41, [3, 194, 744, true], [4, 446, 744, true]],
      [42, [5, 446, 744, true]],
      [105, [3, 114, 674, true], [4, 526, 674, true]],
      [106, [5, 526, 674, true]],
      [173, [3, 114, 674, true], [4, 526, 674, true]],
      [174, [5, 526, 674, true]],
      [304, [3, 114, 674, true], [4, 526, 674, true]],
      [305, [5, 526, 674, true]],
      [347, [3, 556, 870], [5, 556, 870]],
      [398, [3, 114, 674, true], [4, 526, 674, true]],
      [399, [5, 526, 674, true]],
      [466, [3, 114, 674, true], [4, 526, 674, true]],
      [467, [5, 526, 674, true]],
      [597, [3, 114, 674, true], [4, 526, 674, true]],
      [598, [5, 526, 674, true]],
      [679, [3, 114, 674, true], [4, 526, 674, true]],
      [680, [5, 526, 674, true]],
      [729, [3, 114, 674, true], [4, 526, 674, true]],
      [730, [5, 526, 674, true]],
      [808, [3, 556, 870], [5, 556, 870]],
      [859, [3, 114, 674, true], [4, 526, 674, true]],
      [860, [5, 526, 674, true]],
      [943, [3, 114, 674, true], [4, 526, 674, true]],
      [944, [5, 526, 674, true]],
      [993, [3, 114, 674, true], [4, 526, 674, true]],
      [994, [5, 526, 674, true]],
      [1066, [3, 556, 870], [5, 556, 870]],
      [1117, [3, 114, 674, true], [4, 526, 674, true]],
      [1118, [5, 526, 674, true]],
      [1196, [3, 114, 674, true], [4, 526, 674, true]],
      [1197, [5, 526, 674, true]],
      [1266, [3, 114, 674, true], [4, 526, 674, true]],
      [1267, [5, 526, 674, true]],
      [1348, [3, 556, 870], [5, 556, 870]],
      [1399, [3, 114, 674, true], [4, 526, 674, true]],
      [1400, [5, 526, 674, true]],
      [1479, [3, 114, 674, true], [4, 526, 674, true]],
      [1480, [5, 526, 674, true]],
      [1548, [3, 114, 674, true], [4, 526, 674, true]],
      [1549, [5, 526, 674, true]],
      [1620, [3, 556, 870], [5, 556, 870]],
      [1671, [3, 114, 674, true], [4, 526, 674, true]],
      [1672, [5, 526, 674, true]],
      [1728, [3, 182, 444, true], [4, 450, 444, true]],
      [1729, [5, 450, 444, true]],
      [1734, [3, 182, 444, true], [4, 450, 444, true]],
      [1735, [5, 450, 444, true]],
      [1740, [3, 182, 444, true], [4, 450, 444, true]],
      [1741, [5, 450, 444, true]],
      [1746, [3, 182, 444, true], [4, 450, 444, true]],
      [1747, [5, 450, 444, true]],
      [1748, [3, 556, 870], [5, 556, 870]],
      [1798, [3, 110, 674, true], [4, 522, 674, true]],
      [1799, [5, 522, 674, true]],
      [1867, [3, 116, 674, true], [4, 528, 674, true]],
      [1868, [5, 528, 674, true]],
      [1998, [3, 116, 674, true], [4, 528, 674, true]],
      [1999, [5, 528, 674, true]],
      [2026, [3, 182, 444, true], [4, 450, 444, true]],
      [2027, [5, 450, 444, true]],
      [2032, [3, 182, 444, true], [4, 450, 444, true]],
      [2033, [5, 450, 444, true]],
      [2038, [3, 182, 444, true], [4, 450, 444, true]],
      [2039, [5, 450, 444, true]],
      [2044, [3, 182, 444, true], [4, 450, 444, true]],
      [2045, [5, 450, 444, true]],
      [2061, [3, 110, 674, true], [4, 522, 674, true]],
      [2062, [5, 522, 674, true]],
      [2130, [3, 110, 674, true], [4, 522, 674, true]],
      [2131, [5, 522, 674, true]],
      [2172, [3, 556, 870], [5, 556, 870]],
      [2222, [3, 110, 674, true], [4, 522, 674, true]],
      [2223, [5, 522, 674, true]],
      [2270, [3, 188, 444, true], [4, 456, 444, true]],
      [2271, [5, 456, 444, true]],
      [2276, [3, 188, 444, true], [4, 456, 444, true]],
      [2277, [5, 456, 444, true]],
      [2282, [3, 188, 444, true], [4, 456, 444, true]],
      [2283, [5, 456, 444, true]],
      [2288, [3, 188, 444, true], [4, 456, 444, true]],
      [2289, [5, 456, 444, true]],
      [2305, [3, 116, 674, true], [4, 528, 674, true]],
      [2306, [5, 528, 674, true]],
      [2360, [3, 180, 444, true], [4, 448, 444, true]],
      [2361, [5, 448, 444, true]],
      [2366, [3, 180, 444, true], [4, 448, 444, true]],
      [2367, [5, 448, 444, true]],
      [2372, [3, 180, 444, true], [4, 448, 444, true]],
      [2373, [5, 448, 444, true]],
      [2378, [3, 180, 444, true], [4, 448, 444, true]],
      [2379, [5, 448, 444, true]],
      [2395, [3, 108, 674, true], [4, 520, 674, true]],
      [2396, [5, 520, 674, true]],
      [2499, [3, 556, 870], [5, 556, 870]],
      [2549, [3, 108, 674, true], [4, 520, 674, true]],
      [2550, [5, 520, 674, true]],
      [2647, [3, 112, 674, true], [4, 526, 674, true]],
      [2648, [5, 526, 674, true]],
      [2702, [3, 112, 674, true], [4, 526, 674, true]],
      [2703, [5, 526, 674, true]],
      [2787, [3, 556, 870], [5, 556, 870]],
      [2838, [3, 112, 674, true], [4, 526, 674, true]],
      [2839, [5, 526, 674, true]],
      [3192, [3, 556, 870], [5, 556, 870]],
      [3242, [3, 112, 674, true], [4, 526, 674, true]],
      [3243, [5, 526, 674, true]],
      [3281, [3, 178, 444, true], [4, 446, 444, true]],
      [3282, [5, 446, 444, true]],
      [3287, [3, 178, 444, true], [4, 446, 444, true]],
      [3288, [5, 446, 444, true]],
      [3293, [3, 178, 444, true], [4, 446, 444, true]],
      [3294, [5, 446, 444, true]],
      [3299, [3, 178, 444, true], [4, 446, 444, true]],
      [3300, [5, 446, 444, true]],
      [3316, [3, 106, 674, true], [4, 518, 674, true]],
      [3317, [5, 518, 674, true]],
      [3394, [3, 556, 870], [5, 556, 870]],
      [3444, [3, 106, 674, true], [4, 518, 674, true]],
      [3445, [5, 518, 674, true]],
      [3500, [3, 114, 674, true], [4, 528, 674, true]],
      [3501, [5, 528, 674, true]],
      [3552, [3, 114, 674, true], [4, 528, 674, true]],
      [3553, [5, 528, 674, true]],
      [3683, [3, 114, 674, true], [4, 528, 674, true]],
      [3684, [5, 528, 674, true]],
      [3748, [3, 114, 674, true], [4, 528, 674, true]],
      [3749, [5, 528, 674, true]],
      [3799, [3, 114, 674, true], [4, 528, 674, true]],
      [3800, [5, 528, 674, true]],
      [3856, [3, 556, 870], [5, 556, 870]],
      [3906, [3, 114, 674, true], [4, 528, 674, true]],
      [3907, [5, 528, 674, true]],
      [3997, [3, 184, 444, true], [4, 452, 444, true]],
      [3998, [5, 452, 444, true]],
      [4003, [3, 184, 444, true], [4, 452, 444, true]],
      [4004, [5, 452, 444, true]],
      [4009, [3, 184, 444, true], [4, 452, 444, true]],
      [4010, [5, 452, 444, true]],
      [4015, [3, 184, 444, true], [4, 452, 444, true]],
      [4016, [5, 452, 444, true]],
      [4032, [3, 112, 674, true], [4, 524, 674, true]],
      [4033, [5, 524, 674, true]],
      [4084, [3, 112, 674, true], [4, 524, 674, true]],
      [4085, [5, 524, 674, true]],
      [4122, [3, 556, 870], [5, 556, 870]],
      [4172, [3, 112, 674, true], [4, 524, 674, true]],
      [4173, [5, 524, 674, true]],
      [4232, [3, 112, 674, true], [4, 526, 674, true]],
      [4233, [5, 526, 674, true]],
      [4300, [3, 112, 674, true], [4, 526, 674, true]],
      [4301, [5, 526, 674, true]],
      [4432, [3, 112, 674, true], [4, 526, 674, true]],
      [4433, [5, 526, 674, true]],
      [4487, [3, 112, 674, true], [4, 526, 674, true]],
      [4488, [5, 526, 674, true]],
      [4519, [3, 184, 444, true], [4, 452, 444, true]],
      [4520, [5, 452, 444, true]],
      [4525, [3, 184, 444, true], [4, 452, 444, true]],
      [4526, [5, 452, 444, true]],
      [4531, [3, 184, 444, true], [4, 452, 444, true]],
      [4532, [5, 452, 444, true]],
      [4537, [3, 184, 444, true], [4, 452, 444, true]],
      [4538, [5, 452, 444, true]],
      [4554, [3, 112, 674, true], [4, 524, 674, true]],
      [4555, [5, 524, 674, true]],
      [4595, [3, 556, 870], [5, 556, 870]],
      [4645, [3, 112, 674, true], [4, 524, 674, true]],
      [4646, [5, 524, 674, true]],
      [4705, [3, 176, 444, true], [4, 444, 444, true]],
      [4706, [5, 444, 444, true]],
      [4711, [3, 176, 444, true], [4, 444, 444, true]],
      [4712, [5, 444, 444, true]],
      [4717, [3, 176, 444, true], [4, 444, 444, true]],
      [4718, [5, 444, 444, true]],
      [4723, [3, 176, 444, true], [4, 444, 444, true]],
      [4724, [5, 444, 444, true]],
      [4740, [3, 104, 674, true], [4, 516, 674, true]],
      [4741, [5, 516, 674, true]],
      [4792, [3, 104, 674, true], [4, 516, 674, true]],
      [4793, [5, 516, 674, true]],
      [4922, [3, 104, 674, true], [4, 516, 674, true]],
      [4923, [5, 516, 674, true]],
      [4956, [3, 110, 674, true], [4, 522, 674, true]],
      [4957, [5, 522, 674, true]],
      [4977, [3, 110, 674, true], [4, 522, 674, true]],
      [4978, [5, 522, 674, true]],
      [5032, [3, 556, 870], [5, 556, 870]],
      [5082, [3, 110, 674, true], [4, 522, 674, true]],
      [5083, [5, 522, 674, true]],
      [5111, [3, 112, 674, true], [4, 524, 674, true]],
      [5112, [5, 524, 674, true]],
      [5146, [3, 114, 674, true], [4, 526, 674, true]],
      [5147, [5, 526, 674, true]],
      [5175, [3, 62, 674, true], [4, 474, 674, true]],
      [5176, [5, 474, 674, true]],
      [5202, [3, 62, 674, true], [4, 474, 674, true]],
      [5203, [5, 474, 674, true]],
      [5229, [3, 62, 674, true], [4, 474, 674, true]],
      [5230, [5, 474, 674, true]],
      [5336, [3, 556, 870], [5, 556, 870]],
      [5386, [3, 62, 674, true], [4, 474, 674, true]],
      [5387, [5, 474, 674, true]],
      [5450, [3, 102, 674, true], [4, 516, 674, true]],
      [5451, [5, 516, 674, true]],
      [5496, [3, 102, 674, true], [4, 516, 674, true]],
      [5497, [5, 516, 674, true]],
      [5589, [3, 102, 674, true], [4, 516, 674, true]],
      [5590, [5, 516, 674, true]],
      [5727, [3, 102, 674, true], [4, 516, 674, true]],
      [5728, [5, 516, 674, true]],
      [5796, [3, 556, 870], [5, 556, 870]],
      [5846, [3, 108, 674, true], [4, 522, 674, true]],
      [5847, [5, 522, 674, true]],
      [5915, [3, 114, 674, true], [4, 528, 674, true]],
      [5916, [5, 528, 674, true]],
      [6010, [3, 556, 870], [5, 556, 870]],
      [6060, [3, 114, 674, true], [4, 528, 674, true]],
      [6061, [5, 528, 674, true]],
      [6140, [3, 114, 674, true], [4, 526, 674, true]],
      [6141, [5, 526, 674, true]],
      [6192, [3, 114, 674, true], [4, 526, 674, true]],
      [6193, [5, 526, 674, true]],
      [6321, [3, 556, 870], [5, 556, 870]],
      [6372, [3, 114, 674, true], [4, 526, 674, true]],
      [6373, [5, 526, 674, true]],
      [6453, [3, 114, 674, true], [4, 526, 674, true]],
      [6454, [5, 526, 674, true]],
      [6509, [3, 114, 674, true], [4, 526, 674, true]],
      [6510, [5, 526, 674, true]],
      [6517, [3, 556, 870], [5, 556, 870]],
      [6846, [3, 114, 674, true], [4, 526, 674, true]],
      [6847, [5, 526, 674, true]],
      [6975, [3, 110, 674, true], [4, 522, 674, true]],
      [6976, [5, 522, 674, true]],
      [7105, [3, 116, 674, true], [4, 528, 674, true]],
      [7106, [5, 528, 674, true]],
      [7131, [3, 116, 674, true], [4, 528, 674, true]],
      [7132, [5, 528, 674, true]],
    ],
    expected: '48948b964e14fdbc3d1c4dcf0946041b768f36f2d93921cac35d3eccaae31490',
    height: 3987,
    gems: 74,
    progress: [73, 45, 3, 27, 32, 1],
    rewards: 230,
  };
  const c = core(),
    v = new Int32Array(c.memory.buffer, c.status(), 40);
  const draw = new Int32Array(c.memory.buffer, c.graphics(), 2400 * 9);
  const profile = new Uint32Array(c.memory.buffer, c.recordsPtr(), 8);
  const jobs = new Set(),
    poses = new Set(),
    effects = new Set();
  const audio = new Int32Array(c.memory.buffer, c.sounds(), 400);
  const cmd = Number(Object.keys(gfx).find((i) => gfx[i] === 'DrawImage'));
  const rows = [];
  let cursor = 0,
    axis = 0,
    shield = 0,
    rope = 0,
    giant = 0;
  c.ready(reference.seed, 0, 0, 0);
  for (let i = 0; i < reference.frames; i++) {
    if (reference.axis[axis]?.[0] === i) c.steer(reference.axis[axis++][1]);
    if (reference.input[cursor]?.[0] === i) {
      for (const e of reference.input[cursor++].slice(1)) c.pointer(...e);
    }
    c.frame(DT);
    c.status();
    assert.equal(v[17], 0, 'error at ' + i);
    assert.equal(v[15], 0, 'premature result at ' + i);
    assert.ok(v[21] < 2400);
    for (let k = 0; k < v[22]; k++) if (audio[k * 4] === 1) effects.add(audio[k * 4 + 1]);
    jobs.add(v[20]);
    poses.add(v[4]);
    let hash = 0,
      count = 0;
    for (let k = 0; k < 9 * v[21]; k += 9) {
      const op = draw[k];
      if (gfx[op] === 'pactDrawElements') shield++;
      if (gfx[op] === 'pactDrawArrays') rope++;
      if (op !== cmd) continue;
      if (draw[k + 5] >= 540 && draw[k + 5] <= 546) {
        giant++;
        assert.ok(draw[k + 3] > 0 && draw[k + 4] > 0, 'empty lamp pose');
      }
      for (let a = 1; a < 9; a++) hash = (Math.imul(hash, 31) + draw[k + a]) | 0;
      count++;
    }
    const s = Array.from(v);
    // The oracle covers all four motion jobs, the scheduler and camera,
    // platform and actor coordinates, score, wallet, and draw stream.
    s[18] = s[19] = 0;
    s[21] = count;
    s[22] = hash;
    s.push(...profile.slice(2, 6));
    rows.push(s);
    c.drain();
  }
  assert.equal(digest(rows), reference.expected);
  assert.equal(cursor, reference.input.length);
  assert.equal(v[7], reference.height);
  assert.equal(v[8], reference.gems);
  assert.deepEqual(Array.from(profile.slice(0, 6)), reference.progress);
  assert.equal(v[36], reference.rewards);
  assert.deepEqual([...jobs].sort(), [0, 1, 2, 3]);
  assert.ok(rope > 0 && shield > 0 && giant > 0);
  for (const id of [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 32,
  ])
    assert.ok(effects.has(id), 'effect ' + id);
  for (const pose of [3, 9, 11, 17, 22, 26, 29, 33, 37, 42, 46])
    assert.ok(poses.has(pose), 'pose ' + pose);
  c.frame(32);
  c.status();
  assert.equal(v[15], 1);
});

test('Physical time and final height agree at 30, 60, 90, 120 and 144 display frames per second', () => {
  function runAt(hz) {
    const r = start();
    r.quick();
    const clock = new FixedClock();
    let n = 0;
    for (let f = 0; f <= 4 * hz; f++) {
      const alpha = clock.advance((1000 * f) / hz, () => {
        if (n === 25) r.quick();
        r.step();
        n++;
      });
      assert.ok(alpha >= 0 && alpha <= 1);
    }
    return [r.score, r.y, r.x, r.bounces, r.camera, n];
  }
  const first = runAt(30);
  assert.equal(first[3], 2);
  assert.equal(first[5], 125);
  for (const hz of [60, 90, 120, 144]) assert.deepEqual(runAt(hz), first);
});

test('Pausing or hiding a tab cannot fast-forward the game on return', () => {
  const clock = new FixedClock();
  let calls = 0;
  clock.advance(123, () => calls++);
  clock.advance(65123, () => calls++);
  assert.equal(calls, 3);
  clock.reset();
  clock.advance(1500000, () => calls++);
  assert.equal(calls, 3);
});

test('The opening pauses on the Android tutorial and waits without a forced launch', () => {
  const r = start();
  advance(r, 100);
  assert.equal(r.waiting, true);
  assert.equal(r.tutorial, true);
  assert.equal(r.y, 367);
  assert.equal(r.camera, 960);
  const hold = [r.x, r.y, r.bounces];
  advance(r, 120);
  assert.deepEqual([r.x, r.y, r.bounces], hold);
  r.place(97, r.hint - 25, 262, r.hint + 39);
  advance(r, 1);
  assert.deepEqual(Array.from(r.v.slice(26, 30)), [195, 217, 445, 217]);
  advance(r, 62);
  assert.equal(r.bounces, 1);
  assert.equal(r.score, 23);
});

test('One early second stroke stays put and works before, during and after first contact', () => {
  for (const height of [540, 576, 690, 785, 860])
    for (const when of [0, 3, 10, 15, 24, 44, 66]) {
      const r = start({ height });
      r.quick();
      advance(r, when);
      const y = 0.689 * height;
      r.place(297, y, 63, y);
      const ref = [297, y, 63, y];
      for (let i = 0; i < 132 && r.bounces < 2; i++) {
        assert.ok(r.line, 'lost pending stroke ' + [height, when, i]);
        assert.deepEqual([r.line.ax, r.line.ay, r.line.x, r.line.y], ref);
        r.step();
      }
      assert.equal(r.bounces, 2, [height, when].join());
      assert.equal(r.line, null);
      advance(r, 40);
      assert.ok(r.score > 23);
    }
});

test('Tall viewports can reach a line below the 960-unit Android viewport', () => {
  for (const height of [576, 720, 820, 890])
    for (const bottom of [0.73, 0.8, 0.85, 0.89]) {
      const r = start({ height });
      r.quick();
      advance(r, 25);
      r.place(60, bottom * height, 300, bottom * height);
      until(r, () => r.bounces === 2, 110);
      assert.ok(Math.abs(r.foot - bottom * height) < 35, 'foot ' + [r.foot, bottom, height]);
    }
});

test('A fixed off-centre stroke never pulls the player sideways or invents a contact', () => {
  const r = start();
  r.quick();
  advance(r, 26);
  r.place(10, 496, 120, 496);
  advance(r, 108);
  assert.equal(r.bounces, 1);
  assert.equal(r.x, 180);
  assert.ok(r.line);
  assert.equal(r.line.y, 496);
  assert.ok(r.foot < r.h);
  r.place(60, 514, 310, 514);
  until(r, () => r.bounces === 2);
});

test('Only releasing the matching pointer commits a draft. A blur only cancels the draft', () => {
  const r = start();
  r.quick();
  advance(r, 32);
  r.place(72, 540, 288, 540);
  const old = r.line;
  assert.ok(r.beginStroke(110, 451, 5));
  r.moveStroke(245, 500, 29);
  assert.equal(r.stroke.x, 110);
  assert.equal(r.endStroke(240, 500, 29), false);
  assert.equal(r.beginStroke(222, 222, 6), false);
  r.cancelStroke(6);
  assert.ok(r.stroke);
  r.cancelStroke(5);
  assert.equal(r.stroke, null);
  assert.equal(r.line, old);
  r.beginStroke(300, 580, 7);
  r.moveStroke(60, 530, 7);
  advance(r, 15);
  assert.equal(r.line, old);
  r.endStroke(60, 530, 7);
  assert.notEqual(r.line, old);
  assert.deepEqual([r.line.ax, r.line.ay, r.line.x, r.line.y], [300, 580, 60, 530]);
});

// Simulate browser sequences that are not reliably expressible with a test
// runner's standard mouse.up (including Firefox losing an outside release).
// These events go through the same listener functions as a real canvas.
function drawingFixture({ strict = false, capture = true } = {}) {
  const on = () => ({
    handlers: {},
    addEventListener(type, fn) {
      this.handlers[type] = fn;
    },
  });
  const surface = on(),
    body = {},
    cup = on(),
    held = new Set();
  const canvas = {
    ...on(),
    ownerDocument: { defaultView: surface, body, documentElement: {} },
    getBoundingClientRect: () => ({ left: 400, top: 20, width: 600, height: 960 }),
    setPointerCapture(id) {
      if (!capture) throw new Error('unavailable');
      held.add(id);
    },
    hasPointerCapture: (id) => held.has(id),
    releasePointerCapture(id) {
      held.delete(id);
    },
  };
  const run = start({ height: 576, profile: { strict } });
  let drinks = 0,
    blocked = false;
  const cancel = bindDrawing({
    canvas,
    cup,
    getRun: () => run,
    blocked: () => blocked,
    unlock: () => {},
    useJuice: () => drinks++,
  });
  const event = (type, x = 0.25, y = 0.7, options = {}) => {
    const handler = surface.handlers[type] || canvas.handlers[type] || cup.handlers[type];
    handler({
      type,
      target: x < 0 || x > 1 ? body : canvas,
      clientX: 400 + 600 * x,
      clientY: 20 + 960 * y,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
      isPrimary: true,
      preventDefault() {},
      ...options,
    });
  };
  if (!strict) {
    run.quick();
    advance(run, 25);
    assert.equal(run.bounces, 1);
  }
  return {
    run,
    held,
    event,
    cancel,
    canvas,
    cup,
    block: () => {
      blocked = true;
    },
    drinks: () => drinks,
  };
}

test('Mouse starts in either margin, even if the whole playfield is crossed between events', () => {
  for (const reverse of [false, true]) {
    const { run: r, event, held } = drawingFixture();
    event('pointerdown', reverse ? 1.25 : -0.25);
    assert.equal(r.stroke, null);
    event('pointerup', reverse ? -0.25 : 1.25);
    assert.deepEqual([r.line.ax, r.line.x], reverse ? [354, 6] : [6, 354]);
    assert.ok(Math.abs(r.line.y - 403.2) < 0.001);
    assert.equal(held.size, 0);
    until(r, () => r.bounces === 2, 100);
  }
});

test('Crossing a side clips the last movement, pins the endpoint, and still allows reentry', () => {
  const { run: r, event } = drawingFixture();
  event('pointerdown', 0.08, 0.6);
  event('pointermove', 0.8, 0.6);
  event('pointermove', 1.2, 0.8);
  assert.equal(r.stroke.x, 354);
  assert.ok(Math.abs(r.stroke.y - 403.2) < 0.001);
  const pinned = r.stroke.y;
  event('pointermove', 1.1, 0.1);
  assert.equal(r.stroke.y, pinned);
  event('pointerup', 1.2, 0.25);
  assert.equal(r.line.y, pinned);
  event('pointerdown', 0.84, 0.7);
  event('pointermove', -0.4, 0.69);
  event('pointermove', 0.25, 0.68);
  event('pointerup', 0.21, 0.68);
  assert.ok(Math.abs(r.line.x - 75.6) < 0.001);
  assert.ok(Math.abs(r.line.y - 0.68 * r.h) < 0.001);
  until(r, () => r.bounces === 2, 100);
});

test('A zero-button move completes a missing outside release exactly once, without retaining capture', () => {
  const { run: r, event, held } = drawingFixture();
  event('pointerdown', 0.12);
  event('pointermove', 1.18);
  assert.ok(held.has(1));
  event('pointermove', -0.67, -0.11, { buttons: 0 });
  assert.equal(held.size, 0);
  const line = r.line;
  assert.equal(r.stroke, null);
  assert.equal(line.x, 354);
  assert.equal(line.ay, line.y);
  event('lostpointercapture', 0.6, 0.1);
  event('pointerup', 0.6, 0.1);
  event('mouseup', 0.6, 0.1);
  assert.equal(r.line, line);
  until(r, () => r.bounces === 2, 100);
});

test('Capture transfer keeps a held drag, and mouseup or released capture can finish it', () => {
  for (const fallback of ['lostpointercapture', 'mouseup']) {
    const { run: r, event } = drawingFixture({ capture: fallback !== 'mouseup' });
    event('pointerdown', 0.81);
    event('pointermove', 0.58);
    event('lostpointercapture', 0.58, 0.7, { buttons: 1 });
    event('pointerup', 0.58, 0.7, { pointerId: 31 });
    event('mouseup', 0.58, 0.7, { button: 2 });
    assert.ok(r.stroke);
    event('pointermove', 0.12);
    event(fallback, 0.12);
    assert.equal(r.stroke, null);
    assert.ok(Math.abs(r.line.x - 43.2) < 0.001);
    until(r, () => r.bounces === 2, 100);
  }
});

test('Margins, controls, blocked input, blur and real cancellation never replace a waiting line', () => {
  const { run: r, event, cancel, held, block } = drawingFixture();
  r.place(52, 400, 311, 400);
  const line = r.line;
  event('pointerdown', -0.15);
  event('pointerup', -0.35);
  event('pointerdown', 1.1);
  event('pointerup', 0.99);
  event('pointerdown', 0.35, 0.6, { target: {} });
  event('pointerup', 0.81);
  event('pointerdown', 0.1, 0.6, { button: 2 });
  event('pointerup', 0.9);
  event('pointerdown', -0.1, 0.7, { pointerType: 'touch' });
  event('pointerup', 0.77, 0.7, { pointerType: 'touch' });
  assert.equal(r.line, line);
  event('pointerdown', 0.23);
  event('pointermove', 1.1);
  event('pointercancel', 1.12);
  event('mouseup', 1.12);
  assert.equal(r.line, line);
  event('pointerdown', 0.23);
  event('pointermove', 1.1);
  cancel();
  event('pointerup', 1.1);
  assert.equal(held.size, 0);
  block();
  event('pointerdown', 0.12);
  event('pointerup', 0.89);
  assert.equal(r.stroke, null);
  assert.equal(r.line, line);
});

test('Mouse contact with the drink control distinguishes a click from a drag or a cancel', () => {
  const { run: r, event, cup, drinks } = drawingFixture();
  event('pointerdown', 0.91, 0.89, { target: cup });
  event('pointerup', 0.91, 0.89);
  event('mouseup', 0.91, 0.89);
  assert.equal(drinks(), 1);
  event('pointerdown', 0.91, 0.89, { target: cup });
  event('pointercancel', 0.91, 0.89);
  event('pointerdown', 0.91, 0.89, { target: cup });
  event('pointermove', 0.21, 0.89);
  event('pointerup', -0.2, 0.89);
  assert.equal(r.line.x, 6);
  assert.equal(drinks(), 1);
});

test('An original-mode mouse stroke with no intermediate move still reaches the Android engine', () => {
  const { run: r, event } = drawingFixture({ strict: true });
  advance(r, 54);
  const y = r.hint / r.h;
  event('pointerdown', 0.3, y);
  event('pointerup', 0.7, y);
  advance(r, 25);
  assert.equal(r.bounces, 1);
  advance(r, 35);
  event('pointerdown', 0.19, 0.68);
  event('pointerup', 1.18, 0.68);
  until(r, () => r.bounces === 2, 80);
});

test('A batch of mouse samples preserves the actual exit point, including a final hover', () => {
  const { run: r, event } = drawingFixture();
  event('pointerdown', -0.2, 0.63);
  event('pointermove', 0, -0.1, {
    buttons: 0,
    getCoalescedEvents: () => [
      { buttons: 1, clientX: 520, clientY: 624.8 },
      { buttons: 1, clientX: 880, clientY: 692 },
      { buttons: 1, clientX: 1120, clientY: 692 },
      { buttons: 1, clientX: 1180, clientY: 116 },
      { buttons: 0, clientX: 0, clientY: -85 },
    ],
  });
  assert.equal(r.stroke, null);
  assert.equal(r.line.ax, 6);
  assert.equal(r.line.x, 354);
  assert.ok(Math.abs(r.line.ay - 0.63 * r.h) < 1e-6);
  assert.ok(Math.abs(r.line.y - 0.7 * r.h) < 1e-6);
  until(r, () => r.bounces === 2, 100);
});

test('A lost move with a confirmed button release falls back to a fixed-mode tap only on the canvas', () => {
  const { run: r, event, cup, drinks } = drawingFixture();
  event('pointerdown', 0.5);
  event('lostpointercapture', 0.5);
  assert.equal(r.line, null);
  event('pointerdown', 0.89, 0.9, { target: cup });
  event('pointermove', 0, -0.1, { buttons: 0 });
  assert.equal(drinks(), 0);
  event('pointerdown', 0.5, 0.7);
  event('pointermove', 0, -0.1, { buttons: 0 });
  assert.deepEqual([r.line.ax, r.line.x], [111, 249]);
  assert.ok(Math.abs(r.line.ay - 0.7 * r.h) < 1e-6);
  until(r, () => r.bounces === 2, 100);
  const strict = drawingFixture({ strict: true });
  advance(strict.run, 55);
  strict.event('pointerdown', 0.5);
  strict.event('pointermove', 0, -0.1, { buttons: 0 });
  assert.equal(strict.run.stroke, null);
  assert.equal(strict.run.bounces, 0);
  assert.equal(strict.run.line, null);
});

test('Invalid small horizontal and vertical drafts are rejected before a valid line is lost', () => {
  const r = start();
  r.quick();
  advance(r, 25);
  r.place(60, 497, 300, 497);
  const valid = r.line;
  assert.equal(r.place(166, 480, 194, 480), false);
  assert.equal(r.place(160, 390, 160, 525), false);
  assert.equal(r.line, valid);
  assert.ok(r.message);
  assert.ok(r.place(180, 497, 180, 497));
  until(r, () => r.bounces === 2);
});

test('A held pointer can pass through the falling player without consuming a draft', () => {
  const r = start();
  r.quick();
  advance(r, 25);
  r.beginStroke(54, 535, 5);
  r.moveStroke(302, 535, 5);
  advance(r, 55);
  assert.equal(r.bounces, 1);
  assert.equal(r.line, null);
  r.endStroke(303, 542, 5);
  until(r, () => r.bounces === 2, 40);
});

test('Forward and reverse strokes agree, and a slope changes horizontal velocity', () => {
  function at(y, flip = false) {
    const r = start();
    r.quick();
    advance(r, 25);
    if (flip) r.place(270, 490 + y, 90, 490 - y);
    else r.place(90, 490 - y, 270, 490 + y);
    advance(r, 79);
    assert.equal(r.bounces, 2);
    return [r.x, r.y, r.score];
  }
  assert.deepEqual(at(0), at(0, true));
  assert.equal(at(0)[0], 180);
  assert.ok(at(35)[0] < 180);
  assert.ok(at(-35)[0] > 180);
});

test('Changing viewport height preserves both screen rows of a pending sloped line', () => {
  const r = start();
  r.quick();
  advance(r, 58);
  r.place(78, 430, 270, 545);
  r.resize(864);
  assert.equal(r.line.ay, 516);
  assert.equal(r.line.y, 654);
  assert.equal(r.line.ax, 78);
  assert.equal(r.line.x, 270);
  advance(r, 10);
  assert.equal(r.line.sent, true);
  r.resize(720);
  assert.equal(r.line.ay, 430);
  assert.equal(r.line.y, 545);
  until(r, () => r.bounces === 2, 50);
});

test('Original touch events are live during the drag and advance in world coordinates', () => {
  const r = start({ profile: { strict: true } });
  advance(r, 54);
  const y = r.hint;
  r.beginStroke(108, y, 1);
  r.moveStroke(246, y, 1);
  advance(r, 3);
  assert.equal(r.v[5], 2);
  r.endStroke(250, y, 1);
  assert.equal(r.v[5], 4);
  advance(r, 28);
  r.beginStroke(81, 486, 12);
  r.moveStroke(279, 486, 12);
  advance(r, 3);
  r.endStroke(279, 486, 12);
  const anchor = r.v[27];
  assert.equal(r.v[5], 4);
  assert.equal(r.line, null);
  advance(r, 4);
  assert.equal(r.v[27], anchor);
  assert.notEqual(r.toScreen(anchor), 486);
  advance(r, 41);
  assert.equal(r.bounces, 1);
  r.beginStroke(298, 541, 13);
  r.moveStroke(69, 541, 13);
  advance(r, 2);
  r.endStroke(69, 541, 13);
  until(r, () => r.bounces === 2, 45);
});

test('A double touch becomes one spring, even when both pointers lift on one tick', () => {
  for (const strict of [false, true]) {
    const r = start({ profile: { strict } });
    r.quick();
    advance(r, 65);
    r.beginStroke(75, 490, 10);
    r.beginStroke(285, 490, 11, true);
    r.moveStroke(70, 490, 10);
    r.moveStroke(290, 490, 11);
    assert.ok(r.endStroke(70, 490, 10));
    assert.equal(r.endStroke(290, 490, 11), false);
    until(r, () => r.bounces === 2, 40);
    advance(r, 25);
    assert.equal(r.bounces, 2);
  }
});

test('The web controls displace the Android HUD touch areas, including the old pause area', () => {
  const r = start({ profile: { strict: true } });
  r.quick();
  advance(r, 25);
  r.beginStroke(52, r.margin + 42, 1);
  r.moveStroke(207, 420, 1);
  advance(r, 1);
  r.cancelStroke(1);
  assert.ok(r.playing);
  assert.equal(r.v[17], 0);
  assert.equal(r.v[5], 0);
  r.beginStroke(60, 446, 2);
  r.moveStroke(275, 446, 2);
  r.endStroke(275, 446, 2);
  advance(r, 1);
  assert.equal(r.v[5], 4);
});

test('A centred third landing triggers the original combo and the matching achievements', () => {
  const events = [];
  const r = start({ seed: 2, height: 576, emit: (t, a) => events.push([t, a]) });
  r.quick();
  for (let i = 0; i < 290; i++) {
    if (r.bounces && !r.line && !r.release) r.place(64, 397, 296, 397);
    r.step();
    if (r.maxChain === 3 && r.v[4] === 35) break;
  }
  assert.equal(r.maxChain, 3);
  assert.ok(events.some(([t, k]) => t === 'effect' && k === 8));
  const earned = events.filter((x) => x[0] === 'achievement').map((x) => x[1].id);
  assert.deepEqual(earned, [0, 15]);
  assert.equal(r.v[36], 20);
  assert.equal(r.gems, r.v[8] + 20);
});

test('The original gauge consumes one charge and cannot be spent twice', () => {
  const r = start({ seed: 2, height: 576 });
  assert.equal(r.drink(), false);
  r.quick();
  for (let i = 0; i < 450 && !r.cupReady; i++) {
    if (r.bounces && !r.line && !r.release) r.place(64, 0.69 * r.h, 296, 0.69 * r.h);
    r.step();
  }
  assert.equal(r.v[9], 16);
  assert.equal(r.charge, 4);
  const b = r.bounces;
  assert.ok(r.drink());
  assert.equal(r.drink(), false);
  assert.equal(r.v[9], 49);
  advance(r, 8);
  assert.equal(r.bounces, b);
  assert.equal(r.v[14], 1);
  assert.ok(r.line);
});

test('A stored achievement is not awarded again on a new run', () => {
  const r = start({ profile: { earned: [0, 15], counts: [2, 0, 0, 0, 0, 0] } });
  r.quick();
  advance(r, 20);
  r.quick();
  advance(r, 119);
  assert.ok(r.score > 30);
  assert.equal(r.v[36], 0);
  assert.equal(r.records[0], 4);
});

test('A natural fall finishes only once. A new seed resets the scene and camera', () => {
  const events = [];
  const r = start({ emit: (t) => events.push(t) });
  r.quick();
  advance(r, 26);
  r.quick();
  advance(r, 415);
  assert.equal(r.phase, 'over');
  assert.equal(events.filter((t) => t === 'end').length, 1);
  assert.equal(events.filter((t) => t === 'results').length, 1);
  assert.equal(r.quick(), false);
  r.machine.reset(67);
  const m = new Machine({ module, seed: 67 });
  assert.deepEqual(r.machine.state, m.state);
  assert.equal(m.state[3], 960);
});

test('Legacy scores, colors and wallet are kept separate from new offline progress', () => {
  const save = cleanSave({
    best: 335,
    gems: 17,
    owned: ['mint', 'cash', 'mint'],
    selected: 'mint',
    sound: false,
    runs: 4,
  });
  assert.equal(save.best, 335);
  assert.equal(barAt(save, 0), 0);
  assert.equal(save.sound, false);
  assert.equal(save.runs, 4);
  assert.deepEqual(save.owned, ['river', 'mint']);
  assert.ok(equip(save, 'citrus'));
  assert.equal(save.gems, 12);
  assert.ok(equip(save, 'citrus'));
  assert.equal(save.gems, 12);
  assert.equal(equip(save, 'grape'), false);
  assert.equal(equip(save, 'unknown'), false);
  assert.equal(cleanSave(null).selected, lines[0].id);
  const broken = cleanSave({
    levels: [-1, 99, '3'],
    earned: [0, 28, 28, -7, 25, 26, 27],
    gems: Infinity,
    counts: [2.5],
  });
  assert.deepEqual(broken.earned, [0, 28]);
  assert.deepEqual(broken.levels, [0, 6, 0]);
  assert.equal(broken.gems, 0);
  assert.equal(broken.counts[0], 0);
});

test('All offline upgrades charge the original prices and grant each final reward once', () => {
  assert.equal(milestones.length, 29);
  assert.deepEqual(
    costs.map((a) => a[0]),
    [500, 400, 200],
  );
  const low = cleanSave({ gems: 199 });
  upgrade(low, 2);
  assert.equal(low.gems, 199);
  assert.equal(low.levels[2], 0);
  const total = costs.flat().reduce((s, n) => s + n, 0);
  const d = cleanSave({ gems: total });
  for (let i = 0; i < 3; i++) for (const price of costs[i]) upgrade(d, i);
  assert.deepEqual(d.levels, [7, 6, 7]);
  assert.deepEqual(d.earned, [28, 29, 30, 31]);
  assert.equal(d.gems, 450);
  for (let i = 0; i < 3; i++) assert.deepEqual(upgrade(d, i), []);
  assert.equal(d.gems, 450);
  assert.equal(barAt(d, 10), 3);
  function height(level) {
    const r = start({ profile: { levels: [level, 0, 0] } });
    r.quick();
    advance(r, 25);
    r.place(40, 490, 320, 490);
    advance(r, 142);
    return r.score;
  }
  assert.ok(height(7) > height(0));
});

test('Balloon tilt is opt-in and uses the device orientation and filtered game input', () => {
  const tilt = new Tilt();
  assert.equal(tilt.enabled, false);
  assert.equal(tilt.direction(), 0);
  assert.equal(tiltSample(35, 0, 0), 1);
  assert.equal(tiltSample(-35, 0, 0), -1);
  assert.equal(tiltSample(0, 90, 35), 1);
  tilt.listening = true;
  tilt.sample = 1;
  assert.ok(tilt.direction() > 0 && tilt.direction() < 1);
  for (let i = 0; i < 65; i++) tilt.direction();
  assert.ok(tilt.direction() > 0.8);
});

test('Every sprite rectangle stays within the actual packed texture dimensions', () => {
  for (const [name, table] of [
    ['actors', rects],
    ['menus', menuArt],
  ]) {
    const [w, h] = webSize(name);
    assert.ok(w <= 4096 && h <= 4096, name);
    for (const [id, [x, y, a, b]] of Object.entries(table))
      assert.ok(x >= 0 && y >= 0 && a > 0 && b > 0 && x + a <= w && y + b <= h, name + ' ' + id);
  }
});

test('Every file in the installable release is present and has a matching integrity digest', () => {
  const worker = bytes('sw.js').toString();
  const manifest = JSON.parse(worker.match(/const files = (\{[\s\S]*?\});/)[1]);
  const dir = fileURLToPath(root);
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js' && !f.name.startsWith('card-'),
    )
    .map((f) => path.relative(dir, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
    .sort();
  assert.deepEqual(Object.keys(manifest).sort(), files);
  assert.ok(files.includes('scene.wasm'));
  for (const [name, integrity] of Object.entries(manifest)) {
    assert.equal(
      integrity,
      'sha256-' + createHash('sha256').update(bytes(name)).digest('base64'),
      name,
    );
    assert.ok(!/\.(apk|idsig|jks|so|keystore|o|log|elf|zip|env)$/i.test(name));
  }
});

test('Carousel settles on the same card as the Android input handler across 19,185 releases', () => {
  const releases = [];
  for (const ms of [80, 149, 150, 151, 300]) {
    for (let page = 0; page < 3; page++) {
      for (let dx = -639; dx <= 639; dx++)
        releases.push([ms, page, dx, landing(page, dx / 640, ms)]);
    }
  }
  assert.equal(releases.length, 19185);
  assert.equal(
    digest(releases),
    '1d37916d1b2abbe39da00958a92650163b5066db90204ebf7520c44988d45e4b',
  );
  assert.equal(landing(1, 260 / 640, 150), 0);
  assert.equal(landing(1, -260 / 640, 150), 1);
  assert.equal(landing(1, -31 / 640, 149), 2);
  assert.equal(landing(1, -31 / 640, 150), 1);
});

test('The red counter matches the original shop for every level and price boundary', () => {
  const rows = [];
  for (let jump = 0; jump <= 7; jump++)
    for (let drink = 0; drink <= 6; drink++)
      for (let jewel = 0; jewel <= 7; jewel++) {
        const levels = [jump, drink, jewel];
        const values = new Set([0, 9999999]);
        costs.forEach((steps, i) => {
          if (levels[i] < steps.length)
            for (const d of [-1, 0, 1]) values.add(steps[levels[i]] + d);
        });
        for (const gems of [...values].sort((a, b) => a - b))
          rows.push([...levels, gems, shopCount({ levels, gems })]);
      }
  assert.equal(rows.length, 4376);
  assert.equal(digest(rows), '1263554e89a72b69153ecd4e14779b15ff6fe31315c70660bcce7d9258f9191b');
});

test('Each displayed upgrade buys exactly one level, even at the exact price', () => {
  const expected = [
    [106, 112, 118, 124, 130, 136, 142],
    [115, 130, 1, 145, 160, 2],
    [14, 20, 26, 32, 38, 44, 50],
  ];
  const d = cleanSave();
  const awards = [];
  let n = 0;
  for (let i = 0; i < 3; i++) {
    for (const [level, price] of costs[i].entries()) {
      const item = offer(d, i);
      assert.equal(item.level, level);
      assert.equal(item.price, price);
      assert.ok(vector(item.picture, ...menuSize[item.picture]));
      const effect = expected[i][level];
      assert.ok(item.description.includes(effect < 3 ? '+' + effect : effect + '%'));
      d.gems = price - 1;
      assert.equal(buy(d, item).status, 'short');
      assert.equal(d.levels[i], level);
      assert.equal(d.gems, price - 1);
      d.gems = price;
      const { status, awards: granted } = buy(d, item);
      assert.equal(status, 'bought');
      assert.equal(d.levels[i], level + 1);
      assert.equal(
        d.gems,
        granted.reduce((v, m) => v + m.reward, 0),
      );
      awards.push(...granted.map((a) => a.id));
      const saved = JSON.stringify(d);
      assert.equal(buy(d, item).status, 'changed');
      assert.equal(JSON.stringify(d), saved);
      n++;
    }
    const top = offer(d, i);
    assert.equal(top.price, null);
    assert.equal(top.available, false);
    assert.equal(top.description, '升级完成！');
    assert.ok(vector(top.picture, ...menuSize[top.picture]));
    assert.equal(buy(d, top).status, 'changed');
  }
  assert.equal(n, 20);
  assert.deepEqual(awards, [28, 29, 30, 31]);
  assert.deepEqual(unseen(d), awards);
  d.seen = [28, 29];
  assert.deepEqual(unseen(cleanSave(d)), [30, 31]);
});

test('The original language cycle includes every offline item and medal', () => {
  const codes = [];
  for (let n = 0; n < 7; n++) {
    codes.push(gameLanguage().code);
    for (const m of milestones) {
      const text = medalText(m);
      assert.equal(m.id, text.id);
      assert.equal(m.reward, text.reward);
      assert.ok(text.title && text.description);
      assert.ok(menuArt['badge' + (m.id + 1)]);
    }
    for (const [i, steps] of costs.entries()) {
      for (let value = 0; value <= steps.length; value++) {
        const save = cleanSave({ levels: [value, value, value] });
        const item = offer(save, i);
        const text = productText(item);
        assert.ok(text.description && text.title);
        assert.doesNotMatch(text.title + ' ' + text.description, /[<>^]|%d|%%/);
        assert.equal(text.price, item.price);
      }
    }
    cycleLanguage();
  }
  assert.deepEqual(codes, ['zh-Hans', 'ko', 'en', 'fr', 'de', 'ja', 'zh-Hant']);
  assert.equal(gameLanguage().code, 'zh-Hans');
});

test('The opening retains 18 HD layers, all in bounds, and six short effect files', () => {
  assert.equal(STORY_TICKS, 622);
  assert.equal(sprites.length, 18);
  assert.equal(sequence.length, 119);
  const used = new Set();
  assert.equal(storyScale, 4);
  const [width, height] = webSize('story');
  assert.ok(width <= 4096 && height <= 4096);
  let previous = -1;
  for (const [tick, draws] of sequence) {
    assert.ok(tick > previous && tick < STORY_TICKS);
    previous = tick;
    for (const [id, , , w, h, opacity = 255] of draws) {
      assert.ok(opacity >= 0 && opacity <= 255);
      if (id === -1) continue;
      const [x, y] = sprites[id];
      assert.ok(
        w > 0 &&
          h > 0 &&
          x >= 0 &&
          y >= 0 &&
          x + (w * storyScale) / 2 <= width &&
          y + (h * storyScale) / 2 <= height,
      );
      used.add(id);
    }
  }
  assert.equal(used.size, sprites.length);
  assert.deepEqual([...new Set(cues.map((q) => q[1]))], [36, 37, 38, 39, 40, 41]);
  for (const name of ['map', 'footstep', 'pencil', 'diamond1', 'diamond2', 'kingkong_surprised'])
    assert.ok(bytes('assets/sfx/intro_' + name + '.mp3').length > 400);
});

function webSize(name) {
  const buf = bytes('assets/' + name + '.webp');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const type = buf.toString('ascii', 12, 16);
  if (type === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return [(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1];
  }
  if (type === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
  assert.equal(type, 'VP8 ');
  return [buf.readUInt16LE(26) & 16383, buf.readUInt16LE(28) & 16383];
}

test('The shop and results can fetch CSS illustrations before first use, without loading the movie', () => {
  const page = bytes('index.html').toString();
  const preload = Array.from(
    page.matchAll(/<link rel="preload" as="image" href="\.\/assets\/([^"]+)\.webp"/g),
    (m) => m[1],
  );
  for (const name of ['perch', 'canopy', 'paper', 'souvenir']) {
    assert.equal(preload.filter((id) => id === name).length, 1, name);
  }
  assert.ok(!preload.includes('story'));
});

test('The title, shop, settings, records and awards have complete, unique SVG references', () => {
  // Logical geometry from the APK-based menu atlas, excluding packed-only
  // containers for the individual digit and badge slices.
  assert.equal(
    digest(menuSize),
    '9b733c2f8b04f0303b159120929c3747fe16b0b22b2d7984bc327e07fb349b98',
  );
  const html = definitions();
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]);
  const byId = new Set(ids);
  assert.equal(byId.size, ids.length, 'Conflicting gradient and symbol names');
  const css = bytes('style.css').toString();
  const pictures = { parrot: 'perch', background: 'canopy', photo: 'souvenir', sheet: 'paper' };
  let references = html,
    total = 0;
  for (const [name, [w, h]] of Object.entries(menuSize)) {
    const svg = vector(name, w, h);
    if (svg) {
      assert.ok(svg.includes('viewBox="0 0 ' + w + ' ' + h + '"'), name);
      assert.ok(byId.has('ape-' + name), name);
      references += svg;
      total++;
    } else if (pictures[name]) {
      const img = pictures[name],
        [a, b] = webSize(img);
      assert.ok(a >= w * 3 && b >= h * 3, img);
      assert.ok(css.includes('./assets/' + img + '.webp'), name);
    } else {
      assert.match(name, /^catch[012]$/);
      assert.ok(menuArt[name]);
    }
  }
  assert.equal(total, 163);
  for (const [, ref] of references.matchAll(/(?:href="|url\()#([^")]+)/g))
    assert.ok(byId.has(ref), 'Missing ' + ref);
  assert.doesNotMatch(references, /<script\b|\bon(?:load|error)=|href="(?!#)/i);
  assert.equal(Object.keys(menuArt).length, 39);
  for (const [name, [, , a, b]] of Object.entries(menuArt)) {
    const [w, h] = menuSize[name],
      density = name.startsWith('catch') ? 5 : 4;
    assert.deepEqual([a, b], [w * density, h * density], name);
  }
});

test('The 216 play textures retain their native UV extents and independent gutters', () => {
  const list = Object.entries(rects);
  assert.equal(list.length, 216);
  assert.equal(
    digest(list.map(([key, a]) => [key, ...a.slice(5)])),
    'a593363452b18689adcd33e4a24f058279c34766afb7434395c5a2477f3029de',
  );
  for (const [id, [, , w, h, k, logicalW, logicalH]] of list) {
    const pixel = (+id >= 540 && +id <= 546) || +id === 707;
    assert.ok(pixel ? k === 1 : k >= 2, id);
    assert.ok(w % k === 0 && h % k === 0 && w <= logicalW * k && h <= logicalH * k, id);
  }
  for (const atlas of [rects, menuArt]) {
    const cells = Object.entries(atlas);
    for (const [i, [a, [x, y, w, h]]] of cells.entries())
      for (const [b, [l, t, p, q]] of cells.slice(i + 1))
        assert.ok(
          x + w + 2 <= l || l + p + 2 <= x || y + h + 2 <= t || t + q + 2 <= y,
          a + ' / ' + b,
        );
  }
  for (const [id, w, h] of [
    [581, 20, 20],
    [585, 11, 86],
    [589, 18, 171],
    [715, 247, 31],
    [726, 139, 15],
  ]) {
    const [, , a, b, k] = rects[id];
    assert.ok(a >= w * k && b >= h * k, String(id));
  }
});

test('Tall views finish both cut trunk tiles using the native half and interpolated origin', () => {
  const painter = Object.create(Painter.prototype);
  const art = { actors: {}, grove: {} };
  let flipped = false;
  const draws = [];
  painter.art = art;
  painter.ctx = {
    save() {},
    translate() {},
    scale() {
      flipped = true;
    },
    restore() {
      flipped = false;
    },
    drawImage(image, ...args) {
      if (image === art.actors && args[6] > 20) draws.push([flipped, ...args]);
    },
  };
  painter.logicalH = 1500;
  painter.worldDelta = 3.5;
  const top = { id: 587, x: 19, y: 14, sx: 1, sy: 86, sw: 19 };
  const bottom = { id: 589, x: 623, y: 1028, sx: 1, sy: 1, sw: 17 };
  // Unordered rows, a decorative branch and a short tree at the opposite end.
  const items = [
    bottom,
    { id: 595, y: -20, x: 20 },
    { id: 585, y: 521, x: 620, sy: 1 },
    { id: 591, y: 690, x: 19, sy: 1 },
    top,
  ];
  painter.backdrop(123513, 270, { items, length: items.length });
  const [x, y, , , k] = rects[587];
  const [a, b, , , d] = rects[589];
  assert.deepEqual(draws, [
    [false, x + k, y + k, 18 * k, 85 * k, 0, 26.5, 36, 170],
    [true, a + d, b + 86 * d, 17 * d, 60.75 * d, 0, 1378.5, 34, 121.5],
  ]);
  draws.length = 0;
  painter.backdrop(960, 270, { items, length: items.length });
  assert.equal(draws.length, 1, 'below-floor extension');
});

test('The spring and shield deformation grids match the display density', () => {
  const ctx = { setTransform() {} };
  const p = new Painter({ getContext: () => ctx }, { actors: {} });
  for (const [dpr, expected] of [
    [1, 1],
    [3, 2],
    [2.5, 2],
    [1, 1],
  ]) {
    p.resize(390, 844, dpr, 0, 0);
    assert.equal(p.water.density, expected);
    assert.equal(p.spring.density, expected);
    assert.ok(p.canvas.width * p.canvas.height < 2853000);
  }
});

test('Trimming does not stretch, recenter or flip a pose, partial digit or expression', () => {
  const painter = Object.create(Painter.prototype);
  painter.art = { actors: {} };
  const log = [],
    ops = [];
  painter.ctx = {
    imageSmoothingEnabled: true,
    drawImage: (src, ...args) => log.push(args),
    save() {},
    restore() {},
    translate: (...args) => ops.push(args),
    rotate: (a) => ops.push(a),
    scale: (...args) => ops.push(args),
  };
  painter.logicalH = 1600;
  for (const [name, [x, y, w, h, k, ow, oh]] of Object.entries(rects)) {
    const q = {
      id: +name,
      x: 240,
      y: 300,
      w: 2 * ow,
      h: 2 * oh,
      turn: 0,
      sx: 0,
      sy: 0,
      sw: ow,
      sh: oh,
      alpha: 1,
    };
    painter.image(q, 0.5, 6);
    assert.deepEqual(log.pop(), [x, y, w, h, 240 - ow, 306 - oh, (2 * w) / k, (2 * h) / k], name);
    q.w *= -1;
    q.turn = 0.23;
    painter.image(q, 0.5, 6);
    assert.deepEqual(log.pop(), [x, y, w, h, -ow, -oh, (2 * w) / k, (2 * h) / k], name);
    assert.deepEqual(ops.splice(0), [[240, 306], 0.23, [-1, 1]]);
    assert.equal(painter.ctx.imageSmoothingEnabled, true);
  }
  const [x, y, w, h, k] = rects[726];
  const q = { id: 726, x: 130, y: 20, w: 26, h: 30, sx: 99, sy: 0, sw: 13, sh: 15, alpha: 1 };
  painter.image(q, 1, 0);
  assert.deepEqual(log.pop(), [x + 99 * k, y, 13 * k, 15 * k, 117, 5, 26, 30]);
  painter.image({ ...q, sx: w / k }, 1, 0);
  assert.equal(log.length, 0);
});

test('All opening cuts, pans, sound ticks and partial reveals use the Android clock and pivots', () => {
  assert.equal(
    digest([sequence, cues]),
    '7cd7e1efb16071aaa80cf5b2f8d63fe5b42c3b6b237600c393efb22f413f7dae',
  );
  const calls = [],
    ctx = {
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      fillRect() {},
      drawImage: (img, ...args) => calls.push(args),
    };
  for (const [, layers] of sequence) {
    drawStory(ctx, null, layers);
    const expected = layers
      .filter(([n]) => n >= 0)
      .map(([n, x, y, w, h]) => [
        ...sprites[n],
        (w * storyScale) / 2,
        (h * storyScale) / 2,
        x,
        y,
        w,
        h,
      ]);
    assert.deepEqual(calls.splice(0), expected);
  }
});
