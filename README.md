# koto-ui

<p>
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

> A modular, zero-invasion **Vue 3 + TypeScript** UI, Streaming Markdown, and AI Chat toolkit — thin headless TS core, CSS-variable skinnable components, and zero Tailwind runtime dependency.

[![npm version](https://img.shields.io/npm/v/koto-ui.svg)](https://www.npmjs.com/package/koto-ui)
[![CI](https://github.com/AlexMeiko/koto-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/AlexMeiko/koto-ui/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

## Why koto-ui?

- **Single package, subpath exports, clean tree-shaking**: install once with `pnpm add koto-ui` and import only what you need from `koto-ui/core`, `koto-ui/chat`, `koto-ui/markdown`, `koto-ui/ui`, `koto-ui/theme`, or `koto-ui/resolver`.
- **Zero style invasion across any host**: every component uses flat `.koto-*` classes and `--koto-*` CSS custom properties — **no Tailwind runtime requirement** and **no forced global reset**. Drops cleanly into greenfield Vue 3 apps as well as existing **Element Plus + Sass** or **Tailwind v4** codebases.
- **Headless TypeScript core**: HTTP/SSE client, WebSocket + SSE self-healing transport, Agent stream reducer, table sorting helpers, and incremental Markdown/KaTeX engines have **zero Vue dependency** and serve cleanly alongside Go, Python, or Node backends.
- **Flexible Vue 3 adoption**: supports named imports, global `app.use(createKoto())`, and automatic on-demand imports via `KotoResolver()` with `unplugin-vue-components`.

---

## Installation

```bash
pnpm add koto-ui
```

Install optional peer dependencies only for the subpaths you use:
- `koto-ui/ui` or `koto-ui/chat`: `pnpm add lucide-vue-next`
- `koto-ui/markdown`: `pnpm add markdown-it dompurify shiki katex`

---

## Quick Start

### Scenario A: Greenfield Vue 3 App (Built-in Light & Dark Theme)

```ts
import { createApp } from 'vue'
import 'katex/dist/katex.min.css'   // optional: when rendering math
import 'koto-ui/theme.css'          // built-in light & dark --koto-* tokens
import 'koto-ui/reset.css'          // optional: standalone base reset
import 'koto-ui/style.css'          // scoped .koto-* component styles
import { createKoto } from 'koto-ui'
import App from './App.vue'

createApp(App).use(createKoto({ prefix: 'Koto' })).mount('#app')
```

### Scenario B: Incremental Integration into Existing Apps (e.g. Element Plus / Tailwind)

Skip `koto-ui/theme.css` and `koto-ui/reset.css`. Import only `koto-ui/style.css` and bridge a handful of `--koto-*` tokens to your host theme:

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

Enable automatic on-demand imports with `unplugin-vue-components`:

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

Use `<KotoSelect />`, `<KotoDataTable />`, `<KotoChatAgentBlocks />`, `<KotoMarkdownView />`, and more directly in templates.

### Scenario C: Headless TypeScript Only (Zero CSS)

```ts
import { createHttpClient, normalizePaginated } from 'koto-ui/core'
import { createChatTransport, reduceAgentStreamEvent, createEmptyStreamState } from 'koto-ui/chat'

const api = createHttpClient({ baseUrl: '/api/v1', getToken: () => localStorage.getItem('token') })
```

---

## Subpath Exports

| Subpath | Highlights | Vue Dependency |
| :--- | :--- | :---: |
| `koto-ui/core` | `createHttpClient` (REST + GET/POST SSE), `normalizePaginated` (Go/DRF), `toOrderingParam` / `parseOrderingParam` / `compareSortValues`, `createLatestRequestGuard` (with `current()`), formatters, HTML & chunk recovery | None |
| `koto-ui/chat` | `AgentStreamFrame` protocol, `reduceAgentStreamEvent`, `createChatTransport` (WS heartbeat + automatic SSE fallback), `useAgentStream`, `useFileDropUpload`, `createStickToBottomController` (`instant` + `pause`/`resume`), `KotoChatAgentBlocks`, `KotoChatAvatar`, `KotoChatTimeline` | Pure TS core + Vue 3 components |
| `koto-ui/markdown` | Non-blocking incremental streaming engine (`silk` / `wash` / `typewriter` / `none` + `300`/`480`/`660ms` & custom durations), lazy 39-language dual-theme Shiki, local XSS-safe KaTeX (LRU cache & optical cross-dissolve), pluggable Mermaid, `KotoMarkdownView` | Pure TS core + Vue 3 component |
| `koto-ui/ui` | 31 scoped components (`KotoSelect` single/multi/searchable/select-all, `KotoPopover`, `KotoInput`, `KotoTextarea`, `KotoLoadingOverlay`, `KotoDataTable`, `KotoSegmentedTabs`, `KotoProgressBar`, `KotoModal`, `KotoDrawer`, `KotoConfirmDialog`, `KotoImageLightbox`, `KotoFilterBar`, `KotoAppShell`, etc.) + `useOverlayStack`, `setKotoOverlayBaseZIndex`, `useFloatingPosition`, `useImeComposition`, `useKotoForm`, `useKotoUi` (`confirm`/`prompt`/`choose`), `usePagedTable`, `useSplitPane`, `useClipboard` | Vue 3 |
| `koto-ui/theme` | `useKotoTheme` / `createKotoTheme` (syncs `html.dark`, `data-theme`, and UI zoom scale) | Vue 3 |
| `koto-ui/resolver` | `KotoResolver()` for `unplugin-vue-components` | None |

---

## What's New in v0.5.0

- **`KotoSelect` keyword search & batch actions**: opt-in `searchable` (integrated borderless header, IME-safe via `useImeComposition`, multi-token matching across `label`/`searchText`/`group`, XSS-safe `highlightMatch`, custom `filterOption`, and `remote` + `@search` with selected-option caching) and multi-select `showSelectAll` (`top` / `bottom` placement, skipping disabled items, honoring `minSelected`).
- **Visual & default refinements** *(note when upgrading from `0.4.x`)*:
  - `dropdownWidth` now defaults to `'match'` (strict trigger width; pass `dropdown-width="auto"` for narrow triggers that should expand).
  - `checkStyle` now defaults to `'check'` in `multiple` mode (with fixed right checkmark slot and 2px option gap) and `'none'` in single-select mode (hover-only, zero visual ambiguity).
  - Sleek arrowless 6px theme-aware scrollbars for floating select/popover panels and fixed trigger tag ellipsis truncation.

---

## Documentation & Development

- [Interactive Docs & Live Demos (GitHub Pages)](https://alexmeiko.github.io/koto-ui/) · [中文文档](https://alexmeiko.github.io/koto-ui/zh/)
- [Changelog](./CHANGELOG.md)
- [Agent Streaming Protocol & Go Reference](./docs/AGENT_STREAM_PROTOCOL.md)
- Docs dev server: `pnpm run docs:dev`
- Interactive playground: `pnpm dev`
- Unit tests: `pnpm test`
- Library build: `pnpm run build`

## License

[Apache-2.0](./LICENSE) © guwolf ([AlexMeiko](https://github.com/AlexMeiko))
