# Aaron Xu 个人网站 · 项目指南

Aaron Xu,UX Engineer 的作品集 + 站内博客 + Skill / 产品集。Astro 5 静态站，部署在 Cloudflare Workers Static Assets,绑定 [xuweinan.com](https://www.xuweinan.com)。视觉语言为 oklch 编辑部风格，自 `portfolio/site` 原型迁移而来；博客内容源自本地 Hexo 旧站(iCloud `Share/xuweinanblog`)。

## 目录速览

| 路径 | 说明 |
| --- | --- |
| `src/styles/global.css` | **Design Token 唯一定义源**（`:root` 浅色 / `[data-theme='dark']` 深色）+ 全局原语 |
| `src/data/cases.ts` | **案例注册表**:/work/ 全部案例页、首页精选(`featured`)、页脚链接、下一案例卡的唯一接线点 |
| `src/data/skills.ts` | **Skill 注册表**:/skills/ 页的唯一接线点（自写 Agent Skill） |
| `src/data/products.ts` | **产品注册表**:/products/ 页的唯一接线点（大产品 / 小工具 / 玩个 Go 三个 Section） |
| `src/pages/work/*.astro` | 案例页（用 `CaseLayout` + `SectionHead` + `MediaSlot`） |
| `src/pages/tools/*.astro` | PWA 小工具页（`flypy` 小鹤双拼练习器；独立壳，不用 Base 布局） |
| `public/tools/<slug>/` | 各 PWA 的 manifest / service worker / 图标（SW 作用域 = `/tools/<slug>/`） |
| `src/lib/flypy-core.mjs` | flypy 的纯逻辑核（编码/练习单元/计时统计）;被 Astro 页顶层、页内客户端 `<script>`、`tests/` 三处共用，改它要跑 `npm run test:flypy` |
| `public/tools/grid-breakpoint/` | 独立静态壳 PWA「Grid 断点计算器」：从 max-width / 列数 / 间距按 Equal Column Deviation 反推响应式断点。`js/core.js` 是纯逻辑核（默认列宽、理想宽度、断点、偏差、`columnsAt` / `columnWidthAt`）,改它要跑 `npm run test:grid`;`js/app.js` 只做读输入、写 DOM |
| `public/tools/mesh-gradient/` | 独立静态壳工具「Mesh Gradient 图片生成器」：图片 + 渐变背景 + 留白 + 阴影，按真实画布尺寸导出 PNG,配置文件连图片一起存。`js/core.js` 是纯逻辑核（画布尺寸、渐变点分布、IDW 渐变像素、配置读写）,改它要跑 `npm run test:mesh`;`js/app.js` 只做读输入、画 canvas、写 DOM |
| `public/tools/travel-maps/` | 独立静态壳工具「出发吧打工人」：D3 手账风等时旅行地图，支持多出发城市（`?from=`,默认上海）,新标签页打开(见 [workflows/travel-maps.md](workflows/travel-maps.md)) |
| `public/tools/focus-forest/` | 独立静态壳 PWA「专注森林」：Three.js(WebGPURenderer,无 WebGPU 自动退 WebGL2)3D 专注计时器。`js/core.js` 是纯逻辑核（阶段/计时/存储/分页，改它要跑 `npm run test:forest`）,`js/scene.js` 只管场景与动画(植物「接力」生长：开场种子 / 子叶是手搭生长脚本，之后交给 [tree.js](https://github.com/casmo/tree.js) 按 session id 当 Seed 长出独一无二的树;29 个树种目录在 `core.js` 的 `SPECIES`,树种 sheet 的缩略图由 `npm run build:forest-thumbs` 生成并提交，见 [workflows/focus-forest-plants.md](workflows/focus-forest-plants.md)),运行时只加载由 `npm run build:forest` 从 devDependencies 里精确锁版本的 `three@0.187.0` + `@casmo/tree.js@0.9.0` 摇树生成、已 gitignore 的 `vendor/forest3d.min.js`(导出清单自动扫 `scene.js` 里的 `THREE.Xxx` / `TREE.xxx`;升级任一依赖要同步升 `sw.js` 的 `CACHE`) |
| `public/tools/giant-boulder-of-death/` | 「死亡巨石」竖屏 3D 离线游戏（PWA、WebAssembly + WebGL）。服务工作线程 `sw.js` 仅在 `/tools/giant-boulder-of-death/` 下生效。「玩个 Go」卡片使用 V3 图标 `icon.png` 和实测画面 `card-track.webp`。更新游戏包时保留这两个文件，只发布浏览器运行所需资源，勿提交 APK 或签名文件。发布前用构建预览核对入口和游戏加载。 |
| `public/tools/flying-ninja-cat/` | 独立静态壳小游戏「飞天忍者猫」：纯 HTML5 Canvas 重制版，运行时只加载目录内的 `game.js`、`style.css` 与 `assets/`,不依赖 SWF、Ruffle 或外部接口；最高分保存在浏览器 `localStorage`。源版本与永久回归测试位于本地 `Anti-SWF/h5/flying-ninja-cat/` |
| `src/content/blog/` | 博客文章（脚本生成，**勿手改**） |
| `src/content.config.ts` | 博客 frontmatter 的 zod schema;加字段要同时改这里和 `scripts/lib/post-utils.mjs`,否则 `npm run build` 直接报错 |
| `src/pages/design.astro` | `/design/` 设计系统唯一入口：token 实渲染（色彩 / 字体 / 间距圆角 / 动效）+ 组件库索引（卡片读 `src/data/components.ts`，按分组排列）。单组件页是 `src/pages/design/components/[slug].astro` → `/design/components/<slug>/`（Playground + 变体矩阵，外壳 `src/layouts/ComponentsLayout.astro`，预览 `src/components/ComponentPreview.astro`）；旧 `/components/` 地址由 `public/_redirects` 301 到新路径。底部「其他组件库」读 `src/data/libraries.ts`，无 `href` 的项由 `src/pages/design/[slug].astro` 渲染「施工中」页 |
| `scripts/` | 新建/导入/标点脚本 |
| `src/data/reviews.ts` | 首页 MasterGo Importer 评论墙的**唯一数据源**（用户评论原文、来源、来源链接、头像）。只放真实评论，不改写；评论取自作者整理的 MasterGo 评论合集（小红书 / Figma 社区）。`REVIEWS_ARE_SAMPLE` 为 true 时卡片上会显示「示例数据」标签 |
| `src/components/ReviewWall.astro` + `src/lib/review-wall.mjs` | 评论墙组件与排布逻辑（评论是一条环形传送带，分三列滚动：向下 / 向上 / 向下，只有中间列居中抬起；窄屏只留一列）。`review-wall.mjs` 是纯函数，服务端首屏、浏览器脚本、`tests/` 共用，改它要跑 `npm run test:wall` |
| `src/data/stats.json` + `src/data/stats.ts` | 首页 MasterGo Importer 统计数字（首屏证据卡、「大产品」主推卡）的唯一数据源。`github.stars` 由 `.github/workflows/update-stats.yml` 每天跑 `scripts/update-stats.mjs` 抓取，变了才提交；`figma.likes` / `figma.users` 按部署流程核对，仅在数值变化时同步更新 `figma.updatedAt`。格式化（1605 → 1.6k）在 `stats.ts` |
| `src/data/about.ts` | 首页「00 关于与经历」的数据（个人信息、能力、工作经历），首页与简历打印页 `/resume/` 共用。改完要跑 `npm run build:resume` 重新生成并提交 `public/media/resume/aaron-xu-resume.pdf`（首页「下载简历」下载的就是它；Cloudflare 构建环境没有 Chrome，不在线上生成） |
| `public/media/home/quiet-work.json` | 首页首屏插图动画（Rive 项目 rive-quiet-work 导出的网页版转成的数据包）；由 `node scripts/import-hero-animation.mjs <web-animation/index.html>` 生成，勿手改。静态兜底图是同目录的 `hero-illustration.webp`，两者裁切框必须一致 |
| `workflows/` | 沉淀工作流：新增案例（AI 剧本）、新增博客（脚本） |

## 常用命令

```bash
npm run sync:figma   # 生产部署前同步 Figma 统计，需本机 Chrome；24 小时内拉取过会自动跳过
npm run dev          # http://localhost:4321
npm run build        # 必须零错误才算完成
npm run test:flypy   # flypy 逻辑核测试（node:test,跑 tests/flypy-core.test.mjs）;单测某条用 node --test --test-name-pattern '<名>' tests/flypy-core.test.mjs
npm run test:forest  # 专注森林逻辑核测试(tests/focus-forest-core.test.mjs)
npm run test:grid    # Grid 断点计算器逻辑核测试(tests/grid-breakpoint-core.test.mjs)
npm run build:resume # 构建并用本机 Chrome 无头打印 /resume/，生成简历 PDF
npm run build:forest-thumbs # 用本机 Chrome 无头截专注森林的树种缩略图（img/species/*.webp，提交进仓库）
npm run new          # 一键新建文章：询问文章名 → 生成空笔记；输入 .md 路径 → 导入发布
npm run add:post -- <文章.md>   # 新增博客（见 workflows/add-post.md）
npm run import:blog  # 全量重导 Hexo 博客（重建目录，慎用）
npm run fix:punct -- <文件...>  # 中文标点修正（CJK 后的半角 → 全角）
```

macOS 下双击仓库根目录的 `新建文章.command` 等价于 `npm run new`。

**注意**:`npm run fix:punct` 会把「含中文的半角括号对」也转成全角，直接对源码文件跑会破坏 `foo（'中文'）` 这类调用。只对 `.md` / 纯文案跑，代码文件请手工核对。

## 部署

**生产部署前核对 Figma 数据，24 小时内不重复拉取**。推送或合并到 `main`、手动部署或重新部署前，按以下步骤操作。

1. 在仓库根目录运行 `npm run sync:figma`。距上次成功拉取不到 24 小时，脚本会直接跳过、不打开 Chrome，这也算完成核对，继续部署即可；确实需要最新数据时用 `npm run sync:figma -- --force`。无头 Chrome 实测返回 403。脚本用本机 Chrome 临时会话（`--start-minimized`）打开 `src/data/stats.json` 的 `figma.plugin`，读取 MasterGo Importer 的点赞数和用户数后自动关闭。成功即完成核对，不再重复打开插件页。此命令仅在本地发布前执行，Cloudflare 构建环境没有 Chrome。
2. 如果命令失败（缺少 Chrome、403、页面超时或统计行变化），用 Codex 内置浏览器（`iab`）打开同一链接。在 `tab.playwright.domSnapshot()` 或截图中核对标题下的 `N likes` 和 `N users`，手动同步。仍无法读取时请用户确认缺失的数据。缩写按页面精度换算（如 `2k` 记为 2000）。
3. 仅在 `figma.likes` 或 `figma.users` 变化时更新数值和 `figma.updatedAt`，否则保留原日期。运行 `npm run build`，将统计变化一起提交发布。

主站实际部署为 Cloudflare Worker `aaron-portfolio`，通过 Workers Builds 关联 GitHub 仓库，监听 `main` 分支。Build command 为 `npm run build`，Deploy command 为 `npx wrangler deploy`，静态资产目录为 `dist/`，Node 22（见 `.node-version`）。根目录 `wrangler.jsonc` 定义静态资产与域名；不再使用 Pages 配置。

Astro 输出纯静态资源，不需要 Cloudflare Astro 适配器。`public/_headers` 随构建复制到 `dist/` 生效自定义响应头。现有 `aaron-portfolio-stash` Worker 继续独立部署。

## 工作流

- **新增作品案例** → 按 [workflows/add-case.md](workflows/add-case.md) 执行（先读完再动手）
- **新增博客文章** → `npm run new` 或见 [workflows/add-post.md](workflows/add-post.md)
- **新增 Skill** → 在 `src/data/skills.ts` 追加记录（列表页自动渲染，空数组时显示预告态）
- **新增小工具** → 两种形态任选：① Astro 页 `src/pages/tools/<slug>.astro`（PWA 参照 `flypy`:`public/tools/<slug>/` 放 manifest + sw.js + 图标，SW 作用域限定在自己路径下）;② 纯静态壳直接放 `public/tools/<slug>/index.html`（参照 `travel-maps`;要做成 PWA 参照 `focus-forest`,manifest + sw.js + 图标同放该目录，并把纯逻辑抽成可被 `tests/` 导入的 `js/core.js`;登记时用 `href` + `newTab: true` 新标签页打开）。最后都要在 `src/data/products.ts` 的 `tools` 数组登记（小游戏改登记到 `games` 数组，走「玩个 Go」Section 的深色卡带卡片）
- **travel-maps 增补目的地/出发城市** → 见 [workflows/travel-maps.md](workflows/travel-maps.md)（数据结构与信息来源口径）
- **focus-forest 新增植物样式** → 见 [workflows/focus-forest-plants.md](workflows/focus-forest-plants.md)（生长脚本方法论：birth/span/retire 排期 + 轴心缩放，`?p=` 定格调试）

## 硬性规则（改动任何页面前必读）

1. **Token 单源**:颜色/圆角/间距只从 `global.css` 的 CSS 变量取，禁止页面内写死色值（band 系列变量用于深色带区）。核对入口：`/design/` 页。例外：PWA 工具页（独立壳）内联了同值 token 副本，改 token 时需同步。
2. **工具页设计独立**:从 /products/ 列表点开的工具页面（独立壳，无论 Astro 页还是 `public/` 静态壳）保持设计独立性——**通常不需要遵守主站设计规范与 DESIGN.md**（token、字体、动效纪律、排版规则均不强制）,各工具维护自己的视觉语言；除非特别要求对齐主站。/products/ 列表页本身仍属主站，照常遵守全部规范。
3. **中文排版**:文案用全角标点（，。：；？!）,写完跑 `npm run fix:punct`。中文破折号「——」（成对）允许；**孤立单个 em-dash「—」全站禁止**,区间用连字符(`2024.1 - 2025.3`)。
4. **动效纪律**:禁止 `window.addEventListener('scroll')`（用 IntersectionObserver / CSS scroll-driven）;入场动画用 `.reveal` 类（+ 可选 `--d` 延迟）,交互元素需 `:hover` 与 `:active` 态；一切动效在 `prefers-reduced-motion` 下降级。
5. **图片**:真实图未导出前用 `MediaSlot`（标注 Figma 节点号并登记进 `README.md` 的替换表）;禁止 div 拼假截图、手绘装饰 SVG。
6. **验证**:每次改动后 `npm run build` 零错误；动到 `src/lib/flypy-core.mjs` 追加跑 `npm run test:flypy`,动到 `public/tools/focus-forest/js/core.js` 追加跑 `npm run test:forest`,动到 `public/tools/grid-breakpoint/js/core.js` 追加跑 `npm run test:grid`,动到 `public/tools/mesh-gradient/js/core.js` 追加跑 `npm run test:mesh`,动到 `src/lib/review-wall.mjs` 追加跑 `npm run test:wall`;视觉核对可给 URL 加 `?qa`（跳过入场动画，截图稳定）。注意 `astro dev` 不会为 `public/` 里的静态壳目录返回 index.html（`/tools/travel-maps/`、`/tools/focus-forest/`、`/tools/grid-breakpoint/`、`/tools/mesh-gradient/` 在 dev 下 404）,验证这类工具要用 `npm run build && npm run preview`。
7. **不可 silent 更改**:路由 slug、导航文案、既有内容语态。
8. **Eyebrow 只用于区块级**:大写 mono 引导标签（`.mono-label` 及各页 kicker）只允许出现在区块级——页头 kicker、`SectionHead`/section 头部、区块内的分组标题，每个区块至多一组；卡片内部、表格表头、图注、列表项、翻页链接一律不用大写 eyebrow——这些位置的小字用 `.mono-sm`（不大写，颜色可取 `--text-mono`）,表头用加粗小字。页面 scoped 的 kicker 类只管布局与颜色，字体字号字距一律组合 `.mono-label` / `.mono-sm` 原语提供，不得自行重定义。
9. **PWA 安装入口**:PWA 工具相对独立（可能从主屏幕直接启动）,**不放「返回上级」链接**,顶栏左侧那个位置留给「安装应用」按钮。必须提供可见的「安装应用」按钮；在支持 `beforeinstallprompt` 的浏览器中仅由用户点击后调用安装提示，并监听 `appinstalled` 更新状态。iOS 等不支持主动提示的环境须给出「添加到主屏幕」步骤；三星浏览器须提示其 WebAPK 可能触发 Android 安全警告并建议改用最新版 Chrome。禁止页面加载后自动弹出安装提示。
