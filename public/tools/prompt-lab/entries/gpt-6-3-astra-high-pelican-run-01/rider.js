import * as T from './lib/three.js'
import {
  pi,
  tau,
  sin,
  cos,
  abs,
  max,
  sqrt,
  V,
  group,
  paint,
  mesh,
  ball,
  block,
  between,
  rod,
  tube,
  ring,
  batch,
  loft,
  texture,
} from './model.js'

const white = 0xfff9ed,
  down = 0xe6ebfa,
  black = 0x17203a,
  navy = 0x29375b,
  rubber = 0x192238,
  silver = paint(0xb6d9e7, 0.65),
  red = paint(0xef251e, 0.48),
  wine = 0x990d23,
  gold = paint(0xffae19, 0.55),
  orange = 0xff7811,
  wool = 0xf22222,
  tips = 0x253050,
  sides = [-1, 1]
const axle = 0.61,
  crank = -0.125,
  height = 0.646,
  radius = 0.282
function wheel(parent, x) {
  const w = group(parent, x, axle)
  ring(w, rubber, 0, 0, 0, 0.526, 0.084, 72)
  ring(w, silver, 0, 0, 0, 0.447, 0.024)
  ring(w, navy, 0, 0, 0, 0.423, 0.013)
  for (const s of sides) {
    ring(w, 0xfce1ae, 0, 0, s * 0.064, 0.485, 0.014)
    ring(w, 0x424961, 0, 0, s * 0.079, 0.542, 0.005)
    rod(w, silver, [0, 0, 0], [0, 0, s * 0.135], 0.051)
    rod(w, navy, [0, 0, s * 0.07], [0, 0, s * 0.104], 0.081)
    for (let j = 0; j < 9; j++) {
      const a = ((j + (s > 0 ? 0.5 : 0)) * tau) / 9
      rod(
        w,
        0x7189a6,
        [0.056 * cos(a + s * 0.95), 0.056 * sin(a + s * 0.95), s * 0.08],
        [0.43 * cos(a), 0.43 * sin(a), 0],
        0.007,
        0.007,
        5,
      )
    }
    block(w, gold, 0, 0.335, s * 0.022, 0.042, 0.117, 0.02, 0.009)
  }
  for (let j = 0; j < 44; j++) {
    const a = (j * tau) / 44
    block(w, 0x282f42, 0.599 * cos(a), 0.599 * sin(a), 0, 0.022, 0.052, 0.102).rotation.z = a
  }
  return batch(w)
}
function bicycle(root) {
  const wheels = [wheel(root, -0.98), wheel(root, 0.98)]
  const f = group(root),
    hub = [crank, height, 0],
    seat = [-0.445, 1.29, 0],
    stem = [0.714, 1.352, 0]
  rod(f, red, hub, seat, 0.055)
  rod(f, silver, seat, [-0.51, 1.43, 0], 0.04)
  rod(f, black, [-0.43, 1.26, 0], [-0.46, 1.325, 0], 0.061)
  ball(f, black, -0.487, 1.408, 0, 0.28, 0.081, 0.182)
  tube(f, red, [hub, [0.137, 0.79, 0], [0.56, 1.06, 0], [0.77, 1.19, 0]], 0.065)
  rod(f, white, [0.31, 0.9, 0], [0.455, 0.993, 0], 0.067)
  rod(f, red, seat, stem, 0.044)
  rod(f, white, [0.49, 1.34, 0], [0.6, 1.346, 0], 0.045)
  rod(f, red, [0.786, 1.136, 0], [0.69, 1.414, 0], 0.075)
  rod(f, silver, [0.69, 1.414, 0], [0.647, 1.555, 0], 0.043)
  rod(f, black, [0.647, 1.555, 0], [0.827, 1.578, 0], 0.043)
  tube(
    f,
    silver,
    [
      [0.72, 1.64, -0.47],
      [0.817, 1.64, -0.261],
      [0.82, 1.578, 0],
      [0.817, 1.64, 0.261],
      [0.72, 1.64, 0.47],
    ],
    0.029,
  )
  for (const s of sides) {
    const back = [-0.98, axle, 0.143 * s],
      front = [0.98, axle, 0.136 * s]
    rod(f, red, back, seat, 0.03)
    rod(f, red, back, [crank, height, s * 0.084], 0.036)
    rod(f, silver, front, [0.876, 0.919, 0.136 * s], 0.035)
    tube(
      f,
      red,
      [
        [0.885, 0.89, 0.136 * s],
        [0.81, 1.106, 0.13 * s],
        [0.782, 1.15, 0],
      ],
      0.052,
    )
    for (const x of [-0.98, 0.98]) {
      rod(f, black, [x, axle, s * 0.11], [x, axle, s * 0.168], 0.05)
      rod(f, silver, [x, axle, s * 0.168], [x, axle, s * 0.19], 0.034, 0.034, 6)
    }
    rod(f, black, [0.785, 1.64, s * 0.34], [0.697, 1.64, s * 0.534], 0.049)
    ball(f, red, 0.697, 1.64, s * 0.534, 0.055)
    tube(
      f,
      black,
      [
        [0.85, 1.625, s * 0.37],
        [0.977, 1.433, s * 0.274],
        [0.96, 1.24, s * 0.14],
        [0.84, 1.04, s * 0.138],
      ],
      0.009,
    )
    rod(f, black, [crank, height + s * 0.138, 0.156], [-0.98, axle + s * 0.075, 0.156], 0.015)
  }
  ring(f, black, -0.98, axle, 0.155, 0.073, 0.016, 28)
  // Chrome lamp with a warm glass lens and a brass bell
  ball(f, black, 0.86, 1.349, 0, 0.127, 0.11, 0.11)
  rod(f, silver, [0.918, 1.349, 0], [0.968, 1.349, 0], 0.117, 0.105, 30)
  ball(f, new T.MeshBasicMaterial({ color: 0xfffbce }), 0.969, 1.349, 0, 0.034, 0.092, 0.092)
  rod(f, black, [0.816, 1.628, 0.245], [0.816, 1.708, 0.245], 0.043)
  ball(f, gold, 0.816, 1.717, 0.245, 0.086, 0.071, 0.086)
  ball(f, black, 0.816, 1.788, 0.245, 0.019)
  batch(f)
  const gear = group(root, crank, height)
  ring(gear, black, 0, 0, 0.156, 0.131, 0.025, 38)
  ring(gear, silver, 0, 0, 0.18, 0.131, 0.008, 38)
  rod(gear, black, [0, 0, -0.175], [0, 0, 0.175], 0.069)
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    rod(gear, navy, [0, 0, 0.156], [0.12 * cos(a), 0.12 * sin(a), 0.156], 0.022)
  }
  for (const s of sides) {
    rod(gear, silver, [0, 0, s * 0.193], [s * radius, 0, s * 0.193], 0.031)
    ball(gear, black, 0, 0, s * 0.199, 0.046, 0.046, 0.022)
    rod(gear, navy, [s * radius, 0, s * 0.19], [s * radius, 0, s * 0.35], 0.025)
  }
  batch(gear)
  return (distance, phase) => {
    for (const w of wheels) w.rotation.z = -distance / axle
    gear.rotation.z = -phase
  }
}

function pelicanHead(body) {
  const head = group(body, 0.015, 3.075)
  const skull = group(head)
  ball(skull, white, 0, 0, 0, 0.617, 0.628, 0.583)
  ball(skull, white, 0.038, -0.183, 0, 0.562, 0.443, 0.57)
  // Upper mandible, dark smile, flexible lower pouch and hooked tip.
  loft(skull, 0x7a2d20, [
    [0.245, -0.145, 0, 0],
    [0.448, -0.148, 0.092, 0.404],
    [0.81, -0.187, 0.046, 0.313],
    [1.563, -0.222, 0.029, 0.156],
    [1.761, -0.231, 0, 0],
  ])
  loft(skull, paint(0xffb322, 0.24), [
    [0.25, -0.097, 0, 0],
    [0.452, -0.07, 0.13, 0.404],
    [0.62, -0.04, 0.117, 0.382],
    [1.09, -0.112, 0.078, 0.266],
    [1.567, -0.155, 0.067, 0.179],
    [1.716, -0.18, 0.079, 0.12],
    [1.763, -0.231, 0.054, 0.065],
    [1.75, -0.292, 0, 0],
  ])
  const jaw = group(head)
  loft(jaw, paint(0xff7511, 0.09), [
    [0.213, -0.16, 0, 0],
    [0.389, -0.26, 0.169, 0.385],
    [0.633, -0.397, 0.24, 0.393],
    [0.92, -0.44, 0.24, 0.332],
    [1.227, -0.381, 0.154, 0.254],
    [1.577, -0.284, 0.044, 0.154],
    [1.733, -0.239, 0.011, 0.045],
    [1.75, -0.238, 0, 0],
  ])
  const eyes = []
  for (const s of sides) {
    ball(skull, 0xb95a1d, 0.747, -0.021, s * 0.325, 0.039, 0.017, 0.021, -0.14)
    ball(skull, 0xffb19a, 0.114, -0.155, s * 0.557, 0.116, 0.059, 0.02).rotation.y = s * 0.22
    const eye = group(head, 0.308, 0.04, s * 0.493)
    eye.rotation.y = s * 0.55
    ball(eye, paint(0x101328, 0.42), 0, 0, 0, 0.085, 0.116, 0.051)
    ball(eye, new T.MeshBasicMaterial({ color: 0xffffff }), 0.028, 0.052, s * 0.044, 0.024)
    eyes.push(eye)
  }
  const helmet = group(skull, -0.042, 0.203)
  helmet.rotation.z = 0.117
  for (const [r, c, level] of [
    [0.677, 0xa71624, -0.017],
    [0.688, red, 0.018],
  ]) {
    const m = mesh(helmet, new T.SphereGeometry(r, 52, 22, 0, tau, 0, pi * 0.5), c, 0, level, 0)
    m.scale.set(1, 0.873, 0.94)
  }
  ball(helmet, red, 0.478, 0.028, 0, 0.353, 0.051, 0.465)
  ball(helmet, wine, 0.505, -0.002, 0, 0.32, 0.034, 0.453)
  for (const [z, width] of [
    [0, 0.136],
    [0.207, 0.024],
    [-0.207, 0.024],
  ]) {
    const stripe = mesh(
      helmet,
      new T.SphereGeometry(0.694, 48, 8, 0, pi, pi / 2 + z - width, width * 2),
      white,
      0,
      0.019,
      0,
    )
    stripe.rotation.x = -pi / 2
    stripe.scale.set(1, 0.94, 0.873)
  }
  // Ear protectors with inset race numbers
  const label = texture(128, 128, (ctx) => {
    ctx.fillStyle = '#fff5d8'
    ctx.fillRect(0, 0, 128, 128)
    ctx.font = 'italic 1000 69px Arial'
    ctx.fillStyle = '#212c49'
    ctx.textAlign = 'center'
    ctx.fillText('07', 62, 89)
  })
  const badge = new T.MeshPhongMaterial({ map: label })
  for (const s of sides) {
    tube(
      helmet,
      black,
      [
        [-0.24, 0.018, s * 0.58],
        [-0.141, -0.284, s * 0.542],
        [-0.02, -0.665, s * 0.311],
      ],
      0.045,
    )
    ball(helmet, red, -0.275, -0.02, s * 0.528, 0.244, 0.24, 0.119)
    rod(helmet, wine, [-0.275, -0.02, s * 0.613], [-0.275, -0.02, s * 0.65], 0.165, 0.165, 36)
    mesh(helmet, new T.CircleGeometry(0.143, 40), badge, -0.275, -0.02, s * 0.652).rotation.y = s < 0 ? pi : 0
    // ventilation slots
    for (let i = 0; i < 3; i++) {
      const x = -0.38 + 0.129 * i
      const z = 0.94 * sqrt(0.69 ** 2 - x * x - 0.34 ** 2)
      const vent = ball(helmet, 0x74172a, x, 0.31, s * z, 0.035, 0.066, 0.015, -0.26)
      vent.rotation.y = s * x * 1.75
      vent.rotation.x = -s * 0.6
    }
  }
  batch(skull)
  return (t, phase, boost, ringing, air) => {
    head.position.y = 3.075 + 0.033 * sin(phase * 2 - 0.9) + 0.045 * air
    head.rotation.y = 0.075 * sin(t * 1.5) - 0.37 * ringing
    head.rotation.z = 0.028 * sin(phase * 2) - 0.084 * boost + 0.13 * ringing + 0.07 * air
    jaw.rotation.z = -0.144 * ringing - 0.044 * air
    const blink = minPulse((t % 4.1) - 1.9) + minPulse((t % 7.6) - 5)
    for (const e of eyes) e.scale.y = max(0.065, 1 - blink)
  }
}
function minPulse(x) {
  return max(0, 1 - abs(x) * 10)
}
// Two ribbons with a rounded rectangular cross-section. Move the original
// vertices every frame so the stripes and fabric bend together.
function scarf(body, side) {
  const length = side === 1 ? 1.39 : 1.115
  const ribbon = group(body, -0.52, 2.47, side * 0.185)
  const geo = new T.CylinderGeometry(1, 1, length, 14, 42, false)
  geo.rotateZ(pi / 2)
  geo.translate(-length * 0.5, 0, 0)
  const colors = [],
    attr = geo.attributes.position,
    base = attr.array.slice()
  for (let i = 0; i < attr.count; i++) {
    const u = -attr.getX(i) / length
    new T.Color((u > 0.72 && u < 0.78) || (u > 0.83 && u < 0.9) ? white : wool).toArray(colors, i * 3)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh(ribbon, geo, new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide }))
  return (t, b) => {
    for (let i = 0; i < attr.count; i++) {
      const j = i * 3,
        u = -base[j] / length,
        v = base[j + 1],
        w = base[j + 2]
      const wave = sin(7 * u - 6 * t + side) * (0.09 + b * 0.045)
      attr.setXYZ(
        i,
        base[j],
        v * 0.105 + u * (wave + 0.094 * side + 0.22 * b),
        w * 0.035 + 0.083 * sin(5 * u - t * 4) * u,
      )
    }
    attr.needsUpdate = true
    geo.computeVertexNormals()
  }
}
function leg(root, s) {
  const foot = group(root)
  block(foot, black, 0.048, -0.082, 0, 0.216, 0.053, 0.207, 0.021)
  block(foot, gold, 0.048, -0.082, s * 0.107, 0.126, 0.027, 0.007)
  ball(foot, orange, 0.012, 0.015, 0, 0.121, 0.084, 0.099)
  for (let j = -1; j <= 1; j++) {
    ball(foot, orange, 0.124, 0.003, j * 0.067, 0.142 - 0.029 * abs(j), 0.061, 0.067, -0.072).rotation.y =
      -j * 0.265
  }
  batch(foot)
  const thigh = rod(root, white, [0, 0, 0], [0, 1, 0], 0.168, 0.093, 20)
  const shin = rod(root, orange, [0, 0, 0], [0, 1, 0], 0.06, 0.077, 16)
  const knee = ball(root, white, 0, 0, 0, 0.097)
  return (phase, bob) => {
    const x = crank + s * radius * cos(phase),
      y = height - s * radius * sin(phase)
    foot.position.set(x - 0.048, y + 0.083, s * 0.343)
    foot.rotation.z = -0.112 * s * cos(phase) - 0.024
    const hip = V(-0.361, 1.609 + bob, s * 0.34),
      ankle = foot.position
    const d = ankle.clone().sub(hip)
    const bend = sqrt(max(0.001, 0.612 ** 2 - d.lengthSq() * 0.25))
    knee.position
      .copy(hip)
      .lerp(ankle, 0.5)
      .addScaledVector(V(-d.y, d.x, 0).normalize(), bend)
    between(thigh, hip, knee.position)
    between(shin, ankle, knee.position)
  }
}
export function rider(scene) {
  const pivot = group(scene, 0, 0.61),
    root = group(pivot, 0, -0.61)
  const bike = bicycle(root),
    legs = sides.map((s) => leg(root, s))
  const body = group(root),
    trunk = group(body)
  ball(trunk, white, -0.433, 1.986, 0, 0.794, 0.569, 0.538, 0.21)
  ball(trunk, white, -0.135, 2.309, 0, 0.458, 0.595, 0.438, -0.285)
  for (let j = -1; j <= 1; j++) {
    ball(trunk, tips, -1.147, 2.033, j * 0.113, 0.437, 0.105, 0.106, -0.215).rotation.y = j * 0.28
    ball(trunk, down, -1.044, 2.069, j * 0.138, 0.36, 0.157, 0.127, -0.16).rotation.y = j * 0.25
  }
  for (const s of sides) {
    // Folded shoulders, overlapping primary feathers and black wing tips
    const wing = group(trunk, -0.521, 2.14, s * 0.412)
    wing.rotation.z = -0.354
    ball(wing, down, 0.302, -0.063, s * 0.069, 0.563, 0.237, 0.123)
    for (let i = 0; i < 3; i++) {
      const y = 0.102 - i * 0.119
      ball(wing, tips, 0.941 - 0.065 * i, y, s * 0.066, 0.427, 0.09, 0.095, 0.023 * i)
      ball(wing, navy, 0.714 - 0.064 * i, y + 0.009, s * 0.105, 0.341, 0.097, 0.093)
      ball(wing, white, 0.447 - 0.066 * i, y + 0.009, s * 0.122, 0.35, 0.131, 0.107)
    }
    ball(wing, white, 0.088, 0.035, s * 0.039, 0.433, 0.291, 0.194, 0.076)
  }
  const collar = group(trunk, -0.126, 2.501)
  collar.rotation.z = 0.055
  ball(collar, 0xc31021, 0, -0.039, 0, 0.512, 0.147, 0.49)
  ball(collar, wool, 0, 0.033, 0, 0.512, 0.122, 0.491, 0.056)
  ball(collar, wool, -0.424, -0.024, 0.156, 0.163, 0.154, 0.149)
  batch(trunk)
  const head = pelicanHead(body),
    tails = sides.map((s) => scarf(body, s))
  return ({ t, distance, phase, boost, lift, tilt, squash, ringing }) => {
    pivot.position.y = 0.61 + lift
    pivot.rotation.z = tilt
    pivot.rotation.x = 0.025 * sin(phase)
    const bob = 0.019 * sin(phase * 2) - 0.079 * squash
    body.position.set(0.023 * boost, bob, 0.027 * sin(phase))
    body.rotation.z = -0.017 * boost
    bike(distance, phase)
    for (const l of legs) l(phase, bob)
    head(t, phase, boost, ringing, lift)
    for (const f of tails) f(t + distance * 0.062, boost)
  }
}
