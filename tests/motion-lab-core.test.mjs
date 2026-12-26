import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, curvePath, frame, presets, sceneSize } from '../public/tools/motion-lab/js/core.js';

test('preview bounds cover steep skew and intermediate rotations', () => {
  const size = sceneSize({ x: -96 }, { x: 96, skewY: 70 }, 64);
  assert.equal(size.width, 256);
  assert.ok(size.height > 239 && size.height < 240);
  const rotated = sceneSize({ skewX: -45 }, { rotate: 180, scale: 200 }, 64);
  assert.equal(rotated.width, Math.hypot(256, 128));
  assert.equal(rotated.height, rotated.width);
});

test('frame padding includes easing beyond either endpoint', () => {
  for (const y of [1.25, -0.25]) {
    const size = sceneSize({ x: -500, scale: 0 }, { x: 500, scale: 100 }, 64, [0, y, 1, y]);
    assert.equal(size.width, 1580);
    assert.equal(size.height, 80);
  }
});

test('curve coordinates invert the vertical axis and preserve overshoot', () => {
  assert.equal(curvePath(presets.Ease), 'M0 100C25 90 25 0 100 0');
  assert.equal(curvePath([0, -0.25, 1, 1.25]), 'M0 100C0 125 100 -25 100 0');
  assert.equal(clamp(-0.1, 0, 1), 0);
  assert.equal(clamp(1.2, 0, 1), 1);
});

test('disabled properties are neutral; zero values are not defaults', () => {
  assert.deepEqual(frame({}), {
    transform: 'translate(0px, 0px) rotate(0deg) skew(0deg, 0deg) scale(1)',
    opacity: 1, borderRadius: '0%',
  });
  assert.deepEqual(frame({ x: -20, y: 10, rotate: 90, skewX: 10, skewY: -5,
    opacity: 0, scale: 0, radius: 50 }), {
    transform: 'translate(-20px, 10px) rotate(90deg) skew(10deg, -5deg) scale(0)',
    opacity: 0, borderRadius: '50%',
  });
});
