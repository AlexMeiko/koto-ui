---
layout: home

hero:
  name: koto-ui
  text: 零侵入 Vue 3 组件、Markdown 与 AI 流式套件
  tagline: 薄纯 TS 逻辑内核 + 独立作用域 CSS-Variable 组件 + Shiki / KaTeX / Mermaid 渲染引擎。无论是全新 Vue 3 应用还是已有 Element Plus / Tailwind 项目，都能无冲突接入。
  actions:
    - theme: brand
      text: 快速上手
      link: /zh/guide/getting-started
    - theme: alt
      text: 交互组件演示
      link: /zh/components/select
    - theme: alt
      text: AI 流式聊天 Demo
      link: /zh/components/chat

features:
  - title: 单包多入口，极致 Tree-shaking
    details: 只需 pnpm add koto-ui，按需从 koto-ui/core、koto-ui/chat、koto-ui/markdown、koto-ui/ui、koto-ui/theme、koto-ui/resolver 导入。
  - title: 零样式入侵，兼容任意宿主
    details: 所有样式采用扁平低优先级 .koto-* 作用域类与 --koto-* 变量，不要求宿主安装 Tailwind，不注入全局 Reset；支持 Element Plus / Tailwind v4 级联层和平共处。
  - title: 兼顾桌面与移动端的顺手交互
    details: 内置防误关遮罩弹窗、可搜索单/多选下拉、多列排序表格、响应式贴底抽屉/筛选收纳、无闪烁刷新进度条与声明式表单校验。
  - title: 纯 TS AI 流式底座 & 后端协议
    details: 内置 AgentStreamFrame 标准协议、纯 TS 块级归约器、WS 心跳 + 自动 GET SSE 降级传输器，附完整 Go net/http + Redis Stream 参考服务端。
---

## 一行安装

```bash
pnpm add koto-ui
```

> 所有组件在本文档中均可**直接点击体验**，点击右上角 ☀️ / 🌙 与 `EN / 中` 开关即可实时验证浅/深色主题与双语切换效果。
