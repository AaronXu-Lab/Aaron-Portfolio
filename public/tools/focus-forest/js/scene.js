/**
 * 专注森林 · 3D 场景层 —— 只负责场景与动画，不承载任何界面文字。
 *
 * 植物是「接力」生长的,setProgress(0–1) 连续驱动:
 * - 开场(种子 → 破土 → 子叶)仍是手搭的「生长脚本」:部件按 (anchor, birth, span, retire)
 *   排期,从自己的挂点等比缩放;子叶到期沿原路缩回挂点谢幕。
 * - 树本身交给 tree.js(stylized 风格):按 session id 派生的 Seed 长出一棵独一无二的树,
 *   进度映射成它的 Growth uniform,收尾段把 Season 拨回早春，满树开花。
 *   森林里每棵树用自己记录的 id 重新长出同一棵 —— 不用落库。
 * 方法论见 workflows/focus-forest-plants.md。
 *
 * 环境动感：画面静止时视角仍在极缓慢地摆动，全场树木像被轻风吹拂一样轻晃。
 * 代价是可见时会持续渲染(不再「静止即停 rAF」),所以只剩环境动画时限到 30fps ——
 * 这么慢的摆动 30 帧和 120 帧肉眼分不出，GPU 与电量却省掉大半;拖动 / 进出场 / 收起等
 * 真动作仍跑满帧。低性能与 prefers-reduced-motion 下环境动画整体关掉，页面不可见时完全停渲染。
 *
 * three(WebGPURenderer,无 WebGPU 时自动退到 WebGL2)与 tree.js 都走 vendor/forest3d.min.js:
 * 由 scripts/build-forest-three.mjs 按本文件用到的 `THREE.Xxx` / `TREE.xxx` 摇树生成 ——
 * 这里新用一个类或函数，记得重跑 npm run build:forest。
 */

import * as THREE from '../vendor/forest3d.min.js';
import { TREE } from '../vendor/forest3d.min.js';
import { forestSpot, hash01, speciesOf } from './core.js';

/** 单页森林上限，超过就分页。 */
const FOREST_LIMIT = 30;
/** 森林的树按 id 缓存的上限(约三页);进场时每帧最多现生成几棵。 */
const TREE_CACHE = 90;
const BUILD_PER_FRAME = 2;

/**
 * 接力：手搭的种子与子叶管开场,tree.js 的树从 HANDOFF 起接手,Growth 线性映射到 1。
 * tree.js 在 Growth 0–0.15 只是一根看不见的细棍，正好藏在破土的芽里。
 */
const HANDOFF = 0.14;
/**
 * Season(0 = 早春):专注中停在该树种的「绿」，收尾段(SEASON_FROM → 1)拨到它的「完成」——
 * 会开花的满树开花，结果的挂果，其余转秋色。两个值都按树种自己的 Season Profile 算(seasonsOf)。
 * 森林里的树就定格在「完成」这一刻。
 */
const SEASON_FROM = 0.82;
/** 「绿」前后要留的余量(Season 单位),盖住 tree.js 按 Seed 做的季节错位。 */
const SEASON_MARGIN = 0.06;
/** tree.js 的树按真实尺寸生成，这里统一缩进这个框(高 × 冠幅)，与旧版成株同高、不出岛。 */
const TREE_BOX = { height: 2.2, width: 2.5 };
/** 轻风强度(0–1),只给叶子一点活气;环境动画关掉时归零。 */
const WIND = { direction: [1, 0, -0.4], strength: 0.14 };

/**
 * 相机锁死在两套取景里,只让用户转动视角(不能缩放 / 平移 / 自由移动)。
 * 水平方向不设限,可以一直拖着转;俯仰仍然夹紧,否则会翻到地面以下。
 * target 压到接近地面：被摄主体（植物）因此落在画面上半部，底部留给 HTML 面板。
 */
const CAM = {
  // center 是这套取景的「构图中心」:该世界点会被摆到可用空间的正中(见 setBand)。
  // 植株连岛大致占 y -0.4 ~ 2.6,所以中心在 1.1;森林是一片矮树冠,压到 0.9。
  plant: { fov: 38, radius: 10, polar: 1.13, target: [0, -0.35, 0], center: [0, 0.86, 0] },
  // 森林用更长的焦段 + 拉远，压掉近大远小，像个手办盆景
  forest: { fov: 26, radius: 26, polar: 1.05, target: [0, 0.6, 0], center: [0, -0.29, 0] },
};
const POLAR_MIN = 0.5;
const POLAR_MAX = 1.36;
/**
 * 滚轮 / 双指捏合缩放的倍率区间,相对各自模式的默认机位。
 * 植株只有一株,拉太远会剩一堆空,所以幅度比森林收敛。
 */
const ZOOM = {
  plant: { min: 0.72, max: 1.45 },
  forest: { min: 0.55, max: 1.7 },
};
/** 森林取景要装进画面的半宽:岛半径(2.5 × 2.6)加一点呼吸边。 */
const FOREST_FIT = 7.2;
/**
 * 以及半高：整片森林(后排树冠到岩块尖)在画面上约 10.3 个单位高，留一成余量。
 * 只按宽度退的话，横屏桌面上宽度绰绰有余，森林就顶出可用空间、压到顶栏上了。
 */
const FOREST_FIT_V = 5.9;

/** 环境运镜：极慢、幅度极小,只为让画面不死。 */
const DRIFT = { azSpeed: 0.13, azAmp: 0.11, polarSpeed: 0.09, polarAmp: 0.025 };
/** 轻风：每株植物按自己的相位晃,不整齐划一。 */
const BREEZE = { rollSpeed: 0.85, rollAmp: 0.022, pitchSpeed: 0.63, pitchAmp: 0.015 };

/**
 * three r155+ 用物理光照单位，强度量级比旧版大。
 * 深色模式是「月夜」:整体压暗、偏冷,否则一座正午亮度的岛浮在深蓝夜空上很扎眼。
 */
const LIGHT = { hemi: 2.1, sun: 2.4 };
const DAY = { sky: 0xffffff, ground: 0x6f8f5f, sun: 0xfff2da, hemiK: 1, sunK: 1 };
const NIGHT = { sky: 0xc4d4ff, ground: 0x4f6a5c, sun: 0xdde6ff, hemiK: 0.66, sunK: 0.6 };

/** 只剩环境动画(或专注中的慢速生长)时的帧间隔;真动作期间跑满帧。 */
const CALM_STEP = 1 / 30;
/** 滚轮这类「改完立刻要看」的输入之后，满帧再保持这么久(毫秒)。 */
const HOT_MS = 600;

/** 接触阴影：贴地的一片径向渐变，让植物「落」在草皮上，而不是贴在上面。 */
const SHADOW = { color: 0x1f3320, plant: 0.34, forest: 0.3 };

/**
 * 生长追赶的时间常数（秒）：每帧按 1 - e^(-dt/τ) 逼近目标。
 * 指数逼近的好处是目标移动时速度连续 —— 匀速追赶在目标每次跳变时会有折角,
 * 那正是「秒级刷新驱动生长」看起来卡顿的来源。0.3 秒既跟得上又能吃掉抖动。
 */
const GROW_TAU = 0.3;
/**
 * 森林植株进出场：单株 dur 秒长完 / out 秒缩回，彼此错开 gap 秒，
 * 但整批的排队窗口封顶在 window —— 30 株按 0.04 排要 1.2 秒，翻一页就太拖了。
 */
const POP = { dur: 0.26, out: 0.3, gap: 0.04, window: 0.5 };
/** 点中一棵树时的一下轻弹（幅度、时长）。 */
const BUMP = { amp: 0.06, dur: 0.18 };

/**
 * 取景重新居中的时间常数。指数逼近三倍 τ 才收敛，取 0.12 让它在 ≈0.36 秒落定 ——
 * 和卡片收起那条 0.3–0.34 秒的 CSS 过渡同一个节奏，两边看起来是一个动作。
 */
const SHIFT_TAU = 0.12;

/**
 * WebGPURenderer 优先用 WebGPU,没有就退到 WebGL2 —— 它不支持 WebGL1,
 * 所以两样都没有的设备直接走 2D 简版。
 */
export function isWebGLAvailable() {
  try {
    if ('gpu' in navigator) return true;
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

function makeMaterials() {
  const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  return {
    soil: lambert(0x9a6f52),
    grass: lambert(0x7cc46b),
    sprout: lambert(0x63a95c),
    leaf: lambert(0x8ad272),
    leafDeep: lambert(0x5faa54),
    seed: lambert(0x6d4a33),
    rock: lambert(0x7a5640),
  };
}

/** id → tree.js 的整数 Seed。同一条记录永远长出同一棵树。 */
const seedOf = (id) => Math.floor(hash01(String(id)) * 2147483647);

/**
 * 树种档案：定义(Species 套 stylized 风格;classic = 最早那棵 stylized 阔叶樱花)、
 * 缩放、两个季节。每个树种只算一次。
 */
const profiles = new Map();
function profileOf(species) {
  const key = speciesOf(species);
  let prof = profiles.get(key);
  if (!prof) {
    const def = key === 'classic' ? TREE.stylized.broadleaf : TREE.stylized.apply(TREE.SPECIES_BY_NAME[key]);
    prof = { def, scale: 0, ...seasonsOf(def.season) };
    profiles.set(key, prof);
  }
  return prof;
}

function makeTree(id, species, growth, season) {
  const prof = profileOf(species);
  const tree = TREE.createTree(prof.def, { seed: seedOf(id), growth, season });
  if (!prof.scale) {
    // 按第一棵的成品包围盒(树干 + 叶)缩进 TREE_BOX;同树种的其余 Seed 差不太多，共用
    const box = new THREE.Box3();
    for (const mesh of [tree.wood, tree.leaves]) {
      mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingBox.isEmpty()) box.union(mesh.geometry.boundingBox);
    }
    const size = box.getSize(new THREE.Vector3());
    prof.scale = Math.min(
      TREE_BOX.height / Math.max(0.01, box.max.y),
      TREE_BOX.width / Math.max(0.01, size.x, size.z)
    );
  }
  tree.scale.setScalar(prof.scale);
  return tree;
}

/** 关键帧轨道 [{ t, value }] 在 t 处的线性插值;没有轨道给 fallback。 */
function sample(track, t, fallback) {
  if (!track?.length) return fallback;
  if (t <= track[0].t) return track[0].value;
  for (let i = 1; i < track.length; i++) {
    const b = track[i];
    if (t > b.t) continue;
    const a = track[i - 1];
    return a.value + ((b.value - a.value) * (t - a.t)) / Math.max(1e-6, b.t - a.t);
  }
  return track[track.length - 1].value;
}

/** 叶色有多「绿」:g 通道比 r、b 中较大者高出多少(0–1),秋色是负的。 */
function greenness(track, t) {
  if (!track?.length) return 1;
  let k = track.findIndex((key) => key.t >= t);
  if (k < 0) k = track.length - 1;
  const hex = String(track[Math.max(0, k)].value).replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return g - Math.max(r, b);
}

/**
 * 从树种的 Season Profile 推出两个季节:
 * - end(完成):花期最盛(花 ≥ 0.6 的树种)→ 否则挂果最盛(有果的)→ 否则叶子掉落前的最后一刻(秋色)。
 * - green(专注中):叶满、无花无果、叶色偏绿的时刻里，离 end 最近的那个 ——
 *   收尾段从 green 线性拨到 end,离得近才不会半路经过别的花期 / 果期。
 */
function seasonsOf(season = {}) {
  const ts = Array.from({ length: 100 }, (_, i) => i / 100);
  const bloom = ts.map((t) => sample(season.blossom, t, 0));
  const fruit = ts.map((t) => (season.fruit ? sample(season.fruit, t, 0) : 0));
  const cover = ts.map((t) => sample(season.leafCoverage, t, 1));
  /** 峰值所在那一段连续平台的中点。 */
  const peak = (values) => {
    const max = Math.max(...values);
    let i = values.findIndex((v) => v >= max - 0.02);
    let j = i;
    while (j + 1 < values.length && values[j + 1] >= max - 0.02) j++;
    return { max, t: (ts[i] + ts[j]) / 2 };
  };
  let end;
  const flower = peak(bloom);
  const crop = peak(fruit);
  if (flower.max >= 0.6) end = flower.t;
  else if (crop.max >= 0.5) end = crop.t;
  else {
    // 秋色：0.5–0.95 里叶子还挂满的最后一刻
    const last = ts.filter((t, i) => t >= 0.5 && t <= 0.95 && cover[i] >= 0.95).pop();
    end = last ?? 0.3;
  }
  // 每棵树的 Seed 会把季节前后错开一点(variation.season),所以「绿」要在前后 SEASON_MARGIN 内都成立，
  // 否则个别树在专注中途就提前冒花 / 挂果
  const ok = (i, strict) =>
    cover[i] >= 0.95 &&
    bloom[i] < 0.05 &&
    (!strict || (fruit[i] < 0.05 && greenness(season.leafColor, ts[i]) > 0.02));
  const span = Math.round(SEASON_MARGIN * 100);
  const calm = (strict) =>
    ts.filter((t, i) => {
      for (let k = Math.max(0, i - span); k <= Math.min(ts.length - 1, i + span); k++) if (!ok(k, strict)) return false;
      return true;
    });
  const pool = calm(true).length ? calm(true) : calm(false);
  const green = pool.length ? pool.reduce((a, t) => (Math.abs(t - end) < Math.abs(a - end) ? t : a)) : 0.3;
  return { green, end };
}

/** 专注进度 → tree.js 的 Growth / Season(按树种档案)。 */
const growthAt = (p) => clamp((p - HANDOFF) / (1 - HANDOFF), 0, 1);
const seasonAt = (p, prof) =>
  prof.green + (prof.end - prof.green) * smooth(clamp((p - SEASON_FROM) / (1 - SEASON_FROM), 0, 1));

/** 阴影贴图：64px 的径向渐变,中心实、边缘全透明,全场共用一张。 */
function makeShadowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function shadowMaterial(map, opacity) {
  return new THREE.MeshBasicMaterial({
    map,
    color: SHADOW.color,
    transparent: true,
    opacity,
    depthWrite: false,
    // 贴着草皮,深度上往前推一点,免得远看时和草面打架闪烁
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
}

/** 一片阴影：不参与拾取(点树时不能点中树下的影子)。 */
function shadowOf(mat, [x, y, z], r) {
  const mesh = new THREE.Mesh(GEO.disc, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(r, 1, r);
  mesh.raycast = () => {};
  return mesh;
}

/**
 * 全场共用的几何体：每种基元只造一次，靠 scale / position 复用。
 * 多面体族的面数是 base × (detail+1)²;开场的手搭部件只剩几十个面，树的面数看 tree.js
 *(stylized 一棵约 6.4k)。
 */
const GEO = {
  stem: new THREE.CylinderGeometry(0.55, 1, 1, 12, 1),
  leaf: new THREE.IcosahedronGeometry(1, 1),
  soil: new THREE.CylinderGeometry(2.5, 2.15, 0.72, 36),
  grass: new THREE.CylinderGeometry(2.54, 2.5, 0.2, 36),
  // 浮岛下半截：段数故意少,收窄成一块倒挂的岩石,刻面感和上面的圆柱土层拉开
  underside: new THREE.CylinderGeometry(2.08, 0.32, 1, 9, 3),
  rock: new THREE.DodecahedronGeometry(1, 1),
  // 阴影片：单位半径、已放平,scale.x/z 就是半径
  disc: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
};
jagged(GEO.underside, 0.16);

/**
 * 把岩石下半截除顶圈外的顶点按角度径向推拉一点,规整的圆台就成了崎岖的岩块。
 * 扰动只取决于角度:接缝两侧那对重复顶点角度相同,拿到同一个扰动,不会裂缝。
 */
function jagged(geo, amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.49) continue;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = 1 + amount * Math.sin(a * 5 + p.getY(i) * 7) * Math.cos(a * 3 - 1.3);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
}

/** 枝干方向换算用的基准轴（GEO.stem 沿 +Y）。 */
const UP = new THREE.Vector3(0, 1, 0);

function part(geo, mat, [x, y, z], [sx, sy, sz], rot) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  return mesh;
}

/** 叶片：压扁的二十面体。 */
const leafOf = (mat, pos, size, rot) => part(GEO.leaf, mat, pos, [size, size * 0.62, size], rot);

/**
 * 生长脚本:整株植物是一张部件清单,每个部件登记 anchor(挂点)、birth(出生进度)、
 * span(生长跨度)、可选 retire = [开始, 跨度](到期原路缩回挂点退场 —— 幼叶谢幕)。
 * 驱动只有一个原语:从挂点等比缩放 0→1。挂点决定语义 ——
 * 枝干挂在自己的基点上,缩放即从基点抽长变粗(幼年主干天然又细又矮,就是芽);
 * 叶 / 叶团 / 花挂在树干或主冠内部,缩放同时把它从挂点推到就位,所以是「从母体鼓出来」。
 * 挂点不能省:几何中心就是终点位置,只缩放的话幼小时是一个悬在终点半空的缩小版自己。
 * 排期约束:birth 必须晚于挂点可达的进度(茎长过挂点高度),否则挂点本身就是悬空的。
 * 接力后只剩开场这一段(种子 / 嫩芽 / 子叶),p ≥ 0.52 时全部谢幕，树交给 tree.js。
 */
function buildPlant(mat) {
  const root = new THREE.Group();
  const parts = [];

  const enroll = (node, anchor, birth, span, ease, retire) => {
    root.add(node);
    parts.push({
      node,
      base: node.scale.clone(),
      home: node.position.clone(),
      anchor: anchor ? new THREE.Vector3(...anchor) : null,
      birth,
      span,
      ease,
      retire,
    });
    return node;
  };
  /** 叶 / 叶团 / 花 / 种子:从挂点鼓出并推到就位,带一点回弹。 */
  const pop = (mesh, anchor, birth, span, retire) =>
    enroll(mesh, anchor, birth, span, backOut01, retire);
  /** 枝干:直接给基点与末端,挂点即基点,不必再手算欧拉角与中点。 */
  const limb = (base, tip, thick, birth, span, retire) => {
    const from = new THREE.Vector3(...base);
    const dir = new THREE.Vector3(...tip).sub(from);
    const len = dir.length();
    const g = new THREE.Group();
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(UP, dir.normalize());
    g.add(part(GEO.stem, mat.sprout, [0, len / 2, 0], [thick, len, thick]));
    // 组本身就落在基点上,缩放天然从基点起算,不需要额外的挂点
    return enroll(g, null, birth, span, smooth, retire);
  };

  // 0–0.3 种子:一摊土 + 半埋的豆,芽破壳而出后缩回土里(挂点在地面)
  pop(part(GEO.rock, mat.soil, [0, 0.02, 0], [0.44, 0.085, 0.44], [0, 0.4, 0]), [0, 0, 0], -0.01, 0.01, [0.18, 0.14]);
  pop(part(GEO.leaf, mat.seed, [0, 0.115, 0], [0.17, 0.13, 0.17], [0.4, 0.3, 0.2]), [0, 0, 0], -0.01, 0.01, [0.1, 0.12]);

  // 0.02–0.24 嫩芽:一根绿茎自地面抽长;tree.js 的树干在里面长粗后,沿原路缩回土里交棒
  limb([0, 0, 0], [0, 0.62, 0], 0.06, 0.02, 0.22, [0.36, 0.14]);

  // 子叶:挂点沿茎由低到高,等茎长过挂点才出现;树长出自己的叶子后依次缩回茎上
  pop(leafOf(mat.leaf, [-0.11, 0.28, 0.04], 0.14, [0, 0.4, 0.6]), [0, 0.24, 0], 0.12, 0.08, [0.32, 0.12]);
  pop(leafOf(mat.leaf, [0.13, 0.33, 0.01], 0.17, [0, 0, -0.55]), [0, 0.28, 0], 0.14, 0.08, [0.34, 0.12]);
  pop(leafOf(mat.leafDeep, [0.02, 0.42, -0.08], 0.11, [0.4, 0, 0.1]), [0, 0.38, 0], 0.17, 0.08, [0.36, 0.12]);
  pop(leafOf(mat.leafDeep, [-0.2, 0.5, -0.06], 0.17, [0, 0.5, 0.55]), [0, 0.46, 0], 0.2, 0.08, [0.38, 0.12]);
  pop(leafOf(mat.leaf, [0.17, 0.58, 0.05], 0.18, [0, 0, -0.5]), [0, 0.55, 0], 0.23, 0.08, [0.4, 0.12]);

  applyGrowth(parts, 1);
  return { root, parts };
}

/** 把进度应用到整份生长脚本:局部进度 → 缓动 → 谢幕衰减 → 从挂点等比缩放并推到就位。 */
function applyGrowth(parts, p) {
  for (const it of parts) {
    let k = it.ease(clamp((p - it.birth) / it.span, 0, 1));
    if (it.retire) k *= 1 - smooth(clamp((p - it.retire[0]) / it.retire[1], 0, 1));
    it.node.visible = k > 0.001;
    const s = Math.max(k, 0.001);
    it.node.scale.copy(it.base).multiplyScalar(s);
    // 挂点在别处的部件:缩放的同时把位置从挂点插到终点,等价于「轴心在挂点上」
    if (it.anchor) it.node.position.lerpVectors(it.anchor, it.home, s);
  }
}

function buildIsland(mat, scale) {
  const g = new THREE.Group();
  g.add(part(GEO.soil, mat.soil, [0, -0.36, 0], [1, 1, 1]));
  // 倒挂的岩块要够深：相机仰角 30° 俯看，浅了会整个藏在土层前沿后面
  g.add(part(GEO.underside, mat.rock, [0, -1.62, 0], [1, 1.86, 1], [0, 0.35, 0]));
  g.add(part(GEO.grass, mat.grass, [0, 0.02, 0], [1, 1, 1]));
  // 少量石头装饰，位置固定，不参与动画
  g.add(part(GEO.rock, mat.seed, [1.62, 0.06, 0.72], [0.17, 0.12, 0.15], [0.4, 0.8, 0.2]));
  g.add(part(GEO.rock, mat.seed, [-1.42, 0.05, -1.04], [0.12, 0.09, 0.11], [0.2, 0.3, 0.5]));
  g.add(part(GEO.rock, mat.grass, [-1.72, 0.06, 0.86], [0.2, 0.1, 0.18], [0, 0.6, 0]));
  g.scale.setScalar(scale);
  return g;
}

/** 庆祝脉冲用的回弹(0 处不归零,脉冲从 86% 起跳正合适)。 */
const backOut = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
/** 标准 easeOutBack:0 处归零,生长脚本的「鼓出」用它。 */
const backOut01 = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
const smooth = (x) => x * x * (3 - 2 * x);

/**
 * bare:只画树(不画浮岛与影子),给 scripts/build-forest-thumbs.mjs 截树种缩略图用(?thumb)。
 */
export async function createScene(canvas, { motion = true, onQuality, bare = false } = {}) {
  // 透明画布：天空由 CSS 的 --sky 提供，深浅色与「离开页面变暗」都归样式表管，不在这里再存一份颜色
  // MSAA 一律打开:这点面数在手机上也不构成负担,关掉的锯齿感远比开销显眼
  // 不要 high-performance:双显卡笔记本会为这点面数专门唤醒独显，白白耗电发热。
  // 也不能写 'default':WebGPU 的 requestAdapter 只认 low-power / high-performance,
  // 传 'default' 会初始化失败，悄悄退到 WebGL2。
  // tree.js 的材质是 TSL 节点材质，只有 WebGPURenderer 画得了;没有 WebGPU 时它自己退到 WebGL2
  const renderer = new THREE.WebGPURenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  await renderer.init();
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();

  const hemi = new THREE.HemisphereLight(DAY.sky, DAY.ground, LIGHT.hemi);
  const sun = new THREE.DirectionalLight(DAY.sun, LIGHT.sun);
  sun.position.set(3.4, 6.2, 3.8);
  scene.add(hemi, sun);

  const camera = new THREE.PerspectiveCamera(CAM.plant.fov, 1, 0.1, 120);

  // 活株用独立材质副本：放弃时的淡出只能改自己的 opacity,不能牵连森林
  const activeMat = makeMaterials();
  const baseMat = makeMaterials();
  const shadowMap = makeShadowTexture();
  const plantShadowMat = shadowMaterial(shadowMap, SHADOW.plant);
  const forestShadowMat = shadowMaterial(shadowMap, SHADOW.forest);

  const plantView = new THREE.Group();
  const plant = buildPlant(activeMat);
  // 活株的树：首页预览用固定 Seed,开始专注后换成这次 session 的(trackProgress 带进来)
  let treeKey = 'preview|classic';
  plant.prof = profileOf('classic');
  plant.tree = makeTree('preview', 'classic', growthAt(1), seasonAt(1, plant.prof));
  plant.root.add(plant.tree);
  // 活株的阴影不挂在植株上：种子下落、庆祝回弹时影子应该钉在地上，只随生长变大
  const plantShadow = shadowOf(plantShadowMat, [0, 0.083, 0], 1);
  const plantIsland = buildIsland(activeMat, 0.66);
  plantView.add(plantIsland, plantShadow, plant.root);
  if (bare) plantIsland.visible = plantShadow.visible = false;
  scene.add(plantView);

  const forestView = new THREE.Group();
  forestView.visible = false;
  forestView.add(buildIsland(baseMat, 2.6));
  scene.add(forestView);

  // 轻风交给 tree.js:只写 uniform,GPU 上摆叶子;环境动画关掉时归零(截图稳定)
  TREE.sceneWind.set({ direction: WIND.direction, strength: motion ? WIND.strength : 0 });

  const forestPlants = [];

  const particles = makeParticles();
  scene.add(particles.points);

  let mode = 'plant';
  let orbit = { azimuth: 0, polar: CAM.plant.polar };
  let zoom = 1;
  let quality = 'auto';
  let paused = false;
  let dimTarget = 0;
  let dim = 0;
  let fade = 1;
  let drop = 0;
  let clock = 0;
  let goal = 1; // buildPlant 出厂即 p=1,shown/goal 与之一致
  let shown = 1;
  let span = null; // 专注中的时间区间:非空则每帧自算目标进度
  let tween = 0;
  let onPick = null;
  /** 可用空间的中心占视口高度的比例(0.5 = 正中);由上层量出面板实际占位后告知。 */
  let bandRatio = 0.5;
  /** 可用空间的高度占视口的比例：森林按它退机位，保证整片装进去。 */
  let bandSize = 0.6;
  let shift = 0; // 当前镜头偏移(CSS px,正 = 构图往下)
  let shiftGoal = 0;
  let framed = false;

  /** 环境动画开关：低性能或 reduced-motion 下彻底关掉。 */
  const ambient = () => motion && quality !== 'low';

  const holds = new Set();
  let raf = 0;
  let last = 0;
  let acc = 0;
  let busy = false;
  let lively = false; // 上一帧有没有「真动作」(区别于只剩环境动画)
  let hotUntil = 0;
  let frames = 0;
  let slowFrames = 0;

  /** 滚轮缩放这类输入不经过动画队列，靠它把接下来一小段时间顶回满帧。 */
  const kick = () => {
    hotUntil = performance.now() + HOT_MS;
  };

  // 深色模式 = 月夜光照;跟随系统切换
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  let night = darkQuery.matches;
  function light() {
    const look = night ? NIGHT : DAY;
    hemi.color.setHex(look.sky);
    hemi.groundColor.setHex(look.ground);
    sun.color.setHex(look.sun);
    hemi.intensity = LIGHT.hemi * look.hemiK * (1 - dim * 0.62);
    sun.intensity = LIGHT.sun * look.sunK * (1 - dim * 0.7);
  }
  darkQuery.addEventListener?.('change', (e) => {
    night = e.matches;
    light();
    requestRender();
  });

  const target = new THREE.Vector3();
  const spherical = new THREE.Vector3();

  /** 森林植株的进出场队列与「点了哪棵」的一下轻弹。 */
  const entering = [];
  const exiting = [];
  let bump = null;

  /** 活株的生长：开场的部件排期 + 接力后 tree.js 的 Growth / Season(都只写 uniform)。 */
  function grow(p) {
    applyGrowth(plant.parts, p);
    plant.tree.growth = growthAt(p);
    plant.tree.season = seasonAt(p, plant.prof);
    plant.tree.visible = p > HANDOFF;
    // 影子跟着树冠铺开：种子时只是脚下一小圈，成树时罩住整个冠幅
    const crown = smooth(clamp((p - 0.3) / 0.6, 0, 1));
    plantShadow.scale.set(0.26 + 0.8 * crown, 1, 0.26 + 0.8 * crown);
  }
  grow(shown);
  light();

  function updateCamera() {
    const conf = CAM[mode];
    target.set(...conf.target);
    const on = ambient();
    const azimuth = orbit.azimuth + (on ? Math.sin(clock * DRIFT.azSpeed) * DRIFT.azAmp : 0);
    const polar = clamp(
      orbit.polar + (on ? Math.sin(clock * DRIFT.polarSpeed + 1.7) * DRIFT.polarAmp : 0),
      POLAR_MIN,
      POLAR_MAX
    );
    const sinP = Math.sin(polar);
    spherical.set(Math.sin(azimuth) * sinP, Math.cos(polar), Math.cos(azimuth) * sinP);
    // 竖屏可视宽度不够:植物模式往后退一点即可;森林按宽高比精确退到整座岛进画,
    // 否则手机上默认机位只装得下岛中央一小块
    let radius = conf.radius;
    if (mode === 'forest') {
      const halfH = Math.tan((camera.fov * Math.PI) / 360);
      const halfW = halfH * Math.max(camera.aspect, 0.01);
      radius = Math.max(radius, FOREST_FIT / halfW, FOREST_FIT_V / (halfH * bandSize));
    } else if (camera.aspect < 1) {
      radius *= 1.25;
    }
    camera.position.copy(target).addScaledVector(spherical, radius * zoom);
    camera.lookAt(target);
    applyShift(radius * zoom);
  }

  /**
   * 取景偏移：用「镜头平移」(setViewOffset 的离轴投影)把画面整体上下挪,
   * 不动机位也不动 target —— 环境运镜、拖动、缩放全都不受影响。
   */
  function applyShift(dist) {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    // center 相对 target 的高度差,换算成像素:这是「构图中心」当前偏离画面正中的量
    const conf = CAM[mode];
    const unitsPerPx = (2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / h;
    const centerUp = ((conf.center[1] - conf.target[1]) * Math.sin(orbit.polar)) / unitsPerPx;
    // 目标:构图中心落在可用空间的中心。两项都是「画面要往下挪多少像素」
    shiftGoal = centerUp + (bandRatio - 0.5) * h;
    // 首帧与无动效时直接到位,别让页面一打开就先滑一下
    if (!motion || !framed) {
      shift = shiftGoal;
      framed = true;
    }
    if (Math.abs(shift) < 0.01) camera.clearViewOffset();
    else camera.setViewOffset(w, h, 0, -shift, w, h);
  }

  /** 上层量出可用空间(顶栏底边 → 卡片顶边)的中心比例与高度比例后调这里。 */
  function setBand(ratio, size) {
    const next = clamp(Number(ratio) || 0.5, 0.2, 0.8);
    const nextSize = clamp(Number(size) || 0.6, 0.25, 1);
    if (next === bandRatio && nextSize === bandSize) return;
    bandRatio = next;
    bandSize = nextSize;
    start();
    requestRender();
  }

  function render() {
    updateCamera();
    renderer.render(scene, camera);
  }

  /** 轻风：绕 z / x 微幅摆动,phase 让每株错开;不动 rotation.y(森林靠它做朝向)。 */
  function breeze(group, phase) {
    group.rotation.z = Math.sin(clock * BREEZE.rollSpeed + phase) * BREEZE.rollAmp;
    group.rotation.x = Math.sin(clock * BREEZE.pitchSpeed + phase * 1.7) * BREEZE.pitchAmp;
  }

  /**
   * 推进一帧。返回这一帧之后是否还要继续排帧;同时把 lively 记成「有没有真动作」——
   * 只剩环境摆动与专注中的慢速生长时 lively = false,下一帧起降到 CALM_STEP。
   */
  function tick(dt) {
    clock += dt;
    let alive = false;
    let moving = false;

    if (tween > 0) {
      // 庆祝脉冲:整株从 86% 回弹到 100%,略过冲
      tween = Math.max(0, tween - dt / 0.42);
      plant.root.scale.setScalar(0.82 + 0.18 * backOut(1 - tween));
      moving = true;
    }

    // 专注中的目标进度每帧按真实时间重算:上层秒级刷新只管数字,生长不再走台阶
    if (span) {
      const total = span.endsAt - span.startedAt;
      goal = total > 0 ? clamp((Date.now() - span.startedAt) / total, 0, 1) : 1;
      alive = true;
    }

    if (shown !== goal) {
      const gap = goal - shown;
      shown = motion ? shown + gap * (1 - Math.exp(-dt / GROW_TAU)) : goal;
      if (Math.abs(goal - shown) < 0.0004) shown = goal; // 收尾,免得无限逼近
      grow(shown);
      // 跟随模式下的生长每帧只挪一丝，算环境级;钉到新进度的那种追赶才是看得见的动作
      if (span) alive = true;
      else moving = true;
    }

    if (entering.length && advance(entering, dt, POP.dur, backOut01)) moving = true;
    if (exiting.length && advance(exiting, dt, POP.out, smooth, true)) moving = true;

    if (bump) {
      bump.t = Math.min(1, bump.t + dt / BUMP.dur);
      // 一去一回:sin 的半个周期,起终点都正好是原尺寸
      bump.g.scale.setScalar(bump.base * (1 + Math.sin(bump.t * Math.PI) * BUMP.amp));
      if (bump.t >= 1) bump = null;
      moving = true;
    }

    // 卡片收起 / 展开后重新居中：镜头平移跟着滑过去,和卡片同一个节奏
    if (shift !== shiftGoal) {
      shift += (shiftGoal - shift) * (1 - Math.exp(-dt / SHIFT_TAU));
      if (Math.abs(shiftGoal - shift) < 0.2) shift = shiftGoal;
      moving = true;
    }

    if (drop > 0) {
      drop = Math.max(0, drop - dt / 0.45);
      const k = 1 - drop; // 加速下落,落到 y=0
      plant.root.position.y = 0.9 * (1 - k * k);
      moving = true;
    }

    if (ambient()) {
      if (mode === 'plant') breeze(plant.root, 0);
      else for (const g of forestPlants) breeze(g, g.userData.phase);
      alive = true;
    }

    if (dim !== dimTarget) {
      const step = dt / 0.5;
      dim = dim < dimTarget ? Math.min(dimTarget, dim + step) : Math.max(dimTarget, dim - step);
      light();
      moving = true;
    }

    if (fade < 1) {
      fade = Math.max(0, fade - dt / 0.8);
      for (const m of plantMaterials()) {
        // 节点材质切透明要重建管线:只在头一帧切一次,之后每帧只改 opacity(uniform)
        if (!m.transparent) {
          m.transparent = true;
          m.needsUpdate = true;
        }
        m.opacity = fade;
      }
      plantShadowMat.opacity = SHADOW.plant * fade;
      if (fade > 0) moving = true;
    }

    if (particles.update(dt)) moving = true;

    lively = moving;
    return alive || moving;
  }

  function frame(now) {
    raf = 0;
    if (paused) return;
    // 只用 rAF 时间戳互减，不和 performance.now() 混：两个时钟可能差出一大截(后台恢复、
    // 无头浏览器)，混用会让 dt 变成负数、acc 永远够不到门槛，循环空转却一帧不画
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
    last = now;
    acc += dt;
    const calm = quality === 'low' || (!lively && !holds.size && now > hotUntil);
    // 留 4ms 余量:60Hz 下两帧累加会因浮点误差略小于 1/30,不留就退化成每三帧一渲(20fps)
    if (acc >= (calm ? CALM_STEP - 0.004 : 0)) {
      sampleQuality(dt);
      busy = tick(acc);
      render();
      acc = 0;
    }
    if (busy || holds.size) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || paused) return;
    busy = true;
    last = 0; // 首帧以自己的时间戳起算
    acc = CALM_STEP; // 首帧总是立刻画，之后再看要不要降帧
    raf = requestAnimationFrame(frame);
  }

  /**
   * 低性能自动降档：跳过启动期(加载 / 编译着色器的卡顿不算数)再采样 120 帧,
   * 过半慢于 34ms(跌破 30fps)才降画质。原来从第一帧就采、24ms 就算慢,
   * 手机启动抖动几乎必然被误判成低画质,然后整段会话都顶着 DPR=1 的马赛克。
   * ponytail: 只看帧耗时的粗启发式；误判的代价仅是画质更低,不影响功能
   */
  const WARMUP = 30;
  const SAMPLE = 120;
  function sampleQuality(dt) {
    if (quality !== 'auto' || frames >= WARMUP + SAMPLE) return;
    frames++;
    if (frames <= WARMUP) return;
    if (dt > 0.034) slowFrames++;
    if (frames >= WARMUP + SAMPLE && slowFrames > SAMPLE / 2) setQuality('low');
  }

  function setQuality(next) {
    const was = quality;
    quality = next;
    // 3x 屏上 1.5 倍渲染的插值放大是锯齿感的另一半来源,上限提到 2;低画质档才压到 1
    renderer.setPixelRatio(next === 'low' ? 1 : Math.min(devicePixelRatio || 1, 2));
    if (next === 'low') {
      particles.clear();
      // 环境动画停在中位,别把树留在歪着的姿态上
      plant.root.rotation.set(0, 0, 0);
      for (const g of forestPlants) g.rotation.set(0, g.rotation.y, 0);
      TREE.sceneWind.set({ strength: 0 });
    }
    if (was !== next) onQuality?.(next);
    resize();
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    requestRender();
  }

  function requestRender() {
    if (!raf && !paused) render();
  }

  /** 静态进度：钉在某个值上（首页预览 / 完成 / 放弃后复位），并退出跟随模式。 */
  function setProgress(p, { animate = true } = {}) {
    span = null;
    goal = clamp(Number(p) || 0, 0, 1);
    if (!animate || !motion || quality === 'low') {
      if (shown !== goal) {
        shown = goal;
        grow(shown);
      }
      requestRender();
      return;
    }
    if (shown !== goal) start();
  }

  /**
   * 跟随模式：把整段专注的起止时间交给场景，进度由渲染循环每帧按真实时间插值。
   * 后台回来、刷新、时钟漂移都自动对齐 —— 目标始终从时间戳算，不靠累加。
   */
  function trackProgress(startedAt, endsAt, id, species) {
    setTree(id, species);
    span = { startedAt, endsAt };
    start();
  }

  function setDim(on) {
    dimTarget = on ? 1 : 0;
    if (!motion) {
      dim = dimTarget;
      light();
      requestRender();
      return;
    }
    start();
  }

  /** 活株的全部材质：手搭部件 + tree.js 那棵树的木 / 叶 / 果(放弃时一起淡出)。 */
  function plantMaterials() {
    const { wood, leaves, fruit } = plant.tree;
    return [...Object.values(activeMat), wood.material, leaves.material, fruit.material];
  }

  /**
   * 换一棵树：同一个 id + 树种永远长出同一棵，所以完成后森林里那棵就是你刚才看着长大的这棵。
   * 新树种先异步编好着色器再换上(见 warm),期间旧树照常显示。
   */
  async function setTree(id, species) {
    if (!id) return;
    const sp = speciesOf(species);
    const key = `${id}|${sp}`;
    if (key === treeKey) return;
    treeKey = key;
    await warm([sp]);
    if (treeKey !== key) return; // 等编译时又换了一棵
    const prof = profileOf(sp);
    const next = makeTree(id, sp, growthAt(shown), seasonAt(shown, prof));
    next.visible = plant.tree.visible;
    plant.tree.dispose();
    plant.tree = next;
    plant.prof = prof;
    plant.root.add(next);
    if (fade < 1) for (const m of plantMaterials()) m.opacity = fade;
    grow(shown);
    requestRender();
  }

  function resetPlant() {
    fade = 1;
    drop = 0;
    for (const m of plantMaterials()) {
      if (m.transparent) {
        m.transparent = false;
        m.needsUpdate = true;
      }
      m.opacity = 1;
    }
    plantShadowMat.opacity = SHADOW.plant;
    plant.root.visible = true;
    plant.root.position.set(0, 0, 0);
    plant.root.rotation.set(0, 0, 0);
    plant.root.scale.setScalar(1);
    particles.clear();
    tween = 0;
  }

  /** 开始专注：种子从空中落进土里。 */
  function dropSeed() {
    if (!motion) {
      plant.root.position.y = 0;
      requestRender();
      return;
    }
    drop = 1;
    plant.root.position.y = 0.9;
    start();
  }

  /** 放弃：停止生长并淡出，不留下植株。 */
  function fadeOutPlant() {
    if (!motion) {
      plant.root.visible = false;
      plantShadowMat.opacity = 0;
      requestRender();
      return;
    }
    fade = 0.999;
    start();
  }

  /** 完成：进度钉到 1,整株回弹一下 + 少量粒子。 */
  function celebrate() {
    setProgress(1, { animate: false });
    if (motion && quality !== 'low') {
      tween = 1;
      particles.burst();
      start();
    }
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    clearHover(); // 离开森林就没有可点的树了
    orbit = { azimuth: 0, polar: CAM[next].polar };
    zoom = 1;
    camera.fov = CAM[next].fov;
    camera.updateProjectionMatrix();
    plantView.visible = next === 'plant';
    forestView.visible = next === 'forest';
    if (ambient()) start();
    else requestRender();
  }

  /**
   * 渲染一页森林（≤30 株）:每条记录用自己的 id 当 Seed 重新长出那棵树(定格在开花这一刻)。
   * 换页 / 清空时旧的一批按 stagger 缩回后移除并释放,新的一批同样一株一株长出来 ——
   * 整片树一帧内换掉太突兀。
   */
  /**
   * 树种第一次出场时要编着色器：同步编(第一次 render 里顺手编)会把主线程卡住，
   * 24 个新树种的森林实测卡 1.3 秒。所以先用 compileAsync 异步编好，再上场。
   * 每个树种留一棵「看门」的树(不进场景、不释放),它的材质活着，编好的管线就不会随着
   * 森林里的树被释放而一起回收。
   */
  /**
   * three 的 compileAsync 不可重入：两次同时跑会撞上内部的 _precompilationState(实测
   * 直接抛错、整个 3D 退到 2D 简版)。所以所有异步编译都排进这一条队列，一个接一个。
   */
  let compiling = Promise.resolve();
  const compile = (object, target = null) =>
    (compiling = compiling.then(() => renderer.compileAsync(object, camera, target)).catch(() => {}));

  const keepers = new Map();
  const warming = new Map(); // 树种 → 它那次编译的 Promise,同时来两次就等同一个
  function warm(list) {
    const ids = [...new Set(list.map(speciesOf))];
    const todo = ids.filter((sp) => !keepers.has(sp));
    if (todo.length) {
      const g = new THREE.Group();
      for (const sp of todo) {
        const t = makeTree('keeper', sp, 1, profileOf(sp).end);
        keepers.set(sp, t);
        g.add(t);
      }
      // 编不了(compile 已吞掉错误)就留给第一次 render 去编
      const job = compile(g, scene).then(() => g.clear());
      for (const sp of todo) warming.set(sp, job);
    }
    return Promise.all(ids.map((sp) => warming.get(sp)));
  }

  let forestToken = 0;
  function showForest(records, pick) {
    onPick = pick || null;
    const token = ++forestToken;
    const list = records.slice(-FOREST_LIMIT);
    const fresh = list.some((r) => !keepers.has(speciesOf(r.species)));
    if (!fresh) return layoutForest(list);
    // 新树种先编好再换页;旧的一页在此期间照常显示
    warm(list.map((r) => r.species)).then(() => {
      if (token === forestToken) layoutForest(list);
    });
  }

  function layoutForest(list) {
    const animate = ambient();

    // 旧的一批交给退场队列(不动 forestPlants 之外的东西,拾取只认新的)
    for (const g of forestPlants) {
      if (!animate) release(g);
      else exiting.push({ g, base: g.scale.x, wait: 0, t: 0 });
    }
    if (animate) stagger(exiting, 0);
    else {
      // 不做动效时把还挂在退场队列里的旧植株一并清干净
      for (const it of exiting) release(it.g);
      exiting.length = 0;
    }
    forestPlants.length = 0;
    entering.length = 0;
    bump = null;

    list.forEach((record, i) => {
      const g = new THREE.Group();
      g.add(shadowOf(forestShadowMat, [0, 0.03, 0], 0.95));
      // 有进场动画时，树等轮到它冒出来那一帧才生成(见 advance),打开森林不卡一下
      if (!animate) plantTree(g, record.id, record.species);
      const seed = hash01(record.id);
      const [x, z] = forestSpot(i);
      // 草皮顶面在 0.312(岛缩放 2.6),树根略微压进去一点,根盘露在外面
      g.position.set(x, 0.3, z);
      g.rotation.set(0, seed * Math.PI * 2, 0);
      // 时长越长的树略高一点，肉眼能看出差别但不夸张
      const base = 0.62 + Math.min(0.45, record.minutes / 150) + seed * 0.12;
      g.scale.setScalar(animate ? 0.001 : base);
      g.userData.record = record;
      g.userData.phase = seed * Math.PI * 2;
      g.userData.base = base;
      forestView.add(g);
      forestPlants.push(g);
      if (animate) entering.push({ g, base, wait: 0, t: 0 });
    });
    /*
     * 两批用同一个顺序（都从中心往外），新的一批整体晚 POP.out 秒起步：
     * 每个坑位上「旧的缩完」正好接「新的长出来」，既能重叠省时间又不会两株叠在一坑。
     */
    if (animate) stagger(entering, exiting.length ? POP.out : 0);
    if (animate || ambient()) start();
    else requestRender();
  }

  /**
   * 推进一条进出场队列：先耗 wait，再把 t 推到 1。
   * back = true 时是缩回（1 → 0），放完从场里移除。返回队列这一帧是否还活着。
   */
  function advance(queue, dt, dur, ease, back = false) {
    let built = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
      const it = queue[i];
      if (it.wait > 0) {
        it.wait -= dt;
        continue;
      }
      // 进场的树现生成：每帧最多 BUILD_PER_FRAME 棵，其余顺延到下一帧
      if (!back && !it.g.userData.tree) {
        if (built >= BUILD_PER_FRAME) continue;
        plantTree(it.g, it.g.userData.record.id, it.g.userData.record.species);
        built++;
      }
      it.t = Math.min(1, it.t + dt / dur);
      const k = back ? 1 - ease(it.t) : ease(it.t);
      it.g.scale.setScalar(Math.max(0.001, it.base * k));
      if (it.t < 1) continue;
      if (back) release(it.g);
      else it.g.scale.setScalar(it.base);
      queue.splice(i, 1);
    }
    return queue.length > 0;
  }

  /**
   * 森林的树按记录 id 缓存：换页翻回来、完成一棵后重排，都不必重新生成。
   * 缓存只留最近 TREE_CACHE 棵，超出的(且不在场上的)释放几何体与材质。
   */
  const treeCache = new Map();
  function plantTree(g, id, species) {
    let tree = treeCache.get(id);
    // 同一棵树正挂在退场中的旧组上(同一页重排时会撞上)就另生成一棵,不去抢
    if (!tree || tree.parent) tree = makeTree(id, species, 1, profileOf(species).end);
    treeCache.delete(id);
    treeCache.set(id, tree); // 重新插入 = 标记为最近使用
    g.add(tree);
    g.userData.tree = tree;
  }

  /** 移出场景;树摘下来留在缓存里，缓存超额时释放最久没用、且不在场上的。 */
  function release(g) {
    forestView.remove(g);
    const tree = g.userData.tree;
    if (tree) {
      g.remove(tree);
      g.userData.tree = null;
    }
    for (const [id, t] of treeCache) {
      if (treeCache.size <= TREE_CACHE) break;
      if (t.parent) continue;
      t.dispose();
      treeCache.delete(id);
    }
  }

  /** 按黄金角螺旋的落点顺序（中心 → 外圈）排队，整批不超过 POP.window。 */
  function stagger(queue, offset) {
    const gap = queue.length > 1 ? Math.min(POP.gap, POP.window / (queue.length - 1)) : 0;
    queue.forEach((item, i) => (item.wait = offset + i * gap));
  }

  // ---- 单指拖动旋转 + 双指捏合缩放（森林限定;不支持平移 / 自由移动） ----
  const drag = { id: null, x: 0, y: 0, moved: 0 };
  const touches = new Map(); // pointerId → [x, y],同时按下的所有指针
  let pinch = null; // 双指落定瞬间的基准 { dist, zoom }
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  /**
   * 鼠标划过森林里的树时给 pointer 光标 —— 那是唯一可点的东西,不给指针没人知道能点。
   * 射线检测不便宜(30 株,每株上千个面),所以只对鼠标做,并按 80ms 节流。
   */
  let hovering = false;
  let hoverAt = 0;
  function clearHover() {
    if (!hovering) return;
    hovering = false;
    canvas.style.cursor = '';
  }
  function hover(e) {
    if (mode !== 'forest' || !onPick || drag.id !== null) return;
    const now = e.timeStamp || 0;
    if (now - hoverAt < 80) return;
    hoverAt = now;
    const on = !!castAt(e);
    if (on === hovering) return;
    hovering = on;
    canvas.style.cursor = on ? 'pointer' : '';
  }

  const touchDist = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  };

  canvas.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* 合成事件没有活动指针,忽略 */
    }
    if (touches.size === 2) {
      // 第二根手指落下:拖转手势转为捏合,本次不再算「点了一下」
      pinch = { dist: touchDist(), zoom };
      drag.id = null;
    } else if (touches.size === 1) {
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moved = 0;
    }
    holds.add('drag');
    start();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && touches.size >= 2) {
      // 触屏没有滚轮,捏合承担缩放;与滚轮同一套 zoom 与上下限
      const lim = ZOOM[mode];
      zoom = clamp((pinch.zoom * pinch.dist) / touchDist(), lim.min, lim.max);
      kick();
      return;
    }
    if (e.pointerId !== drag.id) return;
    clearHover(); // 拖动中不做悬停判定,松手时再重新算
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    orbit.azimuth -= dx * 0.006; // 水平不夹紧,可以一直转
    orbit.polar = clamp(orbit.polar - dy * 0.005, POLAR_MIN, POLAR_MAX);
  });

  /**
   * 滚轮 / 触控板缩放:两套取景都开放,改的是机位距离的倍率。
   * deltaMode 各设备不一样(像素 / 行 / 页),先归一化再夹紧,免得一格就冲到底。
   */
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const lim = ZOOM[mode];
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const delta = clamp(e.deltaY * unit, -120, 120);
      const next = clamp(zoom * (1 + delta * 0.0018), lim.min, lim.max);
      if (next === zoom) return;
      zoom = next;
      kick();
      if (ambient()) start();
      else requestRender();
    },
    { passive: false }
  );

  function endDrag(e) {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size < 2) pinch = null;
    if (!touches.size) holds.delete('drag');
    if (e.pointerId === drag.id) {
      drag.id = null;
      if (drag.moved < 8) pickAt(e);
    }
    requestRender();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  // 悬停判定要在「没按下」时也跑，所以单独挂一条；触屏没有悬停，不必浪费射线
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') hover(e);
  });
  canvas.addEventListener('pointerleave', clearHover);

  /** 屏幕坐标 → 命中的那株植物（没打中返回 null）。悬停与点选共用。 */
  function castAt(e) {
    if (!forestPlants.length) return null;
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(forestPlants, true)[0];
    let node = hit?.object;
    while (node && !node.userData.record) node = node.parent;
    return node || null;
  }

  function pickAt(e) {
    if (mode !== 'forest' || !onPick || !forestPlants.length) return;
    const node = castAt(e);
    if (!node) return onPick(null);
    // 被点的那棵自己弹一下:详情卡才像是从这棵树里出来的,而不是凭空冒出来
    if (ambient() && node.userData.base) {
      bump = { g: node, base: node.userData.base, t: 0 };
      start();
    }
    onPick(node.userData.record);
  }

  /*
   * WebGPU 的管线是异步编译的：不先编好，第一次 render 会整帧空白好几秒，
   * 而静止时(?qa / reduced-motion)没有循环来补画。森林的岛和树此刻不可见，
   * 先临时打开一并编进去(森林的树与活株同一套材质图),再关回去。
   */
  forestView.visible = true;
  compile(scene);
  await warm(['classic']);
  forestView.visible = false;

  new ResizeObserver(resize).observe(canvas);
  setQuality('auto');
  // 后台标签页里 rAF 不会回调,别在那时候排帧(排了也只会留个假 id)
  if (ambient() && !document.hidden) start();

  return {
    resize,
    requestRender,
    setBand,
    setProgress,
    trackProgress,
    /** 首页预览换树种(专注中不调)。 */
    setSpecies: (species) => setTree('preview', species),
    setDim,
    setMode,
    showForest,
    celebrate,
    fadeOutPlant,
    resetPlant,
    drop: dropSeed,
    get quality() {
      return quality;
    },
    pause() {
      paused = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    resume() {
      paused = false;
      // 后台加载的页面会留下一个永远不会回调的 rAF id,不清掉的话
      // start() / requestRender() 的 `if (raf)` 守卫会把动画和重绘一起挡死
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (ambient() || span || holds.size || busy) start();
      else requestRender();
    },
  };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/**
 * 完成时的一小把粒子:48 颗小多面体的 InstancedMesh(1 次绘制),1.6 秒内落幕。
 * 不用 Points:WebGPU 的点恒为 1 像素，画不出有大小的光点。
 */
function makeParticles() {
  const COUNT = 48;
  const SIZE = 0.045;
  const positions = new Float32Array(COUNT * 3);
  const velocities = new Float32Array(COUNT * 3);
  const material = new THREE.MeshBasicMaterial({
    color: 0xfff0b8,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material, COUNT);
  points.frustumCulled = false; // 实例散在包围球之外，别被整体裁掉
  points.raycast = () => {};
  points.visible = false;
  const m = new THREE.Matrix4();
  let life = 0;

  function write() {
    for (let i = 0; i < COUNT; i++) {
      m.makeScale(SIZE, SIZE, SIZE).setPosition(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      points.setMatrixAt(i, m);
    }
    points.instanceMatrix.needsUpdate = true;
  }

  return {
    points,
    burst() {
      for (let i = 0; i < COUNT; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.15 + Math.random() * 0.5;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = 1.2 + Math.random() * 0.9;
        positions[i * 3 + 2] = Math.sin(a) * r;
        velocities[i * 3] = Math.cos(a) * 0.6;
        velocities[i * 3 + 1] = 0.9 + Math.random() * 1.1;
        velocities[i * 3 + 2] = Math.sin(a) * 0.6;
      }
      life = 1;
      points.visible = true;
      material.opacity = 1;
      write();
    },
    clear() {
      life = 0;
      points.visible = false;
    },
    update(dt) {
      if (life <= 0) return false;
      life = Math.max(0, life - dt / 1.6);
      for (let i = 0; i < COUNT; i++) {
        velocities[i * 3 + 1] -= dt * 1.9;
        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
      }
      write();
      material.opacity = life;
      if (life === 0) points.visible = false;
      return true;
    },
  };
}
