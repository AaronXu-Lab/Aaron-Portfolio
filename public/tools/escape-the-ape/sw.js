// Cache only the runtime files for this game.
const root = self.registration.scope;
const family = 'escape-the-ape:' + root + ':';
const version = family + 'c43320cc10c8';
const files = [
  "app.mjs",
  "assets/gem.webp",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icons.svg",
  "assets/jump.webp",
  "assets/jungle.webp",
  "assets/menu.webp",
  "assets/phosphor-LICENSE.txt",
  "assets/sfx/dead_ending1.mp3",
  "assets/sfx/item_balloon.mp3",
  "assets/sfx/item_banana.mp3",
  "assets/sfx/item_jewel.mp3",
  "assets/sfx/item_waterdrop.mp3",
  "assets/sfx/jump_normal.mp3",
  "assets/sfx/jump_perfect.mp3",
  "assets/sfx/jump_set.mp3",
  "assets/sfx/jump_trampoline.mp3",
  "assets/sfx/jump_wall1.mp3",
  "assets/sfx/menu_back.mp3",
  "assets/sfx/menu_choice.mp3",
  "assets/sfx/newrecord.mp3",
  "assets/sfx/obstacle_branch.mp3",
  "assets/sfx/obstacle_mine1.mp3",
  "assets/sky.webp",
  "assets/sprites.webp",
  "assets/start.webp",
  "assets/title.webp",
  "audio.mjs",
  "credits.txt",
  "engine.mjs",
  "icon.webp",
  "index.html",
  "manifest.webmanifest",
  "paint.mjs",
  "sprites.mjs",
  "style.css"
];
const assets = new Set(files.map(path=>new URL(path==='index.html'?'./':path,root).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(family)&&key!==version)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';url.hash='';
  const key=url.href===root+'index.html'?root:url.href;
  if(!assets.has(key))return;
  event.respondWith(caches.open(version).then(async cache=>await cache.match(key)||fetch(event.request)));
});
