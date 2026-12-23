<script setup lang="ts">
import KotoSwitch from './KotoSwitch.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label: string
    description?: string
    disabled?: boolean
    ariaLabel?: string
    bordered?: boolean
    /** 是否允许点击整行切换开关，默认 true；高危开关可设为 false 强制仅点右侧开关本身 */
    clickableRow?: boolean
    /** 边框模式下开启态是否呈现柔和主色高亮，默认 true */
    activeHighlight?: boolean
    size?: 'sm' | 'md'
  }>(),
  {
    description: '',
    disabled: false,
    ariaLabel: '',
    bordered: true,
    clickableRow: true,
    activeHighlight: true,
    size: 'md',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  change: [value: boolean]
}>()

const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [data-koto-no-toggle]'

function onUpdate(value: boolean) {
  if (props.disabled) return
  emit('update:modelValue', value)
  emit('change', value)
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest(INTERACTIVE_SELECTOR))
}

function onRowClick(event: MouseEvent) {
  if (!props.clickableRow || props.disabled) return
  if (isInteractiveTarget(event.target)) return
  onUpdate(!props.modelValue)
}

function onRowKeydown(event: KeyboardEvent) {
  if (!props.clickableRow || props.disabled) return
  if (isInteractiveTarget(event.target)) return
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault()
    onUpdate(!props.modelValue)
  }
}
</script>

<template>
  <div
    :tabindex="clickableRow && !disabled ? 0 : undefined"
    :class="[
      'koto-switch-field',
      {
        'is-bordered': bordered,
        'is-clickable': clickableRow && !disabled,
        'is-checked': modelValue,
        'is-highlighted': bordered && activeHighlight && modelValue,
        'is-disabled': disabled,
      },
    ]"
    @click="onRowClick"
    @keydown="onRowKeydown"
  >
    <div class="koto-switch-field-body">
      <div class="koto-switch-field-head">
        <span class="koto-switch-field-label">{{ label }}</span>
        <slot name="label-extra" />
      </div>
      <div v-if="$slots.description || description" class="koto-switch-field-desc">
        <slot name="description">{{ description }}</slot>
      </div>
    </div>
    <KotoSwitch
      :model-value="modelValue"
      :disabled="disabled"
      :size="size"
      :aria-label="ariaLabel || label"
      @update:model-value="onUpdate"
    />
  </div>
</template>
