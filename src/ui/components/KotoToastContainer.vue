<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-vue-next'
import { useKotoUi } from '../composables/useKotoUi'

const ui = useKotoUi()
</script>

<template>
  <Teleport to="body">
    <div v-if="ui.toasts.value.length" class="koto-toast-stack" role="status" aria-live="polite">
      <div
        v-for="item in ui.toasts.value"
        :key="item.id"
        :class="['koto-toast-item', `koto-toast-item--${item.type}`]"
      >
        <CheckCircle2 v-if="item.type === 'success'" class="koto-icon-md koto-success" />
        <AlertTriangle v-else-if="item.type === 'warning'" class="koto-icon-md" style="color: var(--koto-warning, #b45309)" />
        <XCircle v-else-if="item.type === 'error'" class="koto-icon-md koto-danger" />
        <Info v-else class="koto-icon-md koto-accent" />
        <span class="koto-toast-msg">{{ item.message }}</span>
        <button type="button" class="koto-search-clear" style="position: static" aria-label="关闭通知" @click="ui.dismiss(item.id)">
          <X class="koto-icon-sm" />
        </button>
      </div>
    </div>
  </Teleport>
</template>
