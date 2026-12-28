# 基础元件与公共原语

高频基础组件（`KotoButton`、`KotoBadge`、`KotoCopyCodeBox`）以及跨组件复用、同样向宿主开放的公共组合式原语与无头纯 TS 工具。

## 实时演示

<ClientOnly>
  <PrimitivesDemo />
</ClientOnly>

## 公共组合式原语（`koto-ui/ui`）

- **`useOverlayStack(isOpen, onClose, { lockScroll? })`**：返回 `{ zIndex, isTop }`，统一管理逐层 `Esc`、动态递增层级与宿主安全的 `body.style.overflow` 滚动锁；配套 `setKotoOverlayBaseZIndex(n)`、`getKotoOverlayBaseZIndex()` 与 `useKotoToastZIndex()`。
- **`useFloatingPosition(triggerRef, panelRef, isOpen, options)`**：零依赖 Teleport 浮层定位引擎，支持视口翻转、内部 `[data-koto-floating-scroll]` 溢出还原、水平防裁切与脱视口自动收起。
- **`useImeComposition(options)`**：公共中文/CJK 输入法组合态守卫，阻止组合期提前更新模型、保护重渲染期间的 DOM 草稿并自动去重 `compositionend` 尾部 `input` 事件。
- **`usePagedTable()`**、**`useSplitPane()`**、**`useClipboard()`**：轻量分页状态、可拖拽分栏与剪贴板反馈工具。

## 无头纯 TS 内核（`koto-ui/core`）与主题（`koto-ui/theme`）

- **`koto-ui/core`**（*零 Vue 依赖*）：`createHttpClient`（REST + GET/POST SSE）、`normalizePaginated`（Go/DRF 通用）、`toOrderingParam` / `parseOrderingParam` / `compareSortValues`、`createLatestRequestGuard`（含 `current()`）、格式化、HTML 与 Vite 分片错误自愈。
- **`koto-ui/theme`**：`useKotoTheme` / `createKotoTheme` / `isDocumentDark`，自动协同 `html.dark`、`data-theme` 与缩放比例。
