# KotoDataTable

Generic data table with single/multi-column priority sorting, remote & local sort modes, non-flicker refresh bar, and interactive cell click protection.

## Live Demo

<ClientOnly>
  <DataTableDemo />
</ClientOnly>

## Usage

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
      { key: 'name', label: 'Name', sortable: true },
      { key: 'priority', label: 'Priority', sortable: true, defaultSortOrder: 'desc' },
    ]"
    :rows="rows"
    @sort-change="() => fetchList({ ordering: toOrderingParam(sort) })"
  />
</template>
```

## Key Features

- **Column sorting (`sortable`, `sortKey`, `defaultSortOrder`, `sortDirections`, `sortFn`)**:
  - `v-model:sort` outputs `KotoTableSort | null` when `multipleSort=false`, and `KotoTableSort[]` (with `1 / 2 / 3` priority badges) when `multipleSort=true`.
  - `sortMode?: 'remote' | 'local'` (default `'remote'`): `'local'` runs a stable non-mutating sort where empty values (`null / undefined / '' / NaN`) stay **NULLS LAST** under both `asc` and `desc`.
  - Pair with `toOrderingParam()` and `parseOrderingParam()` from `koto-ui/core` for `?ordering=-priority,due_date` APIs.
- **Accessible headers**: sortable `<th>` columns render focusable `<button>` triggers with `aria-sort="ascending" | "descending" | "none"`.
- **Non-flicker refresh & cell click guard**: keeps existing rows visible with a slim top progress bar while `loading=true`, and skips `@row-click` when interacting with buttons, links, inputs, selects, or `[data-koto-no-row-click]` inside cells.
