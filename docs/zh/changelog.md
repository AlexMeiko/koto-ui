# 更新日志

按版本倒序记录 `koto-ui` 历次正式发布的主要变更，也可在 [GitHub Releases](https://github.com/AlexMeiko/koto-ui/releases) 查看完整发布记录。

## v0.5.0 — 2026-12-28

变更对比：[v0.4.0...v0.5.0](https://github.com/AlexMeiko/koto-ui/compare/v0.4.0...v0.5.0)

### 新增
- **`KotoSelect` 关键字搜索**：按需开启 `searchable` 无内框一体搜索顶栏（复用 `useImeComposition` 保护中文输入法、空格多词匹配 `label`/`searchText`/`group`、安全纯文本 `highlightMatch` 高亮、自定义 `filterOption`、`noMatchText` 与 `remote` + `@search` 远程检索已选项缓存）。
- **`KotoSelect` 多选快捷全选栏**：按需开启 `showSelectAll`（`top`/`bottom` 位置、半选态、跳过禁用项、保留未命中已选项、遵守 `minSelected`，支持 `Tab` 键无障碍遍历并还原焦点至触发器）。
- **`useFloatingPosition` 内部滚动翻转还原**：支持 `[data-koto-floating-scroll]` 内部滚区溢出测量，消除临界高度上下抖动。
- **双语文档体系与重构导航**：英文主 `README.md` + `README.zh-CN.md`，16 页中英双语 VitePress 文档站、右上角 `EN / 中` 滑动切换开关与 14 个独立交互 Demo。

### 变更（*从 `0.4.x` 升级请注意*）
- `KotoSelect` 的 `dropdownWidth` 默认改为 `'match'`（严格与触发器等宽；窄触发器需撑宽请显式传 `dropdown-width="auto"`）。
- `KotoSelect` 的 `checkStyle` 新增 `'none'`，缺省时多选默认 `'check'`（固定 16px 右侧占位槽防抖动 + `--koto-select-option-gap: 2px`）、单选默认 `'none'`（仅 hover 浅灰底）。
- 浮层滚动区统一为无箭头 6px 主题细滚动条；修复 `.koto-select-tag` 超长标签省略号截断。

---

## v0.4.0 — 2026-12-24

变更对比：[v0.3.1...v0.4.0](https://github.com/AlexMeiko/koto-ui/compare/v0.3.1...v0.4.0)

### 新增
- **浮层与弹层栈套件**：新增 `KotoSelect`、`KotoPopover`、公共 `useFloatingPosition` 与动态层级 `useOverlayStack`（含 `lockScroll`、`setKotoOverlayBaseZIndex`、`useKotoToastZIndex`），统一接入 `KotoModal`、`KotoDrawer`、`KotoImageLightbox`、`KotoToastContainer`。
- **表单与输入套件**：新增 `KotoInput`、`KotoTextarea`（`autosize`）、`KotoLoadingOverlay`、公共 `useImeComposition` 与 `O(n)` 声明式校验 `useKotoForm`（防异步竞态、跨字段快照、原生 `File` 替换检测）。
- **对话框与反馈增强**：`useKotoUi()` 新增 `prompt()` 与 `choose<T>()`（FIFO 串行队列）；`KotoSegmentedTabs` 支持多选与 `minSelected`；`KotoProgressBar` 支持不确定态；优化 `KotoDetailState` 错误图标。
- **Core & Chat 升级**：`LatestRequestGuard.current()`；`scrollStick` 支持 `instant` 吸底与 `pause()`/`resume()`；`KotoChatAvatar` 新增 `shape` 与 `#icon`；`KotoChatAgentBlocks` 新增 `#tool` 自定义插槽。

---

## v0.3.1 — 2026-12-24

变更对比：[v0.3.0...v0.3.1](https://github.com/AlexMeiko/koto-ui/compare/v0.3.0...v0.3.1)

### 修复与新增
- 流式数学公式与 Shiki 懒高亮改用 `tailMarker` 零重挂架构，彻底消除公式先闪出再渐显问题。
- 修复多列表格分隔行流式未闭合时的坍缩问题。
- `koto-ui/chat` 新增思考内容逐字渐显控制器（`ReasoningRevealController`）与 `.koto-frame-enter` 卡片入场动效。
- VitePress 启用 `.vp-raw` PostCSS 样式隔离。

---

## v0.3.0 — 2026-12-23

变更对比：[v0.2.2...v0.3.0](https://github.com/AlexMeiko/koto-ui/compare/v0.2.2...v0.3.0)

### 新增
- 模块化非阻塞流式 Markdown 引擎（`silk`/`wash`/`typewriter`/`none` + `300`/`480`/`660ms` 档位、真 LRU KaTeX 缓存、块级公式光学交叉溶解）。
- `KotoDataTable` 通用单列/多列优先级排序（远程 & 本地 NULLS LAST），配套 `koto-ui/core` 排序序列化工具 `toOrderingParam` / `parseOrderingParam` / `compareSortValues`。
- `koto-ui/chat` 抽取公共 `createStickToBottomController` 并统一累计帧流式归约器。
- 上线 VitePress 交互文档站与 GitHub Pages 自动部署流程。

---

## v0.2.2 — 2026-12-23

变更对比：[v0.2.1...v0.2.2](https://github.com/AlexMeiko/koto-ui/compare/v0.2.1...v0.2.2)

### 修复
- 修复 DOMPurify 首标签剥离问题、完善 Mermaid 回退样式与 `KotoAlertBanner` 无障碍 ARIA 角色。

---

## v0.2.1 — 2026-12-23

变更对比：[v0.2.0...v0.2.1](https://github.com/AlexMeiko/koto-ui/compare/v0.2.0...v0.2.1)

### 修复与新增
- 放宽 `0.x` `peerDependencies` 版本区间，补齐常用组件插槽并为 `KotoDrawer` 增加自定义 `width` 属性。

---

## v0.2.0 — 2026-12-23

发布页：[v0.2.0](https://github.com/AlexMeiko/koto-ui/releases/tag/v0.2.0)

### 新增
- 首次公开发布 npm（配置 OIDC Trusted Publishing），提供多子入口按需导出（`core`、`chat`、`markdown`、`ui`、`theme`、`resolver`）。
- 推出 6 个响应式排版与人性化交互组件（`KotoSwitchField`、`KotoDescriptionGrid`/`Item`、`KotoFilterBar`、`KotoDetailState`、`KotoFormActions`）以及弹窗防误关、无闪烁表格刷新、跳页分页器与大图灯箱。
- 提供无头纯 TS HTTP/SSE 内核、WS+SSE 自愈对话传输器与 Shiki/KaTeX Markdown 渲染器。
