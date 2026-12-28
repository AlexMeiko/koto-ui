<script setup lang="ts">
import { ref } from 'vue'
import {
  KotoAlertBanner,
  KotoBadge,
  KotoButton,
  KotoLoadingOverlay,
  KotoProgressBar,
  useKotoUi,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const progressIndeterminate = ref(true)
const progressVal = ref(64)
const overlayLoading = ref(false)

function triggerOverlay() {
  overlayLoading.value = true
  setTimeout(() => {
    overlayLoading.value = false
    ui.toast.success(isZh.value ? '局部刷新完成，滚动位置与 DOM 状态零丢失' : 'Refreshed — DOM state & scroll preserved')
  }, 900)
}

async function openConfirm() {
  const ok = await ui.confirm({
    title: isZh.value ? '删除确认' : 'Confirm Deletion',
    message: isZh.value ? '零 Pinia 依赖的 Promise 确认框，确定继续吗？' : 'Zero-Pinia Promise confirm dialog. Continue?',
    confirmText: isZh.value ? '确认' : 'Confirm',
    cancelText: isZh.value ? '取消' : 'Cancel',
    danger: true,
  })
  ui.toast[ok ? 'success' : 'info'](ok ? (isZh.value ? '已确认' : 'Confirmed') : (isZh.value ? '已取消' : 'Cancelled'))
}

async function openPrompt() {
  const val = await ui.prompt({
    title: isZh.value ? '重命名工作区' : 'Rename Workspace',
    message: isZh.value ? '复用 KotoFormField + KotoInput，支持同步/异步校验与 IME 保护。' : 'Reuses KotoFormField + KotoInput with sync/async validator & IME safety.',
    label: isZh.value ? '新名称' : 'New name',
    defaultValue: 'koto-workspace',
    placeholder: isZh.value ? '请输入 2-24 位名称' : '2-24 characters',
    confirmText: isZh.value ? '确认' : 'Confirm',
    cancelText: isZh.value ? '取消' : 'Cancel',
    validator: (v) =>
      v.trim().length < 2
        ? (isZh.value ? '名称至少 2 个字符' : 'At least 2 characters required')
        : undefined,
  })
  ui.toast[val ? 'success' : 'info'](
    val ? (isZh.value ? `已重命名为：${val}` : `Renamed to: ${val}`) : (isZh.value ? '已取消输入' : 'Cancelled'),
  )
}

async function openChoose() {
  const action = await ui.choose<'save' | 'discard'>({
    title: isZh.value ? '存在未保存变更' : 'Unsaved Changes',
    message: isZh.value ? '明确区分每个动作与 × / Esc 取消（返回 null）。' : 'Distinguishes explicit actions from × / Esc dismissal (returns null).',
    actions: [
      { label: isZh.value ? '放弃更改' : 'Discard', value: 'discard', variant: 'danger' },
      { label: isZh.value ? '保存并退出' : 'Save & Exit', value: 'save', variant: 'primary' },
    ],
  })
  ui.toast.info(action ? (isZh.value ? `选择动作：${action}` : `Selected: ${action}`) : (isZh.value ? '已关闭（null）' : 'Dismissed (null)'))
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. useKotoUi：Toast 轻提示 & Promise 对话框（Confirm / Prompt / Choose）' : '1. useKotoUi: Toasts & Promise Dialogs (Confirm / Prompt / Choose)' }}</span>
    </div>
    <div class="koto-demo-row">
      <KotoButton size="sm" variant="primary" @click="ui.toast.success(isZh ? '操作已保存！' : 'Saved!')">Toast</KotoButton>
      <KotoButton size="sm" @click="openConfirm">Confirm</KotoButton>
      <KotoButton size="sm" @click="openPrompt">Prompt</KotoButton>
      <KotoButton size="sm" @click="openChoose">Choose</KotoButton>
    </div>

    <KotoAlertBanner tone="info" :title="isZh ? '零 Pinia 强绑定' : 'Zero Pinia Dependency'">
      <template v-if="isZh">直接调用 <code>useKotoUi()</code> 即可在任意组件或纯 TS 逻辑中触发通知与串行对话框队列。</template>
      <template v-else>Call <code>useKotoUi()</code> anywhere for toasts and a FIFO dialog queue.</template>
      <template #action><KotoBadge tone="ink">FIFO Queue</KotoBadge></template>
    </KotoAlertBanner>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoProgressBar（确定 / 不确定态）与 KotoLoadingOverlay' : '2. KotoProgressBar (Determinate / Indeterminate) & KotoLoadingOverlay' }}</span>
      <KotoButton size="xs" @click="progressIndeterminate = !progressIndeterminate">
        {{ progressIndeterminate ? (isZh ? '切到 64%' : 'Set 64%') : (isZh ? '切到不确定态' : 'Indeterminate') }}
      </KotoButton>
    </div>
    <KotoProgressBar :value="progressVal" :indeterminate="progressIndeterminate" size="sm" />

    <KotoLoadingOverlay :loading="overlayLoading" :text="isZh ? '局部刷新中…' : 'Refreshing section…'">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.85rem 1rem; border-radius: 8px; border: 1px solid var(--koto-border); background: var(--koto-soft);">
        <div style="font-size: 13px;">
          <strong style="color: var(--koto-ink);">{{ isZh ? '柔雾局部遮罩（保留 DOM 与滚位）' : 'Frosted Scoped Mask (Preserves DOM & Scroll)' }}</strong>
          <div style="font-size: 12px; color: var(--koto-muted); margin-top: 2px;">
            {{ isZh ? '开启时自动给子内容设置 inert 并拦截内部 Teleport 弹层。' : 'Sets inert on body and blocks nested Teleported overlays while loading.' }}
          </div>
        </div>
        <KotoButton size="xs" variant="primary" @click="triggerOverlay">
          {{ isZh ? '触发加载 (0.9s)' : 'Trigger (0.9s)' }}
        </KotoButton>
      </div>
    </KotoLoadingOverlay>
  </div>
</template>
