<script lang="ts">
export interface KotoTabOption {
  value: string
  label: string
  count?: number
}
</script>

<script setup lang="ts" generic="T extends string | string[] = string">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: T
    options: KotoTabOption[]
    multiple?: boolean
    minSelected?: number
  }>(),
  {
    multiple: false,
    minSelected: 0,
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: T]
}>()

const activeList = computed<string[]>(() => {
  const val = props.modelValue
  const raw: string[] = Array.isArray(val) ? val : val ? [val] : []
  return Array.from(new Set(raw))
})

function isActive(val: string): boolean {
  if (props.multiple) return activeList.value.includes(val)
  return props.modelValue === val
}

function handleClick(val: string) {
  if (!props.multiple) {
    emit('update:modelValue', val as T)
    return
  }
  const next = [...activeList.value]
  const idx = next.indexOf(val)
  if (idx !== -1) {
    const min = Math.max(0, props.minSelected)
    if (next.length <= min) return
    next.splice(idx, 1)
  } else {
    next.push(val)
  }
  emit('update:modelValue', next as T)
}
</script>

<template>
  <div class="koto-tabs" :role="multiple ? 'group' : 'tablist'">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      :role="multiple ? undefined : 'tab'"
      :aria-selected="multiple ? undefined : isActive(opt.value)"
      :aria-pressed="multiple ? isActive(opt.value) : undefined"
      :class="['koto-tab-btn', { 'is-active': isActive(opt.value) }]"
      @click="handleClick(opt.value)"
    >
      <span>{{ opt.label }}</span>
      <span v-if="opt.count !== undefined" style="font-size: 11px; opacity: 0.7;">{{ opt.count }}</span>
    </button>
  </div>
</template>
