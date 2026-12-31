# 电线五线谱 · Wire Sonata

五根电线是五线谱，电线杆是小节线，小鸟是音符。鹈鹕骑到哪根线上，那只小鸟就唱出来，再飞到天上和同伴拼成一个 ♪。音乐由位置驱动，骑多快，曲子就多快。

四首公版旋律对应四个时段：小蜜蜂（清晨）、圣者进行曲（正午）、欢乐颂（黄昏）、铃儿响叮当（雪夜），循环播放。

## 文件

- `js/score.js`：曲谱、路线与队形，纯函数
- `js/bike.js`、`js/pelican.js`、`js/birds.js`、`js/town.js`：程序化模型与动画
- `js/shade.js`：天空、雾、积雪、窗灯
- `js/audio.js`：WebAudio 合成
- `js/main.js`：骑行物理、玩法、输入、界面
- `vendor/three.min.js`：three.js r187（MIT），导出清单在 `vendor/three.entry.mjs`

重新生成 vendor（在仓库根目录执行）：

```bash
npx esbuild public/tools/prompt-lab/entries/opus-5-6-high-pelican-run-01/vendor/three.entry.mjs --bundle --format=esm --minify --target=es2022 --legal-comments=none "--banner:js=/** three.js r187 (MIT, Copyright 2010-2026 Three.js Authors), tree-shaken. See three.entry.mjs. */" --outfile=public/tools/prompt-lab/entries/opus-5-6-high-pelican-run-01/vendor/three.min.js
```

图标取自 Phosphor Icons（MIT）。

## 调试

`?song=1` 至 `?song=4` 从指定曲子开始；`?dev` 暴露 `window.__lab`，可逐帧推进。
