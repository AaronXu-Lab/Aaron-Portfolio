# 油菜花开 · 鹈鹕骑行记

Prompt 擂台作品，Sonnet 5.6 High。入口 `index.html`，只依赖本目录内的 `style.css` 与 `app.js`，没有外部请求。

`app.js` 由 `src/` 打包生成（three.js 取自仓库 `node_modules`），改动源码后在本目录执行：

```sh
../../../../../node_modules/.bin/esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=app.js
```

网址后加 `?debug` 会暴露 `window.__ride`，仅供本地验证。
