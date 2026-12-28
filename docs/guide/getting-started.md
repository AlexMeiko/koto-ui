# Quick Start

`koto-ui` uses a **Single Package, Multi-Subpath Exports** architecture: adopt it out of the box in a brand-new Vue 3 app, or drop individual modules into an existing codebase with zero CSS conflicts.

## Installation

```bash
pnpm add koto-ui
```

Install only the optional peer dependencies needed by the subpaths you use:

- For `koto-ui/ui` or `koto-ui/chat`:
  ```bash
  pnpm add lucide-vue-next
  ```
- For `koto-ui/markdown`:
  ```bash
  pnpm add markdown-it dompurify shiki katex
  ```

---

## Scenario A: Greenfield Vue 3 App (Out-of-the-Box Theme)

Import the built-in light/dark token sheet and scoped component styles in your app entry:

```ts
import { createApp } from 'vue'
import 'katex/dist/katex.min.css'   // optional: when rendering KaTeX math
import 'koto-ui/theme.css'          // built-in light & dark --koto-* tokens
import 'koto-ui/reset.css'          // optional: standalone base reset
import 'koto-ui/style.css'          // scoped .koto-* component styles
import { createKoto } from 'koto-ui'
import App from './App.vue'

createApp(App).use(createKoto({ prefix: 'Koto' })).mount('#app')
```

---

## Scenario B: Incremental Integration (Element Plus / Tailwind v4)

### 1. Element Plus + Sass Host (No Tailwind Required)

Skip `koto-ui/theme.css` and `koto-ui/reset.css`. Import only `koto-ui/style.css` and map a few `--koto-*` tokens to Element Plus variables (see [Zero-Invasion Theming](/guide/theming)):

```ts
import 'koto-ui/style.css'
```

Pair `KotoResolver()` with `unplugin-vue-components` alongside `ElementPlusResolver`:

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

### 2. Tailwind CSS v4 Host

Place `koto-ui/style.css` inside the `components` cascade layer so utility classes passed onto any component (e.g. `<KotoButton class="w-full mt-2" />`) override naturally without `!important`:

```css
@import "tailwindcss";
@import "./tokens.css";
@import "koto-ui/style.css" layer(components);
```

---

## Scenario C: Headless TypeScript Core Only (Zero CSS, Zero Vue)

```ts
import { createHttpClient, normalizePaginated, createLatestRequestGuard } from 'koto-ui/core'
import { createChatTransport, reduceAgentStreamEvent, createEmptyStreamState } from 'koto-ui/chat'

const api = createHttpClient({
  baseUrl: '/api/v1',
  getToken: () => localStorage.getItem('token'),
})
```

---

## Subpath Exports

| Import Path | Key Exports | Vue Dependency |
| :--- | :--- | :---: |
| `koto-ui/core` | `createHttpClient` (REST + GET/POST SSE), `normalizePaginated` (DRF/Go), `toOrderingParam` / `parseOrderingParam` / `compareSortValues`, `createLatestRequestGuard` (with `current()`), `format*`, `html`, `chunkRecovery` | None |
| `koto-ui/theme` | `useKotoTheme`, `createKotoTheme`, `isDocumentDark` (zero Pinia dependency) | Vue 3 |
| `koto-ui/markdown` | `KotoMarkdownView`, `KotoStreamingMarkdownEngine`, `findStableSplitOffset`, `prepareStreamingTail` (`silk`/`wash`/`typewriter`/`none` + `300/480/660ms`), lazy 39-language dual-theme Shiki, local XSS-safe KaTeX (LRU cache), pluggable Mermaid | Pure TS core + Vue 3 |
| `koto-ui/chat` | `AgentStreamFrame`, `reduceAgentStreamEvent`, `createChatTransport`, `useAgentStream`, `useFileDropUpload`, `createStickToBottomController` (`instant` + `pause/resume`), `KotoChatAgentBlocks` (with `#tool` slot), `KotoChatAvatar`, `KotoChatTimeline` | Pure TS core + Vue 3 |
| `koto-ui/ui` | 31 scoped components (`KotoSelect`, `KotoPopover`, `KotoInput`, `KotoTextarea`, `KotoLoadingOverlay`, `KotoDataTable`, etc.) + `useOverlayStack`, `setKotoOverlayBaseZIndex`, `useFloatingPosition`, `useImeComposition`, `useKotoForm`, `useKotoUi` (`confirm`/`prompt`/`choose`), `usePagedTable`, `useSplitPane`, `useClipboard` | Vue 3 |
| `koto-ui/resolver` | `KotoResolver()` for `unplugin-vue-components` | None |
