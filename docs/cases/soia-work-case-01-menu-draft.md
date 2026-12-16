### 以 Menu 为例

面对复杂的产品需求，AI 也能借助这套设计系统快速搭出整个模块的原型。为了方便说明，这里只看一个 Menu。

给 AI 的需求只有一句话。

> 为文件列表增加视图设置，支持调整排序方式、选择显示字段和显示隐藏文件。

#### 01　AI 判断需要使用的组件

AI 在这一步判断需要使用 Menu 组件。

这个场景比较常见，组件的选择也比较明确。如果一时拿不准该用哪个组件，AI 还可以通过 MCP 进一步读取各个候选组件的描述，辅助判断。

> [配图占位] DS Gallery 的组件列表，展示 Menu、Dropdown 和 Combobox 的用途说明。

#### 02　按需读取设计规范

AI 先用 `search` 定位 [Menu](https://www.xuweinan.com/aaronui/zh/components/menu/)，再用 `get_document` 获取组件的使用规范。一起返回的还有 `Menu Organization`、`Popover Positioning`、`Menu Item` 等关联资料的简介和读取入口。

比如这次，AI 顺着 `Menu Organization` 读到子菜单的交互规则，就知道选完排序方式只需要收起子菜单，而勾选显示字段后，两层菜单都得留着，方便用户继续勾选。「显示隐藏文件」直接在主菜单里放一个开关就可以了。

有了这些按需获取的上下文，AI 就可以用现成的组件把文件列表的视图设置拼出来。

![用 AaronUI 组件搭建的文件列表，视图设置中展开了 Visible fields 子菜单，已勾选 Owner 和 Size](../../public/media/soia-work-case/menu-view-settings.webp)

[试试 AaronUI 的 Menu 交互示例 ↗](https://www.xuweinan.com/aaronui/zh/patterns/menu-organization/#interactive-demo)
