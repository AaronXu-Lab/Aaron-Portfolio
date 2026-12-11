// npm run build:card — 用本机 Chrome 打印两种视口，复用名片的响应式布局。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME_PATH ?? [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(path => existsSync(path));
if (!chrome) throw new Error('请设置 CHROME_PATH');
const home = readFileSync('dist/index.html', 'utf8');
const card = home.match(/<article class="cc-card"[^>]*>[\s\S]*?<\/article>/)?.[0];
if (!card) throw new Error('找不到名片');
const root = pathToFileURL(resolve('dist')).href;
const styles = home.match(/<link rel="stylesheet"[^>]*>/g).map(tag =>
  readFileSync(join('dist', tag.match(/href="([^"]+)"/)[1]), 'utf8')
).join('\n').replace(/url\((["']?)\//g, `url($1${root}/`);
const dir = mkdtempSync(join(tmpdir(), 'contact-card-'));
try {
  // 横版视口额外留高，避免触发矮屏断点。打印时只显示卡片本身。
  writeFileSync(join(dir, 'card.html'), `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>${styles}
      html,body{margin:0;background:transparent;overflow:hidden;print-color-adjust:exact}
      .cc-download{display:none!important}
      .cc-card{box-shadow:none!important}
      .cc-card>*{transform:none!important}
    </style>${card.replace('loading="lazy"', 'loading="eager"').replace('src="/media/', `src="${root}/media/`)}`);
  const page = join(dir, 'print.html');
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>Aaron Xu</title>
    <style>
      @page wide {size:720px 432px;margin:0}
      @page tall {size:360px 540px;margin:0}
      body{margin:0} iframe{display:block;border:0}
      section{page:wide;height:432px;overflow:hidden}
      aside{page:tall;overflow:hidden}
    </style>
    <section><iframe src="card.html" width="800" height="540"></iframe></section>
    <aside><iframe src="card.html" width="392" height="540"></iframe></aside>`);
  const pdf = join(dir, 'card.pdf');
  execFileSync(chrome, ['--headless', '--no-pdf-header-footer', '--virtual-time-budget=3000',
    `--user-data-dir=${dir}/profile`, `--print-to-pdf=${pdf}`, pathToFileURL(page).href]);
  copyFileSync(pdf, 'public/media/contact/aaron-xu-card.pdf');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
