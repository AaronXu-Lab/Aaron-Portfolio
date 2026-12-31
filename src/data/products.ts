/**
 * 产品注册表 —— /products/ 页面的唯一接线点，分三个 Section:
 *  · products:「大」产品（独立发布的 App / 开源项目）
 *  · tools:小工具（站内自制，PWA 或独立静态壳）
 *  · games:小游戏（「玩个 Go」，与小工具同构，仅卡片样式不同；卡片一律不显示 PWA 徽标，新增游戏同样适用）
 *
 * 新增产品：补一条记录 + 把缩略图放进 public/media/products/。
 * 新增小工具：参照 src/pages/tools/flypy.astro(PWA)或 public/tools/travel-maps/（静态壳）。
 */

export interface ProductLink {
  label: string;
  href: string;
  icon: 'app-store-logo' | 'github-logo' | 'arrow-up-right';
}

export interface ProductEntry {
  slug: string;
  name: string;
  /** 英文 mono 小标 */
  en: string;
  /** 一句话定位（全角标点） */
  tagline: string;
  /** 产品介绍（全角标点） */
  description: string;
  /** 缩略图（public 路径，方形图标） */
  image: string;
  imageAlt: string;
  links: ProductLink[];
  tags: string[];
  status?: 'shipped' | 'wip';
}

export interface ToolEntry {
  slug: string;
  name: string;
  en: string;
  /** 造物页卡片描述：最多三行（约 45 个字） */
  description: string;
  /** 工具卡片使用的方形图标（public 路径） */
  icon: string;
  iconAlt: string;
  /** 是否为可安装的 PWA（可添加到手机主屏幕）。小工具卡片据此显示徽标；games 照实填写，但卡片不显示 */
  pwa: boolean;
  /** 卡片角标上的一枚技术标签（大写 mono 小胶囊，如 HTML5），与 PWA 徽标同槽位 */
  badge?: string;
  status: 'shipped' | 'wip';
  tags?: string[];
  /** 首次登记日期（YYYY-MM-DD），首页按此字段混排小工具和游戏 */
  date: string;
  homeDescription?: string;
  /** 覆盖默认链接（默认 /tools/<slug>/） */
  href?: string;
  /** 在新标签页打开（独立壳工具，脱离主站导航） */
  newTab?: boolean;
  /**
   * 小游戏卡片的底：用游戏打开后看到的背景（取自游戏自己的资源 / CSS，属于工具独立视觉，不走主站 token），
   * tone 决定卡片文字用深色还是浅色
   */
  cover?: { background: string; tone: 'dark' | 'light' };
}

export const products: ProductEntry[] = [
  {
    slug: 'lyoon-garment',
    name: 'Lyoon Garment',
    en: 'Brand Website',
    tagline: 'Garment-dye expertise, made for a global audience',
    description:
      'An English-language website for a garment-dye apparel manufacturer, bringing together product collections, a wash library, manufacturing capabilities and industry articles. Built to help international brands explore the range and start a production inquiry.',
    image: '/media/products/lyoon-garment-icon.png',
    imageAlt: 'Lyoon Garment logo',
    links: [
      {
        label: 'Visit Website',
        href: 'https://lyoongarment.com/',
        icon: 'arrow-up-right',
      },
    ],
    tags: ['Website', 'Apparel', 'B2B'],
    status: 'shipped',
  },
  {
    slug: 'comic-manga',
    name: '漫漫书架',
    en: 'COMIC & MANGA',
    tagline: '收藏、阅读与整理漫画',
    description:
      '为漫画爱好者打造的阅读与收藏 App：整理个人漫画库、追踪阅读进度，支持日漫从右向左、欧美漫画从左向右及条漫纵向阅读；兼容 EPUB、MOBI、AZW3、PDF、ZIP 等格式，可连接 iCloud、Google Drive、百度网盘、Komga、OneDrive、Dropbox、SMB 与 WebDAV，另有剪藏和 AI 重绘功能。',
    image: '/media/products/comic-manga-icon.jpg',
    imageAlt: '漫漫书架 App 图标',
    links: [
      // App Store 页面暂不可用，先不放跳转（恢复时在此补回 label: 'App Store' 的链接）
      { label: '设计案例', href: '/work/comic-manga/', icon: 'arrow-up-right' },
    ],
    tags: ['iOS / iPadOS', 'SwiftUI', 'AI 重绘'],
  },
  {
    slug: 'mastergo2figma',
    name: 'MasterGo2Figma',
    en: 'PLUGIN SUITE',
    tagline: '把 MasterGo 图层迁移为可编辑的 Figma 图层',
    description:
      '开源迁移工具：MasterGo 端的 SendToFigma 将页面和图层导出为 JSON ZIP，Figma 端的 ReceiveFromMasterGo 上传后还原为可编辑图层；也支持直接导入 MasterGo 原生 .mg 文件，并提供本地 Python 中继服务与 CLI，适合大文件和批量处理。',
    image: '/media/products/mastergo2figma.png',
    imageAlt: 'MasterGo2Figma 图标：设计图层迁移',
    links: [
      {
        label: 'GitHub',
        href: 'https://github.com/AaronXu-Lab/MasterGo2Figma',
        icon: 'github-logo',
      },
    ],
    tags: ['Figma 插件', 'MasterGo', '开源'],
  },
  {
    slug: 'seal-note',
    name: 'Seal Note',
    en: 'ENCRYPT NOTES',
    tagline: '快速记录，不打断当前工作',
    description:
      'iOS / iPadOS 与 macOS 的 Markdown 便签：macOS 菜单栏常驻，全局快捷键随时唤起悬浮便签；iPhone 与 iPad 提供笔记列表和全屏编辑器。每篇笔记都是标准 Markdown 文件，不锁数据，iCloud Drive 跨设备自然同步；敏感内容可在 macOS 上选择端侧 AES-GCM 加密。SwiftUI + AppKit 原生体验，无账号、无追踪。',
    image: '/media/products/seal-note-icon.png',
    imageAlt: 'Seal Note App 图标',
    links: [
      {
        label: 'GitHub',
        href: 'https://github.com/AaronXu-Lab/EncryptNotes_for_TRAE',
        icon: 'github-logo',
      },
    ],
    tags: ['iOS / macOS', 'Markdown', '端侧加密'],
  },
];

/** 小游戏（「玩个 Go」Section），字段与小工具同构 */
export const games: ToolEntry[] = [
  {
    slug: 'escape-the-ape',
    date: '2026-12-29',
    homeDescription: '画弹线接住悟空，躲开尖刺',
    name: '悟空蹦蹦蹦',
    en: 'ESCAPE THE APE',
    description: '在悟空脚下划出弹线，接住香蕉，躲开尖刺。试试一口气能蹦多高。',
    icon: '/tools/escape-the-ape/icon.webp',
    iconAlt: '悟空蹦蹦蹦游戏图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '触屏操作', '离线可玩'],
    href: '/tools/escape-the-ape/',
    newTab: true,
    cover: {
      background:
        "linear-gradient(195deg, transparent 23%, var(--band-bg) 54%) border-box no-repeat, url('/tools/escape-the-ape/card-jump.webp') center top / 100% auto border-box no-repeat",
      tone: 'dark',
    },
  },
  {
    slug: 'giant-boulder-of-death',
    date: '2026-12-24',
    homeDescription: '操控巨石冲下山坡，撞碎房屋',
    name: '死亡巨石',
    en: 'GIANT BOULDER OF DEATH',
    description: '操控巨石冲下山坡，跳过尖刺，撞碎沿途的房屋。蓄满能量，变身带刺巨石！',
    icon: '/tools/giant-boulder-of-death/icon.png',
    iconAlt: '橙色放射纹背景上的死亡巨石标志',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '竖屏 3D', '离线可玩'],
    href: '/tools/giant-boulder-of-death/',
    newTab: true,
    // V3 试玩画面取山谷一段，避开顶部计分栏和左侧能量槽。
    cover: {
      background:
        "linear-gradient(transparent, var(--band-bg) 52%) border-box no-repeat, url('/tools/giant-boulder-of-death/card-track.webp') right 15% / 120% auto border-box no-repeat",
      tone: 'dark',
    },
  },
  {
    slug: 'gold-miner',
    date: '2026-12-07',
    homeDescription: '瞄准金块放钩，限时赚够目标金额',
    name: '黄金矿工',
    en: 'GOLD MINER',
    description: '瞄准金块放钩，在倒计时结束前赚够目标金额。遇到沉重的石头，可以用炸药脱手。',
    icon: '/tools/gold-miner/icon.webp',
    iconAlt: '银发矿工头像',
    pwa: false,
    badge: 'HTML5',
    status: 'shipped',
    tags: ['Flash 怀旧', 'Canvas', '触屏操作'],
    href: '/tools/gold-miner/',
    newTab: true,
    cover: {
      background:
        "linear-gradient(to bottom, transparent 20%, var(--band-bg)) border-box no-repeat, url('/tools/gold-miner/cover.webp') right top / cover border-box no-repeat",
      tone: 'dark',
    },
  },
  {
    slug: 'flying-ninja-cat',
    date: '2026-07-31',
    name: '飞天忍者猫',
    en: 'FLYING NINJA CAT',
    description: '童年 Flash 页游的 H5 重制：点击起跳、发射绳索，在夜空里一路摆荡向前，吃金币。',
    icon: '/tools/flying-ninja-cat/icon.png',
    iconAlt: '飞天忍者猫游戏图标',
    pwa: false,
    badge: 'HTML5',
    status: 'shipped',
    tags: ['Flash 怀旧', 'Canvas', '本地运行'],
    href: '/tools/flying-ninja-cat/',
    newTab: true,
    // 打开后的标题画面：夜空 + 屋顶；压一层夜空色渐变保证文字可读
    cover: {
      background:
        "linear-gradient(180deg, rgb(6 20 38 / 0.2) 0%, rgb(6 20 38 / 0.86) 42%, rgb(6 20 38 / 0.95) 100%), url('/tools/flying-ninja-cat/assets/backgrounds/title-wide.jpg') 70% 0% / auto 160%",
      tone: 'dark',
    },
  },
  {
    slug: 'candy-match',
    date: '2026-07-26',
    name: '糖果漫游',
    en: 'CANDY MATCH',
    description: '无限流糖果三消：限时完成随机任务，赚糖果券换道具；四消、五消会生成连锁技能糖。',
    icon: '/tools/candy-match/icon.svg',
    iconAlt: '糖果漫游图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '三消游戏', '离线可玩'],
    href: '/tools/candy-match/',
    newTab: true,
    // 与 public/tools/candy-match/css/style.css 的 body 背景一致：奶油桃色 + 淡紫光斑
    cover: {
      background:
        'radial-gradient(circle at 12% 5%, rgb(255 207 165 / 0.65), transparent 70%), radial-gradient(circle at 90% 8%, rgb(210 191 255 / 0.5), transparent 70%), linear-gradient(145deg, #fff9ef, #f8efff)',
      tone: 'light',
    },
  },
];

export const tools: ToolEntry[] = [
  {
    slug: 'quickread', name: 'QuickRead 阅读器', en: 'QuickRead',
    date: '2026-12-31',
    homeDescription: '把 Medium 文章存到本地，离线读',
    description: '粘贴 Medium 文章链接，把正文和配图存进本地书库，断网也能接着读。',
    icon: '/tools/quickread/icon-192.png', iconAlt: 'QuickRead 阅读器图标',
    pwa: true, status: 'shipped', tags: ['Medium', '离线阅读'],
    href: '/tools/quickread/', newTab: true,
  },
  {
    slug: 'comic-manga', name: '漫漫书架', en: 'Comic&Manga',
    date: '2026-12-20',
    homeDescription: '按系列整理和阅读图片型 EPUB',
    description: '把图片型 EPUB 存进本地书架，按系列整理。单页、双页或纵向滚动，离线也能接着读。',
    icon: '/tools/comic-manga/icon-192.png', iconAlt: '漫漫书架：黄色漫画书',
    pwa: true, status: 'shipped', tags: ['漫画', 'EPUB', '离线阅读'],
    href: '/tools/comic-manga/', newTab: true,
  },
  {
    slug: 'wardrobe', name: '衣集', en: 'WARDROBE',
    date: '2026-11-01',
    homeDescription: '把衣服整理成透明底图片并打标签',
    description: '把衣架上的衣服整理成透明图片和标签，本地保存，筛选后打包导出。',
    icon: '/tools/wardrobe/icon-192.png', iconAlt: '衣集：衣架与衬衫',
    pwa: true, status: 'shipped', tags: ['本地相册', 'AI 去背'],
    href: '/tools/wardrobe/', newTab: true,
  },
  {
    slug: 'prompt-lab',
    date: '2026-09-29',
    name: 'Prompt 擂台',
    en: 'PROMPT ARENA',
    description: '同一段 Prompt 交给不同模型实现，切换着直接体验各自的作品。',
    icon: '/tools/prompt-lab/pelican-v4-192.png',
    iconAlt: '鹈鹕骑自行车，Prompt 擂台图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '模型对比', '固定 Prompt'],
    href: '/tools/prompt-lab/',
    newTab: true,
  },
  {
    slug: 'stash',
    date: '2026-09-21',
    name: '暂存箱',
    en: 'STASH',
    description: '免登录的公共暂存箱：放下一段文字或一个文件，换台设备直接取，保留 7 天。',
    icon: '/tools/stash/icon-192.png',
    iconAlt: '暂存箱图标',
    pwa: true,
    status: 'shipped',
    tags: ['跨设备', '临时存储', '公共箱子'],
    href: '/tools/stash/',
    newTab: true,
  },
  {
    slug: 'flypy',
    date: '2026-07-20',
    name: '小鹤双拼练习器',
    en: 'FLYPY TRAINER',
    description: '小鹤双拼的离线练习器，支持实体键盘和触屏，逐键提示，也能练自己的文本。',
    icon: '/tools/flypy/icon-192.png',
    iconAlt: '小鹤双拼练习器图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '小鹤双拼', '离线可用'],
  },
  {
    slug: 'focus-forest',
    date: '2026-07-25',
    name: '专注森林',
    en: 'FOCUS FOREST',
    description: '专注时种下一株 3D 植物，随进度长大，完成后种进你的森林。数据只存在本机。',
    icon: '/tools/focus-forest/icon.svg',
    iconAlt: '专注森林图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', 'Three.js', '专注计时'],
    href: '/tools/focus-forest/',
    newTab: true,
  },
  {
    slug: 'grid-breakpoint',
    date: '2026-08-07',
    name: 'Grid 断点计算器',
    en: 'GRID BREAKPOINT',
    description: '从最大宽度、列数和间距反推响应式断点，带实时预览和可复制的 CSS。',
    icon: '/tools/grid-breakpoint/icon.svg',
    iconAlt: 'Grid 断点计算器图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '响应式栅格', '离线可用'],
    href: '/tools/grid-breakpoint/',
    newTab: true,
  },
  {
    slug: 'travel-maps',
    date: '2026-07-19',
    name: '出发吧打工人！',
    en: 'TRAVEL MAPS',
    description: '手账风格的等时旅行地图：从五个出发城市，看高铁、飞机、驾车到各城要多久。',
    icon: '/tools/travel-maps/travel-logo.png',
    iconAlt: '出发吧打工人旅行地图图标',
    pwa: false,
    status: 'shipped',
    tags: ['地图', 'D3', '旅行'],
    href: '/tools/travel-maps/',
    newTab: true,
  },
  {
    slug: 'mesh-gradient',
    date: '2026-09-18',
    name: 'Mesh Gradient 图片生成器',
    en: 'MESH GRADIENT',
    description: '给截图加上可调的 Mesh Gradient 背景、留白与阴影，按原尺寸导出 PNG。',
    icon: '/tools/mesh-gradient/icon.svg',
    iconAlt: 'Mesh Gradient 图片生成器图标',
    pwa: false,
    badge: 'CANVAS',
    status: 'shipped',
    tags: ['Mesh Gradient', '出图', '本地处理'],
    href: '/tools/mesh-gradient/',
    newTab: true,
  },
  {
    slug: 'motion-lab',
    date: '2026-12-26',
    homeDescription: '预览动效，复制缓动曲线和时长',
    name: 'Motion Lab',
    en: 'MOTION LAB',
    description: '拖动贝塞尔曲线，组合预览位移、不透明度、缩放和圆角变化，一键复制曲线与时长。',
    icon: '/tools/motion-lab/icon-192.png',
    iconAlt: 'Motion Lab 图标',
    pwa: true,
    status: 'shipped',
    tags: ['PWA', '动效设计', '离线可用'],
    href: '/tools/motion-lab/',
    newTab: true,
  },
];
