<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'xs' | 'sm' | 'md'
    icon?: boolean
    loading?: boolean
    disabled?: boolean
    type?: 'button' | 'submit' | 'reset'
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    icon: false,
    loading: false,
    disabled: false,
    type: 'button',
  },
)
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :class="['koto-btn', `koto-btn--${variant}`, `koto-btn--${size}`, { 'koto-btn--icon': icon }]"
  >
    <Loader2 v-if="loading" class="koto-icon-sm koto-spin" />
    <slot />
  </button>
</template>
