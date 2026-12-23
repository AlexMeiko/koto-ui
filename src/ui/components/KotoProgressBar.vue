<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    value: number
    max?: number
  }>(),
  { max: 100 },
)

const pct = computed(() => Math.max(0, Math.min(100, (props.value / Math.max(1, props.max)) * 100)))
</script>

<template>
  <div class="koto-progress" role="progressbar" :aria-valuenow="value" :aria-valuemax="max">
    <div class="koto-progress-fill" :style="{ width: `${pct}%` }" />
  </div>
</template>
