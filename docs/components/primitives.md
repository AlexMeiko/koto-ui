# Primitives & Public Composables

Foundational UI primitives (`KotoButton`, `KotoBadge`, `KotoCopyCodeBox`) and reusable composables/headless utilities exported across `koto-ui/ui`, `koto-ui/core`, and `koto-ui/theme`.

## Live Demo

<ClientOnly>
  <PrimitivesDemo />
</ClientOnly>

## Public Composables (`koto-ui/ui`)

- **`useOverlayStack(isOpen, onClose, { lockScroll? })`**: returns `{ zIndex, isTop }`; manages stacked `Esc` closing, dynamic `z-index`, and host-safe `body.style.overflow` locking. Pair with `setKotoOverlayBaseZIndex(n)`, `getKotoOverlayBaseZIndex()`, and `useKotoToastZIndex()`.
- **`useFloatingPosition(triggerRef, panelRef, isOpen, options)`**: zero-dependency Teleport positioning engine with viewport flipping, inner `[data-koto-floating-scroll]` overflow measurement, horizontal clamping, and scroll-out auto-close.
- **`useImeComposition(options)`**: shared CJK IME composition guard preventing premature model updates, protecting live DOM drafts during re-renders, and deduplicating trailing `input` events after `compositionend`.
- **`usePagedTable()`**, **`useSplitPane()`**, **`useClipboard()`**: lightweight pagination state, resizable split-pane widths, and clipboard copy feedback.

## Headless Core (`koto-ui/core`) & Theme (`koto-ui/theme`)

- **`koto-ui/core`** *(zero Vue dependency)*: `createHttpClient` (REST + GET/POST SSE), `normalizePaginated` (Go/DRF), `toOrderingParam` / `parseOrderingParam` / `compareSortValues`, `createLatestRequestGuard` (with `current()`), formatters, HTML helpers, and Vite chunk error recovery.
- **`koto-ui/theme`**: `useKotoTheme` / `createKotoTheme` / `isDocumentDark` syncing `html.dark`, `data-theme`, and UI zoom scale.
