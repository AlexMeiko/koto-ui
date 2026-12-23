<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    required?: boolean
    hint?: string
    error?: string
  }>(),
  { label: '', required: false, hint: '', error: '' },
)
</script>

<template>
  <div class="koto-field">
    <label v-if="label" class="koto-field-label">
      {{ label }}<span v-if="required" class="koto-field-req">*</span>
    </label>
    <slot />
    <span v-if="error" class="koto-field-err">{{ error }}</span>
    <span v-else-if="hint" class="koto-field-hint">{{ hint }}</span>
  </div>
</template>
