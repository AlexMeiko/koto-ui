<script setup lang="ts">
import { ref } from 'vue'
import { X } from 'lucide-vue-next'
import { useOverlayStack } from '../composables/useOverlayStack'
import KotoButton from './KotoButton.vue'

export type KotoModalMobilePlacement = 'sheet' | 'center'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    subtitle?: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
    /** 点击遮罩是否关闭弹窗，表单类弹窗可设为 false 防误触丢输入 */
    closeOnBackdrop?: boolean
    /** 移动端（< 640px）展示位置：'sheet' 贴底卡片 | 'center' 经典居中 */
    mobilePlacement?: KotoModalMobilePlacement
  }>(),
  {
    title: '',
    subtitle: '',
    size: 'md',
    closeOnBackdrop: true,
    mobilePlacement: 'sheet',
  },
)

const emit = defineEmits<{
  close: []
  'backdrop-blocked': []
}>()

const shaking = ref(false)
let shakeTimer: ReturnType<typeof setTimeout> | null = null

function triggerShake() {
  shaking.value = false
  if (shakeTimer) clearTimeout(shakeTimer)
  requestAnimationFrame(() => {
    shaking.value = true
    shakeTimer = setTimeout(() => {
      shaking.value = false
      shakeTimer = null
    }, 340)
  })
}

function handleBackdropDown() {
  if (props.closeOnBackdrop) {
    emit('close')
    return
  }
  triggerShake()
  emit('backdrop-blocked')
}

useOverlayStack(() => props.open, () => emit('close'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :class="['koto-overlay-backdrop', `is-mobile-${mobilePlacement}`]"
      @mousedown.self="handleBackdropDown"
    >
      <div
        role="dialog"
        aria-modal="true"
        :class="['koto-modal', `koto-modal--${size}`, { 'is-shaking': shaking }]"
      >
        <div class="koto-modal-head">
          <slot name="header">
            <div class="koto-modal-head-text">
              <h3 class="koto-modal-title">{{ title }}</h3>
              <p v-if="subtitle" class="koto-modal-subtitle">{{ subtitle }}</p>
            </div>
          </slot>
          <div class="koto-modal-head-actions">
            <slot name="header-extra" />
            <KotoButton variant="ghost" size="xs" icon aria-label="关闭" @click="emit('close')">
              <X class="koto-icon-md" />
            </KotoButton>
          </div>
        </div>
        <div class="koto-modal-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="koto-modal-foot">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
