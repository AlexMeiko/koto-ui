<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    size?: 'xs' | 'sm' | 'md'
    clearable?: boolean
    disabled?: boolean
  }>(),
  {
    placeholder: '搜索…',
    size: 'md',
    clearable: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: string]
  search: [val: string]
}>()
</script>

<template>
  <div class="koto-search">
    <Search class="koto-icon-sm koto-search-icon" />
    <input
      :value="modelValue"
      type="text"
      :placeholder="placeholder"
      :disabled="disabled"
      :class="['koto-input', `koto-input--${size}`]"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @keydown.enter="emit('search', modelValue)"
    />
    <button
      v-if="clearable && modelValue && !disabled"
      type="button"
      class="koto-search-clear"
      aria-label="清空搜索"
      @click="emit('update:modelValue', ''); emit('search', '')"
    >
      <X class="koto-icon-xs" />
    </button>
  </div>
</template>
