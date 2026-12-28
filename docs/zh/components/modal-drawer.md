# KotoModal 弹窗 & KotoDrawer 抽屉

接入 `useOverlayStack` 弹层栈的防误关对话框与侧滑抽屉，内置动态递增层级、逐层 `Esc` 退出与移动端底部卡片适配。

## 实时演示

<ClientOnly>
  <ModalDrawerDemo />
</ClientOnly>

## 组件说明

### `KotoModal`
- `closeOnBackdrop?: boolean`（默认 `true`）：表单弹窗设为 `false`，误触暗色遮罩时轻抖提示并派发 `@backdrop-blocked`，避免丢输入。
- `mobilePlacement?: 'sheet' | 'center'`（默认 `'sheet'`）：小屏自动贴底并适配安全区。
- 支持 `modalClass`、`backdropClass` 与 `initialFocus?: boolean | string` 打开自动聚焦。

### `KotoDrawer`
- `width?: string`（如 `'520px'`）优先于预设 `size`（`sm | md | lg`）。
- 与 `KotoModal`、`KotoSelect`、`KotoPopover`、`KotoImageLightbox` 共享 `useOverlayStack`：动态递增 `z-index`（支持 `createKotoUI({ baseZIndex })` 或 `setKotoOverlayBaseZIndex(n)` 配置）、按 `Esc` 仅关最顶层，并在解锁时精准还原宿主原有的 `body.style.overflow`。
