# KotoFilterBar 筛选栏 & KotoPagination 分页

支持移动端多种收纳形态的列表筛选栏，以及自动折叠页码与快速跳页的紧凑分页器。

## 实时演示

<ClientOnly>
  <FilterPaginationDemo />
</ClientOnly>

## 组件说明

### `KotoFilterBar`
- `clearable?: boolean`（默认 `true`）：自带清空按钮与 `Esc` 一键清空；`activeCount > 0` 时自动展示 `重置 (N)` 与移动端筛选角标。
- `mobileMode?: 'sheet' | 'collapse' | 'scroll' | 'wrap'`（默认 `'sheet'`）：
  - `sheet`：首行保留搜索 + `筛选(N)`，点击展开贴底抽屉；
  - `collapse`：无遮罩原地展开/收起；
  - `scroll`：下方单行横向滑动；
  - 内部单次挂载 `<slot />`，窗口尺寸切换时插槽内 `KotoSelect` 等状态零丢失。

### `KotoPagination`
- `showPages?: boolean`（默认 `true`）：大页数自动折叠为紧凑省略号页码（`1 … 4 5 6 … 24`）。
- `showJump?: boolean`（总页数 `>= 5` 默认自动展示）：输入页码回车或点 `GO` 直达。
