<script setup lang="ts">
import { computed, ref } from 'vue'
import { toOrderingParam } from '../../../../src/core'
import { KotoBadge, KotoButton, KotoDataTable, useKotoUi, type KotoTableSort } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const loading = ref(false)
const multipleSort = ref(true)
const sort = ref<KotoTableSort | KotoTableSort[] | null>([
  { key: 'priority', order: 'desc' },
  { key: 'due_date', order: 'asc' },
])
const orderingQuery = computed(() => toOrderingParam(sort.value) || (isZh.value ? '（默认排序）' : '(default)'))

const rows = computed(() => [
  {
    id: 1,
    name: 'koto-ui/core',
    layer: 'Pure TS',
    priority: 3,
    due_date: '2026-12-20',
    summary: isZh.value ? 'HTTP/SSE、分页归一化、排序序列化、请求守卫' : 'HTTP/SSE, pagination normalizer, ordering helpers, guard',
  },
  {
    id: 2,
    name: 'koto-ui/chat',
    layer: 'TS + Vue',
    priority: 3,
    due_date: '2026-12-16',
    summary: isZh.value ? 'WS+SSE 自愈传输、Agent 流式归约与智能跟底' : 'WS+SSE self-healing transport, stream reducer & stick-to-bottom',
  },
  {
    id: 3,
    name: 'koto-ui/markdown',
    layer: 'TS + Vue',
    priority: 2,
    due_date: null as string | null,
    summary: isZh.value ? '非阻塞流式长拖尾 + Shiki + KaTeX + 灯箱' : 'Non-blocking streaming reveal + Shiki + KaTeX + Lightbox',
  },
  {
    id: 4,
    name: 'koto-ui/ui',
    layer: 'Vue 3',
    priority: 1,
    due_date: '2026-12-28',
    summary: isZh.value ? '31 个作用域组件 + 公共浮层与表单引擎' : '31 scoped components + floating & form engines',
  },
])

const columns = computed(() => [
  { key: 'name', label: isZh.value ? '子入口' : 'Subpath', width: '150px', sortable: true },
  { key: 'layer', label: isZh.value ? '分层' : 'Layer', width: '95px', sortable: true },
  {
    key: 'priority',
    label: isZh.value ? '权重' : 'Priority',
    width: '86px',
    align: 'center' as const,
    sortable: true,
    defaultSortOrder: 'desc' as const,
  },
  { key: 'due_date', label: isZh.value ? '排期' : 'Schedule', width: '110px', sortable: true },
  { key: 'summary', label: isZh.value ? '核心能力' : 'Highlights' },
  { key: 'actions', label: isZh.value ? '操作' : 'Action', width: '80px', align: 'right' as const },
])

function toggleSortMode() {
  multipleSort.value = !multipleSort.value
  sort.value = multipleSort.value ? [] : null
}

function simulateRefresh() {
  loading.value = true
  setTimeout(() => {
    loading.value = false
    ui.toast.success(isZh.value ? '无闪烁刷新完成' : 'Non-flicker refresh finished')
  }, 900)
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '单/多列优先级排序（空值沉底）+ 无闪烁刷新 + 行内防误触' : 'Single/Multi-Column Priority Sort (NULLS LAST) + Non-Flicker Refresh' }}</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="multipleSort ? 'primary' : 'secondary'" @click="toggleSortMode">
          {{ multipleSort ? (isZh ? '多列排序 (1/2/3)' : 'Multi-Sort (1/2/3)') : (isZh ? '单列排序' : 'Single Sort') }}
        </KotoButton>
        <KotoButton size="xs" @click="simulateRefresh">{{ isZh ? '模拟刷新 (0.9s)' : 'Simulate Refresh' }}</KotoButton>
      </div>
    </div>

    <KotoDataTable
      v-model:sort="sort"
      :multiple-sort="multipleSort"
      sort-mode="local"
      :columns="columns"
      :rows="rows"
      :loading="loading"
      :row-clickable="true"
      @row-click="(r) => ui.toast.info(isZh ? `点击整行：${r.name}` : `Row clicked: ${r.name}`)"
    >
      <template #toolbar>
        <span style="font-size: 12px; color: var(--koto-muted);">
          {{ isZh ? '点击表头三态循环，空排期始终沉底 · ' : 'Click headers for 3-state sort (empty values stay last) · ' }}
        </span>
        <code style="font-size: 12px; font-family: var(--koto-mono); color: var(--koto-accent-text);">?ordering={{ orderingQuery }}</code>
      </template>
      <template #cell-layer="{ value }">
        <KotoBadge tone="primary">{{ value }}</KotoBadge>
      </template>
      <template #cell-actions="{ row }">
        <KotoButton size="xs" @click="ui.toast.success(isZh ? `编辑 ${row.name}（未触发整行点击）` : `Edit ${row.name} (no row-click)`)">
          {{ isZh ? '编辑' : 'Edit' }}
        </KotoButton>
      </template>
    </KotoDataTable>
  </div>
</template>
