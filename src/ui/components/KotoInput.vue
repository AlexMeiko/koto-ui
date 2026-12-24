<script setup lang="ts" generic="V extends string | number | null | undefined = string">
import { computed, ref, useAttrs, type StyleValue } from 'vue'
import { Eye, EyeOff, X } from 'lucide-vue-next'
import { useImeComposition } from '../composables/useImeComposition'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: V
    modelModifiers?: { trim?: boolean; number?: boolean }
    type?: string
    size?: 'xs' | 'sm' | 'md'
    placeholder?: string
    disabled?: boolean
    readonly?: boolean
    clearable?: boolean
    showPassword?: boolean
    maxlength?: number
    showCount?: boolean
    invalid?: boolean
    ariaLabel?: string
  }>(),
  {
    modelValue: undefined,
    modelModifiers: () => ({}),
    type: 'text',
    size: 'md',
    placeholder: '',
    disabled: false,
    readonly: false,
    clearable: false,
    showPassword: false,
    maxlength: undefined,
    showCount: false,
    invalid: false,
    ariaLabel: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: V]
  clear: []
  focus: [ev: FocusEvent]
  blur: [ev: FocusEvent]
}>()

const attrs = useAttrs()
const inputEl = ref<HTMLInputElement | null>(null)
const passwordVisible = ref(false)
const focused = ref(false)

const stringValue = computed(() =>
  props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue),
)
const isReadonly = computed(
  () =>
    props.readonly
    || (attrs.readonly !== undefined && attrs.readonly !== false && attrs.readonly !== 'false'),
)
const resolvedType = computed(() =>
  props.showPassword ? (passwordVisible.value ? 'text' : 'password') : props.type,
)
const canClear = computed(
  () => props.clearable && !props.disabled && !isReadonly.value && stringValue.value.length > 0,
)
const countText = computed(() =>
  props.maxlength !== undefined
    ? `${stringValue.value.length}/${props.maxlength}`
    : String(stringValue.value.length),
)
const resolvedAriaLabel = computed(
  () => props.ariaLabel || (attrs['aria-label'] as string | undefined) || undefined,
)
const inputAttrs = computed(() => {
  const { class: _c, style: _s, 'aria-label': _a, readonly: _r, ...rest } = attrs
  return rest
})

function emitFormattedValue(rawText: string, skipIfUnchanged = false) {
  let raw: string | number = rawText
  if (props.modelModifiers?.trim) raw = raw.trim()
  if (props.modelModifiers?.number) {
    const parsed = Number.parseFloat(raw)
    raw = Number.isNaN(parsed) ? raw : parsed
  }
  if (skipIfUnchanged && (Object.is(raw, props.modelValue) || rawText === stringValue.value)) return
  emit('update:modelValue', raw as V)
}

const {
  getDisplayValue,
  onCompositionStart,
  onCompositionUpdate,
  onCompositionEnd,
  onCompositionBlur,
  reset: resetImeComposition,
  shouldSkipInput,
} = useImeComposition({
  elementRef: inputEl,
  getModelValue: () => stringValue.value,
  onCommit: (ev) => {
    emitFormattedValue((ev.target as HTMLInputElement).value, true)
  },
})

function onInput(ev: Event) {
  if (shouldSkipInput(ev)) return
  emitFormattedValue((ev.target as HTMLInputElement).value)
}

function onFocus(ev: FocusEvent) {
  focused.value = true
  emit('focus', ev)
}

function onBlur(ev: FocusEvent) {
  focused.value = false
  onCompositionBlur()
  emit('blur', ev)
}

function handleClear() {
  if (!canClear.value) return
  resetImeComposition()
  emit('update:modelValue', '' as V)
  emit('clear')
  inputEl.value?.focus()
}

function togglePassword() {
  if (props.disabled) return
  passwordVisible.value = !passwordVisible.value
}

function focus() {
  inputEl.value?.focus()
}

function select() {
  inputEl.value?.select()
}

defineExpose({
  focus,
  select,
  inputEl,
})
</script>

<template>
  <div
    :class="[
      'koto-input-box',
      `koto-input-box--${size}`,
      { 'is-disabled': disabled, 'is-invalid': invalid, 'is-focused': focused },
      attrs.class,
    ]"
    :style="attrs.style as StyleValue"
  >
    <span v-if="$slots.prefix" class="koto-input-affix koto-input-prefix">
      <slot name="prefix" />
    </span>
    <input
      ref="inputEl"
      v-bind="inputAttrs"
      :value="getDisplayValue()"
      :type="resolvedType"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="isReadonly"
      :maxlength="maxlength"
      :aria-label="resolvedAriaLabel"
      :aria-invalid="invalid ? 'true' : undefined"
      class="koto-input-native"
      @compositionstart="onCompositionStart"
      @compositionupdate="onCompositionUpdate"
      @compositionend="onCompositionEnd"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />
    <button
      v-if="canClear"
      type="button"
      class="koto-input-action"
      aria-label="清空输入"
      @mousedown.prevent
      @click="handleClear"
    >
      <X class="koto-icon-xs" />
    </button>
    <button
      v-if="showPassword"
      type="button"
      class="koto-input-action"
      :disabled="disabled"
      :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
      @mousedown.prevent
      @click="togglePassword"
    >
      <EyeOff v-if="passwordVisible" class="koto-icon-sm" />
      <Eye v-else class="koto-icon-sm" />
    </button>
    <span v-if="showCount" class="koto-input-count">{{ countText }}</span>
    <span v-if="$slots.suffix" class="koto-input-affix koto-input-suffix">
      <slot name="suffix" />
    </span>
  </div>
</template>
