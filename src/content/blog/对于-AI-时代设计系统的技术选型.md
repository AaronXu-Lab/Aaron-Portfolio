---
title: 对于 AI 时代设计系统的技术选型
date: '2026-12-27T08:17:13.349Z'
author: Aaron Xu
tags:
  - 随笔
categories:
  - 随笔
excerpt: 之前介绍 Soiawork 的设计系统时，我被问到一个问题：Skill 也能按需加载，为什么要用 MCP？
minutes: 3
---
之前介绍 [Soiawork 的设计系统](/work/soia-work-case/)时，我被问到一个问题：Skill 也能按需加载，为什么要用 MCP？



## Skill 和 MCP 的区别

**Skill 像工作手册：**告诉 AI 遇到这类任务该怎么做。它也能分文件、按需读，还能带脚本。

**MCP 像查询工具：**AI 提出要查什么，由程序去取、整理，再返回结果。

所以其实两者都能做到按需加载，只看这一点是分不出该用哪个的。

<div data-post-figure="ds-skill-vs-mcp"></div>

## 先有一个给人看的 DS Gallery

**AI 对于设计的理解是比较肤浅的**，这是我在设计系统开始搭建时的一个假设。

所以基于这个假设，我决定设计系统的内容载体是**一个最终要写给人看的网站**，即 [AaronUI](https://www.xuweinan.com/aaronui)。我会在这个 DS Gallery 里维护 Component、Pattern 等内容。设想的工作方式是，AI 通过读取其中的内容，约束生成的设计，但最终生成的内容是否合适，还是需要人基于网站中的内容做出主观判断。

那么决定了这个表现形式后，就可以倒推应该使用 Skill 还是 MCP 了。

<div data-post-figure="ds-gallery-role"></div>

## 如果使用 Skill

若是使用 Skill，有两种方式。

第一种是将 DS Gallery 中的内容都动态维护至 references 文件夹内，也就是将这些知识内化在 Skill 中。但这样会有一些额外的维护成本，在完成 DS Gallery 中的内容更新后，需要额外做复制同步操作来更新 Skill。

更麻烦的是，**漏了一次同步也不会报错**。AI 会照着旧规范继续做，结果看着也合理，很难发现是规范过期了。

<div data-post-figure="ds-skill-sync"></div>

另一种方式则是在 scripts 文件夹内放一个脚本，每次运行时动态地去 DS Gallery 网站上抓取内容。但这其实最好也需要网站提供直接的接口，**那倒不如直接接入 MCP 了**。

## 回到 MCP

所以还是回到了 MCP 的方式。Component 和 Pattern 等内容在 DS Gallery 内部展示，通过固定的工具向外提供稳定的接口。这样不管 DS Gallery 中的内容如何更新，MCP 服务器都能立刻把内容直接交付给 AI。

这里的 MCP 并不是去抓取 DS Gallery 的网页，**两者读的是同一份源文件**。我改完一篇组件文档，AI 下一次查到的就是新的，中间没有需要同步的副本。

<div data-post-figure="ds-mcp-interface"></div>

开发中有一个类似的原则，叫“**面向接口编程，而不是面向实现编程**”。放到这里，只要 `search` 和 `get_document` 这些工具不变，DS Gallery 里的内容怎么改，都不影响 AI 使用。

> Meta 开源的设计系统 [Astryx](https://github.com/meta/astryx) 也是类似的思路。它同样有一个给人看的文档网站，AI 则通过 `search`、`component`、`docs` 等固定的命令查询同一套内容。这些命令以 CLI 为主，对于不能运行命令行的 AI 工具，再通过 MCP 提供。它也有 Skill，里面写的主要是工作流程，组件的具体用法还是要通过命令去查。

## 并不是完全抛弃 Skill

Skill 和 MCP 并非是完全不兼容的，事实上我后续也意识到了两者配合使用会更加合适。MCP 提供标准化工具和基础用法，而 Skill 则是在这些工具的基础上，记录一些高级的用法。当然这是后话了，如果有兴趣可以继续深入研究我的 [Design Agent](/skills/design-agent/)。
