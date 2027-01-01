# 工作流:新增博客文章

流程已固化为脚本 `site/scripts/add-post.mjs`。你只需要提交 `.md` 文件。

## 用法

```bash
cd site
npm run add:post -- <文章.md>            # 单篇
npm run add:post -- a.md b.md c.md       # 多篇
npm run add:post -- --force <文章.md>    # 覆盖同名旧文
```

跑完验证:`npm run dev` 打开脚本打印的「上线地址」,或 `npm run build`。

## 对来稿 .md 的要求(非常宽松)

| 项 | 规则 |
| --- | --- |
| frontmatter | **可整个省略**,或只写一部分;支持 Hexo 风格(`tag`/`tags` 混用均可) |
| `title` | 缺省时取正文第一个 `# 一级标题`(该行会从正文移除,避免页面双标题);再退回文件名 |
| `date` | 缺省 = 当前时间;写裸时间戳(`2026-07-05 14:00:00`)按**中国时区**理解 |
| `tags` | 缺省 = `随笔` |
| `categories` | 缺省 = `随笔`(博客页筛选 chip 会自动出现新分类) |
| 摘要 | 正文里放一行 `<!-- more -->` 手动指定截断点;否则自动取前 140 字 |
| 图片 | **相对路径图片会被自动复制**到 `public/blog-assets/<slug>/` 并改写引用;http(s) 外链与 `/` 绝对路径保持不动 |
| 文件名 | 即 slug:`我的文章.md` → `/blog/我的文章/`(URL 经 github-slugger 处理:小写化、剥标点) |

脚本自动补齐:`author: Aaron Xu`、`excerpt`、`minutes`(按中文 400 字/分钟)。

## 示例

最小可用来稿(无 frontmatter):

```markdown
# 当 App 开始融化(二)

正文第一段,会成为摘要。

<!-- more -->

![配图](./img/shot.png)

正文继续……
```

```bash
npm run add:post -- ~/Desktop/当-App-开始融化(二).md
# ✓ 已写入 src/content/blog/当-App-开始融化(二).md
#   图片:复制 1 张 → public/blog-assets/…/
#   上线地址:/blog/当-app-开始融化二/
```

## 文章插图与动效

需要跟随深浅色主题或带交互的插图，写成 `src/post-figures/<名称>.html`，在原稿里单独一行放占位符：

```html
<div data-post-figure="<名称>"></div>
```

构建时由 `src/components/PostBody.astro` 替换成插图，名称写错会直接报错。样式统一放在 `src/styles/post-figures.css`，颜色只取 Token。

## 注意

- **勿手改 `src/content/blog/` 下的文件**;要改内容:改原稿 → `add:post --force` 重新导入。
- `npm run import:blog` 是**全量重建**(读 Hexo 目录、清空重写整个 blog 目录),只在需要重同步存量文章时用;它不会知道 `add:post` 加的新文章 —— 全量重导后需把新文章的原稿重新 `add:post` 一遍。建议:新文章的原稿 .md 长期保留(或直接放进 Hexo 的 `_posts` 目录再 import,二选一)。
- 文章正文遵循全站排版约定:全角标点、成对破折号「——」可用。

## 浏览器后台发文

在仓库根目录运行 `npm run blog:set-key`，输入并确认 8–20 个字符的访问密钥。终端输入不会回显，脚本只将随机盐和哈希写入 Git 忽略的 `.dev.vars.blog`。请把输入的原始密钥保存在密码管理器里。设置或更换之后，启动或重启 `npm run dev:blog`，打开 `http://localhost:8787/blog/admin/` 并输入访问密钥。更换密钥后需要重新登录。

登录后点击「新建文章」，填写标题和正文，选择「保存为草稿」或「发布文章」。Vditor 使用 IR 模式，文章保存为 Markdown。已发布文章会出现在博客列表、详情和首页的最近文章中，已发布文章可以更新，也可以在弹窗确认后删除。草稿也可以删除。通过文件导入的存量文章继续通过原来的 Markdown 工作流维护。

后台发布的文章在详情页会自动多出一个「直接写的」标签，用来和文件导入的文章区分。标签由 `workers/blog/content.mjs` 的 `tagsHTML` 在展示时加上，不写进数据库，也不需要在后台手动填写。

线上入口为 `/blog/admin/`。首次启用需在主站 Worker 所属 Cloudflare 账号创建 `aaron-portfolio-blog` D1 和同账户的 `aaron-portfolio-blog-media` R2，将 D1 ID 填入 `wrangler.jsonc`，执行 `wrangler d1 migrations apply BLOG_DB --remote`，并通过 `npx wrangler secret bulk .dev.vars.blog` 将两个 `BLOG_ACCESS_KEY_*` 值设为 `aaron-portfolio` Worker secrets。应用数据库迁移后再使用主站现有部署流程。上传的配图有公开访问地址。
