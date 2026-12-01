/**
 * 专注森林：生成树种选择 sheet 里的缩略图(public/tools/focus-forest/img/species/<id>.webp)。
 *
 * 用本机 Chrome 无头打开 `?thumb&qa&p=1&species=<id>`(只画长成的树、透明背景),截图后用 sharp
 * 裁掉透明边、等比放进正方形，转 webp。树种目录取自 core.js 的 SPECIES,增删树种后重跑一次并提交图片。
 * Cloudflare 构建环境没有 Chrome,所以不放进 npm run build;先 npm run build:forest 生成引擎。
 *
 *   npm run build:forest-thumbs            # 全部重生成
 *   npm run build:forest-thumbs -- maple   # 只生成指定的几个
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { SPECIES } from '../public/tools/focus-forest/js/core.js';

const ROOT = resolve('public');
const OUT = resolve('public/tools/focus-forest/img/species');
const SIZE = 240; // 输出边长(px);网格里约 80px 显示，3x 屏够用
const WINDOW = 700; // 截图窗口边长：树在里面约占一半高
const CHROME =
  process.env.CHROME_PATH ??
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(
    existsSync
  );

if (!CHROME) {
  console.error('找不到 Chrome，可用 CHROME_PATH 指定可执行文件路径');
  process.exit(1);
}
if (!existsSync(join(ROOT, 'tools/focus-forest/vendor/forest3d.min.js'))) {
  console.error('缺 vendor/forest3d.min.js,先跑 npm run build:forest');
  process.exit(1);
}

const only = process.argv.slice(2);
const list = SPECIES.filter((s) => !only.length || only.includes(s.id));

// 静态壳不需要 Astro:直接把 public/ 当根目录起一个最小静态服务
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/tools/focus-forest/`;

const tmp = join(tmpdir(), `forest-thumbs-${process.pid}`);
mkdirSync(tmp, { recursive: true });
mkdirSync(OUT, { recursive: true });

function shoot(id) {
  const png = join(tmp, `${id}.png`);
  return new Promise((done, fail) => {
    const chrome = spawn(
      CHROME,
      [
        '--headless=new',
        '--hide-scrollbars',
        '--default-background-color=00000000',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--virtual-time-budget=8000',
        `--user-data-dir=${join(tmp, `profile-${id}`)}`,
        `--window-size=${WINDOW},${WINDOW}`,
        `--screenshot=${png}`,
        `${base}?thumb&qa&p=1&species=${id}`,
      ],
      { stdio: 'ignore' }
    );
    chrome.on('exit', (code) => (code === 0 && existsSync(png) ? done(png) : fail(new Error(`${id}: Chrome 退出码 ${code}`))));
  });
}

let failed = 0;
const queue = [...list];
async function worker() {
  for (let s = queue.shift(); s; s = queue.shift()) {
    try {
      const png = await shoot(s.id);
      await sharp(png)
        .trim({ threshold: 1 })
        .resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 82, alphaQuality: 90 })
        .toFile(join(OUT, `${s.id}.webp`));
      console.log(`✓ ${s.id}`);
    } catch (err) {
      failed++;
      console.error(`✗ ${s.id}: ${err.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 3 }, worker));

server.close();
rmSync(tmp, { recursive: true, force: true });
console.log(`focus-forest thumbs: ${list.length - failed}/${list.length} → ${OUT}`);
process.exit(failed ? 1 : 0);
