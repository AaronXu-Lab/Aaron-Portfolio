// Only the assets in this game share the following cache and version.
const root = self.registration.scope;
const family = 'escape-the-ape:' + root + ':';
const version = family + '16236246bf16';
const files = {
  "app.mjs": "sha256-zVJUD7SaMJf6R5fCw3V6Z+SYX+yX2k8S/718CUKPjio=",
  "assets/gem.webp": "sha256-eY0RMUDQd7RMPr54B3roe2OtsoKeUvi+dYUn+o4f4WE=",
  "assets/icon-192.png": "sha256-HGsBn5SrWrpU1hjynrceVDH6CcwV2Ncm9ks2sDAsHEU=",
  "assets/icon-512.png": "sha256-ewcaLGr1FT+KZqyH/k9E4mRicGcIChShLhAu8TcgSj0=",
  "assets/icons.svg": "sha256-KZzfHhvTnuWOD/SSisrk7d3swKbl1UOVuebnloRF3mM=",
  "assets/jump.webp": "sha256-e/xPA7WmuS7DS/veiZvym3JcLy5E4pufYpj3H5oaMXw=",
  "assets/jungle.webp": "sha256-MSKMoWrSncBwBFsRk9F2hWOtvZQ4DZ+TOuv9Q5zFWK4=",
  "assets/menu.webp": "sha256-9l6bqUgir0RwyzZw4Da1gIHFq7mh5ryanUJjkK1iuMg=",
  "assets/phosphor-LICENSE.txt": "sha256-3b5gguw8+XnbR+WvVJ0oScXWGCs+AF75HOHbuesSLxE=",
  "assets/sfx/banana_gauge.mp3": "sha256-XADs/QI4TZbsWA/rSD3jGsXeqhADOd9oBa4MeXglpXY=",
  "assets/sfx/dead_ending1.mp3": "sha256-/NqE+8T6nCNE7lx87xRUs/UhuCh7q4cIfQG1l3BcEIQ=",
  "assets/sfx/item_balloon.mp3": "sha256-RcdEssgdz1yf+U1Iso6omU+Y/+/LrLBcUEBRk8uHMl4=",
  "assets/sfx/item_banana.mp3": "sha256-sc8p0jC+RvhYOnf/KfwQ8uBMih1w+9udTbricCvsqTo=",
  "assets/sfx/item_jewel.mp3": "sha256-HvMKHrHmp7pXkG19yVQMK89JZJqfE8xxRpPtIUd2+94=",
  "assets/sfx/item_waterdrop.mp3": "sha256-OYuFkgDfsdCzUuyz9jWUAhSJ9x/SVNWFwUF7cX85xfM=",
  "assets/sfx/item_waterdrop_explode.mp3": "sha256-zRQGLpqcJZ4nxoEZc03pn0sFgkHeeeyA4PdEGKtXPpw=",
  "assets/sfx/jump_banana.mp3": "sha256-ONPWrzOnKxKKoyh7R59PmF5I0+QN1WLbzdSPgDKWrr0=",
  "assets/sfx/jump_combo.mp3": "sha256-c/+S0YeFNBIXlNlOxs5+AXOqR+a9UsYw4/GV5vgHfXQ=",
  "assets/sfx/jump_normal.mp3": "sha256-zoF5ybk9drpUr3dO6HcAsMZNu8LJZdTsHYQLHPzaHa0=",
  "assets/sfx/jump_perfect.mp3": "sha256-194Nz1V0eJ9C+J/Sea5pogc7eVLYf4czKaE2dyFS8zA=",
  "assets/sfx/jump_set.mp3": "sha256-DLA3K5mZGF4W/DkUygDZ99uNb+pX5nAAxCRPKWFL7pA=",
  "assets/sfx/jump_trampoline.mp3": "sha256-XSAIQ7iHUU2mLWKIK0MxoJVIL62I72nFTb+sZLdXgsY=",
  "assets/sfx/jump_wall1.mp3": "sha256-bQRFrMi9DF2+Fb+JKH1U/2TvKcgUghE9FgnuHz5kbVE=",
  "assets/sfx/jump_wall2.mp3": "sha256-eXDDfWx4hjasFIokl4+kvHCOs6L5foVBAoDGZ3adJpE=",
  "assets/sfx/jump_wall3.mp3": "sha256-GBNWi5jQL/3z25wpZiN5UI0i48NHNTTBI2nktka4THQ=",
  "assets/sfx/kingkong_attack.mp3": "sha256-33toUhbhKNCgQ9MdE8wQ+TZXWc1fPGWC9SaRWwfqFT4=",
  "assets/sfx/menu_back.mp3": "sha256-FDvVOoEfIPd7rvuN5f/O2/QO5Pu26YPU283J7dAXT6k=",
  "assets/sfx/menu_choice.mp3": "sha256-jjj0I4ZM78pQq8viMlwLTwIeXno408NALdlYcRrI5bM=",
  "assets/sfx/newrecord.mp3": "sha256-xKvzeh7nWEbeuhlneUPHW+W3fWQhp82xBJLJvp0i9ZU=",
  "assets/sfx/obstacle_branch.mp3": "sha256-udHSm6EhnwgylmYil+2ohQx6oJFr7+JaNAWqvq25Q3I=",
  "assets/sfx/obstacle_catch.mp3": "sha256-oXUhS2g6hv6Z2i7vK2Czbn+dbvy35yGLQc0uVD5Zjdc=",
  "assets/sfx/obstacle_cut1.mp3": "sha256-vqKhK97KT+4cL2TjrxBQtwI6lPqcw+BDMJSsxWDkhtE=",
  "assets/sfx/obstacle_mine1.mp3": "sha256-6ZoS1m4IpOyZF51Yl3JwmjpoRPVET9KHNhCsPruR1E8=",
  "assets/sky.webp": "sha256-rGhrfFr+6Ulkqo37fhw+9rRy9I20sHWkyYIgVK+i6CU=",
  "assets/sprites.webp": "sha256-PI8OWeqQAjPhEC2iGtl91VREYVJMmMlq4/GXheZa2os=",
  "assets/start.webp": "sha256-hjBcJAfTcVmCH/OgrV/lkg86Bfb1zBB79WpiJN/az3Y=",
  "assets/title.webp": "sha256-U2TrtxZ+pyjM2X+qIFaRhzRw1QjCNURubeysRtQy9ic=",
  "audio.mjs": "sha256-Bmyg24p0T9735l4thFZ3BX1XCl+bPudIhlJLOw65y4I=",
  "credits.txt": "sha256-1PO1DPq6pWIPFr3sfpNMRJ5xbskT8xu47FsvgSu/9E4=",
  "engine.mjs": "sha256-YH38mkIvI0hDF/5pm6AsVk7errMwCPJ04cXmB10kO+s=",
  "icon.webp": "sha256-lAZI4f+INFYf1cGkdK2CW5hfNdl0rRwpk0T0mfxv6Vs=",
  "index.html": "sha256-F1/Z2aMcS607QoBMokNKVoXBCtTHeuTP8Qzmxu9e9Bs=",
  "manifest.webmanifest": "sha256-mriTP2vIYk59fGczyRwIUbDaVCUfn8UaAzn2uE5IeGU=",
  "paint.mjs": "sha256-tfk8j7IGIR10vx8uNNDoR9iAcrT6yxSr5wMIz8EqLUM=",
  "sprites.mjs": "sha256-/ZwnwciVuTkpVON5IpQBKvttfYlus30XG+xdakVzuxU=",
  "style.css": "sha256-quxF+uxyFWRez8T4pAnXaXCzGTa4UIkvalqxMbeDc6c="
};
const assets = new Map(Object.entries(files).map(([path, digest]) => [
  new URL(path === 'index.html' ? './' : path, root).href, digest
]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    // During deployment an edge can return a 200 response with a prior build's
    // bytes. Verify the whole set atomically, including sprite coordinates and art.
    const requests = Array.from(assets, ([url, integrity]) =>
      new Request(url, { cache: 'reload', integrity }));
    try {
      await cache.addAll(requests);
    } catch (error) {
      await caches.delete(version);
      throw error;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(family) && name !== version) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('range')) return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === root + 'index.html' ? root : url.href;
  if (!assets.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const hit = await cache.match(key);
    if (hit) return hit;
    // The browser may have evicted an entry while the worker was inactive.
    return fetch(event.request);
  })());
});
