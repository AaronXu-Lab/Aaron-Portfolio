// Only the assets in this game share the following cache and version.
const root = self.registration.scope;
const family = 'escape-the-ape:' + root + ':';
const version = family + '54bd9da52bec';
const files = {
  "app.mjs": "sha256-6PlOVSRMyfLQCi3ES3Qai2DV8uy79Pa/1jkWGG0MTdY=",
  "assets/actors.webp": "sha256-RdVBlq8gNpSGZOX3ICdTE3zRjOTjDttI9mkiUe+jNiI=",
  "assets/gem.webp": "sha256-eY0RMUDQd7RMPr54B3roe2OtsoKeUvi+dYUn+o4f4WE=",
  "assets/icon-192.png": "sha256-HGsBn5SrWrpU1hjynrceVDH6CcwV2Ncm9ks2sDAsHEU=",
  "assets/icon-512.png": "sha256-ewcaLGr1FT+KZqyH/k9E4mRicGcIChShLhAu8TcgSj0=",
  "assets/icons.svg": "sha256-KZzfHhvTnuWOD/SSisrk7d3swKbl1UOVuebnloRF3mM=",
  "assets/jump.webp": "sha256-e/xPA7WmuS7DS/veiZvym3JcLy5E4pufYpj3H5oaMXw=",
  "assets/jungle.webp": "sha256-MSKMoWrSncBwBFsRk9F2hWOtvZQ4DZ+TOuv9Q5zFWK4=",
  "assets/menu.webp": "sha256-9l6bqUgir0RwyzZw4Da1gIHFq7mh5ryanUJjkK1iuMg=",
  "assets/menus.webp": "sha256-tHM1INVNnSz8p17k1JNpFwsAqu+3RA7hTGX+QiHR2Lc=",
  "assets/phosphor-LICENSE.txt": "sha256-3b5gguw8+XnbR+WvVJ0oScXWGCs+AF75HOHbuesSLxE=",
  "assets/sfx/banana_gauge.mp3": "sha256-XADs/QI4TZbsWA/rSD3jGsXeqhADOd9oBa4MeXglpXY=",
  "assets/sfx/dead_ending1.mp3": "sha256-/NqE+8T6nCNE7lx87xRUs/UhuCh7q4cIfQG1l3BcEIQ=",
  "assets/sfx/dead_ending2.mp3": "sha256-ebuXX0pZ7sUptUT9UP58nGSRMuzVBxPMgmfsa7xzdpc=",
  "assets/sfx/dead_ending3.mp3": "sha256-vtBri89Utieyy8G9kguK9VA/cQ5lcxbGusRz5nSwLKg=",
  "assets/sfx/gameover_kingkong_laugh.mp3": "sha256-k+FkyjRrEiFuBQdqWDK9+F8Iigix+5Ns9yCMNUyWmaQ=",
  "assets/sfx/gameover_stamp_newrecord.mp3": "sha256-m9LbOmNqMNcWPnYkQeqrOXDQcRmkaCpBlbxpi/58HBA=",
  "assets/sfx/gameover_whoosh.mp3": "sha256-5w3rfgAK1yYfM3EruzTObmZfBCVzSpTk/EN0RqRUhco=",
  "assets/sfx/intro_diamond1.mp3": "sha256-TGHU5aM7/EEE0ng1cydyrnuQwe81/5zUNJbcFnv/0KU=",
  "assets/sfx/intro_diamond2.mp3": "sha256-TAetvcDhmzr5/9TosT7QhALWpA9WmWp4SvqN/XVag5s=",
  "assets/sfx/intro_footstep.mp3": "sha256-VouErcU1t54wJILhttg4A/bh7VpAfI2kXhXsWS4jc5E=",
  "assets/sfx/intro_kingkong_surprised.mp3": "sha256-VAz0pRyZM6IydrdQCDVpps3j9Ee1yNTPbnqdWjfxGzI=",
  "assets/sfx/intro_map.mp3": "sha256-khBTcUJ58nbno6cc7eM4TXt2G5tkxN3ORddwos/NVA4=",
  "assets/sfx/intro_pencil.mp3": "sha256-CEuFmIe0jT9a30hl5zlAQ3My3Ju+ZR65zmxZVQE9QAo=",
  "assets/sfx/item_balloon.mp3": "sha256-RcdEssgdz1yf+U1Iso6omU+Y/+/LrLBcUEBRk8uHMl4=",
  "assets/sfx/item_banana.mp3": "sha256-sc8p0jC+RvhYOnf/KfwQ8uBMih1w+9udTbricCvsqTo=",
  "assets/sfx/item_greenbanana1.mp3": "sha256-n0Yu4dN2hJg6eqYgdvTL4U0PeKfOVUfTqNE/+s8HwNQ=",
  "assets/sfx/item_greenbanana2.mp3": "sha256-c9TjePAgEvWNBkXHsaaUOmKPx2t1j1kejZxWb2unI6w=",
  "assets/sfx/item_jewel.mp3": "sha256-HvMKHrHmp7pXkG19yVQMK89JZJqfE8xxRpPtIUd2+94=",
  "assets/sfx/item_lamp.mp3": "sha256-UCLBv/1M8648hiD70OSh2AeB8EFvG78nlt5Uvous0P8=",
  "assets/sfx/item_waterdrop.mp3": "sha256-OYuFkgDfsdCzUuyz9jWUAhSJ9x/SVNWFwUF7cX85xfM=",
  "assets/sfx/item_waterdrop_explode.mp3": "sha256-zRQGLpqcJZ4nxoEZc03pn0sFgkHeeeyA4PdEGKtXPpw=",
  "assets/sfx/jump_banana.mp3": "sha256-ONPWrzOnKxKKoyh7R59PmF5I0+QN1WLbzdSPgDKWrr0=",
  "assets/sfx/jump_combo.mp3": "sha256-c/+S0YeFNBIXlNlOxs5+AXOqR+a9UsYw4/GV5vgHfXQ=",
  "assets/sfx/jump_combo1.mp3": "sha256-KXfMDsDbiGRuZazqWcgAxz7AzxtssVH6hW/V9le87ow=",
  "assets/sfx/jump_combo2.mp3": "sha256-UR4Xmn3staykgPtDdz9PPZHfLO31Y/P7hT2oc9qGVsY=",
  "assets/sfx/jump_combo3.mp3": "sha256-Uop4T7RVJ6DKL33FYY5SA14d9WtIPJ1JfgpXF+dWmeI=",
  "assets/sfx/jump_normal.mp3": "sha256-zoF5ybk9drpUr3dO6HcAsMZNu8LJZdTsHYQLHPzaHa0=",
  "assets/sfx/jump_perfect.mp3": "sha256-194Nz1V0eJ9C+J/Sea5pogc7eVLYf4czKaE2dyFS8zA=",
  "assets/sfx/jump_set.mp3": "sha256-DLA3K5mZGF4W/DkUygDZ99uNb+pX5nAAxCRPKWFL7pA=",
  "assets/sfx/jump_spin1.mp3": "sha256-xYCA8ts0lQKjMQzbRZVYlsQfU996MBKOxQ83d9e13dE=",
  "assets/sfx/jump_spin2.mp3": "sha256-zYI4iABJgGJsTacf4lx9Tc8sLTrEVDrUp8cHQcfZ5Bw=",
  "assets/sfx/jump_trampoline.mp3": "sha256-XSAIQ7iHUU2mLWKIK0MxoJVIL62I72nFTb+sZLdXgsY=",
  "assets/sfx/jump_wall1.mp3": "sha256-bQRFrMi9DF2+Fb+JKH1U/2TvKcgUghE9FgnuHz5kbVE=",
  "assets/sfx/jump_wall2.mp3": "sha256-eXDDfWx4hjasFIokl4+kvHCOs6L5foVBAoDGZ3adJpE=",
  "assets/sfx/jump_wall3.mp3": "sha256-GBNWi5jQL/3z25wpZiN5UI0i48NHNTTBI2nktka4THQ=",
  "assets/sfx/kingkong_attack.mp3": "sha256-33toUhbhKNCgQ9MdE8wQ+TZXWc1fPGWC9SaRWwfqFT4=",
  "assets/sfx/kingkong_quake.mp3": "sha256-Vz94kQu6KaVlfE3bQkHKVluqBL9u03uifAUqyFnpWrU=",
  "assets/sfx/menu_back.mp3": "sha256-FDvVOoEfIPd7rvuN5f/O2/QO5Pu26YPU283J7dAXT6k=",
  "assets/sfx/menu_choice.mp3": "sha256-jjj0I4ZM78pQq8viMlwLTwIeXno408NALdlYcRrI5bM=",
  "assets/sfx/menu_move.mp3": "sha256-X8pb90yUHeTBCyG16V8/1LpIInKmDeX8jKM08NRhoX0=",
  "assets/sfx/newrecord.mp3": "sha256-xKvzeh7nWEbeuhlneUPHW+W3fWQhp82xBJLJvp0i9ZU=",
  "assets/sfx/obstacle_branch.mp3": "sha256-udHSm6EhnwgylmYil+2ohQx6oJFr7+JaNAWqvq25Q3I=",
  "assets/sfx/obstacle_catch.mp3": "sha256-oXUhS2g6hv6Z2i7vK2Czbn+dbvy35yGLQc0uVD5Zjdc=",
  "assets/sfx/obstacle_cut1.mp3": "sha256-vqKhK97KT+4cL2TjrxBQtwI6lPqcw+BDMJSsxWDkhtE=",
  "assets/sfx/obstacle_cut2.mp3": "sha256-2WsaemKIH6gLg3eRsgshKVhtooPjf49/e9Z/O07TcvY=",
  "assets/sfx/obstacle_mine1.mp3": "sha256-6ZoS1m4IpOyZF51Yl3JwmjpoRPVET9KHNhCsPruR1E8=",
  "assets/sfx/obstacle_mine2.mp3": "sha256-4blxlZrtjX6YoLvlqT5nLIp9ZkM2WgsPfaqMGSXgS5Y=",
  "assets/sfx/obstacle_mine3.mp3": "sha256-Yt0Y+YOKctkYbinoOmT2ISoBwp4VtOTTdGH3o5Yump4=",
  "assets/sfx/store_exp.mp3": "sha256-Wuj4kglnQvYJGI0zaqHkME3TK7EVTapA9eGz2a+quuI=",
  "assets/sky.webp": "sha256-rGhrfFr+6Ulkqo37fhw+9rRy9I20sHWkyYIgVK+i6CU=",
  "assets/sprites.webp": "sha256-PI8OWeqQAjPhEC2iGtl91VREYVJMmMlq4/GXheZa2os=",
  "assets/start.webp": "sha256-hjBcJAfTcVmCH/OgrV/lkg86Bfb1zBB79WpiJN/az3Y=",
  "assets/story.webp": "sha256-gKntW4lEdgHTGxgOGC9K6LNPp3ww9A10k/Rtuc4RN5o=",
  "assets/title.webp": "sha256-U2TrtxZ+pyjM2X+qIFaRhzRw1QjCNURubeysRtQy9ic=",
  "audio.mjs": "sha256-dt4zWgRpKx1Iw6H//cMI+TCI05BUUfr44Oy4CPscB/8=",
  "credits.txt": "sha256-1PO1DPq6pWIPFr3sfpNMRJ5xbskT8xu47FsvgSu/9E4=",
  "drawing.mjs": "sha256-Nyr/kUY7zKvvbEhAwhC7o21h5qEZc1KBfIAkhggS+rc=",
  "engine.mjs": "sha256-BmoZhhzJZn0kn7kfzZXT8gBbYH6I7CPX4t5KfSvuF2Q=",
  "icon.webp": "sha256-lAZI4f+INFYf1cGkdK2CW5hfNdl0rRwpk0T0mfxv6Vs=",
  "index.html": "sha256-Y/VvP90xDjlW7Xwpm1nDsmPX7Iihk4sKm9Fx8VAuLeQ=",
  "language.mjs": "sha256-lQKxC9QAThNx7MNhuX3yRaG9OdKfAkj37LWUHZLQi4M=",
  "manifest.webmanifest": "sha256-mriTP2vIYk59fGczyRwIUbDaVCUfn8UaAzn2uE5IeGU=",
  "menu-art.mjs": "sha256-UcmIsQIY2Gv8Wo+F0fOGFosOopthuH6W8Qbv4nYvFiY=",
  "menu-model.mjs": "sha256-/sV7ZtaGel/47Q3p2c5xBcf/uOeOnxOq1x9sHOWVD2U=",
  "menu-text.mjs": "sha256-dWUY4e/lWeqkqTyzgouiwVdynZ7GX26WWcU73wOK9sA=",
  "menu-view.mjs": "sha256-pMcDY0NpdtYmmdZaEk4Aeri0T/5wNn7L4lc+epKj4Bc=",
  "menus.mjs": "sha256-wIYX2MYf7u9ZlbvsYI919Okj336S5gnjWIw7kA9gmko=",
  "mesh.mjs": "sha256-nUCx9GbdtfDwsX0rrCxknLJcnRXee2uI+n8BSj7apIc=",
  "parts.mjs": "sha256-kafvtc/1JmpTTcHm/Ni9gOEMG7lM+VPIVArngJSjW/o=",
  "progress.mjs": "sha256-z6SGyKqLaEcoXuJL849dmqm7878DyzFPlPX2pvLGQQk=",
  "renderer.mjs": "sha256-FibmEKefRR+wMkvBMQqT/Ih5JIAO+Yro6r0L3JpDvys=",
  "runtime.mjs": "sha256-eHMY+r7kiPc/bcx938RlCCO2Mbve1BqRdjzpAEQXCdg=",
  "scene.wasm": "sha256-m+CqxCNylnB7HAmTSTonXH9A+SlEc+wr0yGgwxzSqao=",
  "shop.mjs": "sha256-sJec7+f7AukXhuwAtHgKhMP7TxCnFChL6QbjDMvKJhI=",
  "sprites.mjs": "sha256-/ZwnwciVuTkpVON5IpQBKvttfYlus30XG+xdakVzuxU=",
  "staff.mjs": "sha256-T2R5Fso89JBf+m5mFS5WUVVxJaYKfihGOZSjPaw0yzQ=",
  "story-frames.mjs": "sha256-OfQUZ/yqH0cSUNFfGYJY5xfTPsSLn5CO8pNB332xT28=",
  "story.mjs": "sha256-biGqGeqpuv6OZMJyqHlCNm1z343ImTnEoAFoT/N19vA=",
  "style.css": "sha256-t/4I1vtIidGwXz5mcRlr2XFc3XPrmKbbI1PnFWNl9nM=",
  "tilt.mjs": "sha256-R5gZrD4JvkZMc9NqwiqTnCXzFRnTt3tEBaVv4CXyAzE="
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
