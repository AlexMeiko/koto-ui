# KotoPopover 气泡 & KotoImageLightbox 灯箱

基于公共浮层定位引擎的轻量气泡面板与全屏多图预览灯箱，均统一纳入 `useOverlayStack` 弹层栈。

## 实时演示

<ClientOnly>
  <PopoverLightboxDemo />
</ClientOnly>

## 组件说明

### `KotoPopover`
- 支持 `#reference="{ open, toggle, close }"` 与默认内容插槽 `{ close }`，兼容非受控 `trigger="click"`、受控 `v-model:open` 与 `trigger="manual"`。
- 支持 `placement`（`bottom-start` / `bottom-end` / `top-start` / `top-end`）、`width`、`offset`、`disabled` 与 `panelClass`。
- 复用 `useFloatingPosition` 与 `useOverlayStack(..., { lockScroll: false })`，自动上下翻转、窄屏防裁切、滚动脱视口收起，支持内部无缝嵌套 `KotoSelect`。

### `KotoImageLightbox`
- 支持单图 `src` 或多图画廊 `images: LightboxImageItem[]` + `initialIndex`。
- 纳入 `useOverlayStack`，按 `Esc` 仅关灯箱不误关底层弹窗；栈顶时支持 `←` / `→` 键盘切图、内置原图下载按钮，并导出 `isImageAttachment()` 判图工具。
