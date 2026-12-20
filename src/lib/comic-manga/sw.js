// The shell upgrades as a unit after all old readers close. Books live in IndexedDB.
const prefix = 'comic-manga-shell-';
const version = prefix + '__VERSION__';
const root = self.registration.scope;
const shell = __SHELL__.map((file) => new URL(file, root).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(version).then((cache) => cache.addAll(shell.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(prefix) && key !== version).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === root + 'index.html' ? root : url.href;
  if (!shell.includes(key)) return;
  event.respondWith(
    caches
      .open(version)
      .then((cache) => cache.match(key, { ignoreVary: true }))
      .then((hit) => hit || fetch(request)),
  );
});
