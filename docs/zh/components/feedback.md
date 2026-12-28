# 通知、确认与加载

零 Pinia 依赖的全局通知与 Promise 对话框控制器（`useKotoUi`）、容器局部加载遮罩、进度条与警示横幅。

## 实时演示

<ClientOnly>
  <FeedbackDemo />
</ClientOnly>

## 组件说明

### `useKotoUi()`、`KotoConfirmDialog` & `KotoToastContainer`
- 零 Pinia 响应式控制器，支持 `ui.toast.success / info / warning / error(msg)` 与 FIFO 串行 Promise 对话框队列：
  - `await ui.confirm(opts)`
  - `await ui.prompt(opts)` — 复用 `KotoFormField` + `KotoInput`，支持同步/异步 `validator` 与中文 IME 回车保护
  - `await ui.choose<T>(opts)` — 多动作决策框（点 `×` / `Esc` 返回 `null`）
- `KotoToastContainer` 使用 `useKotoToastZIndex()`（`baseZIndex + 1000`），始终浮于所有弹窗和抽屉之上。

### `KotoLoadingOverlay`
- `<KotoLoadingOverlay :loading="loading" :text="…" :z-index="…">` 在刷新期间**保留子内容 DOM 与滚动位置**。
- 自动给内容区设置 `aria-busy` 与 `inert`，并通过 `KOTO_LOADING_OVERLAY_KEY` 联动关闭并拦截内部 Teleport 的 `KotoSelect`/`KotoPopover`；遮罩色由 `--koto-loading-mask` 或 `color-mix(in srgb, var(--koto-surface) 76%, transparent)` 自动适配亮暗主题。

### `KotoProgressBar` & `KotoAlertBanner`
- **`KotoProgressBar`**：`value` 可选（默认 `0`）、支持 `indeterminate?: boolean` 不确定进度滑块与 `size`（`xs | sm | md`）。
- **`KotoAlertBanner`**：语义色调 `tone`（`info | success | warning | danger`）、可选 `title` 与 `#action` 插槽。
