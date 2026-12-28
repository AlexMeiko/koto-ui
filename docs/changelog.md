# Changelog

All notable releases of `koto-ui` in reverse chronological order. See also [GitHub Releases](https://github.com/AlexMeiko/koto-ui/releases).

## v0.5.0 — 2026-12-28

Compare: [v0.4.0...v0.5.0](https://github.com/AlexMeiko/koto-ui/compare/v0.4.0...v0.5.0)

### Added
- **`KotoSelect` keyword search**: opt-in `searchable` borderless top search bar (`useImeComposition` CJK safety, multi-token matching across `label`/`searchText`/`group`, XSS-safe `highlightMatch`, custom `filterOption`, `noMatchText`, and `remote` + `@search` with selected-option label caching).
- **`KotoSelect` batch actions bar**: opt-in multi-select `showSelectAll` (`top` / `bottom` placement, indeterminate state, skips disabled items, honors `minSelected`, full `Tab` keyboard navigation & trigger focus restoration).
- **`useFloatingPosition` inner-scroll flip recovery**: detects `[data-koto-floating-scroll]` overflow without boundary flip-flop oscillation.
- **Bilingual docs & restructured sidebar**: English primary `README.md` + `README.zh-CN.md`, 16-page English/Chinese VitePress site with a top-right `EN / 中` sliding toggle switch, and 14 focused interactive demos.

### Changed *(Upgrade Notes from `0.4.x`)*
- `KotoSelect` `dropdownWidth` now defaults to `'match'` (pass `dropdown-width="auto"` for narrow triggers).
- `KotoSelect` `checkStyle` adds `'none'`, defaulting to `'check'` in `multiple` mode (fixed 16px right slot + `--koto-select-option-gap: 2px`) and `'none'` in single-select mode (hover-only).
- Floating select & popover panels now use sleek arrowless 6px theme-aware scrollbars; `.koto-select-tag` uses `display: inline-block` for crisp ellipsis truncation.

---

## v0.4.0 — 2026-12-24

Compare: [v0.3.1...v0.4.0](https://github.com/AlexMeiko/koto-ui/compare/v0.3.1...v0.4.0)

### Added
- **Overlay & floating suite**: `KotoSelect`, `KotoPopover`, public `useFloatingPosition`, reactive `useOverlayStack` (`lockScroll`, `setKotoOverlayBaseZIndex`, `useKotoToastZIndex`) wired into `KotoModal`, `KotoDrawer`, `KotoImageLightbox`, and `KotoToastContainer`.
- **Form & input suite**: `KotoInput`, `KotoTextarea` (`autosize`), `KotoLoadingOverlay`, public `useImeComposition`, and `O(n)` declarative `useKotoForm` (async race guards, cross-field snapshots, native `File` detection).
- **Dialog & feedback upgrades**: `useKotoUi().prompt()` and `choose<T>()` with FIFO queue, multi-select `KotoSegmentedTabs`, indeterminate `KotoProgressBar`, and polished `KotoDetailState` error icon.
- **Core & Chat**: `LatestRequestGuard.current()`, `scrollStick` `instant` + `pause()`/`resume()`, `KotoChatAvatar` `shape` & `#icon` slot, and `KotoChatAgentBlocks` `#tool` slot.

---

## v0.3.1 — 2026-12-24

Compare: [v0.3.0...v0.3.1](https://github.com/AlexMeiko/koto-ui/compare/v0.3.0...v0.3.1)

### Fixed & Added
- Zero-reparenting streaming math & lazy Shiki reveal via comment `tailMarker`.
- Multi-column Markdown table stability during partial separator rows.
- Incremental `ReasoningRevealController` and `.koto-frame-enter` animations in `koto-ui/chat`.
- VitePress `.vp-raw` PostCSS isolation.

---

## v0.3.0 — 2026-12-23

Compare: [v0.2.2...v0.3.0](https://github.com/AlexMeiko/koto-ui/compare/v0.2.2...v0.3.0)

### Added
- Modular non-blocking streaming Markdown engine (`silk` / `wash` / `typewriter` / `none`, `300`/`480`/`660ms`, LRU KaTeX cache, optical cross-dissolve display math).
- Generic single/multi-column table sorting on `KotoDataTable` + `toOrderingParam()` / `parseOrderingParam()` / `compareSortValues()` in `koto-ui/core`.
- Shared `createStickToBottomController` and unified cumulative stream reducer in `koto-ui/chat`.
- VitePress interactive documentation site & GitHub Pages workflow.

---

## v0.2.2 — 2026-12-23

Compare: [v0.2.1...v0.2.2](https://github.com/AlexMeiko/koto-ui/compare/v0.2.1...v0.2.2)

### Fixed
- DOMPurify leading-tag stripping on sanitized HTML fragments, Mermaid fallback styling, and `KotoAlertBanner` ARIA roles.

---

## v0.2.1 — 2026-12-23

Compare: [v0.2.0...v0.2.1](https://github.com/AlexMeiko/koto-ui/compare/v0.2.0...v0.2.1)

### Fixed & Added
- Relaxed `0.x` `peerDependencies` ranges, added extra component slots, and added `width` prop on `KotoDrawer`.

---

## v0.2.0 — 2026-12-23

Release: [v0.2.0](https://github.com/AlexMeiko/koto-ui/releases/tag/v0.2.0)

### Added
- Initial public npm release (OIDC Trusted Publishing) with multi-subpath exports (`core`, `chat`, `markdown`, `ui`, `theme`, `resolver`), responsive layout & ergonomics UI suite, headless HTTP/SSE core, WS+SSE chat transport, and Shiki/KaTeX Markdown rendering.
