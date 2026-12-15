### Design Agent

设计系统能保证一套设计在内部逻辑上自洽。但即使每条规范都遵守了，做出来的产品也未必符合用户的实际需求。也就是说，整套设计的「外向」部分依然需要约束，才能确保产品的可用性。

所以我在设计系统的基础上又搭了一套 Design Agent，通过多个 Skill 做控制。在真实的设计任务中，先结合用户的使用场景确定设计方向，再让 AI 按照设计系统的规范把方案做出来。

#### Design Shaping

SKILL：https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-design-shaping

发现问题、定大方向，都得靠对用户真实感受的理解，这些依然是设计师的核心工作。这也是目前 AI 能力的局限。得先把需求方向定清楚，AI 才能把方案做好。

所以我的解决方案是，和 AI 把用户遇到问题的具体场景聊清楚，再定一个初步方案。我还会特意区分哪些是实际观察到的，哪些还只是猜测，免得 AI 直接把猜测当成了需求。

敲定大致方向之后，再交给 AI Autopilot 来实现，做出来的产品设计往往能有质的提升。

![三个线框方案并排展示，设计师用蓝圈选中中间的方案](../../public/media/soia-work-case/shaping-options.webp)

#### Information Redundancy Audit

SKILL：https://github.com/AaronXu-Lab/Design-Agent/tree/main/aw-ux-info-redundancy-audit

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


