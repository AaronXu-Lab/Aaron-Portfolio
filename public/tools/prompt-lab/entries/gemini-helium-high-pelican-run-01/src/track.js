// Closed undulating coastal boardwalk & island headland loop.
// Bike uses right-handed local coords: +Z forward, +Y up, +X rider-left, -X rider-right.

const TRACK_BASE_RADIUS = 44;
const TRACK_SAMPLES = 512;

export const TRACK_HALF_WIDTH = 2.65;

function rawPoint(theta) {
  const r =
    TRACK_BASE_RADIUS +
    3.6 * Math.sin(2 * theta + 0.4) -
    2.1 * Math.cos(3 * theta - 0.2) +
    1.1 * Math.sin(5 * theta + 1.0);
  const x = r * Math.cos(theta);
  const z = r * Math.sin(theta);
  // Gentle coastal elevation: low timber boardwalk over cove (~1.25m), rising to bluff (~3.2m)
  const y =
    1.95 +
    0.82 * Math.sin(theta + 0.85) +
    0.34 * Math.cos(2 * theta - 0.4) +
    0.16 * Math.sin(3 * theta + 1.3);
  return { x, y, z, r };
}

// Precompute arc-length table for constant-speed traversal with zero stretching
const table = [];
let totalLength = 0;

for (let i = 0; i <= TRACK_SAMPLES; i++) {
  const theta = (i / TRACK_SAMPLES) * Math.PI * 2;
  const p = rawPoint(theta);
  if (i > 0) {
    const prev = table[i - 1];
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    const dz = p.z - prev.z;
    totalLength += Math.hypot(dx, dy, dz);
  }
  table.push({ theta, s: totalLength, x: p.x, y: p.y, z: p.z, r: p.r });
}

export const TRACK_LENGTH = totalLength;

export function wrapS(s) {
  const m = s % TRACK_LENGTH;
  return m < 0 ? m + TRACK_LENGTH : m;
}

export function thetaAtS(s) {
  const ws = wrapS(s);
  let lo = 0;
  let hi = TRACK_SAMPLES;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid].s <= ws) lo = mid;
    else hi = mid;
  }
  const a = table[lo];
  const b = table[hi];
  const span = Math.max(1e-6, b.s - a.s);
  const t = (ws - a.s) / span;
  return a.theta + (b.theta - a.theta) * t;
}

export function isBridgeSection(y) {
  // Lower coastal sections span the turquoise water as wooden boardwalk piers
  return y < 2.25;
}

export function sampleTrack(s) {
  const eps = 0.25;
  const th = thetaAtS(s);
  const thPrev = thetaAtS(s - eps);
  const thNext = thetaAtS(s + eps);

  const p = rawPoint(th);
  const p0 = rawPoint(thPrev);
  const p1 = rawPoint(thNext);

  let tx = p1.x - p0.x;
  let ty = p1.y - p0.y;
  let tz = p1.z - p0.z;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;

  const hLen = Math.hypot(tx, tz) || 1;
  const fx = tx / hLen;
  const fz = tz / hLen;

  // Rider-left (+X in bike local frame): up x forward
  const lx = fz;
  const lz = -fx;

  // Curvature estimate for realistic bike lean into turns
  const dtx = p1.x - 2 * p.x + p0.x;
  const dtz = p1.z - 2 * p.z + p0.z;
  const invEps2 = 1 / (eps * eps);
  const signedCurvature = (dtx * lx + dtz * lz) * invEps2;

  const pitch = Math.atan2(ty, Math.hypot(tx, tz));

  return {
    x: p.x,
    y: p.y,
    z: p.z,
    theta: th,
    radius: p.r,
    tx,
    ty,
    tz,
    fx,
    fz,
    lx,
    lz,
    pitch,
    curvature: signedCurvature,
    isBridge: isBridgeSection(p.y),
  };
}

// Utility to check minimum distance from any (x, z) to track centerline
export function distToTrack(x, z) {
  let minD2 = Infinity;
  let nearestY = 1.9;
  for (let i = 0; i < TRACK_SAMPLES; i += 2) {
    const p = table[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) {
      minD2 = d2;
      nearestY = p.y;
    }
  }
  return { dist: Math.sqrt(minD2), trackY: nearestY };
}
