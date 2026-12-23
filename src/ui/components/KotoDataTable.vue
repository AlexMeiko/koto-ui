<script setup lang="ts" generic="T extends Record<string, any>">
import { Inbox, Loader2 } from 'lucide-vue-next'
import KotoPagination from './KotoPagination.vue'

export interface KotoTableColumn<Row = Record<string, any>> {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  format?: (row: Row) => string
}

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
  },
)

const emit = defineEmits<{
  'update:page': [page: number]
  'row-click': [row: T]
}>()

const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [data-koto-no-row-click]'

const alignClass = (align?: string) =>
  align === 'right' ? 'koto-align-right' : align === 'center' ? 'koto-align-center' : ''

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
              :class="alignClass(col.align)"
            >
              {{ col.label }}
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
          <tr v-else-if="rows.length === 0">
            <td :colspan="columns.length" class="koto-align-center" style="padding: 2.25rem 1rem; color: var(--koto-muted);">
              <Inbox class="koto-icon-lg" style="opacity: 0.45; margin-bottom: 4px;" />
              <div>{{ emptyText }}</div>
            </td>
          </tr>
          <tr
            v-for="(row, idx) in rows"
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
