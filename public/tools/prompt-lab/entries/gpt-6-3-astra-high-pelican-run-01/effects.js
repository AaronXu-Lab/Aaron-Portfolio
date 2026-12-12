import * as T from './lib/three.js'
import { pi, tau, sin, cos, V, group, mesh, ball, paint } from './model.js'

// A bevelled, rounded five-point star. The highlight stays on its face as it spins.
export function prize(scene, gradient) {
  const star = group(scene),
    core = group(star)
  const shape = new T.Shape()
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = pi / 2 + (i * pi) / 5,
      r = i % 2 ? 0.152 : 0.293
    return new T.Vector2(cos(a) * r, sin(a) * r)
  })
  for (let i = 0; i < 10; i++) {
    const p = points[i],
      a = p.clone().lerp(points[(i + 9) % 10], 0.21),
      b = p.clone().lerp(points[(i + 1) % 10], 0.21)
    if (!i) shape.moveTo(a.x, a.y)
    else shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(p.x, p.y, b.x, b.y)
  }
  shape.closePath()
  const geom = new T.ExtrudeGeometry(shape, {
    depth: 0.052,
    bevelThickness: 0.048,
    bevelSize: 0.046,
    bevelSegments: 4,
    curveSegments: 5,
  })
  const gem = mesh(core, geom, paint(0xffad04, 0.89), 0, 0, -0.026)
  const face = mesh(core, geom, new T.MeshBasicMaterial({ color: 0xffdf26 }), 0, 0.01, 0.016)
  face.scale.set(0.883, 0.883, 0.91)
  for (const m of [gem, face]) m.castShadow = m.receiveShadow = false
  const aura = mesh(
    star,
    new T.PlaneGeometry(1.35, 1.35),
    new T.MeshBasicMaterial({
      color: 0xffeb70,
      transparent: true,
      depthWrite: false,
      map: gradient,
      opacity: 0.72,
    }),
  )
  aura.castShadow = aura.receiveShadow = false
  const glints = []
  for (let i = 0; i < 5; i++) {
    const g = group(star)
    for (const s of [0, 1]) {
      const ray = ball(
        g,
        new T.MeshBasicMaterial({ color: 0xfffffa }),
        0,
        0,
        0,
        0.015,
        0.084,
        0.015,
        (s * pi) / 2,
      )
      ray.castShadow = false
    }
    glints.push(g)
  }
  return (camera, angle, x, y, t, size) => {
    star.visible = size > 0.01
    if (!star.visible) return
    star.position.set(x * cos(angle), y, -x * sin(angle))
    star.quaternion.copy(camera.quaternion)
    star.scale.setScalar(size)
    core.rotation.y = 0.59 * sin(4 * t)
    core.rotation.z = 0.14 * sin(5 * t)
    glints.forEach((g, i) => {
      const a = (i * tau) / 5 + t
      g.position.set(0.426 * cos(a), 0.397 * sin(a), 0.1)
      g.scale.setScalar(0.62 + 0.43 * sin(8 * t + i * 4))
    })
  }
}

export function spray(scene) {
  const particles = [],
    maxCount = 120,
    dummy = new T.Object3D()
  const bits = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), maxCount)
  bits.frustumCulled = false
  scene.add(bits)
  let debt = 0
  function burst(kind, pos, count) {
    for (let i = 0; i < count; i++) {
      const gold = kind === 'stars',
        landing = kind === 'land',
        s = Math.random()
      const velocity = V(
        gold ? (s - 0.5) * 4 : -s * 2,
        (gold ? 4 : landing ? 3 : 1.8) * Math.random(),
        (Math.random() - 0.5) * (gold ? 3 : 1.65),
      )
      const p = {
        pos: pos.clone(),
        velocity,
        size: (0.024 + s * 0.055) * (gold ? 1.5 : 1),
        time: 0,
        life: gold ? 0.68 : 0.31 + Math.random() * 0.22,
        gold,
        color: new T.Color(gold ? (i % 2 ? 0xffcb02 : 0xff8523) : i % 3 ? 0xffffff : 0xd5eeff),
      }
      particles.push(p)
    }
  }
  // Thin slivers of spindrift stretch into streaks at sprint speed.
  const wind = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 4),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
    32,
  )
  wind.frustumCulled = false
  scene.add(wind)
  let distance = 0
  function update(dt, speed, lift, boost) {
    wind.visible = boost > 0.08
    if (wind.visible) {
      distance += dt * speed
      wind.material.opacity = 0.76 * boost
      dummy.rotation.set(0, 0, 0)
      for (let i = 0; i < wind.count; i++) {
        const x = 5 - ((distance * 1.46 + i * 3.742) % 10)
        dummy.position.set(x, 0.24 + ((i * 1.628) % 4.5), i % 2 ? 1.86 : -1.83)
        dummy.scale.set((0.11 + (i % 4) * 0.05) * boost, 0.009, 0.009)
        dummy.updateMatrix()
        wind.setMatrixAt(i, dummy.matrix)
      }
      wind.instanceMatrix.needsUpdate = true
    }
    if (lift < 0.01) debt += dt * speed * 5.4
    if (debt >= 1) {
      burst('trail', V(-1.02, 0.047, 0), Math.floor(debt))
      debt %= 1
    }
    let n = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.time += dt
      if (p.time >= p.life || n === maxCount) {
        particles.splice(i, 1)
        continue
      }
      p.velocity.y -= dt * 6
      p.pos.addScaledVector(p.velocity, dt)
      if (!p.gold) p.pos.x -= dt * speed * 0.69
      dummy.position.copy(p.pos)
      const r = p.size * (1 - p.time / p.life)
      dummy.scale.set(r, p.gold ? r * 1.9 : r, r)
      dummy.rotation.set(p.time * 7, p.time * 5, i + p.time * 9)
      dummy.updateMatrix()
      bits.setMatrixAt(n, dummy.matrix)
      bits.setColorAt(n++, p.color)
    }
    bits.count = n
    bits.instanceMatrix.needsUpdate = true
    if (n) bits.instanceColor.needsUpdate = true
  }
  return { update, burst }
}

// Synthesised sounds only. Create the audio graph on the first sound gesture.
export function soundKit() {
  let ctx,
    master,
    air,
    enabled = false
  function tone(f, delay, duration, volume, end = f) {
    if (!enabled) return
    const osc = ctx.createOscillator(),
      env = ctx.createGain(),
      at = ctx.currentTime + delay
    osc.frequency.setValueAtTime(f, at)
    osc.frequency.exponentialRampToValueAtTime(end, at + duration)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(volume, at + 0.009)
    env.gain.exponentialRampToValueAtTime(0.00001, at + duration)
    osc.connect(env).connect(master)
    osc.start(at)
    osc.stop(at + duration)
  }
  function bell() {
    for (const at of [0, 0.118]) {
      tone(1290, at, 0.86, 0.098)
      tone(2621, at, 0.44, 0.038)
      tone(3530, at, 0.2, 0.012)
    }
  }
  function toggle() {
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.connect(ctx.destination)
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 660
      air = ctx.createGain()
      air.gain.value = 0
      noise.buffer = buffer
      noise.loop = true
      noise.connect(filter).connect(air).connect(master)
      noise.start()
    }
    ctx.resume()
    enabled = !enabled
    master.gain.setTargetAtTime(+enabled, ctx.currentTime, 0.02)
    if (enabled) bell()
    return enabled
  }
  return {
    toggle,
    bell,
    win: () => [880, 1108, 1318, 1760].forEach((f, i) => tone(f, i * 0.058, 0.34, 0.077)),
    up: () => tone(382, 0, 0.31, 0.115, 1000),
    land: () => tone(140, 0, 0.18, 0.084, 40),
    wind: (speed) => {
      if (enabled) air.gain.setTargetAtTime(speed * 0.013, ctx.currentTime, 0.12)
    },
  }
}
