# 专注森林 · 植物生长方法论

如何让一株 3D 植物随 progress（0–1）无缝长大。
落地文件：`public/tools/focus-forest/js/scene.js`（`buildPlant` / `applyGrowth` / `makeTree` / `setProgress`）。

## 接力：手搭开场 + tree.js 长树

一次专注的生长分两棒：

| 进度 | 谁负责 | 内容 |
| --- | --- | --- |
| 0 – 0.3 | 手搭生长脚本（下文） | 种子落土 → 嫩芽破土 → 子叶 |
| `HANDOFF`(0.14)– 1 | [tree.js](https://github.com/casmo/tree.js) 所选树种（stylized 风格） | Growth 线性映射 0 → 1:抽枝、长冠 |
| `SEASON_FROM`(0.82)– 1 | tree.js 的 Season | 从该树种的「绿」拨到它的「完成」：开花 / 挂果 / 秋色 |

## 树种

29 种可选：`classic`（最早那棵 stylized 阔叶樱花，没有 `species` 字段的旧记录也按它画）+ tree.js 自带的 28 个 Species。

- **目录在 `core.js` 的 `SPECIES`**（id、中文名），顺序即树种 sheet 里网格的顺序。首页只有一个入口（当前树种的缩略图 + 名字），点开底部 sheet（原生 `<dialog>`）用缩略图网格挑。id 与 tree.js 的 `SPECIES_BY_NAME` 键一致（kebab-case,如 `douglas-fir`）。树种跟着 session 落进记录（`species` 字段）,认不出的一律退回 `classic`(`speciesOf`)。
- **定义**:`profileOf(species)` = `TREE.stylized.apply(Species)`（classic 用 `TREE.stylized.broadleaf`）,每个树种算一次并缓存。
- **尺寸**:第一棵按树干 + 叶的包围盒缩进 `TREE_BOX`（高 2.2 × 冠幅 2.5）,同树种共用。
- **两个季节**（`seasonsOf`,从树种自己的 Season Profile 推）:「完成」= 花期最盛（花 ≥ 0.6）→ 否则挂果最盛 → 否则落叶前最后一刻（秋色）;「绿」= 叶满、无花无果、叶色偏绿，且前后 `SEASON_MARGIN`(0.06)内都成立的时刻里离「完成」最近的那个。余量是为了盖住 tree.js 按 Seed 做的季节错位(`variation.season` 0.05),否则个别树会在专注中途提前开花。
- **编译**:新树种第一次出场前用 `compileAsync` 异步编好(`warm`),并留一棵不进场景的「看门树」保住编好的管线；不这样做，第一次画一片 24 个新树种的森林会同步卡主线程约 1.3 秒。`compileAsync` 不可重入（并发两次会抛错，整个 3D 退到 2D），所以一律走 `compile()` 排队。
- **缩略图**:`img/species/<id>.webp`（240px，约 11 KB/张，已提交）。`npm run build:forest-thumbs` 用本机 Chrome 无头打开 `?thumb&qa&p=1&species=<id>`（`?thumb` = 只画长成的树、透明背景、无界面），sharp 裁边转 webp。Cloudflare 没有 Chrome，不在线上生成；改了树的样子（风格、`TREE_BOX`、`seasonsOf`）要重跑。
- 面数差别大：birch 约 7k、oak 约 17k、olive 约 21k 三角面；一页 30 棵橡树级别的森林在 50 万面上下。

为什么不整个交给 tree.js:它在 Growth 0–0.15 只是一根几乎看不见的细棍，25 分钟的专注前几分钟屏幕上什么都没有。手搭的种子与子叶补的就是这段反馈。交棒处的约束：

- tree.js 的树从 `HANDOFF` 起可见，此时它还细到藏在绿茎里；嫩芽与子叶在 0.32–0.52 依次缩回挂点（茎缩回土里），这时 tree.js 已经长出自己的枝叶。
- Growth / Season 都只写 uniform,每帧改也不重建几何、不重编译。
- **Seed 来自 session id**(`seedOf(id)` = `hash01(id)` 取整):专注开始时 `trackProgress(startedAt, endsAt, id)` 换上这次的树；森林里每条记录用同一个 id 重新生成，所以森林里那棵就是你看着长大的那棵，不需要多存字段。首页预览用固定 id `preview`。
- 树按真实尺寸生成，按树种缩进 `TREE_BOX`（见下文「树种」）。
- 放弃时的淡出要连 tree.js 的三份材质一起改 opacity;节点材质切 `transparent` 必须 `needsUpdate = true`,只在第一帧切一次。

## 手搭部分：生长脚本（Growth Script）

不做离散阶段模型，也不做顶点级形变。整株植物只是一张部件清单，每个部件登记四件事：

| 字段 | 含义 |
| --- | --- |
| `anchor` | **挂点**：这个部件长在哪儿（枝干的基点、叶子在树干上的着生点、叶团在主冠里的出处） |
| `birth` | 出生进度：progress 到达该值时开始生长 |
| `span` | 生长跨度：`birth → birth + span` 之间从 0 长到成品尺寸 |
| `retire` | 可选 `[开始, 跨度]`：到期沿原路缩回挂点退场（幼叶谢幕） |

驱动只有一个原语：**从挂点等比缩放 0→1**。applier 全文如下：

```js
function applyGrowth(parts, p) {
  for (const it of parts) {
    let k = it.ease(clamp((p - it.birth) / it.span, 0, 1));
    if (it.retire) k *= 1 - smooth(clamp((p - it.retire[0]) / it.retire[1], 0, 1));
    it.node.visible = k > 0.001;
    const s = Math.max(k, 0.001);
    it.node.scale.copy(it.base).multiplyScalar(s);
    if (it.anchor) it.node.position.lerpVectors(it.anchor, it.home, s);
  }
}
```

无缝感来自三个设计决定，不来自任何复杂技术：

1. **挂点决定语义**。同一个「等比缩放」，轴心放在不同位置就是不同的生长动作：
   - 枝干的组本身就落在基点上（网格在组内上移半长）→ 缩放 = 从基点**抽长变粗**。幼年的主干天然又细又矮，就是「芽」，不需要单独的芽模型。`limb(base, tip, thick, birth, span)` 直接收基点与末端，方向靠 `setFromUnitVectors` 换算，不用手算欧拉角。
   - 叶 / 叶团 / 花的几何中心就是它的**终点**，所以必须另给挂点：缩放的同时把位置从挂点插到终点（上面那行 `lerpVectors`，数学上等价于「把轴心搬到挂点」）→ 缩放 = 从母体**鼓出来再推到位**。
   - **省掉挂点就是那个经典 bug**：只缩放的话，幼小时是「一个悬在终点半空的缩小版自己」—— 树冠会变成一颗离树干老远的飘球，幼叶会浮在茎旁边。
2. **排期讲物理**。部件的 `birth` 必须晚于「挂点可达」的进度 —— 分枝要等树干长过它的挂点高度才萌出，否则挂点本身就是悬空的，再正确的轴心也救不回来。树干进度 t 时的高度 = `len * ease(t)`，据此反推每片叶 / 每根分枝的最早 birth，再手工错开节奏。
3. **谢幕补叙事**。子叶、中层叶只属于幼年期，树冠成形前后用 `retire` 缩回挂点 —— 看起来像被树干重新吸收，而不是原地消失成一个点。成树脚下留着子叶会穿帮，这也是真实植物的行为。

> 分枝的基点要**埋进树干内部**（离轴距离小于该高度的树干半径），不是贴在树干表面。表面那一层在幼年期还很细，等树干长粗，贴表面的基点就会被落在外面 —— 成树上看就是一根悬空的断枝。

### 进度怎么送进来

两种模式，别混用：

- **跟随**（专注中）：`trackProgress(startedAt, endsAt)`，目标进度由渲染循环**每帧**按真实时间插值。上层的倒计时 ticker 只有 2Hz，用它推 3D 会把生长切成半秒一级的台阶 —— 这是「按秒数控制生长」看起来卡顿的根因，不是缓动不够。
- **静态**（首页预览 / 完成 / 放弃后复位 / `?p=`）：`setProgress(p)`，钉住并退出跟随。

`shown` 每帧按 `1 - e^(-dt/τ)`（τ = `GROW_TAU` = 0.3s）指数逼近 `goal`。选指数而不是匀速追赶，是因为目标移动时它的速度连续 —— 匀速追赶在目标每次跳变处有折角，看起来就是一顿一顿的。`prefers-reduced-motion` 下直接钉到目标值。

### 取景怎么居中

构图要落在**可用空间**（顶栏底边 → 卡片顶边；卡片收起时是把手顶边）的正中，卡片收起后这块地方变高，构图就得整体下移。

- 上层 `syncBand()` 量出这块空间的中心占视口高度的比例，交给 `scene.setBand(ratio)`；视图切换、收起/展开、`resize` 时各调一次。
- 场景用 `camera.setViewOffset` 做**镜头平移**（离轴投影）把画面整体上下挪 —— 不动机位也不动 `target`，所以环境运镜、拖动、滚轮缩放都不受影响。
- 每套取景的 `CAM[mode].center` 是它的「构图中心」：该世界点会被摆到可用空间正中。这个值按**成品**的剪影标定（量渲染结果的上下边界，不是几何中心），因此不随植物生长漂移。
- `syncBand()` 一律用 `offsetTop` / `offsetHeight` 这类**不含 transform** 的量。面板与把手此刻正走 0.3 秒的收起过渡，`getBoundingClientRect()` 拿到的是过渡途中的位置 —— 那等于读到上一个状态的几何，收起与展开的取景会刚好互换，症状是「收起后树往上跑」。
- 偏移按 `SHIFT_TAU`（0.22s）指数追赶，和卡片收起是同一个节奏；首帧与 `prefers-reduced-motion` 下直接到位。

## 性能

- 每帧只改 transform（visible + scale）与 tree.js 的 uniform，**零几何重建**；progress 不变时一次都不算。
- 渲染器是 `WebGPURenderer`（tree.js 的 TSL 节点材质只有它画得了），无 WebGPU 时自动退 WebGL2；两者都没有的设备走 2D 简版（`isWebGLAvailable`）。
- 森林 = 每条记录 `createTree` 一棵（stylized 约 6.4k 三角面，零贴图）。一棵约 10–20ms（桌面），所以进场时才现生成、每帧最多 `BUILD_PER_FRAME` 棵，并按 id 缓存最近 `TREE_CACHE` 棵；超额且不在场上的才 `dispose()`。
- WebGPU 的管线异步编译：`createScene` 末尾先 `compileAsync` 一遍（含隐藏的森林），否则首帧空白数秒。`powerPreference` 只能给 `low-power` / `high-performance`，写 `'default'` 会让 WebGPU 初始化失败、悄悄退到 WebGL2。
- 引擎产物 `vendor/forest3d.min.js` 约 890 KB（gzip 约 257 KB），旧 r185 WebGL 版是 575 KB / 148 KB。
- 轻风交给 tree.js 的 `sceneWind`（强度 `WIND.strength`），环境动画关掉 / 低画质时归零。
- 基元精度集中在 `GEO`：圆柱类可精确指定分段数；多面体族（Icosahedron / Dodecahedron）的面数是 `base × (detail + 1)²`，所以 detail 0→1 是 ×4，1→2 是 ×2.25 —— 想「翻倍」就挑后者那档。

## 换树种 / 调树的样子

树本身来自 tree.js,不再手搭。常见改法都在 `scene.js` 顶部的常量与 `makeTree`:

1. **增删树种**：改 `core.js` 的 `SPECIES`（测试断言了总数），同步 `sw.js` 预缓存里的 id 列表（测试会核对），再 `npm run build:forest-thumbs -- <id>` 生成缩略图并提交。**换风格**：改 `profileOf` 里的 `TREE.stylized`;新用的 tree.js 导出要在 `scripts/build-forest-three.mjs` 的插件里登记子路径（现在特判了 `stylized` 与 `SPECIES_*`）,然后 `npm run build:forest`。换完用 `?species=` 扫一遍。
2. **调交棒**:`HANDOFF` 决定树何时接手；手搭的嫩芽 / 子叶的 `retire` 要落在树已经长出自己枝叶之后。
3. **手搭开场**仍按上文的生长脚本方法：`limb(base, tip, thick, birth, span, retire?)` 造茎，`pop(mesh, anchor, birth, span, retire?)` 造种子 / 子叶。
4. **调试**（两个开关，都只影响自己）：
   - `?p=0.35` 把生长定格在任意进度（仅无进行中的专注时生效）；配 `?qa` 关动画与风，截图稳定。
   - `?species=maple` 只换首页预览的树种（不写进偏好）,配 `?qa&p=` 逐种核对。
   - `?dev` 放出「15 秒」时长档，用来实时看完一整轮生长。不带 `?dev` 时该档从 DOM 里摘掉，访客看到的还是四档。

   `npm run build && npm run preview`（dev server 下静态壳 404），从 0.05 到 1 扫几个点：0.2 / 0.3 看子叶，0.4 / 0.55 看交棒有没有穿帮，0.9 / 1 看开花。
5. **2D 简版**:`index.html` 里的降级 SVG 仍是五阶段（`html[data-stage]` 驱动，阈值来自 `core.js` 的 `stageOf`），它是旧株型的剪影，不跟随 Seed 变化。

## 边界

- 依赖版本精确锁定（three 0.187.0、tree.js 0.9.0,tree.js 还在 1.0 之前）；升级任何一个都要重扫上面的进度点，并升 `sw.js` 的 `CACHE`。
- 手搭部分不做顶点形变 / 骨骼：只剩开场几十个面，transform 级缩放足够。
- 单页上限 30 株(`FOREST_LIMIT`)。真要放开，改用 tree.js 的 `createForest`（实例化，但一页只有几个 Variant,失去「每棵对应一条记录」）。
