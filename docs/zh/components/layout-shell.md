# 详情、状态与页面骨架

结构化详情属性网格、统一加载/异常/空态容器，以及响应式应用侧栏与页头骨架组件。

## 实时演示

<ClientOnly>
  <DetailLayoutDemo />
</ClientOnly>

## 组件说明

### `KotoDescriptionGrid` & `KotoDescriptionItem`
- `variant?: 'default' | 'card' | 'inline'` 由父级通过 `provide/inject` 统一下发。
- 支持 `columns`（`1 | 2 | 3 | 4 | 6`）、`span`（`1 | 2 | 3 | 4`）、`dense`、空值柔和置灰 `emptyText`（默认 `'—'`）以及可选 `copyable` + `copyValue`。

### `KotoDetailState` & `KotoEmptyState`
- `KotoDetailState` 按 `loading > error > empty > default` 优先级渲染，支持 `loadingMode?: 'skeleton' | 'spinner'`（默认 `'skeleton'`）、独立警示错误态与 `#empty-action` 引导插槽。
- `KotoEmptyState` 提供独立的轻量空态展示组件。

### `KotoAppShell`、`KotoPageHeader` & `useSplitPane`
- **`KotoAppShell`**：可折叠分组侧边栏（`KotoNavItem[]`）、可选 `searchable` 导航筛选、`immersive` 沉浸模式，以及 `#brand` / `#sidebar-footer` / `#topbar-left` / `#topbar-right` 插槽。
- **`KotoPageHeader`**：统一页头 `title`、`subtitle` 与 `#actions` 操作区。
- **`useSplitPane()`**：可拖拽持久化分栏宽度组合式函数。
