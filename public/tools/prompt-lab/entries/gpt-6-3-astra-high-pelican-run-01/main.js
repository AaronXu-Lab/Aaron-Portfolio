import * as T from './lib/three.js'
import { pi, tau, sin, cos, abs, min, max, clamp, V, group, mesh, texture } from './model.js'
import { rider } from './rider.js'
import { prize, spray, soundKit } from './effects.js'
import { alpine } from './alpine.js'

const $ = (id) => document.getElementById(id),
  canvas = $('view')
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(40, 1, 0.15, 199)
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const sun = new T.DirectionalLight(0xffefd7, 2.02)
sun.position.set(4, 8, 4)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -3.9, right: 3.9, bottom: -3.9, top: 3.9, near: 0.5, far: 22 })
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.normalBias = 0.013
sun.shadow.bias = -0.0004
sun.shadow.radius = 2.4
sun.target.position.y = 1.75
const rim = new T.DirectionalLight(0xfff7ed, 1.42)
rim.position.set(-3, 4, -4)
scene.add(sun, sun.target, rim, new T.HemisphereLight(0xdeeeff, 0xc5dafe, 1.79))
const world = alpine(scene),
  pelican = rider(scene)
const gradient = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ffffffff')
  g.addColorStop(0.53, '#ffffff60')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
})
const shadow = group(scene)
for (const x of [0, -0.98, 0.98]) {
  const plane = mesh(
    shadow,
    new T.PlaneGeometry(x ? 0.96 : 4, x ? 0.37 : 1.34),
    new T.MeshBasicMaterial({
      color: 0x28528b,
      map: gradient,
      transparent: true,
      depthWrite: false,
    }),
    x,
    0.008,
    0,
  )
  plane.rotation.x = -pi / 2
  plane.castShadow = plane.receiveShadow = false
}
const initial = 0.48
let angle = initial,
  pitch = 0.086,
  zoom = 1,
  extent,
  compact
let density = 2,
  slowTime = 0
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas
  compact = clamp((625 - h) / 180, 0, 1)
  renderer.setPixelRatio(min(devicePixelRatio, density, Math.sqrt(2250000 / (w * h))))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  extent = max(3.13, 3.51 - clamp((h - 460) / 400, 0, 0.38), 2.22 / camera.aspect)
  camera.fov = (360 / pi) * Math.atan(extent / 9.5)
  camera.updateProjectionMatrix()
}
resize()
const state = { t: 0, distance: 0, phase: 0.4, boost: 0, ringing: 0, lift: 0, tilt: 0, squash: 0 }
function render() {
  const dist = 9.5 * zoom,
    target = V(0.05, 1.93 + state.lift * 0.48, 0)
  camera.position
    .set(sin(angle) * cos(pitch), sin(pitch), cos(angle) * cos(pitch))
    .multiplyScalar(dist)
    .add(target)
  camera.lookAt(target)
  world(state.distance, state.t, camera, extent)
  pelican(state)
  shadow.children.forEach((m, i) => (m.material.opacity = (i ? 0.63 : 0.26) / (1 + state.lift * 6)))
  // Curve below the corner controls on short screens.
  const starY = 4.4 + 0.085 * sin(state.t * 3.4) - compact * (0.08 + 0.42 * clamp(abs(starX) - 0.15, 0, 1))
  star(
    camera,
    angle,
    starX,
    starY,
    state.t,
    caught ? 0 : (1 - 0.17 * compact) * clamp((3.7 - abs(starX)) * 2, 0, 1),
  )
  renderer.render(scene, camera)
}
const flakes = spray(scene),
  star = prize(scene, gradient),
  sounds = soundKit()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const dialog = $('help'),
  keys = new Set(),
  touches = new Map()
let paused = false,
  last = performance.now(),
  score = 0,
  speed = 5
let takeoff = -2,
  bellTime = -2,
  starX = 5,
  caught = false,
  boostUntil = 0,
  boostPointer = null
let lastTap = -1,
  dragged = false,
  goalAngle = angle,
  goalPitch = pitch,
  goalZoom = zoom
const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k))
function resetView() {
  goalAngle = initial + tau * Math.round((angle - initial) / tau)
  goalPitch = 0.086
  goalZoom = 1
}
function clearInput() {
  keys.clear()
  touches.clear()
  boostPointer = null
  boostUntil = 0
  $('boost').classList.remove('down')
}
function pause(value) {
  if (value === paused) return
  paused = value
  clearInput()
  if (paused) {
    $('record').textContent = '已骑行 ' + Math.floor(state.distance) + ' 米　·　摘到 ' + score + ' 颗星'
    dialog.showModal()
    sounds.wind(0)
  } else {
    dialog.close()
    last = performance.now()
  }
}
function jump() {
  if (paused || state.t - takeoff < 1.02) return
  takeoff = state.t
  sounds.up()
}
function bell() {
  if (paused) return
  bellTime = state.t
  sounds.bell()
}
function audio() {
  const enabled = sounds.toggle()
  $('audio').classList.toggle('on', enabled)
  $('audio').setAttribute('aria-label', enabled ? '关闭声音' : '开启声音')
}
function boost() {
  boostUntil = state.t + 0.61
}
$('pause').onclick = () => pause(true)
$('resume').onclick = () => pause(false)
dialog.oncancel = (e) => {
  e.preventDefault()
  pause(false)
}
$('audio').onclick = audio
$('jump').onpointerdown = (e) => {
  if (e.button === 0) jump()
}
$('jump').onclick = (e) => {
  if (!e.detail) jump()
}
$('boost').onpointerdown = (e) => {
  if (e.button !== 0) return
  boostPointer = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
  boost()
}
$('boost').onclick = (e) => {
  if (!e.detail) boost()
}
$('boost').onlostpointercapture = (e) => {
  if (boostPointer === e.pointerId) boostPointer = null
}
const action = {
  KeyR: resetView,
  Space: jump,
  KeyB: bell,
  KeyM: audio,
  KeyP: () => pause(!paused),
  Escape: () => pause(!paused),
  ShiftLeft: boost,
  ShiftRight: boost,
}
window.addEventListener('keydown', (e) => {
  if (e.key === '+') {
    keys.delete('ShiftLeft')
    keys.delete('ShiftRight')
    boostUntil = 0
  }
  if (
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    (!Object.hasOwn(action, e.code) && !e.code.startsWith('Arrow') && !['Equal', 'Minus'].includes(e.code))
  )
    return
  if (paused && e.code !== 'KeyP' && e.code !== 'Escape') return
  e.preventDefault()
  if (e.repeat) return
  keys.add(e.code)
  action[e.code]?.()
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', clearInput)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput()
    sounds.wind(0)
  }
  last = performance.now()
})
function span() {
  const [a, b] = touches.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || paused) return
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  dragged = touches.size > 1
}
canvas.onpointermove = (e) => {
  const p = touches.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  if (!dragged && Math.hypot(dx, dy) < 4) return
  dragged = true
  const previous = touches.size === 2 ? span() : 0
  p.x = e.clientX
  p.y = e.clientY
  if (touches.size === 1) {
    goalAngle -= dx * 0.009
    goalPitch = clamp(goalPitch + dy * 0.005, -0.048, 0.71)
  } else if (previous) goalZoom = clamp((goalZoom * previous) / max(1, span()), 0.55, 1.43)
}
canvas.onpointerup = (e) => {
  if (!touches.delete(e.pointerId) || dragged) return
  if (state.t - lastTap < 0.32) resetView()
  else bell()
  lastTap = state.t
}
canvas.onpointercancel = (e) => touches.delete(e.pointerId)
canvas.onwheel = (e) => {
  e.preventDefault()
  goalZoom = clamp(goalZoom * Math.exp(e.deltaY * 0.001), 0.55, 1.43)
}
canvas.oncontextmenu = (e) => e.preventDefault()

function collect() {
  caught = true
  score++
  $('count').textContent = String(score).padStart(2, '0')
  if (!reduced.matches)
    $('count').animate([{ transform: 'scale(1.7)', color: '#ffcd1e' }, { transform: 'scale(1)' }], {
      duration: 370,
    })
  sounds.win()
  flakes.burst('stars', V(starX * cos(angle), 4.35, -starX * sin(angle)), 24)
}
function update(dt) {
  const go = boostPointer !== null || keys.has('ShiftLeft') || keys.has('ShiftRight') || boostUntil > state.t
  const b = (state.boost = smooth(state.boost, +go, go ? 5.8 : 3.1, dt))
  speed = 5 + 5 * b
  state.t += dt
  state.distance += speed * dt
  state.phase += dt * (4.9 + 3.8 * b)
  const km = String(Math.round(speed * 3.6))
  if ($('km').textContent !== km) $('km').textContent = km
  $('speed').style.setProperty('--meter', Math.round(speed * 26.8) + 'deg')
  $('boost').classList.toggle('down', go)
  sounds.wind(speed)
  const age = state.t - takeoff,
    u = clamp((age - 0.075) / 0.91, 0, 1)
  if (u === 1 && state.lift > 0) {
    for (const x of [-0.98, 0.98]) flakes.burst('land', V(x, 0.02, 0), 13)
    sounds.land()
  }
  state.lift = 4 * u * (1 - u) * 1.09
  state.tilt = sin(u * tau) * 0.143 + sin(pi * u) * 0.075
  state.squash = max(0, 1 - abs(age - 0.075) * 14, 1 - abs(age - 1.03) * 12)
  state.ringing = sin(pi * clamp((state.t - bellTime) / 0.6, 0, 1))
  $('jump').classList.toggle('down', age < 0.16)
  const turn = +keys.has('ArrowRight') - keys.has('ArrowLeft')
  const rise = +keys.has('ArrowUp') - keys.has('ArrowDown')
  goalAngle += turn * dt * 2.1
  goalPitch = clamp(goalPitch + rise * dt, -0.048, 0.71)
  goalZoom = clamp(goalZoom + dt * (+keys.has('Minus') - keys.has('Equal')), 0.55, 1.43)
  angle = smooth(angle, goalAngle, 15, dt)
  pitch = smooth(pitch, goalPitch, 15, dt)
  zoom = smooth(zoom, goalZoom + (reduced.matches ? 0 : b * 0.085) + state.lift * 0.096, 12, dt)
  // Stars drift in the crosswind, leaving time to react even on narrow screens.
  starX -= dt * (1.78 + 0.73 * b)
  if (starX < -3.8) {
    starX = 4.6
    caught = false
  }
  if (!caught && abs(starX) < 0.89 && state.lift > 0.47) collect()
  flakes.update(dt, speed, state.lift, reduced.matches ? 0 : b)
}
function loop(now) {
  const dt = min(0.067, (now - last) / 1000)
  last = now
  if (!paused) {
    // Reduce fill rate after sustained slow frames, ignoring occasional stalls.
    slowTime = max(0, slowTime + (dt > 0.029 ? dt : -dt * 0.6))
    if (slowTime > 1.3 && renderer.getPixelRatio() > 1.05) {
      density = max(1, renderer.getPixelRatio() * 0.78)
      slowTime = 0
      resize()
    }
    update(dt)
    render()
  }
  requestAnimationFrame(loop)
}
new ResizeObserver(() => {
  resize()
  render()
}).observe(canvas)
render()
if (reduced.matches) pause(true)
requestAnimationFrame(loop)
