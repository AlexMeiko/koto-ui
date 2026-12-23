<script setup lang="ts">
import { Inbox } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    title?: string
    description?: string
    compact?: boolean
  }>(),
  { title: '暂无数据', description: '', compact: false },
)
</script>

<template>
  <div :class="['koto-empty', { 'koto-empty--compact': compact }]">
    <slot name="icon">
      <Inbox class="koto-icon-lg" style="opacity: 0.45;" />
    </slot>
    <div class="koto-empty-title">{{ title }}</div>
    <div v-if="description" class="koto-empty-desc">{{ description }}</div>
    <div v-if="$slots.action" class="koto-empty-action">
      <slot name="action" />
    </div>
    <slot />
  </div>
</template>
