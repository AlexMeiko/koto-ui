<script setup lang="ts">
import { computed, ref } from 'vue'
import { toOrderingParam } from '../../../../src/core'
import {
  KotoAlertBanner,
  KotoBadge,
  KotoButton,
  KotoConfirmDialog,
  KotoDataTable,
  KotoImageLightbox,
  KotoModal,
  KotoPagination,
  KotoTagMultiSelect,
  KotoToastContainer,
  useKotoUi,
  type KotoModalMobilePlacement,
  type KotoTableSort,
} from '../../../../src/ui'

const ui = useKotoUi()

const tableLoading = ref(false)
const multipleSort = ref(true)
const tableSort = ref<KotoTableSort | KotoTableSort[] | null>([
  { key: 'priority', order: 'desc' },
  { key: 'due_date', order: 'asc' },
])
const orderingQuery = computed(() => toOrderingParam(tableSort.value) || '（默认排序）')
const page = ref(1)
const modalOpen = ref(false)
const modalPlacement = ref<KotoModalMobilePlacement>('sheet')
const lightboxOpen = ref(false)
const tags = ref<Array<number | string>>([1, 2])

const rows = [
  { id: 1, name: 'koto-ui/core', layer: 'Pure TS', priority: 3, due_date: '2026-12-20', summary: 'HTTP/SSE、分页归一化、排序参数序列化' },
  { id: 2, name: 'koto-ui/chat', layer: 'TS + Vue', priority: 3, due_date: '2026-12-16', summary: 'WS+SSE 自愈传输、Agent 流式归约与跟底' },
  { id: 3, name: 'koto-ui/markdown', layer: 'TS + Vue', priority: 2, due_date: null as string | null, summary: '非阻塞流式长拖尾 + Shiki + KaTeX + 灯箱' },
  { id: 4, name: 'koto-ui/ui', layer: 'Vue 3', priority: 1, due_date: '2026-12-28', summary: '26 个无 Tailwind 作用域组件 + 单/多列排序' },
]

function toggleSortMode() {
  multipleSort.value = !multipleSort.value
  tableSort.value = multipleSort.value ? [] : null
}

function simulateTableRefresh() {
  tableLoading.value = true
  setTimeout(() => {
    tableLoading.value = false
    ui.toast.success('刷新完成（保留旧行 + 顶部细进度条，无高度跳动）')
  }, 1000)
}

function openModal(mode: KotoModalMobilePlacement) {
  modalPlacement.value = mode
  modalOpen.value = true
}

async function openConfirm() {
  const ok = await ui.confirm({
    title: '删除确认',
    message: '这是零 Pinia 依赖的 Promise 式确认对话框，确定继续吗？',
    danger: true,
  })
  ui.toast[ok ? 'success' : 'info'](ok ? '用户点击了确认' : '用户已取消')
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>1. 按钮、徽标、通知、Promise 确认框与防误关弹窗</span>
    </div>
    <div class="koto-demo-row">
      <KotoButton size="sm" variant="primary" @click="ui.toast.success('操作已保存！')">Toast 通知</KotoButton>
      <KotoButton size="sm" @click="openConfirm">Promise 确认框</KotoButton>
      <KotoButton size="sm" @click="openModal('sheet')">防误关弹窗 (sheet)</KotoButton>
      <KotoButton size="sm" @click="openModal('center')">居中弹窗 (center)</KotoButton>
      <KotoButton size="sm" variant="ghost" @click="lightboxOpen = true">大图预览灯箱</KotoButton>
    </div>

    <KotoAlertBanner tone="info" title="零 Pinia 强绑定">
      任何 Vue 3 项目直接调用 <code>useKotoUi()</code> 即可弹出 Toast 与 Promise Confirm。
      <template #action>
        <KotoBadge tone="ink">Apache-2.0</KotoBadge>
      </template>
    </KotoAlertBanner>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>2. KotoDataTable：单/多列优先级排序（空值沉底）+ 无闪烁刷新条 + 行内防误触</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="multipleSort ? 'primary' : 'secondary'" @click="toggleSortMode">
          {{ multipleSort ? '多列排序 (1/2/3)' : '单列排序' }}
        </KotoButton>
        <KotoButton size="xs" @click="simulateTableRefresh">模拟翻页刷新 (1s)</KotoButton>
      </div>
    </div>
    <KotoDataTable
      v-model:sort="tableSort"
      :multiple-sort="multipleSort"
      sort-mode="local"
      :columns="[
        { key: 'name', label: '子入口', width: '150px', sortable: true },
        { key: 'layer', label: '分层', width: '95px', sortable: true },
        { key: 'priority', label: '权重', width: '78px', align: 'center', sortable: true, defaultSortOrder: 'desc' },
        { key: 'due_date', label: '排期', width: '110px', sortable: true },
        { key: 'summary', label: '核心能力' },
        { key: 'actions', label: '操作', width: '80px', align: 'right' },
      ]"
      :rows="rows"
      :loading="tableLoading"
      :row-clickable="true"
      @row-click="(r) => ui.toast.info(`点击整行进入：${r.name}`)"
    >
      <template #toolbar>
        <span style="font-size: 12px; color: var(--koto-muted);">点击表头三态循环（升序 / 降序 / 恢复默认），空排期始终沉底 · </span>
        <code style="font-size: 12px; font-family: var(--koto-mono); color: var(--koto-accent-text);">?ordering={{ orderingQuery }}</code>
      </template>
      <template #cell-layer="{ value }">
        <KotoBadge tone="primary">{{ value }}</KotoBadge>
      </template>
      <template #cell-actions="{ row }">
        <KotoButton size="xs" @click="ui.toast.success(`点了【编辑 ${row.name}】，未误触整行跳转`)">编辑</KotoButton>
      </template>
    </KotoDataTable>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>3. KotoPagination：紧凑页码 + 跳页输入</span>
    </div>
    <KotoPagination v-model:page="page" :page-size="20" :total="472" unit-label="条记录" />

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>4. KotoTagMultiSelect：搜索回车秒选 + 已选区快删</span>
    </div>
    <KotoTagMultiSelect
      v-model="tags"
      :options="[
        { id: 1, label: 'Vue 3' },
        { id: 2, label: 'Go 开源 OA' },
        { id: 3, label: 'guchat 零侵入换肤' },
        { id: 4, label: 'Shiki + KaTeX' },
        { id: 5, label: 'Agent SSE 流式协议' },
      ]"
    />
  </div>

  <KotoModal
    :open="modalOpen"
    title="编辑项目配置"
    subtitle="已设 closeOnBackdrop=false：点外部遮罩会轻抖提示而不会丢失输入"
    :close-on-backdrop="false"
    :mobile-placement="modalPlacement"
    @close="modalOpen = false"
    @backdrop-blocked="ui.toast.warning('表单未保存，请点关闭或保存按钮')"
  >
    <p style="margin: 0; font-size: 13px; color: var(--koto-muted);">
      当前移动端展示位置：<strong>{{ modalPlacement }}</strong>。点击遮罩体验防误关轻抖效果。
    </p>
    <template #footer>
      <KotoButton size="sm" @click="modalOpen = false">取消</KotoButton>
      <KotoButton size="sm" variant="primary" @click="modalOpen = false; ui.toast.success('保存成功')">保存</KotoButton>
    </template>
  </KotoModal>

  <KotoImageLightbox
    :src="lightboxOpen ? 'https://raw.githubusercontent.com/vuejs/art/master/logo.svg' : null"
    title="Vue Logo.svg"
    download-name="vue-logo.svg"
    @close="lightboxOpen = false"
  />
  <KotoConfirmDialog />
  <KotoToastContainer />
</template>
