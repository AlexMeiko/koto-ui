<script setup lang="ts">
import { ref } from 'vue'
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
} from '../../../../src/ui'

const ui = useKotoUi()

const tableLoading = ref(false)
const page = ref(1)
const modalOpen = ref(false)
const modalPlacement = ref<KotoModalMobilePlacement>('sheet')
const lightboxOpen = ref(false)
const tags = ref<Array<number | string>>([1, 2])

const rows = [
  { id: 1, name: 'koto-ui/core', layer: 'Pure TS', summary: 'HTTP/SSE 客户端、分页归一化、防竞态守卫' },
  { id: 2, name: 'koto-ui/chat', layer: 'TS + Vue', summary: 'WS+SSE 自愈传输、Agent 块级归约与流式气泡' },
  { id: 3, name: 'koto-ui/markdown', layer: 'TS + Vue', summary: 'Shiki 39 语按需双主题 + KaTeX + Mermaid + 灯箱' },
]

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
      <span>2. KotoDataTable：无闪烁刷新条 + 行内按钮自动防误触</span>
      <KotoButton size="xs" @click="simulateTableRefresh">模拟翻页刷新 (1s)</KotoButton>
    </div>
    <KotoDataTable
      :columns="[
        { key: 'name', label: '子入口', width: '160px' },
        { key: 'layer', label: '分层', width: '95px' },
        { key: 'summary', label: '核心能力' },
        { key: 'actions', label: '操作', width: '90px', align: 'right' },
      ]"
      :rows="rows"
      :loading="tableLoading"
      :row-clickable="true"
      @row-click="(r) => ui.toast.info(`点击整行进入：${r.name}`)"
    >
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
