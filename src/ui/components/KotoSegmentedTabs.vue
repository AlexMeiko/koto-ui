<script setup lang="ts">
export interface KotoTabOption {
  value: string
  label: string
  count?: number
}

defineProps<{
  modelValue: string
  options: KotoTabOption[]
}>()

const emit = defineEmits<{
  'update:modelValue': [val: string]
}>()
</script>

<template>
  <div class="koto-tabs" role="tablist">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      :class="['koto-tab-btn', { 'is-active': modelValue === opt.value }]"
      @click="emit('update:modelValue', opt.value)"
    >
      <span>{{ opt.label }}</span>
      <span v-if="opt.count !== undefined" style="font-size: 11px; opacity: 0.7;">{{ opt.count }}</span>
    </button>
  </div>
</template>
