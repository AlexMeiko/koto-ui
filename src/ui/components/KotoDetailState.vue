<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import KotoButton from './KotoButton.vue'
import KotoEmptyState from './KotoEmptyState.vue'

withDefaults(
  defineProps<{
    loading?: boolean
    error?: string
    empty?: boolean
    /** 加载态默认使用柔和骨架屏避免高度跳动；可切换为 'spinner' */
    loadingMode?: 'skeleton' | 'spinner'
    skeletonLines?: number
    loadingText?: string
    errorTitle?: string
    emptyTitle?: string
    emptyDescription?: string
    retryLabel?: string
  }>(),
  {
    loading: false,
    error: '',
    empty: false,
    loadingMode: 'skeleton',
    skeletonLines: 3,
    loadingText: '加载中…',
    errorTitle: '加载失败',
    emptyTitle: '未找到记录',
    emptyDescription: '',
    retryLabel: '重新加载',
  },
)

const emit = defineEmits<{
  retry: []
}>()

function onRetry() {
  emit('retry')
}
</script>

<template>
  <slot v-if="loading" name="loading">
    <div v-if="loadingMode === 'skeleton'" class="koto-detail-state koto-detail-state--skeleton" role="status" :aria-label="loadingText">
      <div class="koto-skel-row">
        <div class="koto-skel" style="height: 20px; width: 42%;" />
        <div class="koto-skel" style="height: 20px; width: 64px; border-radius: 999px;" />
      </div>
      <div class="koto-skel-grid">
        <div class="koto-skel" style="height: 54px;" />
        <div class="koto-skel" style="height: 54px;" />
        <div class="koto-skel" style="height: 54px;" />
      </div>
      <div
        v-for="idx in Math.max(1, skeletonLines)"
        :key="idx"
        class="koto-skel"
        :style="{ height: '14px', width: idx === skeletonLines ? '56%' : '88%' }"
      />
    </div>
    <div v-else class="koto-detail-state koto-detail-state--spinner" role="status">
      <Loader2 class="koto-icon-md koto-spin" />
      <span>{{ loadingText }}</span>
    </div>
  </slot>

  <slot v-else-if="error" name="error" :error="error" :retry="onRetry">
    <div class="koto-detail-state koto-detail-state--error" role="alert">
      <div class="koto-detail-error-icon" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9.7 5.4a2.3 2.3 0 1 1 4.6 0l-.95 8.4a1.35 1.35 0 0 1-2.7 0L9.7 5.4Z"
            fill="currentColor"
          />
          <circle cx="12" cy="19.3" r="2.1" fill="currentColor" />
        </svg>
      </div>
      <div class="koto-detail-error-title">{{ errorTitle }}</div>
      <div class="koto-detail-error-desc">{{ error }}</div>
      <KotoButton size="sm" variant="primary" @click="onRetry">
        {{ retryLabel }}
      </KotoButton>
    </div>
  </slot>

  <slot v-else-if="empty" name="empty">
    <div class="koto-detail-state koto-detail-state--empty">
      <KotoEmptyState :title="emptyTitle" :description="emptyDescription || undefined">
        <slot name="empty-action" />
      </KotoEmptyState>
    </div>
  </slot>

  <slot v-else />
</template>
