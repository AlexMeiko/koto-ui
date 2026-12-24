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
- `modalClass?: string` / `backdropClass?: string` / `initialFocus?: boolean | string`（`KotoModal`）：支持自定义容器样式类与打开后自动聚焦指定选择器或首个可交互控件；
- `width?: string`（`KotoDrawer`）：支持按需指定精确宽度（如 `'620px'`），优先于 `size`；
- 自动接入 `useOverlayStack`，按打开顺序分配动态递增 `z-index`（支持 `createKotoUI({ baseZIndex })` 或独立函数 `setKotoOverlayBaseZIndex(n)` 配置），多层弹层按 `Esc` 仅关闭最顶层并按 `lockScroll` 区分维护 `body` 滚动锁（解锁时精准还原宿主原有 `overflow`）。

### `KotoSelect`（泛型单选 / 多选下拉选择器）
- 支持单选与多选（`multiple?: boolean`、`minSelected?: number`、`maxTagCount?: number`，多选触发器自动折叠为首项标签 `+N` 且点选保持弹层不关，清空回 `[]`），提供三种选中指示器预设 `checkStyle?: 'checkbox' | 'check' | 'check-muted'`（左侧复选框 / 右侧主色勾 / 右侧浅灰勾，缺省时多选默认 `'checkbox'`、单选默认 `'check'`），兼容泛型 `readonly T[]`（无需索引签名）、`placeholder`、`size`（`xs | sm | md`）、`disabled`、`clearable`、`placement`、`dropdownWidth`（默认 `'auto'`，按触发器 `min-width` 适度撑开并自动防视口溢出；可设 `'match'` 严格对齐触发器宽）；
- 支持 `option.group` 分组标题与 `#option="{ option, selected, active }"`、`#selected="{ option, options }"`、`#empty` 自定义插槽，完整保留调用方选项类型；
- 内置完整 WAI-ARIA（`role="combobox"` / `role="listbox"` / `aria-multiselectable` / `role="option"` / `aria-activedescendant`）与键盘导航（`ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Space`/`Escape`/`Tab`），弹层基于 `Teleport` + `useFloatingPosition` + `useOverlayStack(..., { lockScroll: false })`，在 `KotoModal` / `KotoPopover` 内部嵌套时层级自动高于外层且按 `Esc` 逐层退出。

### `KotoPopover`（轻量点击 / 受控浮层）
- 支持 `#reference="{ open, toggle, close }"` 与默认内容插槽 `{ close }`，支持非受控 `trigger="click"`、受控 `v-model:open` 与 `trigger="manual"`；
- 支持 `placement`（`bottom-start` / `bottom-end` / `top-start` / `top-end`）、`width`、`offset`、`disabled`、`panelClass`；
- 复用公共 `useFloatingPosition` 与 `useOverlayStack(..., { lockScroll: false })`，自动上下翻转、窄屏防裁切、滚动脱视口自动收起，配合 `.koto-check-item` 辅助类实现光学居中的勾选面板。

### `KotoLoadingOverlay`（容器局部加载遮罩）
- 纯组件封装 `<KotoLoadingOverlay :loading="loading" :text="…" :z-index="…">`，刷新数据时**保留子内容 DOM 与滚动位置不丢失**；
- 内置 `aria-busy` 与子内容区 `inert` 键盘拦截，复用 `Loader2` + `.koto-spin` 并提供 `#spinner` 插槽；遮罩底色通过 `--koto-loading-mask` 或 `color-mix(in srgb, var(--koto-surface) 76%, transparent)` 自动适配亮/暗及任意自定义皮肤。

### `KotoSegmentedTabs` / `KotoProgressBar`
- **`KotoSegmentedTabs`**：兼容原有 `v-model="string"` 单选模式（`role="tablist"` / `role="tab"` / `aria-selected`），新增 `multiple?: boolean` 与 `minSelected?: number` 多选模式（自动切换 `role="group"` + `aria-pressed`）；
- **`KotoProgressBar`**：`value` 可选（默认 `0`），新增 `indeterminate?: boolean` 不确定进度滑块（省略 `aria-valuenow` / `aria-valuemax`）与 `size?: 'xs' | 'sm' | 'md'`。

### `KotoDataTable`
- **通用列排序（单列 / 多列优先级 + 远程 / 本地）**：
  - 列配置支持 `sortable`、`sortKey`（解耦展示列与后端字段）、`defaultSortOrder`（如优先级/创建时间首次点击直接 `'desc'`）、`sortDirections`（默认三态循环并可一键恢复默认）以及本地 `sortFn`；
  - `v-model:sort` + `multipleSort?: boolean`（`false` 时输出 `KotoTableSort | null`，`true` 时输出 `KotoTableSort[]` 并自动渲染 `1 / 2 / 3` 优先级角标）+ `@sort-change`；
  - `sortMode?: 'remote' | 'local'`（默认 `'remote'`，排序顺序由服务端决定；`'local'` 在前端执行非破坏性稳定排序，内置比较器对空值 `null / undefined / '' / NaN` 在升/降序下**始终沉底 NULLS LAST**，若传入自定义 `sortFn(a, b)` 则由调用方全权控制行顺序与空值位置）；
  - 可排序列 `<th>` 内置键盘可聚焦 `<button>` 与 `aria-sort="ascending" | "descending" | "none"`，配套 `koto-ui/core` 导出的 `toOrderingParam()` / `parseOrderingParam()` 一键对接 `?ordering=-priority,due_date`；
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
- 已统一纳入 `useOverlayStack`：弹窗内打开大图按 `Esc` 仅关闭灯箱、不误关底层弹窗，支持键盘 `←` / `→` 切图（仅栈顶响应），右上角内置下载原图与关闭按钮；附带通用判图工具 `isImageAttachment()`。

### `useKotoUi()`、`useOverlayStack()` 与 `useFloatingPosition()`
- **`useKotoUi()`**：零 Pinia 依赖的全局控制器，支持 `ui.toast.success/info/warning/error(msg)` 与 Promise 式 `await ui.confirm(opts)`、`await ui.prompt(opts)`（直接复用 `KotoFormField` + `KotoInput`，支持同步/异步 `validator` 与中文 IME 回车保护）、`await ui.choose<T>(opts)`（多动作决策，点击 `×` / `Esc` 返回 `null`），内置 FIFO 串行队列避免连续弹窗竞态；
- **`useOverlayStack()`**：公共弹层栈原语，返回 `{ zIndex, isTop }`，配套 `setKotoOverlayBaseZIndex(n)`、`getKotoOverlayBaseZIndex()` 与 `useKotoToastZIndex()`（`baseZIndex + 1000`，确保 `KotoToastContainer` 始终浮于弹窗之上）；
- **`useFloatingPosition()`**：公共零依赖浮层定位引擎（`KotoPopover` 与 `KotoSelect` 共用，也可直接供宿主自建菜单/气泡复用），内置视口碰撞翻转、水平防裁切、捕获阶段滚动跟随与脱视口收起。
