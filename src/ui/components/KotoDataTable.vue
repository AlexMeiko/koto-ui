<script lang="ts">
import type { KotoSortOrder, KotoTableSort } from '../../core/ordering'

export type { KotoSortOrder, KotoTableSort }
export type KotoTableSortMode = 'remote' | 'local'

export interface KotoTableColumn<Row = Record<string, any>> {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  format?: (row: Row) => string
  /** 是否开启表头点击排序（默认 false） */
  sortable?: boolean
  /** 传给排序状态/后端的字段名，缺省回退为 key */
  sortKey?: string
  /** 首次点击该列时的默认方向（默认 'asc'） */
  defaultSortOrder?: KotoSortOrder
  /** 自定义点击切换顺序（默认按 defaultSortOrder 推导为 [default, opposite, null] 三态循环） */
  sortDirections?: Array<KotoSortOrder | null>
  /** 仅 sortMode='local' 时生效的自定义比较函数（asc 语义） */
  sortFn?: (a: Row, b: Row) => number
}

export interface KotoTableSortChangePayload<Row = Record<string, any>> {
  column: KotoTableColumn<Row>
  key: string
  order: KotoSortOrder | null
  sort: KotoTableSort | KotoTableSort[] | null
}
</script>

<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref, watch } from 'vue'
import { Inbox, Loader2 } from 'lucide-vue-next'
import {
  buildSortStateMap,
  compareSortValues,
  getNextSortOrder,
  normalizeSortList,
  toggleSortState,
  type KotoSortStateEntry,
} from '../../core/ordering'
import KotoPagination from './KotoPagination.vue'

const props = withDefaults(
  defineProps<{
    columns: KotoTableColumn<T>[]
    rows: T[]
    loading?: boolean
    total?: number
    page?: number
    pageSize?: number
    unitLabel?: string
    emptyText?: string
    rowClickable?: boolean
    rowKey?: string
    compact?: boolean
    borderless?: boolean
    /** 受控排序状态（支持 v-model:sort）；未传时本地排序自动维护内部态 */
    sort?: KotoTableSort | KotoTableSort[] | null
    /** 是否启用多列组合优先级排序（默认 false） */
    multipleSort?: boolean
    /** 排序模式：'remote'（默认，交由服务端分页）| 'local'（组件内部非破坏性稳定排序） */
    sortMode?: KotoTableSortMode
  }>(),
  {
    loading: false,
    total: 0,
    page: 1,
    pageSize: 20,
    unitLabel: '条',
    emptyText: '暂无数据',
    rowClickable: false,
    rowKey: 'id',
    compact: false,
    borderless: false,
    sort: undefined,
    multipleSort: false,
    sortMode: 'remote',
  },
)

const emit = defineEmits<{
  'update:page': [page: number]
  'row-click': [row: T]
  'update:sort': [value: KotoTableSort | KotoTableSort[] | null]
  'sort-change': [payload: KotoTableSortChangePayload<T>]
}>()

const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [data-koto-no-row-click]'

const internalSortList = ref<KotoTableSort[]>(normalizeSortList(props.sort))

watch(
  () => props.sort,
  (val) => {
    if (val !== undefined) {
      internalSortList.value = normalizeSortList(val)
    }
  },
  { deep: true },
)

const activeSorts = computed<KotoTableSort[]>(() => {
  const list = props.sort !== undefined ? normalizeSortList(props.sort) : internalSortList.value
  return props.multipleSort ? list : list.slice(0, 1)
})

const sortStateMap = computed<Map<string, KotoSortStateEntry>>(() => buildSortStateMap(activeSorts.value))

function resolveColumnSortKey(col: KotoTableColumn<T>): string {
  return (col.sortKey && col.sortKey.trim()) || col.key
}

function getColumnSortEntry(col: KotoTableColumn<T>): KotoSortStateEntry | undefined {
  return sortStateMap.value.get(resolveColumnSortKey(col))
}

function getAriaSort(col: KotoTableColumn<T>): 'ascending' | 'descending' | 'none' | undefined {
  if (!col.sortable) return undefined
  const found = getColumnSortEntry(col)
  if (!found) return 'none'
  return found.order === 'asc' ? 'ascending' : 'descending'
}

function handleSortClick(col: KotoTableColumn<T>) {
  if (!col.sortable) return
  const key = resolveColumnSortKey(col)
  const current = getColumnSortEntry(col)
  const nextOrder = getNextSortOrder(current?.order ?? null, {
    defaultSortOrder: col.defaultSortOrder,
    sortDirections: col.sortDirections,
  })
  const nextList = toggleSortState(activeSorts.value, key, nextOrder, props.multipleSort)

  internalSortList.value = nextList
  const emittedValue: KotoTableSort | KotoTableSort[] | null = props.multipleSort
    ? nextList
    : (nextList[0] ?? null)

  emit('update:sort', emittedValue)
  emit('sort-change', {
    column: col,
    key,
    order: nextOrder,
    sort: emittedValue,
  })
}

const displayRows = computed<T[]>(() => {
  if (props.sortMode !== 'local' || activeSorts.value.length === 0 || props.rows.length <= 1) {
    return props.rows
  }
  const sorts = activeSorts.value
  const colBySortKey = new Map<string, KotoTableColumn<T>>()
  for (const col of props.columns) {
    colBySortKey.set(resolveColumnSortKey(col), col)
    if (!colBySortKey.has(col.key)) colBySortKey.set(col.key, col)
  }

  // 按整列一次性确定比较字段（优先 sortKey，仅当所有行均不含该键时回退 col.key），避免随比较行对漂移
  const sortPlan = sorts.map((s) => {
    const col = colBySortKey.get(s.key)
    const sortKey = col ? resolveColumnSortKey(col) : s.key
    let field = sortKey
    if (col && sortKey !== col.key) {
      const hasSortKey = props.rows.some((row) => sortKey in row)
      if (!hasSortKey) field = col.key
    }
    return { sort: s, col, field }
  })

  return [...props.rows].sort((a, b) => {
    for (const { sort, col, field } of sortPlan) {
      let cmp = 0
      if (col?.sortFn) {
        const raw = col.sortFn(a, b)
        const safeRaw = Number.isFinite(raw) ? raw : 0
        cmp = sort.order === 'desc' ? -safeRaw : safeRaw
      } else {
        cmp = compareSortValues(a[field], b[field], sort.order)
      }
      if (cmp !== 0) return cmp
    }
    return 0
  })
})

const alignClass = (align?: string) =>
  align === 'right' ? 'koto-align-right' : align === 'center' ? 'koto-align-center' : ''

const sortBtnAlignClass = (align?: string) =>
  align === 'right' ? 'is-right' : align === 'center' ? 'is-center' : ''

function handleRowClick(event: MouseEvent, row: T) {
  if (!props.rowClickable) return
  if (event.target instanceof HTMLElement && event.target.closest(INTERACTIVE_SELECTOR)) return
  emit('row-click', row)
}
</script>

<template>
  <div :class="['koto-table-card', { 'is-borderless': borderless }]">
    <div v-if="$slots.toolbar" class="koto-table-toolbar">
      <slot name="toolbar" />
    </div>
    <div class="koto-table-scroll">
      <div v-if="loading && rows.length > 0" class="koto-table-progress" role="progressbar" aria-label="刷新中">
        <div class="koto-table-progress-bar" />
      </div>
      <table :class="['koto-table', { 'koto-table--compact': compact }]">
        <thead>
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              :style="col.width ? { width: col.width } : undefined"
              :class="[
                alignClass(col.align),
                {
                  'koto-table-th--sortable': col.sortable,
                  'is-sorted': Boolean(col.sortable && getColumnSortEntry(col)),
                },
              ]"
              :aria-sort="getAriaSort(col)"
            >
              <button
                v-if="col.sortable"
                type="button"
                class="koto-table-sort-btn"
                :class="[sortBtnAlignClass(col.align), { 'is-active': Boolean(getColumnSortEntry(col)) }]"
                @click="handleSortClick(col)"
              >
                <span class="koto-table-sort-label">{{ col.label }}</span>
                <span class="koto-table-sort-icons" aria-hidden="true">
                  <svg class="koto-table-sort-arrow" :class="{ 'is-active': getColumnSortEntry(col)?.order === 'asc' }" viewBox="0 0 8 5" width="8" height="5">
                    <path d="M4 0L8 5H0L4 0Z" fill="currentColor" />
                  </svg>
                  <svg class="koto-table-sort-arrow" :class="{ 'is-active': getColumnSortEntry(col)?.order === 'desc' }" viewBox="0 0 8 5" width="8" height="5">
                    <path d="M4 5L0 0H8L4 5Z" fill="currentColor" />
                  </svg>
                </span>
                <span
                  v-if="multipleSort && activeSorts.length >= 2 && getColumnSortEntry(col)"
                  class="koto-table-sort-rank"
                >
                  {{ getColumnSortEntry(col)?.rank }}
                </span>
              </button>
              <template v-else>{{ col.label }}</template>
            </th>
          </tr>
        </thead>
        <tbody :class="{ 'is-refreshing': loading && rows.length > 0 }">
          <tr v-if="loading && rows.length === 0">
            <td :colspan="columns.length" class="koto-align-center" style="padding: 2.25rem 1rem; color: var(--koto-muted);">
              <Loader2 class="koto-icon-md koto-spin" style="vertical-align: middle; margin-right: 6px;" />
              加载中…
            </td>
          </tr>
          <tr v-else-if="displayRows.length === 0">
            <td :colspan="columns.length" class="koto-align-center" style="padding: 2.25rem 1rem; color: var(--koto-muted);">
              <Inbox class="koto-icon-lg" style="opacity: 0.45; margin-bottom: 4px;" />
              <div>{{ emptyText }}</div>
            </td>
          </tr>
          <tr
            v-for="(row, idx) in displayRows"
            :key="(row[rowKey] as string | number) ?? idx"
            :class="{ 'is-clickable': rowClickable }"
            @click="handleRowClick($event, row)"
          >
            <td v-for="col in columns" :key="col.key" :class="alignClass(col.align)">
              <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]">
                {{ col.format ? col.format(row) : (row[col.key] ?? '—') }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <KotoPagination
      :page="page"
      :page-size="pageSize"
      :total="total"
      :unit-label="unitLabel"
      @update:page="emit('update:page', $event)"
    />
  </div>
</template>
