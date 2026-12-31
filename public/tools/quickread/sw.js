
const bucket='quickread-portfolio-53c4615ad21287'
const urls=["/tools/quickread/aaron-ui.css","/tools/quickread/attention.webp","/tools/quickread/books.webp","/tools/quickread/city.webp","/tools/quickread/example.json","/tools/quickread/icon-192.png","/tools/quickread/icon-512.png","/tools/quickread/","/tools/quickread/logo.svg","/tools/quickread/manifest.webmanifest","/tools/quickread/night.webp","/tools/quickread/ocean.webp","/tools/quickread/safari.js","/tools/quickread/assets/clipboard--w9S9jlg.js","/tools/quickread/assets/index-CIzYdPkL.js","/tools/quickread/assets/index-Co9xsWAQ.css","/tools/quickread/assets/reader-DSnR_4wT.css","/tools/quickread/assets/reader-DV_Fmw1n.js","/tools/quickread/reader/"]
self.addEventListener('install',e=>e.waitUntil(
  caches.open(bucket).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())
))
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('quickread-portfolio-')&&k!==bucket).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
))
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url)
  if(u.origin!==location.origin || e.request.method!=='GET') return
  const path=u.pathname
  if(path.startsWith('/api/quickread/qr-image/')){
    e.respondWith((async()=>{
      const cache=await caches.open('qr-medium-images-v1')
      const saved=await cache.match(e.request)
      if(saved)return saved
      const result=await fetch(e.request)
      if(result.ok && result.headers.get('content-type')?.startsWith('image/')){
        try{
          await cache.put(e.request,result.clone())
          const keys=await cache.keys()
          for(const key of keys.slice(0,Math.max(0,keys.length-150)))await cache.delete(key)
        }catch{}
      }
      return result
    })())
    return
  }
  if(urls.includes(path)) e.respondWith(caches.open(bucket).then(c=>c.match(path)).then(hit=>hit||fetch(e.request)))
})
