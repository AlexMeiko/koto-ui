<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  KotoButton,
  KotoDrawer,
  KotoModal,
  KotoSelect,
  useKotoUi,
  type KotoModalMobilePlacement,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const modalOpen = ref(false)
const modalPlacement = ref<KotoModalMobilePlacement>('sheet')
const drawerOpen = ref(false)
const modalModel = ref('koto-pro')

const options = computed(() =>
  isZh.value
    ? [
        { label: 'Koto-Pro (旗舰)', value: 'koto-pro' },
        { label: 'Koto-Flash (极速)', value: 'koto-flash' },
        { label: '本地私有模型', value: 'local' },
      ]
    : [
        { label: 'Koto-Pro (Flagship)', value: 'koto-pro' },
        { label: 'Koto-Flash (Fast)', value: 'koto-flash' },
        { label: 'Local Private Model', value: 'local' },
      ],
)

function openModal(mode: KotoModalMobilePlacement) {
  modalPlacement.value = mode
  modalOpen.value = true
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '防误关遮罩弹窗（含嵌套 KotoSelect 逐层 Esc 退出）与自定义宽抽屉' : 'Backdrop-Guarded Modal (Nested KotoSelect Esc Stack) & Custom-Width Drawer' }}</span>
    </div>
    <div class="koto-demo-row">
      <KotoButton size="sm" variant="primary" @click="openModal('sheet')">{{ isZh ? '打开弹窗 (sheet)' : 'Open Modal (sheet)' }}</KotoButton>
      <KotoButton size="sm" @click="openModal('center')">{{ isZh ? '居中弹窗 (center)' : 'Open Modal (center)' }}</KotoButton>
      <KotoButton size="sm" @click="drawerOpen = true">{{ isZh ? '打开右侧抽屉 (520px)' : 'Open Drawer (520px)' }}</KotoButton>
    </div>

    <KotoModal
      :open="modalOpen"
      :title="isZh ? '编辑项目配置' : 'Edit Project Settings'"
      :subtitle="isZh ? 'closeOnBackdrop=false：点遮罩轻抖提醒不丢输入；下拉打开时按 Esc 仅收起下拉' : 'closeOnBackdrop=false: shakes on backdrop click; Esc closes nested Select first'"
      :close-on-backdrop="false"
      :mobile-placement="modalPlacement"
      @close="modalOpen = false"
      @backdrop-blocked="ui.toast.warning(isZh ? '表单未保存，请点取消或保存' : 'Unsaved changes — use Cancel or Save')"
    >
      <div style="display: flex; flex-direction: column; gap: 0.75rem;">
        <KotoSelect
          v-model="modalModel"
          searchable
          :options="options"
          :search-placeholder="isZh ? '搜索模型…' : 'Search models…'"
          :no-match-text="isZh ? '无匹配模型' : 'No matching models'"
          size="sm"
        />
      </div>
      <template #footer>
        <KotoButton size="sm" @click="modalOpen = false">{{ isZh ? '取消' : 'Cancel' }}</KotoButton>
        <KotoButton size="sm" variant="primary" @click="modalOpen = false; ui.toast.success(isZh ? '保存成功' : 'Saved')">
          {{ isZh ? '保存' : 'Save' }}
        </KotoButton>
      </template>
    </KotoModal>

    <KotoDrawer
      :open="drawerOpen"
      width="520px"
      :title="isZh ? '详情抽屉（自定义宽度）' : 'Detail Drawer (Custom Width)'"
      @close="drawerOpen = false"
    >
      <div style="display: flex; flex-direction: column; gap: 0.75rem; font-size: 13px; color: var(--koto-muted);">
        <p style="margin: 0;">
          {{
            isZh
              ? '抽屉与弹窗共享 useOverlayStack 动态层级与 body 滚动锁，支持直接从抽屉里继续打开弹窗。'
              : 'Shares useOverlayStack z-index and body scroll lock with modals; you can open a Modal cleanly above this Drawer.'
          }}
        </p>
        <div>
          <KotoButton size="sm" variant="primary" @click="openModal('center')">
            {{ isZh ? '在抽屉上方再开一个弹窗' : 'Open Modal Above Drawer' }}
          </KotoButton>
        </div>
      </div>
    </KotoDrawer>
  </div>
</template>
