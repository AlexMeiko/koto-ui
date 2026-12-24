<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useKotoUi } from '../composables/useKotoUi'
import KotoButton from './KotoButton.vue'
import KotoFormField from './KotoFormField.vue'
import KotoInput from './KotoInput.vue'
import KotoModal from './KotoModal.vue'

const ui = useKotoUi()
const state = computed(() => ui.confirmState.value)

const promptValue = ref('')
const promptError = ref('')
const validating = ref(false)
const promptInputRef = ref<{ focus: () => void; select: () => void } | null>(null)

watch(
  () => [state.value.open, state.value.seq] as const,
  async ([open]) => {
    promptError.value = ''
    validating.value = false
    if (!open) return
    if (state.value.mode === 'prompt') {
      promptValue.value = state.value.defaultValue
      await nextTick()
      if (state.value.open && state.value.mode === 'prompt') {
        promptInputRef.value?.focus()
        promptInputRef.value?.select()
      }
    }
  },
  { flush: 'post', immediate: true },
)

watch(promptValue, () => {
  if (promptError.value) promptError.value = ''
})

function handleDismiss() {
  if (state.value.mode === 'confirm') {
    ui.resolveConfirm(false)
  } else if (state.value.mode === 'prompt') {
    ui.resolvePrompt(null)
  } else {
    ui.resolveChoose(null)
  }
}

async function handlePromptConfirm() {
  if (validating.value) return
  const currentSeq = state.value.seq
  const submitted = promptValue.value
  const validator = state.value.validator
  if (validator) {
    validating.value = true
    try {
      const msg = await validator(submitted)
      if (state.value.seq !== currentSeq || !state.value.open) return
      if (msg) {
        promptError.value = msg
        return
      }
    } catch (err) {
      if (state.value.seq !== currentSeq || !state.value.open) return
      promptError.value = err instanceof Error ? err.message : '校验失败'
      return
    } finally {
      if (state.value.seq === currentSeq) {
        validating.value = false
      }
    }
  }
  if (state.value.seq !== currentSeq || !state.value.open) return
  promptError.value = ''
  ui.resolvePrompt(submitted)
}

function handlePromptKeydown(ev: KeyboardEvent) {
  if (ev.key !== 'Enter') return
  if (ev.isComposing || ev.keyCode === 229) return
  ev.preventDefault()
  void handlePromptConfirm()
}
</script>

<template>
  <KotoModal
    :open="state.open"
    :title="state.title"
    :close-on-backdrop="state.closeOnBackdrop"
    size="sm"
    @close="handleDismiss"
  >
    <template v-if="state.mode === 'prompt'">
      <p v-if="state.message" class="koto-dialog-message koto-dialog-message--prompt">{{ state.message }}</p>
      <KotoFormField :label="state.label" :error="promptError">
        <KotoInput
          ref="promptInputRef"
          v-model="promptValue"
          :type="state.inputType"
          :placeholder="state.placeholder"
          :maxlength="state.maxlength"
          :disabled="validating"
          :invalid="Boolean(promptError)"
          @keydown="handlePromptKeydown"
        />
      </KotoFormField>
    </template>
    <p v-else class="koto-dialog-message">{{ state.message }}</p>

    <template #footer>
      <template v-if="state.mode === 'choose'">
        <KotoButton
          v-for="act in state.actions"
          :key="act.value"
          size="sm"
          :variant="act.variant ?? 'secondary'"
          :disabled="act.disabled"
          @click="ui.resolveChoose(act.value)"
        >
          {{ act.label }}
        </KotoButton>
      </template>
      <template v-else-if="state.mode === 'prompt'">
        <KotoButton size="sm" :disabled="validating" @click="handleDismiss">
          {{ state.cancelText }}
        </KotoButton>
        <KotoButton size="sm" variant="primary" :loading="validating" @click="handlePromptConfirm">
          {{ state.confirmText }}
        </KotoButton>
      </template>
      <template v-else>
        <KotoButton size="sm" @click="handleDismiss">
          {{ state.cancelText }}
        </KotoButton>
        <KotoButton
          size="sm"
          :variant="state.danger ? 'danger' : 'primary'"
          @click="ui.resolveConfirm(true)"
        >
          {{ state.confirmText }}
        </KotoButton>
      </template>
    </template>
  </KotoModal>
</template>
