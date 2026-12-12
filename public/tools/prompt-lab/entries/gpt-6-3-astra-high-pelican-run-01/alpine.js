import * as T from './lib/three.js'
import {
  pi,
  tau,
  sin,
  cos,
  abs,
  max,
  min,
  V,
  group,
  mesh,
  ball,
  block,
  rod,
  batch,
  texture,
  clamp,
} from './model.js'

let seed = 982
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const wrap = (x, length) => x - length * Math.floor(x / length + 0.5)
const ice = 0xe2f4ff,
  snow = 0xf6fbff,
  steel = 0x31496d,
  vermilion = 0xf52b1c
function sky(scene) {
  const dome = mesh(
    scene,
    new T.SphereGeometry(150, 36, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
      void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
      void main(){
        vec3 v=normalize(ray);
        float h=smoothstep(-.1,.4,v.y);
        vec3 c=mix(vec3(.83,.965,1.),vec3(.018,.428,.89),pow(h,.67));
        c+=vec3(.22,.125,.05)*pow(max(dot(v,normalize(vec3(-.86,.46,-.55))),0.),6.);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  dome.castShadow = dome.receiveShadow = false
  dome.renderOrder = -1
  // Separate peaks into triangular faces with a jagged snowline and fluted ridges.
  const pos = [],
    colors = []
  function tri(a, b, c, color) {
    pos.push(...a, ...b, ...c)
    const col = new T.Color(color)
    for (let i = 0; i < 3; i++) colors.push(col.r, col.g, col.b)
  }
  for (let layer = 0; layer < 2; layer++)
    for (let i = 0; i < 23; i++) {
      const a = (tau * (i + layer * 0.51)) / 23
      const R = layer ? 46 : 66,
        x = cos(a) * R,
        z = sin(a) * R
      const H = (layer ? 6 : 10) + rand() * 7,
        rad = (layer ? 9 : 13) + rand() * 5
      const top = [x, H, z]
      const rings = [[], [], [], []]
      for (let j = 0; j < 16; j++) {
        const b = (j * tau) / 16,
          r = (j % 2 ? 0.61 : 1) * rad
        const levels = [0.14 + rand() * 0.17, 0.32 + rand() * 0.27, 0.67 + rand() * 0.25, 1.4]
        for (let k = 0; k < 4; k++) {
          const l = levels[k],
            w = r * l * (0.86 + 0.3 * rand())
          rings[k].push([x + w * cos(b) + l * 2, H - l * (H + 2), z + w * sin(b)])
        }
      }
      for (let j = 0; j < 16; j++) {
        const n = (j + 1) % 16
        const light = cos((j * tau) / 16 + (j % 2 ? 1 : -1)) > 0.03
        const rock = layer ? (light ? 0x7ab3d9 : 0x4e88c9) : light ? 0x9ec8eb : 0x649ed8
        const shade = layer ? (light ? 0xeafaff : 0x9ec7f2) : light ? 0xffffff : 0xbfdfff
        tri(top, rings[0][j], rings[0][n], shade)
        for (let k = 1; k < 4; k++) {
          const [a, b, c, d] = [rings[k - 1][j], rings[k - 1][n], rings[k][j], rings[k][n]]
          tri(a, b, c, k === 1 || (k === 2 && j % 3 === 0) ? shade : rock)
          tri(b, c, d, k === 1 && j % 3 !== 1 ? shade : rock)
        }
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const peaks = mesh(scene, geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }))
  peaks.castShadow = peaks.receiveShadow = false
  const clouds = group(scene),
    puff = new T.SphereGeometry(1, 14, 10)
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16,
      y = 8 + rand() * 10
    for (let k = 0; k < 9; k++) {
      const r = 0.5 + rand() * 1.7
      ball(
        clouds,
        snow,
        cos(a) * 53 + rand() * 8,
        y + rand(),
        sin(a) * 53 + rand() * 5,
        r * 1.51,
        r * 0.95,
        r * 1.39,
      ).geometry = puff
    }
  }
  batch(clouds, false)
  clouds.children[0].material = new T.MeshPhongMaterial({ color: 0xcce3fa, emissive: 0x859bc0, fog: false })
  return (d, camera) => {
    dome.position.copy(camera.position)
    peaks.rotation.y = -d * 0.00183
    clouds.rotation.y = -d * 0.00047
  }
}
function fir(scene) {
  const tree = group(scene)
  rod(tree, 0x536185, [0, 0, 0], [0, 1.7, 0], 0.125, 0.07)
  for (let i = 0; i < 4; i++) {
    const r = 0.95 - i * 0.172,
      h = 0.44 + i * 0.523
    const shape = (color, y, rad, len) => {
      const geo = new T.CylinderGeometry(0.015, rad, len, 14, 4)
      const att = geo.attributes.position
      for (let k = 0; k < att.count; k++) {
        const x = att.getX(k),
          z = att.getZ(k),
          b = Math.atan2(x, z)
        const t = 0.5 - att.getY(k) / len
        const scale = 0.74 + 0.26 * t + 0.038 * cos(7 * b)
        att.setXYZ(k, x * scale, att.getY(k) + 0.08 * cos(7 * b) * t * t, z * scale)
      }
      geo.computeVertexNormals()
      mesh(tree, geo, color, 0, y + len * 0.5, 0).rotation.y = i * 1.5
    }
    shape(0x134c62, h, r, 1.13)
    shape(0xd7eeff, h + 0.196, r * 0.971, 1.02)
  }
  return batch(tree, false)
}
function landscape(scene) {
  const floor = mesh(scene, new T.PlaneGeometry(220, 190), 0xcee8fa, 0, -0.003, 0)
  floor.rotation.x = -pi / 2
  floor.castShadow = false
  // Snow crystals on the piste
  const map = texture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#c0ddf2'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1650; i++) {
      ctx.fillStyle = i % 3 ? '#e4f5ff' : '#accee9'
      ctx.beginPath()
      ctx.ellipse(rand() * w, rand() * h, rand() * 12 + 1, rand() * 2, 0, 0, tau)
      ctx.fill()
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = '#bbe0ff66'
      ctx.fillRect(rand() * w, rand() * h, 80 + rand() * 160, rand() * 3)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(27.5, 23.75)
  map.anisotropy = 4
  floor.material = new T.MeshPhongMaterial({ map, specular: 0x101620 })
  const tree = fir(scene)
  const trees = tree.children[0]
  const grove = new T.InstancedMesh(trees.geometry, trees.material, 134),
    dummy = new T.Object3D()
  tree.removeFromParent()
  scene.add(grove)
  grove.frustumCulled = false
  const coords = []
  for (let i = 0; i < grove.count; i++) {
    const s = i % 2 ? 1 : -1,
      k = i >> 1
    const far = k >= 23
    coords.push([
      rand() * 68,
      s * (far ? 12 + rand() * 14 : 5 + rand() * 6),
      (0.38 + rand() ** 2 * 0.88) * (far ? 1.26 : 1),
      rand() * tau,
    ])
  }
  const chunks = []
  const post = group(scene)
  rod(post, steel, [0, 0, 0], [0, 1.16, 0], 0.032)
  rod(post, vermilion, [0, 0.11, 0], [0, 1.14, 0], 0.044)
  for (let j = 0; j < 2; j++) rod(post, snow, [0, 0.71 + j * 0.24, 0], [0, 0.806 + j * 0.24, 0], 0.046)
  ball(post, snow, 0, 1.155, 0, 0.069, 0.047, 0.069)
  batch(post, false)
  post.removeFromParent()
  for (const s of [-1, 1]) {
    const segment = group(scene)
    for (let j = 0; j < 21; j++) {
      const scale = 0.6 + rand() * 0.6
      const x = rand() * 12 - 6
      const hill = ball(segment, ice, x, -0.29, s * (3.45 + rand()), 1.46 * scale, 0.58 * scale, 1.52 * scale)
      hill.geometry = new T.SphereGeometry(1, 12, 8)
      const bank = ball(segment, snow, x, -0.86, s * (7 + rand() * 1.6), 3, 1.23 + rand(), 3)
      bank.geometry = hill.geometry
    }
    batch(segment, false)
    for (let j = 0; j < 2; j++) {
      const pole = post.clone()
      pole.position.set(-4 + 6 * j, 0, s * 3.08)
      segment.add(pole)
    }
    for (let j = 0; j < 6; j++) {
      const obj = segment.clone()
      scene.add(obj)
      chunks.push([obj, j * 12, s])
    }
    segment.removeFromParent()
  }
  return (d, camera) => {
    map.offset.x = d / 8
    for (const [obj, x, s] of chunks) {
      obj.position.x = wrap(x - d, 72)
      for (const pole of obj.children) {
        if (!pole.isGroup) continue
        pole.scale.y = clamp(1 - camera.position.z * s * 0.32, 0, 1)
        pole.visible = pole.scale.y > 0.01
      }
    }
    // Cull outside the horizontal field before submitting the instanced draw.
    const forward = camera.getWorldDirection(V())
    forward.y = 0
    forward.normalize()
    const limit = Math.tan((camera.fov * pi) / 360) * camera.aspect * 1.4
    let count = 0
    for (let i = 0; i < coords.length; i++) {
      const [x, z, size, a] = coords[i]
      dummy.position.set(wrap(x - d, 68), 0, z)
      const dx = dummy.position.x - camera.position.x,
        dz = z - camera.position.z
      const depth = dx * forward.x + dz * forward.z
      if (depth < 0 || abs(dx * forward.z - dz * forward.x) > depth * limit + 4) continue
      const scale = size * clamp((depth - 7) * 0.44, 0, 1) * clamp((34 - abs(dummy.position.x)) * 0.3, 0, 1)
      if (scale < 0.05) continue
      dummy.rotation.y = a
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      grove.setMatrixAt(count++, dummy.matrix)
    }
    grove.count = count
    grove.instanceMatrix.needsUpdate = true
  }
}
function cableway(scene) {
  // One line of cabins on each side of the pass.
  const cab = group(scene)
  rod(cab, steel, [0, 0, 0], [0, -0.51, 0], 0.046)
  block(cab, steel, 0, 0, 0, 0.41, 0.109, 0.141, 0.042)
  block(cab, vermilion, 0, -1.044, 0, 1.18, 1.21, 0.87, 0.22)
  block(cab, steel, 0, -0.93, 0, 1.193, 0.641, 0.89, 0.132)
  for (const x of [-0.27, 0.27])
    for (const s of [-1, 1]) {
      block(cab, 0x29557c, x, -0.91, 0.439 * s, 0.47, 0.51, 0.044, 0.021)
      block(cab, 0x6bb2db, x + 0.055, -0.83, 0.463 * s, 0.049, 0.324, 0.009).rotation.z = -0.373
    }
  block(cab, snow, 0, -0.481, 0, 1.133, 0.18, 0.872, 0.087)
  block(cab, steel, 0, -1.618, 0, 0.9, 0.116, 0.655, 0.048)
  batch(cab, false)
  cab.children[0].material.fog = false
  cab.removeFromParent()
  const lines = []
  for (const s of [-1, 1]) {
    const line = group(scene)
    const wire = rod(line, steel, [-70, 4.664 * s, 0], [70, -4.664 * s, 0], 0.025)
    wire.castShadow = wire.receiveShadow = false
    const cabins = []
    for (let j = 0; j < 6; j++) {
      const c = cab.clone()
      line.add(c)
      cabins.push(c)
    }
    lines.push({ line, cabins, s })
  }
  return (d, t, extent) => {
    for (const { line, cabins, s } of lines) {
      line.position.set(0, 2.65 + extent * 1.19, s * 9)
      cabins.forEach((c, j) => {
        const x = wrap(j * 14 - 1.1 + (t * 0.69 - d) * 0.76, 84)
        c.position.set(x, (-s * x) / 15, 0)
        c.rotation.z = 0.042 * sin(1.61 * t + j)
      })
    }
  }
}
export function alpine(scene) {
  scene.fog = new T.FogExp2(0xb1dbff, 0.037)
  const heaven = sky(scene),
    ground = landscape(scene),
    cars = cableway(scene)
  const flurry = new T.BufferGeometry()
  const flakes = Array.from({ length: 540 }, () => [rand() * 20, rand() * 15, rand() * 17 - 12])
  const pts = new T.Float32BufferAttribute(new Float32Array(flakes.length * 3), 3)
  flurry.setAttribute('position', pts)
  const sprite = texture(32, 32, (ctx) => {
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.arc(16, 16, 15, 0, tau)
    ctx.fill()
  })
  const snowing = new T.Points(
    flurry,
    new T.PointsMaterial({ size: 0.069, map: sprite, transparent: true, opacity: 0.86, depthWrite: false }),
  )
  snowing.frustumCulled = false
  scene.add(snowing)
  return (d, t, camera, extent) => {
    heaven(d, camera)
    ground(d, camera)
    cars(d, t, extent)
    flakes.forEach(([x, y, z], i) =>
      pts.setXYZ(i, wrap(x - 0.65 * d - t * 0.3, 20), wrap(y - t * 0.84, 15) + 5, z),
    )
    pts.needsUpdate = true
  }
}
