<script setup lang="ts">
import { computed, ref } from 'vue'
import { KotoButton, KotoImageLightbox, KotoPopover, KotoSelect } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()

const onlyActive = ref(true)
const includeArchived = ref(false)
const scope = ref('all')
const lightboxOpen = ref(false)

const scopeOptions = computed(() =>
  isZh.value
    ? [
        { label: '全部范围', value: 'all' },
        { label: '仅当前空间', value: 'workspace' },
        { label: '仅我负责', value: 'mine' },
      ]
    : [
        { label: 'All scopes', value: 'all' },
        { label: 'Current workspace', value: 'workspace' },
        { label: 'Assigned to me', value: 'mine' },
      ],
)
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? 'KotoPopover（自动翻转 + 内部嵌套 KotoSelect）与 KotoImageLightbox 大图灯箱' : 'KotoPopover (Auto-Flip + Nested KotoSelect) & KotoImageLightbox' }}</span>
    </div>
    <div class="koto-demo-row" style="gap: 0.75rem;">
      <KotoPopover placement="bottom-start" width="248px">
        <template #reference="{ open }">
          <KotoButton size="sm" :variant="open ? 'primary' : 'secondary'">
            {{ isZh ? '高级筛选浮层' : 'Filter Popover' }}
          </KotoButton>
        </template>
        <div style="display: flex; flex-direction: column; gap: 0.55rem;">
          <label class="koto-check-item">
            <input v-model="onlyActive" type="checkbox" />
            <span>{{ isZh ? '仅显示启用项' : 'Active items only' }}</span>
          </label>
          <label class="koto-check-item">
            <input v-model="includeArchived" type="checkbox" />
            <span>{{ isZh ? '包含归档记录' : 'Include archived' }}</span>
          </label>
          <KotoSelect v-model="scope" size="xs" :options="scopeOptions" />
        </div>
      </KotoPopover>

      <KotoButton size="sm" @click="lightboxOpen = true">
        {{ isZh ? '打开图片灯箱' : 'Open Image Lightbox' }}
      </KotoButton>
    </div>

    <KotoImageLightbox
      :src="lightboxOpen ? 'https://raw.githubusercontent.com/vuejs/art/master/logo.svg' : null"
      title="Vue Logo.svg"
      download-name="vue-logo.svg"
      :download-label="isZh ? '下载' : 'Download'"
      @close="lightboxOpen = false"
    />
  </div>
</template>
