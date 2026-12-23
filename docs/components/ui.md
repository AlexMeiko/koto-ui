# 核心 UI 组件与升级交互

所有 UI 组件均从 `koto-ui/ui` 导出，也可以通过 `KotoResolver()` 自动按需引入。

## 交互演示

<ClientOnly>
  <UiShowcaseDemo />
</ClientOnly>

---

## 核心升级亮点与常用 Props

### `KotoModal` / `KotoDrawer`
- `closeOnBackdrop?: boolean`（默认 `true`）：表单弹窗建议设为 `false`，误触暗色遮罩时**不会强行关闭丢输入**，而是轻抖提示并触发 `@backdrop-blocked`；
- `mobilePlacement?: 'sheet' | 'center'`（`KotoModal`，默认 `'sheet'`）：移动端自动贴底卡片并适配底部安全区，短提示可设为 `'center'`；
- `width?: string`（`KotoDrawer`）：支持按需指定精确宽度（如 `'620px'`），优先于 `size`；
- 自动接入 `useOverlayStack`，多层弹窗按 `Esc` 仅关闭最顶层并维护 `body` 滚动锁引用计数。

### `KotoDataTable`
- **无闪烁刷新**：`loading=true` 且已有数据时保留旧行，顶部滑过细进度条并轻度降透明，避免翻页/搜索闪烁；
- **行内交互自动防误触**：开启 `rowClickable` 时，点击单元格内的 `<button>`、`<a>`、`<input>`、`<select>` 或带 `data-koto-no-row-click` 的元素不会误触发 `@row-click`。

### `KotoPagination`
- `showPages?: boolean`（默认 `true`）：自动折叠大页数为紧凑页码（`1 … 4 5 6 … 24`）；
- `showJump?: boolean`（总页数 `>= 5` 默认自动展示）：支持输入页码回车或点 `GO` 直达。

### `KotoTagMultiSelect`
- `showSelectedBar?: boolean`（默认 `true`）：已选项在搜索栏下方集中展示，点 `×` 随时直删；
- 搜索框输入关键词后按 **`Enter`** 可直接切换排序第一项，双手不离键盘。

### `KotoImageLightbox`
- 支持单图 `src` 或多图画廊 `images: LightboxImageItem[]` + `initialIndex`；
- 支持键盘 `←` / `→` 切图、`Esc` 关闭，右上角内置下载原图与关闭按钮；附带通用判图工具 `isImageAttachment()`。

### `useKotoUi()`
- 零 Pinia 依赖的全局轻量控制器：`ui.toast.success/info/warning/error(msg)` 与 `await ui.confirm({ title, message, danger })`。
