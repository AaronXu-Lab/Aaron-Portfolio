# 01 面向 AI 的设计系统

[返回整篇大纲](soia-work-case-outline.md)

## AaronUI

[打开 AaronUI 设计系统 ↗](https://www.xuweinan.com/aaronui/)

这是我给 Soiawork 做的设计系统，基于真实代码搭建，包含了完整的设计样式、组件和规范。同时也实现了 MCP 方便 AI 直接接入。

![AaronUI 速览，色阶与字阶、含加载状态的开关、面包屑、滑块及 Companion Surface 布局](../../public/media/soia-work-case/aaronui-gallery.webp)

## 设计怎么跟上开发的速度

AI 能大幅提升开发效率，这一点在行业里已经是共识了。之前看到一篇[对 OpenAI 产品设计负责人的访谈](https://m.sohu.com/a/1075281991_122074763)，里面有个问题问得很直接。

> 工程师借助 AI 后，生产力能提高 10 倍，有时甚至 100 倍，为什么设计团队没有得到同样的增幅？

设计师却受限于各种条件，很难靠 AI 获得同样幅度的提升。所以开发速度快于设计，已经成为了必然。

所以在项目起步，从 0 构建设计系统的这段时间，我就在思考，是否可以构建起一套 AI 友好的设计系统，让 AI 直接读取？

我说的不是使用代码方式读取的设计 Token、组件实现，而是完整的设计判断依据，让 AI 在有了这些上下文的帮助下，可以直接自主实现一些设计的细节。

### 让 AI 读设计系统

Soiawork 的品牌设计沿用市场同事的方案。颜色、字体、动效这些放在 Styles 里，产品用到的组件放在 Components 里。这两部分都有现成的代码，AI 读起来倒没什么困难。

麻烦的是，同一个需求，往往有好几个组件都能用。即使把每个组件的源码都读一遍，也未必能看出当初为什么这里用了这个，换个地方又用了另一个。

所以在 Patterns 里，我把做这些选择的依据也写了进去。AI 接到需求后，可以通过 MCP 先在 AaronUI 里搜一下，找到相关的设计范式，读对应的使用说明和示例。选定了方案，再去查具体组件的用法。

### 对话右边的那块区域

假设需求只有这么一句话。

> 我想把几段对话里的调研结果汇总到同一份报告里。

很多 AI 工具都可以在对话右边打开一份文档。看截图大同小异，试着在左边切换一下对话，区别就出来了。

在 AaronUI 的 [Auxiliary Panels](https://www.xuweinan.com/aaronui/zh/patterns/auxiliary-panels/) 里，AI 可以查到两个判断依据。继续聊天的时候，文档需不需要一直放在旁边？如果需要，换一段对话以后，这份文档还用不用得上？

先看一个更常见的情况。我让 AI 帮我写了一份调研报告，左边提修改意见，右边看它改得怎么样。这时候我切去另一段对话，上一份报告还占着右半个屏幕就有点奇怪了。报告是这次对话的产物，所以我会把对话和报告放在同一个工作区里，中间用一条线分开（Split Pane）。

回到刚才的需求。我要在几段对话之间来回切换，往同一份报告里补内容。这时候要是每切一次对话，右边的报告就跟着消失，我还得把它再打开一遍。这里我会给报告一个独立的工作区，和左边的对话之间留出间隔（Companion Surface）。

所以这个需求里，能帮 AI 选中 Companion Surface 的，恰好是「几段对话」和「同一份报告」。单看「报告可编辑」是区分不了这两种情况的。

至于聊到一半，只想打开报告核对一个数字，浮在对话上面看一眼就好了（Float Panel）。为了看这个数字，把整段对话挤窄，文字重新排一遍，多少有点麻烦。

### Design Agent

当然，如果一开始给的需求就只有「在对话旁边打开文档」，那设计系统写得再详细，也不知道我接下来要拿这份文档做什么。

所以在动手之前，我会先用 Shaping 把这类影响方案的问题挑出来，和 AI 讨论一下，再决定往哪个方向做。

初版出来后，还有一个我写的 Skill 会顺着使用流程检查信息有没有重复。比如左边的对话里已经出现过报告的文件名了，右边还要不要再放一遍？切换一次对话就知道了。左边那条消息都没了，右边还得看得出来自己正在编辑哪份报告。

这两个 Skill 都在 [aw-design-orchestrator](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-design-orchestrator) 里。生成初版前通过 MCP 查 AaronUI 的规范和示例，生成后再对照同一套规范做检查，也都由它来安排。具体怎么搭的，留到另一篇文章再说。

实际做下来，核心页面我自己设计，次要页面由 Design Agent 生成，最后我来 Review。对这些页面，我的要求也放宽了，功能可用、流程跑得通就可以了。

整个 App 的设计由我一个人负责。除了跟进常规需求，还能留出一些时间，试试自己想做的设计。

---

## 展示方案

**同一份报告，换一段对话。** 三个例子是为解释范式设想的使用情境。配图取自 AaronUI 的公开线框，标明「布局示意」。不要将它们当作产品截图或历史生成记录。

| 正文位置 | 展示方式 |
| --- | --- |
| 开场 | 在线入口和简述下放一张设计系统速览图，再接访谈中的问题 |
| MCP | 先介绍按需查询。进入例子时标出需求里的「几段对话」「同一份报告」，附上 Auxiliary Panels 的使用依据和入口 |
| Patterns | 先并排放 Split Pane 和 Companion Surface 两张原始线框，图下分别写「换个对话，报告跟着切换」「换个对话，报告留在原处」。同一比例，突出分割线与间隔的差别。窄屏按正文顺序上下排 |
| Float Panel | 第三张线框配「核对一个数字，对话不重新排版」。作为较短的补充，避免三张等宽缩到看不清 |
| Design Agent | 沿用报告标题的例子，文字收尾，不展开完整编排流程 |

[Split Pane](https://www.xuweinan.com/aaronui/zh/patterns/auxiliary-panels/#split-pane) · [Companion Surface](https://www.xuweinan.com/aaronui/zh/patterns/auxiliary-panels/#companion-surface) · [Float Panel](https://www.xuweinan.com/aaronui/zh/patterns/auxiliary-panels/#float-panel)

## 取材与核验

### 范式选择

[Menu Organization](https://www.xuweinan.com/aaronui/zh/patterns/menu-organization/) 适合演示单选、多选和执行操作后菜单该关几层。这里优先讲面板，方便读者从 AI 对话中理解内容归属如何影响布局。切换对话是用来解释归属的例子，线框本身没有实现切换行为。

### 真实查询记录

在 AaronUI-Web 本地版本 `987ffba` 通过临时只读 MCP 服务复核。范式标记为 experimental，作为设计参考使用。

| 查询 | 实际返回 |
| --- | --- |
| `search` 搜索 `Auxiliary Panels` | 首项为 `scenario/auxiliary-panels`，提供后续读取参数 |
| `get_document` 读取 `usage` 和 `forms` | 选型依据、三种形态和相关条目 |
| `list_examples` 查询 `scenarios/auxiliary-panels`，逐项调用 `get_example` | 三种形态均返回线框示例源码。示例附加规则状态为 `not-declared`，选型依据来自文档 |

源文件为 `gallery/i18n/scenarios/auxiliary-panels.zh.mdx` 和 `gallery/scenarios/auxiliary-panels.tsx`。此次核验覆盖规范读取和示例源码，未执行完整页面生成。

### 编排器的表述边界

依据 [Design Agent 工作流](https://github.com/AaronXu-Lab/Design-Agent/blob/main/aw-design-orchestrator/references/workflow.md) 和本地版本 `02e07c0`。编排器安排顺序、交接、人工审阅和局部复查。组件顾问在实现前通过 MCP 取规范，初版由当前执行者在目标工程实现。信息精简后，组件顾问再用同一知识源审查。后续还有流程审查、独立走查和文案收敛。正文只展开 [Shaping](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-design-shaping) 和[信息冗余审计](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-ux-info-redundancy-audit)。

### 外部参考

- [Meta Astryx 官方介绍](https://astryx.atmeta.com/blog/introducing-astryx) 与 [README](https://github.com/meta/astryx/) 先交代使用者和可直接获得的能力，给出体验入口。借用这一顺序，省去规模数字与技术栈清单。
- [ZFinance 对 OpenAI 产品设计负责人的访谈，搜狐转载](https://m.sohu.com/a/1075281991_122074763) 可为开场提供背景。代码验证加快，设计试错、用户反馈和团队对齐仍需要时间。
- [36 氪刊载的 Claude 设计负责人访谈](https://36kr.com/p/3705572553584769) 涉及设计师直接写代码做原型和参与交付，更适合留到 03。两篇访谈都不用于推算 Soiawork 的效率倍数。
