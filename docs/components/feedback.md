# Toast, Dialogs, Loading & Progress

Zero-Pinia notification and Promise dialog controller (`useKotoUi`), scoped loading overlay, progress bar, and alert banners.

## Live Demo

<ClientOnly>
  <FeedbackDemo />
</ClientOnly>

## Component Highlights

### `useKotoUi()`, `KotoConfirmDialog` & `KotoToastContainer`
- Zero-Pinia reactive controller supporting `ui.toast.success / info / warning / error(msg)` and a FIFO Promise dialog queue:
  - `await ui.confirm(opts)`
  - `await ui.prompt(opts)` — reuses `KotoFormField` + `KotoInput` with sync/async `validator` and CJK IME safety
  - `await ui.choose<T>(opts)` — multi-action choice dialog (`×` / `Esc` resolves `null`)
- `KotoToastContainer` uses `useKotoToastZIndex()` (`baseZIndex + 1000`) so toasts stay visible above all modals and drawers.

### `KotoLoadingOverlay`
- `<KotoLoadingOverlay :loading="loading" :text="…" :z-index="…">` preserves child DOM nodes and scroll positions during refreshes.
- Sets `aria-busy` + `inert` and propagates `KOTO_LOADING_OVERLAY_KEY` so nested Teleported `KotoSelect`/`KotoPopover` close and stay blocked while loading; mask color adapts automatically via `--koto-loading-mask` or `color-mix(in srgb, var(--koto-surface) 76%, transparent)`.

### `KotoProgressBar` & `KotoAlertBanner`
- **`KotoProgressBar`**: optional `value` (default `0`), `indeterminate?: boolean` animated bar, and `size` (`xs | sm | md`).
- **`KotoAlertBanner`**: semantic `tone` (`info | success | warning | danger`), optional `title`, and `#action` slot.
