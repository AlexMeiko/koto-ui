# koto-ui

<p>
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

> 模块化、零样式入侵的 **Vue 3 + TypeScript** 通用组件、流式 Markdown 与 AI 对话套件：**薄纯 TS 内核 + 原生 Vue 3 组合层 + 零 Tailwind 运行时依赖的可换皮组件**，适用于现代 Web 应用、SaaS 产品、AI 交互界面与既有项目渐进集成。

[![npm version](https://img.shields.io/npm/v/koto-ui.svg)](https://www.npmjs.com/package/koto-ui)
[![CI](https://github.com/AlexMeiko/koto-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/AlexMeiko/koto-ui/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

## 设计理念

- **单包多入口，完美 Tree-shaking**：只需 `pnpm add koto-ui`，按需从 `koto-ui/core`、`koto-ui/chat`、`koto-ui/markdown`、`koto-ui/ui`、`koto-ui/theme`、`koto-ui/resolver` 导入。
- **零样式入侵，适配任意宿主框架**：所有组件样式使用扁平 `.koto-*` 作用域类与 `--koto-*` CSS 变量，**不依赖宿主安装 Tailwind**，**不注入全局 Reset**。无论是全新 Vue 3 应用，还是存量 **Element Plus + Sass** / **Tailwind v4** 项目，都能无冲突接入。
- **纯 TS 协议与算法底座**：HTTP/SSE 客户端、WS+SSE 自愈传输引擎、Agent 流式归约器、表格排序工具与增量 Markdown/KaTeX 内核均零 Vue 依赖，单测毫秒级运行，天然契合 Go / Python / Node 后端。
- **Vue 3 标准三轨注册**：同时支持按需具名导入、`app.use(createKoto())` 全局插件注册，以及 `KotoResolver()` 配合 `unplugin-vue-components` 自动按需引入。

---

## 安装

```bash
pnpm add koto-ui
```

按实际使用的子入口安装对应可选 peer 依赖：
- 使用 `koto-ui/ui` 或 `koto-ui/chat`：`pnpm add lucide-vue-next`
- 使用 `koto-ui/markdown`：`pnpm add markdown-it dompurify shiki katex`

---

## 快速上手

### 场景 A：全新 Vue 3 应用（开箱即用默认主题）

```ts
import { createApp } from 'vue'
import 'katex/dist/katex.min.css'   // 如使用数学公式
import 'koto-ui/theme.css'          // 默认明暗双主题 --koto-* 变量
import 'koto-ui/reset.css'          // 可选：独立应用基础 Reset
import 'koto-ui/style.css'          // 全部作用域组件样式
import { createKoto } from 'koto-ui'
import App from './App.vue'

createApp(App).use(createKoto({ prefix: 'Koto' })).mount('#app')
```

### 场景 B：嵌入已有项目（如 Element Plus / Tailwind，零冲突换皮）

**不引入** `koto-ui/theme.css` 和 `koto-ui/reset.css`，仅引入 `koto-ui/style.css` 并将几个 `--koto-*` 变量桥接到宿主主题变量：

```css
/* styles/koto-bridge.css */
:root {
  --koto-accent: var(--el-color-primary);
  --koto-accent-text: var(--el-color-primary);
  --koto-accent-bg: var(--el-color-primary-light-9);
  --koto-surface: var(--el-bg-color);
  --koto-canvas: var(--el-bg-color);
  --koto-border: var(--el-border-color);
  --koto-text: var(--el-text-color-regular);
  --koto-ink: var(--el-text-color-primary);
  --koto-muted: var(--el-text-color-secondary);
}
```

配合 `unplugin-vue-components` 自动按需引入：

```ts
// vite.config.ts
import Components from 'unplugin-vue-components/vite'
import { KotoResolver } from 'koto-ui/resolver'

export default {
  plugins: [
    Components({
      resolvers: [KotoResolver()],
    }),
  ],
}
```

模板中直接写 `<KotoSelect />`、`<KotoDataTable />`、`<KotoChatAgentBlocks />`、`<KotoMarkdownView />` 等组件即可。

### 场景 C：纯无头逻辑复用（零 CSS、零 Vue 依赖）

```ts
import { createHttpClient, normalizePaginated } from 'koto-ui/core'
import { createChatTransport, reduceAgentStreamEvent, createEmptyStreamState } from 'koto-ui/chat'

const api = createHttpClient({ baseUrl: '/api/v1', getToken: () => localStorage.getItem('token') })
```

---

## 子入口一览

| 子入口 | 内容 | Vue 依赖 |
| :--- | :--- | :---: |
| `koto-ui/core` | `createHttpClient`（REST + GET/POST SSE）、`normalizePaginated`（兼容 Go/DRF）、`toOrderingParam` / `parseOrderingParam` / `compareSortValues`、`createLatestRequestGuard`（含 `current()`）、格式化/HTML/chunk 自愈 | 零依赖 |
| `koto-ui/chat` | `AgentStreamFrame` 契约、`reduceAgentStreamEvent`、`createChatTransport`（WS 心跳 + 自动 SSE 降级）、`useAgentStream`、`useFileDropUpload`、`createStickToBottomController`（`instant` + `pause`/`resume`）、`KotoChatAgentBlocks`、`KotoChatAvatar`、`KotoChatTimeline` | 内核纯 TS + 组件 Vue 3 |
| `koto-ui/markdown` | 非阻塞增量流式引擎（`silk`/`wash`/`typewriter`/`none` + `300`/`480`/`660ms` 与自定义时长）、Shiki 按需 39 语言双主题、本地安全 KaTeX（含 LRU 缓存与光学溶解）、可插拔 Mermaid、`KotoMarkdownView` | 内核纯 TS + 组件 Vue 3 |
| `koto-ui/ui` | 31 个作用域组件（含 `KotoSelect` 单/多选/关键字搜索/全选快捷栏、`KotoPopover`、`KotoInput`、`KotoTextarea`、`KotoLoadingOverlay`、`KotoDataTable`、`KotoSegmentedTabs`、`KotoProgressBar`、`KotoModal`、`KotoDrawer`、`KotoConfirmDialog`、`KotoImageLightbox`、`KotoFilterBar`、`KotoAppShell` 等）+ `useOverlayStack` / `setKotoOverlayBaseZIndex` / `useFloatingPosition` / `useImeComposition` / `useKotoForm` / `useKotoUi`（`confirm`/`prompt`/`choose`） / `usePagedTable` / `useSplitPane` / `useClipboard` | Vue 3 |
| `koto-ui/theme` | `useKotoTheme` / `createKotoTheme`（自动协同 `html.dark`、`data-theme` 与缩放比例） | Vue 3 |
| `koto-ui/resolver` | `KotoResolver()`（适配 `unplugin-vue-components`） | 零依赖 |

---

## v0.5.0 更新与升级说明

- **`KotoSelect` 新增关键字搜索与多选快捷栏**：按需开启 `searchable`（无内框一体搜索顶栏、复用 `useImeComposition` 保护中文输入法、支持 `label`/`searchText`/`group` 空格分词、安全纯文本 `highlightMatch` 高亮、自定义 `filterOption` 以及 `remote` + `@search` 远程检索已选项缓存）；多选支持按需开启 `showSelectAll`（`top`/`bottom` 位置、自动跳过禁用项并遵守 `minSelected`）。
- **默认视觉优化**（*从 `0.4.x` 升级请注意*）：
  - `dropdownWidth` 默认改为 `'match'`（严格与触发器等宽；窄触发器需撑宽时请显式传 `dropdown-width="auto"`）；
  - `checkStyle` 多选默认改为 `'check'`（右侧固定占位槽防抖动 + 选项间 `2px` 间距），单选默认改为 `'none'`（仅 hover 浅灰底、不误导为多选）；
  - 浮层滚动区统一为无箭头 6px 主题跟随细滚动条，修复多选超长标签截断省略号。

---

## 文档与开发

- [在线文档与交互演示站（中文）](https://alexmeiko.github.io/koto-ui/zh/) · [English Docs](https://alexmeiko.github.io/koto-ui/)
- [更新日志（Changelog）](./CHANGELOG.md)
- [Agent 实时流式协议规范 & Go 后端参考](./docs/zh/AGENT_STREAM_PROTOCOL.md)
- 本地启动文档站：`pnpm run docs:dev`
- 本地启动交互 Playground：`pnpm dev`
- 运行单测：`pnpm test`
- 构建发行包：`pnpm run build`

## License

[Apache-2.0](./LICENSE) © guwolf ([AlexMeiko](https://github.com/AlexMeiko))
