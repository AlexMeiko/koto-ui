# 快速上手

`koto-ui` 采用**单包多入口（Single Package, Multi-Subpath Exports）**结构，既可以作为独立 Vue 3 组件与流式套件开箱即用，也可以按单个子模块无冲突嵌入现有项目。

## 安装

```bash
pnpm add koto-ui
```

按实际用到的子入口安装对应的可选 peer 依赖（均已声明为 optional peerDependencies，无需全装）：

- 使用 `koto-ui/ui` 或 `koto-ui/chat`：
  ```bash
  pnpm add lucide-vue-next
  ```
- 使用 `koto-ui/markdown`：
  ```bash
  pnpm add markdown-it dompurify shiki katex
  ```

---

## 场景 A：全新 Vue 3 应用（开箱即用默认主题）

在应用入口引入默认明暗双主题与全部组件样式：

```ts
import { createApp } from 'vue'
import 'katex/dist/katex.min.css'   // 使用数学公式时引入
import 'koto-ui/theme.css'          // 默认明暗双主题 --koto-* 变量
import 'koto-ui/reset.css'          // 可选：独立应用基础 Reset
import 'koto-ui/style.css'          // 全部作用域组件样式
import { createKoto } from 'koto-ui'
import App from './App.vue'

createApp(App).use(createKoto({ prefix: 'Koto' })).mount('#app')
```

---

## 场景 B：嵌入现有项目（Element Plus / Tailwind v4，零侵入）

### 1. Element Plus + Sass 宿主（不装 Tailwind）

**不要引入** `koto-ui/theme.css` 和 `koto-ui/reset.css`，仅引入 `koto-ui/style.css` 并将几个 `--koto-*` 映射到 Element Plus 变量（详见[零侵入换肤](/zh/guide/theming)）：

```ts
import 'koto-ui/style.css'
```

配合 `unplugin-vue-components` 自动按需引入（与 `ElementPlusResolver` 并行使用）：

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

### 2. Tailwind CSS v4 宿主

将 `koto-ui/style.css` 放入 `components` 级联层，即可让页面上传入组件的任意 Tailwind 工具类（如 `<KotoButton class="w-full mt-2" />`）自然覆盖且无需 `!important`：

```css
@import "tailwindcss";
@import "./tokens.css";
@import "koto-ui/style.css" layer(components);
```

---

## 场景 C：纯无头逻辑复用（零 CSS、零 Vue 依赖）

```ts
import { createHttpClient, normalizePaginated, createLatestRequestGuard } from 'koto-ui/core'
import { createChatTransport, reduceAgentStreamEvent, createEmptyStreamState } from 'koto-ui/chat'

const api = createHttpClient({
  baseUrl: '/api/v1',
  getToken: () => localStorage.getItem('token'),
})
```

---

## 子入口一览

| 导入路径 | 主要导出 | Vue 依赖 |
| :--- | :--- | :---: |
| `koto-ui/core` | `createHttpClient`（REST + GET/POST SSE）、`normalizePaginated`（DRF/Go 通用）、`toOrderingParam` / `parseOrderingParam` / `compareSortValues`、`createLatestRequestGuard`（含只读 `current()`）、`format*`、`html`、`chunkRecovery` | 零依赖 |
| `koto-ui/theme` | `useKotoTheme`、`createKotoTheme`、`isDocumentDark`（零 Pinia 依赖） | Vue 3 |
| `koto-ui/markdown` | `KotoMarkdownView`、`KotoStreamingMarkdownEngine`、`findStableSplitOffset`、`prepareStreamingTail`（`silk`/`wash`/`typewriter`/`none` + `300/480/660ms`）、Shiki 39 语言按需双主题、本地安全 KaTeX（LRU 缓存）、可插拔 Mermaid | 内核纯 TS + Vue 3 |
| `koto-ui/chat` | `AgentStreamFrame`、`reduceAgentStreamEvent`、`createChatTransport`、`useAgentStream`、`useFileDropUpload`、`createStickToBottomController`（`instant` + `pause/resume`）、`KotoChatAgentBlocks`（含 `#tool` 插槽）、`KotoChatAvatar`、`KotoChatTimeline` | 内核纯 TS + Vue 3 |
| `koto-ui/ui` | 31 个作用域组件（含 `KotoSelect`、`KotoPopover`、`KotoInput`、`KotoTextarea`、`KotoLoadingOverlay`、`KotoDataTable` 等）+ `useOverlayStack`、`setKotoOverlayBaseZIndex`、`useFloatingPosition`、`useImeComposition`、`useKotoForm`、`useKotoUi`（`confirm`/`prompt`/`choose`）、`usePagedTable`、`useSplitPane`、`useClipboard` | Vue 3 |
| `koto-ui/resolver` | `KotoResolver()`（适配 `unplugin-vue-components`） | 零依赖 |
