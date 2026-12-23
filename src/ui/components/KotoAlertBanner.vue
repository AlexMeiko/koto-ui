<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    tone?: 'info' | 'success' | 'warning' | 'danger'
    title?: string
  }>(),
  { tone: 'info', title: '' },
)
</script>

<template>
  <div :class="['koto-alert', `koto-alert--${tone}`]" :role="tone === 'danger' ? 'alert' : 'status'">
    <CheckCircle2 v-if="tone === 'success'" class="koto-icon-md" />
    <AlertTriangle v-else-if="tone === 'warning'" class="koto-icon-md" />
    <XCircle v-else-if="tone === 'danger'" class="koto-icon-md" />
    <Info v-else class="koto-icon-md" />
    <div style="flex: 1; min-width: 0;">
      <div v-if="title" style="font-weight: 600; margin-bottom: 2px;">{{ title }}</div>
      <slot />
    </div>
    <slot name="action" />
  </div>
</template>
