---
layout: home

hero:
  name: koto-ui
  text: 零侵入 Vue 3 后台与 AI 流式聊天框架
  tagline: 薄纯 TS 协议引擎 + 独立作用域 CSS-Variable 组件 + Shiki / KaTeX / Mermaid 渲染内核。无论全新 Go 开源 OA 还是已有 Element Plus 项目，都能无冲突接入。
  actions:
    - theme: brand
      text: 快速上手
      link: /guide/getting-started
    - theme: alt
      text: 交互组件演示
      link: /components/layout
    - theme: alt
      text: AI 流式聊天 Demo
      link: /components/chat-markdown

features:
  - title: 单包多入口，极致 Tree-shaking
    details: 只需 pnpm add koto-ui，按需从 koto-ui/core、koto-ui/chat、koto-ui/markdown、koto-ui/ui、koto-ui/theme、koto-ui/resolver 导入。
  - title: 零样式入侵，兼容任意宿主
    details: 所有样式采用扁平低优先级 .koto-* 作用域类与 --koto-* 变量，不要求宿主安装 Tailwind，不注入全局 Reset；支持 Element Plus / Tailwind v4 级联层和平共处。
  - title: 面向真实业务的移动端人性化交互
    details: 内置防误关遮罩弹窗、移动端自动贴底抽屉/筛选收纳、整行/仅按钮可选开关行、无闪烁表格刷新进度条与紧凑跳页分页器。
  - title: 纯 TS AI 流式底座 & Go 契约
    details: 内置 AgentStreamFrame 标准协议、纯 TS 块级归约器、WS 心跳 + 自动 GET SSE 降级传输器，附完整 Go net/http + Redis Stream 参考服务端。
---

## 一行安装

```bash
pnpm add koto-ui
```

> 所有组件在本文档中均可**直接点击体验**，点击右上角 ☀️ / 🌙 即可实时验证全套组件（含 Shiki 代码高亮与 AI 思考气泡）的浅/深色切换效果。
