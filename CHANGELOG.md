# Changelog

All notable changes to `koto-ui` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

---

## [0.5.0](https://github.com/AlexMeiko/koto-ui/compare/v0.4.0...v0.5.0) — 2026-12-28

### Added
- **`KotoSelect` keyword search**: opt-in `searchable` prop renders an integrated borderless top search bar with `useImeComposition` CJK safety, multi-token filtering across `label` / `searchText` / `group`, XSS-safe pure-text `highlightMatch`, custom `filterOption`, `noMatchText`, and `remote` + `@search` with selected-option label caching across dynamic option reloads.
- **`KotoSelect` batch actions bar**: opt-in multi-select `showSelectAll` (`selectAllPlacement: 'top' | 'bottom'`) with indeterminate state, selected counter, and Clear button that skips disabled options, preserves out-of-filter selections, honors `minSelected`, and supports full `Tab` keyboard traversal with trigger focus restoration.
- **`useFloatingPosition` inner-scroll flip recovery**: detects `[data-koto-floating-scroll]` overflow for flex-column floating panels without boundary flip-flop oscillation.
- **Bilingual documentation & site restructure**: English primary `README.md` + `README.zh-CN.md`, full 16-page English/Chinese VitePress documentation site with a top-right `EN / 中` sliding toggle switch, and 14 focused interactive demos.

### Changed *(Upgrade Notes from `0.4.x`)*
- `KotoSelect` `dropdownWidth` now defaults to `'match'` (strictly equal to trigger width; pass `dropdown-width="auto"` for narrow triggers that should expand).
- `KotoSelect` `checkStyle` now supports `'none'` and defaults to `'check'` in `multiple` mode (with fixed 16px right slot preventing text jitter and `--koto-select-option-gap: 2px`) and `'none'` in single-select mode (hover-only, avoiding multi-select ambiguity).
- Floating select & popover scroll areas now use sleek arrowless 6px theme-aware scrollbars; `.koto-select-tag` now uses `display: inline-block` for crisp ellipsis truncation on long labels.

---

## [0.4.0](https://github.com/AlexMeiko/koto-ui/compare/v0.3.1...v0.4.0) — 2026-12-24

### Added
- **Overlay & floating suite (`koto-ui/ui`)**: `KotoSelect` (generic single & multi-select, groups, custom slots, SSR-safe per-app IDs), `KotoPopover` (click/controlled/manual), public `useFloatingPosition`, and reactive `useOverlayStack` (`lockScroll`, `setKotoOverlayBaseZIndex`, `useKotoToastZIndex`) integrated into `KotoModal`, `KotoDrawer`, `KotoImageLightbox`, and `KotoToastContainer`.
- **Form & input suite (`koto-ui/ui`)**: `KotoInput` (`.trim`/`.number`, `clearable`, `showPassword`, `maxlength`/`showCount`, affixes), `KotoTextarea` (`autosize` with `ResizeObserver`), `KotoLoadingOverlay` (frosted surface mask, `inert`, nested Teleport guard), public `useImeComposition` CJK guard, and `O(n)` declarative `useKotoForm` (async race guards, cross-field snapshots, native `File`/`Blob` detection).
- **Dialog & feedback enhancements (`koto-ui/ui`)**: `useKotoUi().prompt()` and `choose<T>()` with FIFO queue, multi-select `KotoSegmentedTabs` (`minSelected`), indeterminate `KotoProgressBar`, and refined `KotoDetailState` error icon.
- **Core & Chat upgrades**: `LatestRequestGuard.current()` (`koto-ui/core`); `scrollStick` `instant` pin + `pause()`/`resume()`, `KotoChatAvatar` `shape` & `#icon` slot, and `KotoChatAgentBlocks` `#tool` slot + `KotoMarkdownView` prop forwarding (`koto-ui/chat`).
- **Engineering guidelines**: added `AGENTS.md` codifying reuse-first, public-primitive promotion, and subpath tree-shaking boundaries.

### Changed
- Overlay default `z-index` moved to reactive `baseZIndex` (`1000+` for overlays, `2000+` for toasts) for reliable multi-layer stacking.

---

## [0.3.1](https://github.com/AlexMeiko/koto-ui/compare/v0.3.0...v0.3.1) — 2026-12-24

### Fixed
- **Zero-reparenting streaming math & Shiki reveal (`koto-ui/markdown`)**: introduced a comment `tailMarker` so active inline/block math and lazy Shiki code blocks preserve reveal animations without mid-stream DOM reparenting or flash.
- **Multi-column table stability**: prevented table collapse during partial Markdown separator rows.
- **VitePress style isolation**: enabled `postcssIsolateStyles` on `.vp-raw` demos so VitePress prose styles never bleed into component previews.

### Added
- **Incremental reasoning reveal (`koto-ui/chat`)**: smooth char-by-char `ReasoningRevealController`, `.koto-frame-enter` block entrance animations, and preserved tool progress summaries on completion.

---

## [0.3.0](https://github.com/AlexMeiko/koto-ui/compare/v0.2.2...v0.3.0) — 2026-12-23

### Added
- **Non-blocking streaming Markdown engine (`koto-ui/markdown`)**: modular architecture (`streamScanner`, `streamTail`, `streamAnim`, `streamDomSync`, `streamEngine`) with 4 built-in styles (`silk` / `wash` / `typewriter` / `none` + custom CSS extension), 3 reveal presets (`300ms` / `480ms` / `660ms`), true LRU KaTeX cache, optical cross-dissolve display math, and zero-dep pending math markers.
- **Generic table column sorting (`koto-ui/ui` & `koto-ui/core`)**: single & multi-column priority sorting (`1 / 2 / 3` badges), `'remote'` and `'local'` (stable NULLS LAST) modes on `KotoDataTable`, plus `toOrderingParam()`, `parseOrderingParam()`, and `compareSortValues()`.
- **Shared chat scroll controller & unified reducer (`koto-ui/chat`)**: `createStickToBottomController`, unified cumulative `reasoning`/`text` streaming reducer, and interleaved replay handling.
- **Interactive VitePress documentation site**: live demos and GitHub Pages auto-deploy workflow.

---

## [0.2.2](https://github.com/AlexMeiko/koto-ui/compare/v0.2.1...v0.2.2) — 2026-12-23

### Fixed
- **DOMPurify first-tag preservation (`koto-ui/markdown`)**: prevented leading-tag stripping on sanitized HTML fragments.
- **Mermaid fallback styling**: improved unconfigured/offline Mermaid block fallback appearance.
- **Accessibility (`koto-ui/ui`)**: refined `KotoAlertBanner` ARIA roles for assistive technologies.

---

## [0.2.1](https://github.com/AlexMeiko/koto-ui/compare/v0.2.0...v0.2.1) — 2026-12-23

### Fixed
- Relaxed `0.x` `peerDependencies` version ranges to prevent unnecessary peer warnings across Vue 3 / Lucide / KaTeX / Shiki hosts.

### Added
- Added commonly requested component slots and explicit `width` prop on `KotoDrawer`.

---

## [0.2.0](https://github.com/AlexMeiko/koto-ui/releases/tag/v0.2.0) — 2026-12-23

### Added
- **Initial public release on npm** with OIDC Trusted Publishing and multi-subpath exports (`core`, `chat`, `markdown`, `ui`, `theme`, `resolver`, `style.css`, `theme.css`, `reset.css`).
- **6 responsive layout & ergonomics components (`koto-ui/ui`)**: `KotoSwitchField`, `KotoDescriptionGrid` / `KotoDescriptionItem`, `KotoFilterBar`, `KotoDetailState`, `KotoFormActions`, plus upgrades to `KotoModal` (backdrop guard & mobile sheet), `KotoDataTable` (non-flicker refresh & cell click guard), `KotoPagination` (ellipsis & jump), `KotoTagMultiSelect`, and `KotoImageLightbox`.
- **Headless TS core (`koto-ui/core`) & AI streaming chat (`koto-ui/chat`)**: `createHttpClient`, `normalizePaginated`, `createLatestRequestGuard`, `AgentStreamFrame` contract, `createChatTransport` (WS + SSE fallback), `useAgentStream`, `KotoChatTimeline`, `KotoChatAgentBlocks`, and `KotoMarkdownView`.
