// Replaced by compiler/site.py. Only complete, verified versions can activate.
const version = 'a48774bb564dec07'
const files = {"./":{"sha":"1ed123b2befa8e8e7ac226575817ebb36afba215ad01af234837635692423e28","size":4424},"app-e92ac8883495.js":{"sha":"e92ac888349535a4176c00d83e5ddf03a685fb0354713429e656ee4c0d8643be","size":79132},"card-track.webp":{"sha":"5727359cfbc733f9651ecaa4179124beca69e8e366dbdd802be55c98b015fcfa","size":51800},"credits.txt":{"sha":"3525c292e23d068c88fc7d728b368d037b525f720a0529b5cbd41eb34dcd6b20","size":7615},"effects-8139ac5e04dc.bin":{"sha":"8139ac5e04dc4b967a79d6746c23601189c9d36ec4bcd34e26084b348de5044d","size":1378473},"engine-7a7a566a7db2.bin":{"sha":"7a7a566a7db2e2e28024c870b2e5ecd7a3b7dc854022897c158cf511e3867833","size":5257424},"events-887d12eea1bc.bin":{"sha":"887d12eea1bc12215bd09aeb56fc9acf624954dc07189a254e3736867350ed3f","size":19519},"icon-512.png":{"sha":"7540083324c03bf3a6261b28f55f06e1940f2733bb9de9fdfb3f56bab10e5962","size":320550},"icon.png":{"sha":"d50a90e7fdc29ba364d0064fd210682752f1cc60f33db4c35e48b3e35e2e7e0e","size":62549},"layout-0f6d97aa91ef.bin":{"sha":"0f6d97aa91ef94ce30782859b4ac914e4d5d1a4aa5a4cae3c6b9cea01892e9b6","size":3235782},"manifest.webmanifest":{"sha":"eac9133201b0dbb4f570e76ac5538ca8d38dde721d0caeb311aaf2ac2a85c12d","size":793},"music-47353407816d.bin":{"sha":"47353407816dfb37e4a4178a573efe758d780975bcedbe48c2d69ff5b9225bfe","size":4070300},"style-a19e65c6e2cd.css":{"sha":"a19e65c6e2cd11301cecd98fa00003e0b0be38d2b41e53302a59309f8729f273","size":7467},"valley-adb80f485434.bin":{"sha":"adb80f485434bef607db60b1629f76dc920cc1717cbeda769598cfb789d7217c","size":12427539}}
const scope = self.registration.scope
const shell = 'gbod-shell-' + version
const payload = 'gbod-data-6579c2ea89b3ff62'
const url = (name) => new URL(name, scope).href
const bucket = (name) => (name.endsWith('.bin') ? payload : shell)
const pageKey = './'
const release = Object.keys(files)
const expectedScript = release.find((x) => x.startsWith('app-'))
const paths = new Map(release.map((n) => [url(n), n]))
paths.set(url('index.html'), pageKey)

async function valid(response, name) {
  if (!response?.ok || response.type === 'opaque' || response.redirected) return false
  if (name === pageKey) {
    // The hosting service may append a web analytics tag to HTML.
    const html = await response.text()
    return html.includes('./' + expectedScript) && html.includes('id="game"')
  }
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength !== files[name].size) return false
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return (
    Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') === files[name].sha
  )
}
async function download(name, cache) {
  const target = url(name)
  const local = await cache.match(target)
  if (local && (await valid(local, name))) return
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 400 * i))
    try {
      const response = await fetch(target, { cache: 'no-cache', credentials: 'same-origin' })
      if (!(await valid(response.clone(), name))) continue
      await cache.put(target, response)
      return
    } catch (error) {
      if (i === 2) throw error
    }
  }
  throw Error('Incomplete game resource: ' + name)
}
async function populate() {
  const small = await caches.open(shell),
    large = await caches.open(payload)
  // The first page has already fetched the payload for WebAssembly. Reuse it.
  // Keep peak memory bounded when checking large audio and scenery archives.
  await Promise.all(release.filter((n) => bucket(n) === shell).map((n) => download(n, small)))
  for (const n of release.filter((n) => bucket(n) === payload)) await download(n, large)
}
self.addEventListener('install', (event) => event.waitUntil(populate().then(() => self.skipWaiting())))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (
          (name.startsWith('gbod-shell-') || name.startsWith('gbod-data-')) &&
          name !== shell &&
          name !== payload
        )
          await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (!['gbod:status', 'gbod:repair'].includes(event.data) || !event.ports[0]) return
  event.waitUntil(
    (async () => {
      if (event.data === 'gbod:repair') {
        try {
          await populate()
        } catch {
          event.ports[0].postMessage({ script: expectedScript, ready: false })
          return
        }
      }
      const available = await Promise.all(
        release.map(async (n) => {
          const cache = await caches.open(bucket(n))
          return !!(await cache.match(url(n)))
        }),
      )
      event.ports[0].postMessage({ script: expectedScript, ready: available.every(Boolean) })
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const u = new URL(req.url)
  if (!u.href.startsWith(scope)) return
  u.search = ''
  u.hash = ''
  const name = paths.get(u.href)
  if (!name) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(bucket(name)),
        key = url(name)
      // A new release is discovered on online navigation. Never replace the
      // previous cached HTML independently of the set it was built with.
      if (name === pageKey && req.mode === 'navigate') {
        try {
          const live = await fetch(req, { signal: AbortSignal.timeout(3500) })
          if (live.ok) return live
        } catch {}
      }
      const saved = await cache.match(key)
      if (saved) return saved
      const response = await fetch(req)
      if (await valid(response.clone(), name)) await cache.put(key, response.clone())
      return response
    })(),
  )
})
