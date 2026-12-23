<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next'
import { useClipboard } from '../composables/useClipboard'
import KotoButton from './KotoButton.vue'

const props = defineProps<{
  code: string
}>()

const { copied, copy } = useClipboard()
</script>

<template>
  <div class="koto-copybox">
    <code class="koto-copybox-code">{{ code }}</code>
    <KotoButton size="xs" variant="ghost" @click="copy(props.code)">
      <Check v-if="copied" class="koto-icon-xs koto-success" />
      <Copy v-else class="koto-icon-xs" />
      <span>{{ copied ? '已复制' : '复制' }}</span>
    </KotoButton>
  </div>
</template>
