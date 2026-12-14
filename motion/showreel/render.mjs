/**
 * 逐帧渲染 showreel：本机 Chrome 无头 + CDP 截图，管道喂给 ffmpeg。
 *
 *   node motion/showreel/render.mjs                    # 渲染完整 MP4（60fps，含音轨）
 *   node motion/showreel/render.mjs --stills 1,2.5,9.4 # 只导出指定时刻的静帧，供审片
 *   node motion/showreel/render.mjs --fps 30           # 降帧快速预览
 *
 * 页面 index.html 暴露 window.__render(t)，给定时间就画出确定的一帧，所以渲染结果与机器快慢无关。
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'out');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FPS = +opt('--fps', 60);
const DURATION = 15;
const STILLS = opt('--stills', null)?.split(',').map(Number);
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

/* ---- 最小静态服务（根目录 = 仓库根，字体从 node_modules 取） ---- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  let body;
  try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const pageUrl = `http://127.0.0.1:${server.address().port}/motion/showreel/index.html?capture`;

/* ---- Chrome + CDP ---- */
const profile = join(tmpdir(), `showreel-${process.pid}`);
const port = 9300 + (process.pid % 500);
const chrome = spawn(CHROME, [
  '--headless=new', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb',
  '--font-render-hinting=none', '--disable-gpu-vsync', '--run-all-compositor-stages-before-draw',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1920,1080', 'about:blank',
], { stdio: 'ignore' });

async function targets() {
  for (let i = 0; i < 100; i++) {
    try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('Chrome 调试端口未就绪');
}
const page = (await targets()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { ok, fail } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? fail(new Error(JSON.stringify(msg.error))) : ok(msg.result);
  }
});
const send = (method, params = {}) => new Promise((ok, fail) => {
  const id = ++seq;
  pending.set(id, { ok, fail });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pageUrl });
for (let i = 0; i < 100; i++) {
  try { if (await evaluate('window.__ready && window.__ready.then(() => true)')) break; } catch {}
  await new Promise((r) => setTimeout(r, 100));
}

async function frame(t, format = 'png') {
  await evaluate(`(window.__render(${t}), new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
  const { data } = await send('Page.captureScreenshot', { format, optimizeForSpeed: format === 'png', captureBeyondViewport: false });
  return Buffer.from(data, 'base64');
}

function cleanup() {
  ws.close();
  chrome.kill();
  server.close();
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}

if (STILLS) {
  const dir = join(OUT, 'stills');
  mkdirSync(dir, { recursive: true });
  for (const t of STILLS) {
    const f = join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`);
    writeFileSync(f, await frame(t));
    console.log(f);
  }
  cleanup();
  process.exit(0);
}

/* ---- 音轨 ---- */
const wav = join(OUT, 'soundtrack.wav');
await new Promise((ok, fail) => {
  const p = spawn(process.execPath, [join(HERE, 'audio.mjs'), wav], { stdio: 'inherit' });
  p.on('exit', (c) => (c === 0 ? ok() : fail(new Error('audio.mjs 失败'))));
});

/* ---- 渲染 + 编码 ---- */
const mp4 = join(OUT, `aaron-xu-showreel-15s${FPS === 60 ? '' : '-' + FPS + 'fps'}.mp4`);
const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-i', wav,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-tune', 'animation',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', mp4,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = Math.round(DURATION * FPS);
const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const buf = await frame(i / FPS);
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % FPS === 0) process.stdout.write(`\r帧 ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
ff.stdin.end();
await new Promise((r) => ff.on('exit', r));
console.log(`\n完成：${mp4}`);
cleanup();
