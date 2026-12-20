import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { relative } from 'node:path';

const src = 'src/lib/comic-manga';
const dir = 'public/tools/comic-manga';
const result = await build({
  entryPoints: [src + '/app.tsx'],
  outdir: dir,
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  minify: true,
  metafile: true,
  target: ['es2022', 'safari16'],
  loader: { '.woff2': 'file' },
  assetNames: 'fonts/[name]-[hash]',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
});
const notices = await Promise.all(
  ['@zip.js/zip.js', '@aaronxu-lab/aaron-ui', 'react', 'react-dom', '@phosphor-icons/react'].map(
    async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
);
await writeFile(dir + '/notice.txt', notices.join('\n'));
const worker = await readFile(src + '/sw.js', 'utf8');
const files = [
  'index.html',
  'locale.js',
  'icon-192.png',
  'icon-512.png',
  'icon-180.png',
  'logo.png',
  'manifest.webmanifest',
  'en.webmanifest',
  'notice.txt',
  ...Object.keys(result.metafile.outputs).map((path) => relative(dir, path)),
];
const hash = createHash('sha256').update(worker);
for (const file of files) hash.update(file).update(await readFile(dir + '/' + file));
await writeFile(
  dir + '/sw.js',
  worker
    .replace('__VERSION__', hash.digest('hex').slice(0, 16))
    .replace('__SHELL__', JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)))),
);
