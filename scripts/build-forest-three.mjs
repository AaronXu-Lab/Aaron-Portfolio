/**
 * 专注森林：把 scene.js 实际用到的 three(WebGPURenderer 版)和 tree.js 打成一个文件。
 *
 * 导出清单不手写 —— 直接扫 scene.js 里的 `THREE.Xxx` 与 `TREE.xxx`,所以 scene.js 新用一个类,
 * 重跑本脚本(npm run build 会自动跑)即可。产物 vendor/forest3d.min.js 是生成文件，已 gitignore。
 * 版本锁在 package.json 的 devDependencies(three 0.187.0、@casmo/tree.js 0.9.0,均为精确版本);
 * 升级任意一个都要重新扫一遍生长取景(?p=)并同步升 sw.js 的 CACHE 版本号。
 */
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

const DIR = 'public/tools/focus-forest';
// 先剥掉注释，免得注释里举例的类名混进导出清单
const source = (await readFile(`${DIR}/js/scene.js`, 'utf8'))
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');
const scan = (ns) => [...new Set([...source.matchAll(new RegExp(`\\b${ns}\\.([A-Za-z_]\\w*)`, 'g'))].map((m) => m[1]))].sort();
const three = scan('THREE');
const tree = scan('TREE');

const result = await build({
  stdin: {
    contents: [
      `export { ${three.join(', ')} } from 'three/webgpu';`,
      `export * as TREE from './forest3d.tree.js';`,
    ].join('\n'),
    resolveDir: process.cwd(),
    sourcefile: 'forest3d.entry.js',
  },
  plugins: [
    {
      // tree.js 的导出也按 scene.js 用到的 `TREE.xxx` 摇树;风格与树种(SPECIES_*)从各自的子路径进
      name: 'forest3d-tree',
      setup(b) {
        b.onResolve({ filter: /^\.\/forest3d\.tree\.js$/ }, () => ({ path: 'tree', namespace: 'forest3d' }));
        b.onLoad({ filter: /.*/, namespace: 'forest3d' }, () => ({
          resolveDir: process.cwd(),
          contents: tree
            .map((n) =>
              n === 'stylized'
                ? `export { default as stylized } from '@casmo/tree.js/styles/stylized';`
                : n.startsWith('SPECIES_')
                  ? `export { ${n} } from '@casmo/tree.js/species';`
                  : `export { ${n} } from '@casmo/tree.js';`
            )
            .join('\n'),
        }));
      },
    },
  ],
  outfile: `${DIR}/vendor/forest3d.min.js`,
  bundle: true,
  format: 'esm',
  minify: true,
  treeShaking: true,
  target: ['es2022'],
  legalComments: 'none',
  banner: {
    js: '/** three.js r187 (MIT, Copyright 2010-2026 Three.js Authors) + tree.js 0.9.0 (MIT, Copyright casmo), tree-shaken for focus-forest by scripts/build-forest-three.mjs. Do not edit. */',
  },
  metafile: true,
  logLevel: 'warning',
});

const bytes = Object.values(result.metafile.outputs)[0].bytes;
console.log(`focus-forest 3D: ${three.length} three + ${tree.length} tree.js exports, ${(bytes / 1024).toFixed(0)} KB`);
