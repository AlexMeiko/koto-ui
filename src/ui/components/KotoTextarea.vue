<script lang="ts">
export interface KotoTextareaAutosizeConfig {
  minRows?: number
  maxRows?: number
}
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, watch, type StyleValue } from 'vue'
import { useImeComposition } from '../composables/useImeComposition'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    modelModifiers?: { trim?: boolean }
    rows?: number
    autosize?: boolean | KotoTextareaAutosizeConfig
    resize?: 'none' | 'vertical' | 'horizontal' | 'both'
    placeholder?: string
    disabled?: boolean
    readonly?: boolean
    maxlength?: number
    showCount?: boolean
    invalid?: boolean
    ariaLabel?: string
  }>(),
  {
    modelValue: '',
    modelModifiers: () => ({}),
    rows: 3,
    autosize: false,
    resize: undefined,
    placeholder: '',
    disabled: false,
    readonly: false,
    maxlength: undefined,
    showCount: false,
    invalid: false,
    ariaLabel: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: string]
  focus: [ev: FocusEvent]
  blur: [ev: FocusEvent]
}>()

const attrs = useAttrs()
const textareaEl = ref<HTMLTextAreaElement | null>(null)
const focused = ref(false)
let resizeObserver: ResizeObserver | null = null
let lastObservedWidth = -1

const stringValue = computed(() => (props.modelValue === null || props.modelValue === undefined ? '' : props.modelValue))
const isReadonly = computed(
  () =>
    props.readonly
    || (attrs.readonly !== undefined && attrs.readonly !== false && attrs.readonly !== 'false'),
)
const effectiveResize = computed(() => props.resize ?? (props.autosize ? 'none' : 'vertical'))
const resolvedRows = computed(() => {
  if (typeof props.autosize === 'object' && props.autosize?.minRows !== undefined) {
    return Math.max(1, props.autosize.minRows)
  }
  return Math.max(1, props.rows)
})
const countText = computed(() =>
  props.maxlength !== undefined
    ? `${stringValue.value.length}/${props.maxlength}`
    : String(stringValue.value.length),
)
const resolvedAriaLabel = computed(
  () => props.ariaLabel || (attrs['aria-label'] as string | undefined) || undefined,
)
const textareaAttrs = computed(() => {
  const { class: _c, style: _s, 'aria-label': _a, readonly: _r, ...rest } = attrs
  return rest
})

function resizeTextarea() {
  const el = textareaEl.value
  if (!el) return
  if (!props.autosize) {
    el.style.height = ''
    el.style.overflowY = ''
    return
  }

  const cfg: KotoTextareaAutosizeConfig = typeof props.autosize === 'object' ? props.autosize : {}
  const minRows = Math.max(1, cfg.minRows ?? props.rows ?? 1)
  const maxRows = cfg.maxRows !== undefined ? Math.max(minRows, cfg.maxRows) : undefined

  const cs =
    typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(el)
      : null
  const lineHeightRaw = cs ? Number.parseFloat(cs.lineHeight) : Number.NaN
  const fontSizeRaw = cs ? Number.parseFloat(cs.fontSize) : Number.NaN
  const lineHeight =
    Number.isFinite(lineHeightRaw) && lineHeightRaw > 0
      ? lineHeightRaw
      : Number.isFinite(fontSizeRaw) && fontSizeRaw > 0
        ? fontSizeRaw * 1.5
        : 21
  const padTop = cs ? Number.parseFloat(cs.paddingTop) || 0 : 0
  const padBottom = cs ? Number.parseFloat(cs.paddingBottom) || 0 : 0
  const borderTop = cs ? Number.parseFloat(cs.borderTopWidth) || 0 : 0
  const borderBottom = cs ? Number.parseFloat(cs.borderBottomWidth) || 0 : 0
  const isBorderBox = cs?.boxSizing === 'border-box'
  const verticalExtra = padTop + padBottom + (isBorderBox ? borderTop + borderBottom : 0)

  const minHeight = Math.round(minRows * lineHeight + verticalExtra)
  const maxHeight = maxRows !== undefined ? Math.round(maxRows * lineHeight + verticalExtra) : Infinity

  el.style.height = 'auto'
  const measured =
    el.scrollHeight > 0 ? el.scrollHeight + (isBorderBox ? borderTop + borderBottom : 0) : minHeight
  const clamped = Math.max(minHeight, Math.min(measured, maxHeight))
  el.style.height = `${clamped}px`
  el.style.overflowY = measured > maxHeight ? 'auto' : 'hidden'
}

function emitFormattedValue(rawText: string, skipIfUnchanged = false) {
  let raw = rawText
  if (props.modelModifiers?.trim) raw = raw.trim()
  if (skipIfUnchanged && (Object.is(raw, props.modelValue) || rawText === stringValue.value)) return
  emit('update:modelValue', raw)
}

const {
  getDisplayValue,
  onCompositionStart,
  onCompositionUpdate,
  onCompositionEnd,
  onCompositionBlur,
  shouldSkipInput,
} = useImeComposition({
  elementRef: textareaEl,
  getModelValue: () => stringValue.value,
  onCommit: (ev) => {
    emitFormattedValue((ev.target as HTMLTextAreaElement).value, true)
    if (props.autosize) resizeTextarea()
  },
})

function onInput(ev: Event) {
  if (props.autosize) resizeTextarea()
  if (shouldSkipInput(ev)) return
  emitFormattedValue((ev.target as HTMLTextAreaElement).value)
}

function syncResizeObserver() {
  resizeObserver?.disconnect()
  resizeObserver = null
  lastObservedWidth = -1
  if (!props.autosize || typeof ResizeObserver === 'undefined' || !textareaEl.value) return
  resizeObserver = new ResizeObserver((entries) => {
    if (!props.autosize) return
    const width = entries[0]?.contentRect?.width ?? 0
    if (width > 0 && width !== lastObservedWidth) {
      lastObservedWidth = width
      resizeTextarea()
    }
  })
  resizeObserver.observe(textareaEl.value)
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

function focus() {
  textareaEl.value?.focus()
}

function select() {
  textareaEl.value?.select()
}

onMounted(() => {
  if (props.autosize) resizeTextarea()
  syncResizeObserver()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

watch(
  () => props.autosize,
  () => {
    syncResizeObserver()
  },
)

watch(
  () => [props.modelValue, props.autosize, props.rows] as const,
  () => {
    void nextTick(resizeTextarea)
  },
  { flush: 'post' },
)

defineExpose({
  focus,
  select,
  resize: resizeTextarea,
  textareaEl,
})
</script>

<template>
  <div
    :class="[
      'koto-textarea-wrap',
      { 'is-disabled': disabled, 'is-invalid': invalid, 'is-focused': focused, 'has-count': showCount },
      attrs.class,
    ]"
    :style="attrs.style as StyleValue"
  >
    <textarea
      ref="textareaEl"
      v-bind="textareaAttrs"
      :value="getDisplayValue()"
      :rows="resolvedRows"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="isReadonly"
      :maxlength="maxlength"
      :aria-label="resolvedAriaLabel"
      :aria-invalid="invalid ? 'true' : undefined"
      class="koto-input koto-textarea"
      :style="{ resize: effectiveResize }"
      @compositionstart="onCompositionStart"
      @compositionupdate="onCompositionUpdate"
      @compositionend="onCompositionEnd"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />
    <span v-if="showCount" class="koto-textarea-count">{{ countText }}</span>
  </div>
</template>
