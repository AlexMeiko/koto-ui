<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { useOverlayStack } from '../composables/useOverlayStack'
import KotoButton from './KotoButton.vue'

export type KotoModalMobilePlacement = 'sheet' | 'center'

const FOCUSABLE_SELECTOR =
  'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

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
    /** 透传给弹窗主体容器的附加 class */
    modalClass?: string
    /** 透传给遮罩层的附加 class */
    backdropClass?: string
    /** 打开弹窗时的初始聚焦策略：false 不主动聚焦 | true 自动聚焦内容区首个可聚焦控件或弹窗本身 | string CSS 选择器 */
    initialFocus?: boolean | string
  }>(),
  {
    title: '',
    subtitle: '',
    size: 'md',
    closeOnBackdrop: true,
    mobilePlacement: 'sheet',
    modalClass: '',
    backdropClass: '',
    initialFocus: false,
  },
)

const emit = defineEmits<{
  close: []
  'backdrop-blocked': []
}>()

const dialogRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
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

const { zIndex } = useOverlayStack(() => props.open, () => emit('close'))

watch(
  () => props.open,
  async (open) => {
    if (!open || !props.initialFocus) return
    await nextTick()
    if (!props.open) return
    const dialog = dialogRef.value
    if (!dialog) return
    if (typeof props.initialFocus === 'string') {
      let target: HTMLElement | null = null
      try {
        target = dialog.querySelector<HTMLElement>(props.initialFocus)
      } catch {
        target = null
      }
      ;(target ?? dialog).focus()
      return
    }
    const firstFocusable = bodyRef.value?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    ;(firstFocusable ?? dialog).focus()
  },
  { flush: 'post', immediate: true },
)

onBeforeUnmount(() => {
  if (shakeTimer) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :class="['koto-overlay-backdrop', `is-mobile-${mobilePlacement}`, backdropClass]"
      :style="{ zIndex }"
      @mousedown.self="handleBackdropDown"
    >
      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        :class="['koto-modal', `koto-modal--${size}`, { 'is-shaking': shaking }, modalClass]"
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
        <div ref="bodyRef" class="koto-modal-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="koto-modal-foot">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
