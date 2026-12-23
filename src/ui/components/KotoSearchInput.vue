<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    size?: 'xs' | 'sm' | 'md'
    clearable?: boolean
    disabled?: boolean
    ariaLabel?: string
  }>(),
  {
    placeholder: '搜索…',
    size: 'md',
    clearable: false,
    disabled: false,
    ariaLabel: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: string]
  search: [val: string]
  clear: []
}>()

function clearInput() {
  if (!props.clearable || props.disabled || !props.modelValue) return
  emit('update:modelValue', '')
  emit('clear')
  emit('search', '')
}
</script>

<template>
  <div class="koto-search">
    <Search class="koto-icon-sm koto-search-icon" />
    <input
      :value="modelValue"
      type="search"
      :placeholder="placeholder"
      :aria-label="ariaLabel || placeholder"
      :disabled="disabled"
      :class="['koto-input', `koto-input--${size}`]"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @keydown.enter="emit('search', modelValue)"
      @keydown.esc.stop="clearInput"
    />
    <button
      v-if="clearable && modelValue && !disabled"
      type="button"
      class="koto-search-clear"
      aria-label="清空搜索"
      @click="clearInput"
    >
      <X class="koto-icon-xs" />
    </button>
  </div>
</template>
