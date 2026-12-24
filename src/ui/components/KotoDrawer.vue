<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { useOverlayStack } from '../composables/useOverlayStack'
import KotoButton from './KotoButton.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    subtitle?: string
    side?: 'left' | 'right'
    size?: 'sm' | 'md' | 'lg'
    /** 可选显式宽度（如 '620px'），优先级高于 size */
    width?: string
    closeOnBackdrop?: boolean
  }>(),
  { title: '', subtitle: '', side: 'right', size: 'md', width: '', closeOnBackdrop: true },
)

const emit = defineEmits<{
  close: []
  'backdrop-blocked': []
}>()

function handleBackdropDown() {
  if (props.closeOnBackdrop) {
    emit('close')
  } else {
    emit('backdrop-blocked')
  }
}

const { zIndex } = useOverlayStack(() => props.open, () => emit('close'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :class="['koto-drawer-backdrop', { 'is-left': side === 'left' }]"
      :style="{ zIndex }"
      @mousedown.self="handleBackdropDown"
    >
      <div
        role="dialog"
        aria-modal="true"
        :class="['koto-drawer', !width ? `koto-drawer--${size}` : '']"
        :style="width ? { width, maxWidth: '95vw' } : undefined"
      >
        <div class="koto-modal-head">
          <div class="koto-modal-head-text">
            <h3 class="koto-modal-title">{{ title }}</h3>
            <p v-if="subtitle" class="koto-modal-subtitle">{{ subtitle }}</p>
          </div>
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
