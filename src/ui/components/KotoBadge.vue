<script setup lang="ts">
export type KotoBadgeTone = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'danger' | 'gray' | 'ink'

withDefaults(
  defineProps<{
    tone?: KotoBadgeTone
    size?: 'xs' | 'sm'
  }>(),
  { tone: 'default', size: 'sm' },
)
</script>

<template>
  <span :class="['koto-badge', `koto-badge--${tone}`, `koto-badge--${size}`]">
    <slot />
  </span>
</template>
