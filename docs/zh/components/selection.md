# 开关、分段与标签多选

适用于配置开关行、视图/渠道分段切换以及搜索即选的内联标签多选场景。

## 实时演示

<ClientOnly>
  <SelectionDemo />
</ClientOnly>

## 组件说明

### `KotoSwitch` & `KotoSwitchField`
- `clickableRow?: boolean`（默认 `true`）：默认允许点击整行卡片切换开关（行内 `<a>`/`<button>` 自动阻止冒泡防误触）；高危/敏感项可设为 `false`，强制仅能点右侧开关本身。
- 支持 `bordered`（默认 `true`）与 `activeHighlight`（默认 `true`）。

### `KotoSegmentedTabs`
- 同时兼容单选 `v-model="string"`（`role="tablist"` / `role="tab"` / `aria-selected`）与多选 `multiple?: boolean` + `minSelected?: number`（自动切换 `role="group"` + `aria-pressed`）。

### `KotoTagMultiSelect`
- 内联可搜索标签多选器：支持 `label` + `searchText` 多词过滤，按 **`Enter`** 直接切换排序第一项，`showSelectedBar`（默认 `true`）集中展示已选快捷移除条。
