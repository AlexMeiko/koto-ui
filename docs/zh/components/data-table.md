# KotoDataTable 表格

通用泛型数据表格，内置单列/多列优先级排序、远程/本地排序、无闪烁顶部刷新进度条与行内交互防误触。

## 实时演示

<ClientOnly>
  <DataTableDemo />
</ClientOnly>

## 基本用法

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { toOrderingParam } from 'koto-ui/core'
import { KotoDataTable, type KotoTableSort } from 'koto-ui/ui'

const sort = ref<KotoTableSort[]>([{ key: 'priority', order: 'desc' }])
</script>

<template>
  <KotoDataTable
    v-model:sort="sort"
    multiple-sort
    sort-mode="remote"
    :columns="[
      { key: 'name', label: '名称', sortable: true },
      { key: 'priority', label: '优先级', sortable: true, defaultSortOrder: 'desc' },
    ]"
    :rows="rows"
    @sort-change="() => fetchList({ ordering: toOrderingParam(sort) })"
  />
</template>
```

## 核心能力

- **通用列排序（`sortable` / `sortKey` / `defaultSortOrder` / `sortDirections` / `sortFn`）**：
  - `v-model:sort` 在单列模式下输出 `KotoTableSort | null`，开启 `multipleSort` 后输出 `KotoTableSort[]` 并自动渲染 `1 / 2 / 3` 优先级角标。
  - `sortMode?: 'remote' | 'local'`（默认 `'remote'`）：`'local'` 执行非破坏性稳定排序，内置比较器对 `null / undefined / '' / NaN` 在升降序下**始终沉底（NULLS LAST）**。
  - 配套 `koto-ui/core` 导出的 `toOrderingParam()` / `parseOrderingParam()` 直接对接 `?ordering=-priority,due_date`。
- **无障碍表头**：可排序 `<th>` 渲染键盘可聚焦 `<button>` 并同步 `aria-sort="ascending" | "descending" | "none"`。
- **无闪烁刷新与行内防误触**：`loading=true` 且已有数据时保留旧行并滑过细进度条；点击单元格内的 `<button>`、`<a>`、`<input>`、`<select>` 或带 `data-koto-no-row-click` 的元素不误触 `@row-click`。
