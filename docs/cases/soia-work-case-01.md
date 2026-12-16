# 01 面向 AI 的设计系统

[返回整篇大纲](soia-work-case-outline.md)

## AaronUI

[打开 AaronUI 设计系统 ↗](https://www.xuweinan.com/aaronui/)

这是我给 Soiawork 做的设计系统，基于真实代码搭建，包含了完整的设计样式、组件和规范。我也给它做了一个 MCP 服务，方便 AI 直接接入。

![AaronUI 速览，色阶与字阶、含加载状态的开关、面包屑、滑块及 Companion Surface 布局](../../public/media/soia-work-case/aaronui-gallery.webp)

*为了和个人网站保持一致，我把展示版的主色从 Soiawork 的品牌色换成了蓝色。*

## 设计怎么跟上开发的速度

AI 能大幅提升开发效率，这一点在行业里已经是共识了。之前看到一篇[对 OpenAI 产品设计负责人的访谈](https://m.sohu.com/a/1075281991_122074763)，里面有个问题问得很直接。

> 工程师借助 AI 后，生产力能提高 10 倍，有时甚至 100 倍，为什么设计团队没有得到同样的增幅？

设计师却受限于各种条件，很难靠 AI 获得同样幅度的提升。所以开发速度快于设计，已经成为了必然。

所以在项目起步，从 0 构建设计系统的这段时间，我就在思考，是否可以构建起一套 AI 友好的设计系统，让 AI 直接读取？

设计 Token 和组件实现，AI 读代码就能拿到。我更希望它能读到完整的设计判断依据。有了这些上下文，一些设计细节就可以由 AI 自己决定并实现。

### 让 AI 读设计系统

设计系统中的 Style Token，像是 Color、Number 等 CSS 样式规范，AI 倒是很容易遵守，毕竟本身就可以算在代码规范内。但对于设计语言中更为抽象的部分，比如设计原则、设计范式，AI 则无能为力。

一开始我尝试使用 Google 的 [DESIGN.md](https://stitch.google.com/docs/design-md/overview) 做设计，但它“太脆了”。它的确可以在一开始把控整个产品的视觉风格——事实上我在设计系统尚未定型时，也的确使用 DESIGN.md 协助约束了产品整体的视觉风格。但随着项目变得复杂，文档中抽象的规范越来越难以覆盖具体的设计场景，我不得不针对这些场景不断细化其中的「设计 Harness」，而这就导致了两个严重的问题：

1. 一方面，文档快速膨胀，维护起来越来越麻烦，到后期，我只能通过拆分文件的方式来维护。
2. 另一方面，高昂的上下文开销反过来又影响了 AI 的发挥。到我弃用 DESIGN.md 时，光是设计规范就占了 50K 上下文，每次压缩上下文时都需要保留。再加上其他必须加载的开发规范，每轮会话的上下文占用都长期维持在 100K 以上。

> [Atlassian 的这篇文章](https://www.atlassian.com/blog/how-we-build/atlassians-design-md-is-here-what-we-learned-testing-portable-design-context-in-practice)也提到了类似的问题。在他们的测试中，同样的任务，使用 DESIGN.md 比使用自家的 MCP 平均多消耗了约 92% 的 Token。

因此，我最终选择了以 MCP 为主的设计系统。而“按需加载上下文”则是这次设计的重点。

基于设计系统的常规构成，这是我的处理方式：

  | 设计系统构成 | 我的处理方式 | 解释 |
|---|---|---|
| 设计原则 | ⏸️ 暂时忽略 | 原则越抽象，AI 越容易理解偏。项目还在快速迭代，这部分我暂时允许有些出入。 |
| 视觉基础 | 🔒 交付死代码 | 将颜色、字号、间距、圆角等以 Token 或 CSS 的形式交付，AI 直接调用即可。 |
| 组件与用法 | 📚 完整记录 | 除了组件本身的代码实现，还完整记录组件的结构、属性、使用场景、组合方式及最佳实践。 |
| 设计范式 | 📚 完整记录 | 将超出单个组件范畴的设计决策独立记录，涵盖布局、交互、容器选型乃至完整的业务流程，并与涉及的组件建立关联。 |
| 交互语言 | 🧩 按场景处理 | 缓动曲线、时长梯度等通过 Token 统一约束。转场、元素编排、拖拽、快捷键等则结合具体场景制定相应的交互规范。 |
| 内容与文案 | 🛠️ 单独 Skill | 与具体组件、设计范式相关的文案规范保留在设计系统中。通用的排版、用词及格式规范则独立为 Skill，其中部分规则通过脚本直接校验。 |

之所以选择以组件为单位组织设计系统，是因为目前的 AI 已经可以较为准确地判断一个模块中应该使用哪些组件。

这样，AI 每次获取的上下文都与当前的设计需求相关。在上下文足够完整、准确的前提下，AI 就可以基于现有组件完成页面的拼凑。

### 以 Menu 为例

面对复杂的产品需求，AI 也能借助这套设计系统快速搭出整个模块的原型。为了方便说明，这里只看一个 Menu。

给 AI 的需求只有一句话。

> 为文件列表增加视图设置，支持调整排序方式、选择显示字段和显示隐藏文件。

#### 01　AI 判断需要使用的组件

AI 在这一步判断需要使用 Menu 组件。

这个场景比较常见，组件的选择也比较明确。如果一时拿不准该用哪个组件，AI 还可以通过 MCP 进一步读取各个候选组件的描述，辅助判断。

![AaronUI 组件目录选摘，Menu 用于上下文操作，Dropdown 用于单选，Combobox 支持输入筛选](../../public/media/soia-work-case/gallery-component-choices.webp)

#### 02　按需读取设计规范

AI 先用 `search` 定位 [Menu](https://www.xuweinan.com/aaronui/zh/components/menu/)，再用 `get_document` 获取组件的使用规范。一起返回的还有 `Menu Organization`、`Popover Positioning`、`Menu Item` 等关联资料的简介和读取入口。

比如这次，AI 顺着 `Menu Organization` 读到子菜单的交互规则，就知道选完排序方式只需要收起子菜单，而勾选显示字段后，两层菜单都得留着，方便用户继续勾选。「显示隐藏文件」直接在主菜单里放一个开关就可以了。

有了这些按需获取的上下文，AI 就可以用现成的组件把文件列表的视图设置拼出来。

![用 AaronUI 组件搭建的文件列表，视图设置中展开了 Visible fields 子菜单，已勾选 Owner 和 Size](../../public/media/soia-work-case/menu-view-settings.webp)

[试试 AaronUI 的 Menu 交互示例 ↗](https://www.xuweinan.com/aaronui/zh/patterns/menu-organization/#interactive-demo)

### Design Agent

设计系统能保证一套设计在内部逻辑上自洽。但即使每条规范都遵守了，做出来的产品也未必符合用户的实际需求。也就是说，整套设计的「外向」部分依然需要约束，才能确保产品的可用性。

所以我在设计系统的基础上又搭了一套 Design Agent，通过多个 Skill 做控制。在真实的设计任务中，先结合用户的使用场景确定设计方向，再让 AI 按照设计系统的规范把方案做出来。

#### Design Shaping

[GitHub · aw-design-shaping](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-design-shaping)

发现问题、定大方向，都得靠对用户真实感受的理解，这些依然是设计师的核心工作。这也是目前 AI 能力的局限。得先把需求方向定清楚，AI 才能把方案做好。

所以我的解决方案是，和 AI 把用户遇到问题的具体场景聊清楚，再定一个初步方案。我还会特意区分哪些是实际观察到的，哪些还只是猜测，免得 AI 直接把猜测当成了需求。

敲定大致方向之后，再交给 AI Autopilot 来实现，做出来的产品设计往往能有质的提升。

![三个线框方案并排展示，设计师用蓝圈选中中间的方案](../../public/media/soia-work-case/shaping-options.webp)

#### Information Redundancy Audit

[GitHub · aw-ux-info-redundancy-audit](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-ux-info-redundancy-audit)

AI 很容易把用户可能用得上的信息都放上去。但要让 AI 自己检查哪些信息重复了，光对比文案还不够。

我让 AI 把操作前后各个界面上的每一个信息展示元素都放在一起看，先不管一条信息是用文字、图标还是颜色来表达的，把它想告诉用户的事一件件列出来。每一件事，我把它叫作一条「元信息」。

![工作流运行失败的示例，红圈标出了重复说明失败状态、出错步骤和重试操作的三处文案](../../public/media/soia-work-case/run-failure-audit.webp)

比如上图，红圈里的三句话都在重复界面上已有的信息。

- 标题旁的 Failed 已经说明周报工作流运行失败了。
- Send email 旁的红叉已经标出了失败的步骤。
- 按钮上写着 Retry，旁边又提醒用户点它重试。

接下来，我让 AI 根据用户在这一步要做的事，给传递同一条元信息的几种表达方式加权。要找出错的步骤，看流程图里的红叉就能直接定位，下面那句重复的说明就可以省掉。

#### 完整的 Design Agent 工作流程

前面提到的两个 Skill 只是整套 Design Agent 的冰山一角。如果你想了解其他 Skill 怎么用、怎么串成一套工作流程，可以看看我单独写的《[Aaron's Skill —— Design Agent](https://www.xuweinan.com/blog/aarons-skill--design-agent/)》。

![Design Agent 工作流程，依次为确定方向、组件指导与原型实现、信息冗余审计、复查、检查流程分支与异常恢复、模拟新用户完成任务、文案审查。第 02 和 04 步的组件顾问均通过 MCP 读取设计系统。](../../public/media/soia-work-case/design-agent-flow-review.svg)

实际做下来，核心页面我自己设计，次要页面由 Design Agent 生成，最后我来 Review。对这些页面，我的要求也放宽了，功能可用、流程跑得通就可以了。

整个 App 的设计由我一个人负责。除了跟进常规需求，还能留出一些时间，试试自己想做的设计。

---

## 展示方案

- 开场保留 AaronUI 速览图。
- DESIGN.md 的 50K 指加载相关规范后的上下文占用。Atlassian 的数据仅对应其内部登录页测试。
- MCP 部分用表格说明六类设计知识的处理方式。
- [Menu Organization](https://www.xuweinan.com/aaronui/zh/patterns/menu-organization/)  采用文件列表的视图设置示例，展示 Visible fields 子菜单展开时的截图。

## 取材与核验

### 编排器的表述边界

依据 [Design Agent 工作流](https://github.com/AaronXu-Lab/Design-Agent/blob/main/aw-design-orchestrator/references/workflow.md) 和本地版本 `02e07c0`。编排器安排顺序、交接、人工审阅和局部复查。组件顾问在实现前通过 MCP 取规范，初版由当前执行者在目标工程实现。信息精简后，组件顾问再用同一知识源审查。后续还有流程审查、独立走查和文案收敛。正文只展开 [Shaping](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-design-shaping) 和[信息冗余审计](https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-ux-info-redundancy-audit)。

### 外部参考

- [Meta Astryx 官方介绍](https://astryx.atmeta.com/blog/introducing-astryx) 与 [README](https://github.com/meta/astryx/) 先交代使用者和可直接获得的能力，给出体验入口。借用这一顺序，省去规模数字与技术栈清单。
- [ZFinance 对 OpenAI 产品设计负责人的访谈，搜狐转载](https://m.sohu.com/a/1075281991_122074763) 可为开场提供背景。代码验证加快，设计试错、用户反馈和团队对齐仍需要时间。
- [36 氪刊载的 Claude 设计负责人访谈](https://36kr.com/p/3705572553584769) 涉及设计师直接写代码做原型和参与交付，更适合留到 03。两篇访谈都不用于推算 Soiawork 的效率倍数。
