# KotoPopover & KotoImageLightbox

Lightweight click/controlled floating panels and full-screen image gallery lightbox, both powered by `useOverlayStack`.

## Live Demo

<ClientOnly>
  <PopoverLightboxDemo />
</ClientOnly>

## Component Highlights

### `KotoPopover`
- Supports `#reference="{ open, toggle, close }"` and default content slot `{ close }` across uncontrolled `trigger="click"`, controlled `v-model:open`, and `trigger="manual"`.
- Supports `placement` (`bottom-start` / `bottom-end` / `top-start` / `top-end`), `width`, `offset`, `disabled`, and `panelClass`.
- Reuses `useFloatingPosition` and `useOverlayStack(..., { lockScroll: false })`: viewport flip, horizontal clamping, scroll-out auto-close, and clean nesting with `KotoSelect`.

### `KotoImageLightbox`
- Supports single `src` or multi-image gallery `images: LightboxImageItem[]` + `initialIndex`.
- Joins `useOverlayStack` so pressing `Esc` closes only the lightbox (leaving any underlying modal open), supports `←` / `→` gallery navigation when topmost, includes a download action, and exports `isImageAttachment()`.
