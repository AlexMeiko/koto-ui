# KotoModal & KotoDrawer

Stack-aware dialogs and slide-over drawers integrated with `useOverlayStack`, backdrop guards, and mobile bottom-sheet ergonomics.

## Live Demo

<ClientOnly>
  <ModalDrawerDemo />
</ClientOnly>

## Component Highlights

### `KotoModal`
- `closeOnBackdrop?: boolean` (default `true`): set `false` for forms — clicking the dimmed backdrop shakes gently and emits `@backdrop-blocked` instead of losing unsaved edits.
- `mobilePlacement?: 'sheet' | 'center'` (default `'sheet'`): docks to bottom edge with safe-area padding on narrow viewports.
- `modalClass`, `backdropClass`, and `initialFocus?: boolean | string` for custom styling and automatic initial focus.

### `KotoDrawer`
- `width?: string` (e.g. `'520px'`) overrides preset `size` (`sm | md | lg`).
- Shares `useOverlayStack` with `KotoModal`, `KotoSelect`, `KotoPopover`, and `KotoImageLightbox`: dynamic monotonically increasing `z-index` (configurable via `createKotoUI({ baseZIndex })` or `setKotoOverlayBaseZIndex(n)`), stacked `Esc` closing only the topmost overlay, and clean `body.style.overflow` restoration.
