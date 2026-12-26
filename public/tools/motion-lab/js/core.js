export const presets = {
  Linear: [0, 0, 1, 1],
  Ease: [0.25, 0.1, 0.25, 1],
  'Ease In': [0.42, 0, 1, 1],
  'Ease Out': [0, 0, 0.58, 1],
  'Ease In Out': [0.42, 0, 0.58, 1],
};

export function curvePath([x1, y1, x2, y2]) {
  return `M0 100C${100*x1} ${100-100*y1} ${100*x2} ${100-100*y2} 100 0`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Bound the skewed square by its diagonal so rotations also fit mid-flight.
export function sceneSize(start, end, side, curve = presets.Linear) {
  // The easing stays inside its control hull. Pad both ends around the fixed midpoint.
  const overshoot = Math.max(0, -curve[1], -curve[3], curve[1] - 1, curve[3] - 1);
  function distance(axis) {
    return Math.abs((end[axis] ?? 0) - (start[axis] ?? 0));
  }
  const scale = (Math.max(start.scale ?? 100, end.scale ?? 100) + distance('scale') * overshoot) / 100;
  function extent(axis) {
    const peak = Math.max(Math.abs(start[axis] ?? 0), Math.abs(end[axis] ?? 0));
    const degrees = Math.min(89, peak + distance(axis) * overshoot);
    return side * scale * (1 + Math.tan(degrees * Math.PI / 180));
  }
  const w = extent('skewX');
  const h = extent('skewY');
  const diagonal = start.rotate || end.rotate ? Math.hypot(w, h) : 0;
  return {
    width: distance('x') * (1 + 2 * overshoot) + (diagonal || w),
    height: distance('y') * (1 + 2 * overshoot) + (diagonal || h),
  };
}

export function frame({ x = 0, y = 0, rotate = 0, skewX = 0, skewY = 0,
  opacity = 100, scale = 100, radius = 0 }) {
  return {
    transform: `translate(${x}px, ${y}px) rotate(${rotate}deg) skew(${skewX}deg, ${skewY}deg) scale(${scale/100})`,
    opacity: opacity / 100,
    borderRadius: radius + '%',
  };
}
