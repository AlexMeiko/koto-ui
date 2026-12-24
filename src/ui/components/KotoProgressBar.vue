<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    value?: number
    max?: number
    indeterminate?: boolean
    size?: 'xs' | 'sm' | 'md'
  }>(),
  {
    value: 0,
    max: 100,
    indeterminate: false,
    size: 'sm',
  },
)

const pct = computed(() => Math.max(0, Math.min(100, (props.value / Math.max(1, props.max)) * 100)))
</script>

<template>
  <div
    :class="['koto-progress', `koto-progress--${size}`]"
    role="progressbar"
    :aria-valuenow="indeterminate ? undefined : value"
    :aria-valuemax="indeterminate ? undefined : max"
  >
    <div
      :class="['koto-progress-fill', { 'is-indeterminate': indeterminate }]"
      :style="indeterminate ? undefined : { width: `${pct}%` }"
    />
  </div>
</template>
