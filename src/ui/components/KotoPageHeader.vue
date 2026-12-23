<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
  }>(),
  { subtitle: '' },
)
</script>

<template>
  <header class="koto-page-header">
    <div>
      <h1 class="koto-page-title">{{ title }}</h1>
      <p v-if="subtitle" class="koto-page-sub">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="koto-page-actions">
      <slot name="actions" />
    </div>
  </header>
</template>
