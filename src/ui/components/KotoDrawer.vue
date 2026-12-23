<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { useOverlayStack } from '../composables/useOverlayStack'
import KotoButton from './KotoButton.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    side?: 'left' | 'right'
    size?: 'sm' | 'md' | 'lg'
  }>(),
  { title: '', side: 'right', size: 'md' },
)

const emit = defineEmits<{ close: [] }>()

useOverlayStack(() => props.open, () => emit('close'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :class="['koto-drawer-backdrop', { 'is-left': side === 'left' }]"
      @mousedown.self="emit('close')"
    >
      <div role="dialog" aria-modal="true" :class="['koto-drawer', `koto-drawer--${size}`]">
        <div class="koto-modal-head">
          <h3 class="koto-modal-title">{{ title }}</h3>
          <KotoButton variant="ghost" size="xs" icon aria-label="关闭" @click="emit('close')">
            <X class="koto-icon-md" />
          </KotoButton>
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
