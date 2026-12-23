<script setup lang="ts">
import { useKotoUi } from '../composables/useKotoUi'
import KotoButton from './KotoButton.vue'
import KotoModal from './KotoModal.vue'

const ui = useKotoUi()
</script>

<template>
  <KotoModal
    :open="ui.confirmState.value.open"
    :title="ui.confirmState.value.title"
    size="sm"
    @close="ui.resolveConfirm(false)"
  >
    <p style="margin: 0; white-space: pre-wrap; line-height: 1.6;">{{ ui.confirmState.value.message }}</p>
    <template #footer>
      <KotoButton size="sm" @click="ui.resolveConfirm(false)">
        {{ ui.confirmState.value.cancelText }}
      </KotoButton>
      <KotoButton
        size="sm"
        :variant="ui.confirmState.value.danger ? 'danger' : 'primary'"
        @click="ui.resolveConfirm(true)"
      >
        {{ ui.confirmState.value.confirmText }}
      </KotoButton>
    </template>
  </KotoModal>
</template>
