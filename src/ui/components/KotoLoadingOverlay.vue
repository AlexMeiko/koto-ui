<script lang="ts">
import type { InjectionKey, Ref } from 'vue'

/** 供子孙 Teleport 浮层组件感知外层加载遮罩状态，在遮罩生效时自动收起并阻断交互 */
export const KOTO_LOADING_OVERLAY_KEY: InjectionKey<Readonly<Ref<boolean>>> = Symbol('koto-loading-overlay')
</script>

<script setup lang="ts">
import { computed, inject, provide } from 'vue'
import { Loader2 } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    loading: boolean
    text?: string
    zIndex?: number
  }>(),
  {
    text: '',
    zIndex: undefined,
  },
)

const parentLoading = inject(KOTO_LOADING_OVERLAY_KEY, null)
const effectiveLoading = computed(() => Boolean(props.loading) || Boolean(parentLoading?.value))
provide(KOTO_LOADING_OVERLAY_KEY, effectiveLoading)
</script>

<template>
  <div class="koto-loading-overlay" :aria-busy="loading ? 'true' : undefined">
    <div class="koto-loading-overlay-body" :inert="loading || undefined">
      <slot />
    </div>
    <div
      v-if="loading"
      class="koto-loading-overlay-mask"
      role="status"
      aria-live="polite"
      :style="zIndex !== undefined ? { zIndex } : undefined"
    >
      <div class="koto-loading-overlay-content">
        <slot name="spinner">
          <Loader2 class="koto-icon-lg koto-spin koto-loading-overlay-spinner" />
        </slot>
        <span v-if="text" class="koto-loading-overlay-text">{{ text }}</span>
      </div>
    </div>
  </div>
</template>
