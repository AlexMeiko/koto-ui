# 响应式排版与表单套件

针对企业管理台桌面端高效排版、完整表单输入校验与移动端单手交互专门提炼的高频组件与组合式工具，均从 `koto-ui/ui` 导出。

## 交互演示

<ClientOnly>
  <LayoutShowcaseDemo />
</ClientOnly>

---

## 组件说明与关键 Props

### 1. `KotoSwitchField`（开关配置行）
- `clickableRow?: boolean`（默认 `true`）：默认允许点击整行卡片切换开关（行内 `<a>`/`<button>` 自动阻止冒泡防误触）；高危/敏感开关可设为 `false`，强制仅能点击右侧开关本身；
- `bordered?: boolean`（默认 `true`）与 `activeHighlight?: boolean`（默认 `true`）：边框模式下开启态呈现柔和主色高亮。

### 2. `KotoDescriptionGrid` / `KotoDescriptionItem`（详情属性网格）
- `variant?: 'default' | 'card' | 'inline'`：支持轻量底线、柔底卡片、紧凑横排三种布局，由父级通过 `provide/inject` 统一下发；
- `columns?: 1 | 2 | 3 | 4 | 6`、`span?: 1 | 2 | 3 | 4`、`dense?: boolean`；
- `emptyText?: string`（默认 `'—'`）：空值自动柔和置灰，不与有效值混淆；
- `copyable?: boolean`（默认 `false`）：按需显式开启紧凑复制图标按钮，可选 `copyValue` 指定实际复制纯值。

### 3. `KotoFilterBar`（列表筛选栏）
- `clearable?: boolean`（默认 `true`）：自带清除按钮与 `Esc` 一键清空；
- `activeCount?: number`：大于 0 时自动展示 `重置 (N)` 入口及移动端筛选角标；
- `mobileMode?: 'sheet' | 'collapse' | 'scroll' | 'wrap'`（默认 `'sheet'`）：
  - `sheet`：首行仅保留搜索 + `筛选(N)`，点开贴底抽屉选择；
  - `collapse`：无遮罩原地展开/收起，底部对称双按钮（`重置` + `收起`）；
  - `scroll`：首行右侧固定 `重置(N)`，下方单行横向滑动选择；
  - 内部通过单次挂载 `<slot />` 保证插槽内控件不会重复渲染。

### 4. `KotoDetailState`（详情/页面状态容器）
- 按 `loading > error > empty > default` 优先级渲染；
- `loadingMode?: 'skeleton' | 'spinner'`（默认 `'skeleton'`）：柔和骨架屏过渡，避免高度跳动；
- 错误态采用独立警示图标与柔和红底，与空态清晰区分；空态支持 `#empty-action` 插槽引导下一步。

### 5. `KotoFormActions`（表单操作底栏）
- `allowCancelWhileLoading?: boolean`（默认 `false`）：提交中自动锁定取消按钮防止竞态误关；
- `dirty?: boolean`、`hint?: string`、`hintTone`、`shortcutHint`、`sticky?: boolean`、`mobileFullWidth?: boolean`；
- 桌面端单行展示且左侧提示自动省略截断不顶换行；移动端有提示时固定两层排版，点击提交按钮位置零跳动。

### 6. `KotoInput` 与 `KotoTextarea`（完整受控输入组件）
- **`KotoInput`**：支持 `v-model`（含 `.trim` / `.number` 修饰符与数字类型值）、`type`、`size`（`xs | sm | md`）、`disabled`、`readonly`、`clearable`、`showPassword`（密码切换与清空按钮均显式声明 `type="button"`，绝不误触表单提交）、`maxlength` + `showCount`、`invalid`、`#prefix` / `#suffix` 插槽，暴露 `focus()` / `select()` / `inputEl`，`$attrs` 与原生事件透传至 `<input>`；
- **`KotoTextarea`**：支持 `rows`、`autosize: boolean | { minRows?: number; maxRows?: number }`（基于 `scrollHeight` 与 `ResizeObserver` 自动增高，清空或重置值时立即回缩至 `minRows`）、`resize`、`disabled`、`readonly`、`maxlength` + `showCount`、`invalid`，正确透传 `keydown` / `paste` / `compositionstart` / `compositionend` 等原生事件，暴露 `focus()` / `select()` / `resize()` / `textareaEl`。

### 7. `useKotoForm`（轻量声明式表单校验）
- 归属 `koto-ui/ui`（保持 `koto-ui/core` 零 Vue 依赖），返回 `{ errors, validating, validate, validateField, clearValidate }`；
- 支持 `required`、`min` / `max`（字符串与数组按长度比较，数字按数值比较）、`pattern` 以及自定义同步/异步 `validator(value, model)`，直接配合 `<KotoFormField :error="errors.field">` 与 `<KotoInput :invalid="Boolean(errors.field)">` 使用。
