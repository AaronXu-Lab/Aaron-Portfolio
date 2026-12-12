import * as T from './lib/three.js'

export const pi = Math.PI,
  tau = 2 * pi,
  { sin, cos, abs, max, min, sqrt } = Math
export const clamp = (v, a, b) => max(a, min(b, v))
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const paints = new Map()
export function paint(color, shine = 0) {
  const key = color + '_' + shine
  if (!paints.has(key))
    paints.set(
      key,
      new T.MeshPhongMaterial({
        color,
        specular: new T.Color(1, 1, 1).multiplyScalar(0.015 + shine * 0.34),
        shininess: 12 + shine * 50,
      }),
    )
  return paints.get(key)
}
export function mesh(p, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat.isMaterial ? mat : paint(mat))
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  p.add(m)
  return m
}
const sphere = new T.SphereGeometry(1, 32, 22),
  small = new T.SphereGeometry(1, 14, 10)
export function ball(p, mat, x, y, z, a, b = a, c = a, angle = 0) {
  const m = mesh(p, max(a, b, c) > 0.19 ? sphere : small, mat, x, y, z)
  m.scale.set(a, b, c)
  m.rotation.z = angle
  return m
}
export function block(p, mat, x, y, z, a, b, c, r = 0) {
  return mesh(p, r ? new T.RoundedBoxGeometry(a, b, c, 2, r) : new T.BoxGeometry(a, b, c), mat, x, y, z)
}
const up = V(0, 1, 0)
export function between(m, a, b) {
  m.position.copy(a).lerp(b, 0.5)
  const d = b.clone().sub(a)
  m.scale.y = d.length()
  m.quaternion.setFromUnitVectors(up, d.normalize())
  return m
}
export function rod(p, mat, a, b, r, top = r, n = 12) {
  return between(mesh(p, new T.CylinderGeometry(top, r, 1, n), mat), V(...a), V(...b))
}
export function tube(p, mat, pts, r, n = 20) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => V(...v))), n, r, 10), mat)
}
export function ring(p, mat, x, y, z, r, t, n = 56) {
  return mesh(p, new T.TorusGeometry(r, t, 12, n), mat, x, y, z)
}
// Bake rigid assemblies by finish. Moving joints stay separate.
export function batch(p, shadows = true) {
  const groups = new Map()
  p.updateWorldMatrix(true, true)
  const inverse = p.matrixWorld.clone().invert()
  p.traverse((m) => {
    if (!m.isMesh) return
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld))
    const mat = m.material
    const key = mat.map || mat.isMeshBasicMaterial ? mat : mat.shininess
    if (typeof key === 'number') {
      const colors = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) mat.color.toArray(colors, i)
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geo.deleteAttribute('uv')
    }
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(geo)
  })
  p.clear()
  for (const [key, geos] of groups) {
    const mat =
      typeof key === 'number'
        ? new T.MeshPhongMaterial({
            vertexColors: true,
            shininess: key,
            specular: new T.Color(1, 1, 1).multiplyScalar(0.015 + (key - 12) * 0.0068),
          })
        : key
    const m = mesh(p, T.mergeGeometries(geos), mat)
    m.receiveShadow = m.castShadow = shadows
  }
  return p
}
// Smooth cross sections along the x axis, each station gives x, y, half height and breadth.
export function loft(p, mat, rows, steps = 32, sides = 28) {
  const curve = new T.CatmullRomCurve3(
    rows.map(([x, y, h]) => V(x, y, h)),
    false,
    'catmullrom',
  )
  const width = new T.CatmullRomCurve3(
    rows.map(([x, y, h, w]) => V(x, w, 0)),
    false,
    'catmullrom',
  )
  const pos = [],
    indices = []
  for (let i = 0; i <= steps; i++) {
    const { x, y, z: h } = curve.getPoint(i / steps),
      w = width.getPoint(i / steps).y
    for (let j = 0; j < sides; j++) {
      const a = (tau * j) / sides
      pos.push(x, y + cos(a) * max(0.001, h), sin(a) * max(0.001, w))
      const k = i * sides + j,
        l = i * sides + ((j + 1) % sides)
      if (i < steps) indices.push(k, l, k + sides, l, l + sides, k + sides)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(p, geo, mat)
}
export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
