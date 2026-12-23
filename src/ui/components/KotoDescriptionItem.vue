<script setup lang="ts">
import { computed, inject } from 'vue'
import { Check, Copy } from 'lucide-vue-next'
import { useClipboard } from '../composables/useClipboard'
import {
  KOTO_DESCRIPTION_DENSE_KEY,
  KOTO_DESCRIPTION_VARIANT_KEY,
  type KotoDescriptionVariant,
} from './KotoDescriptionGrid.vue'

const props = withDefaults(
  defineProps<{
    label: string
    value?: string | number | boolean | null
    mono?: boolean
    span?: 1 | 2 | 3 | 4
    variant?: KotoDescriptionVariant
    dense?: boolean
    tone?: 'default' | 'danger'
    valueWeight?: 'normal' | 'medium' | 'semibold'
    emptyText?: string
    /** 可选一键复制图标按钮，默认 false */
    copyable?: boolean
    /** 覆盖实际写入剪贴板的文本（默认复制 value） */
    copyValue?: string
  }>(),
  {
    value: undefined,
    mono: false,
    span: 1,
    variant: undefined,
    dense: undefined,
    tone: 'default',
    valueWeight: undefined,
    emptyText: '—',
    copyable: false,
    copyValue: undefined,
  },
)

const emit = defineEmits<{
  copied: [text: string]
}>()

const injectedVariant = inject(KOTO_DESCRIPTION_VARIANT_KEY, null)
const resolvedVariant = computed<KotoDescriptionVariant>(
  () => props.variant ?? injectedVariant?.value ?? 'default',
)

const injectedDense = inject(KOTO_DESCRIPTION_DENSE_KEY, null)
const resolvedDense = computed<boolean>(() => props.dense ?? injectedDense?.value ?? false)

const resolvedWeight = computed<'normal' | 'medium' | 'semibold'>(
  () => props.valueWeight ?? (resolvedVariant.value === 'card' ? 'medium' : 'normal'),
)

const isEmptyValue = computed(() => {
  if (props.value === null || props.value === undefined) return true
  if (typeof props.value === 'string' && props.value.trim() === '') return true
  return false
})

const displayValue = computed(() => (isEmptyValue.value ? props.emptyText : String(props.value)))

const effectiveCopyText = computed(() => {
  if (props.copyValue !== undefined) return props.copyValue
  return isEmptyValue.value ? '' : String(props.value)
})

const { copied, copy } = useClipboard(1400)

async function handleCopy() {
  const text = effectiveCopyText.value
  if (!text) return
  const ok = await copy(text)
  if (ok) emit('copied', text)
}
</script>

<template>
  <div
    :class="[
      'koto-desc-item',
      `koto-desc-item--${resolvedVariant}`,
      span > 1 ? `koto-desc-span-${span}` : '',
      {
        'is-dense': resolvedDense,
        'is-danger': tone === 'danger',
        'has-action': Boolean($slots.action),
      },
    ]"
  >
    <dt class="koto-desc-label">{{ label }}</dt>
    <dd
      :class="[
        'koto-desc-value',
        `is-weight-${resolvedWeight}`,
        {
          'is-mono': mono,
          'is-empty': !$slots.default && isEmptyValue,
          'is-danger': tone === 'danger',
        },
      ]"
    >
      <span class="koto-desc-value-inner">
        <slot>{{ displayValue }}</slot>
      </span>
      <button
        v-if="copyable && effectiveCopyText"
        type="button"
        :class="['koto-desc-copy', { 'is-copied': copied }]"
        :aria-label="copied ? '已复制' : `复制${label}`"
        :title="copied ? '已复制' : '复制'"
        @click.stop="handleCopy"
      >
        <Check v-if="copied" class="koto-icon-xs" />
        <Copy v-else class="koto-icon-xs" />
      </button>
    </dd>
    <div v-if="$slots.action" class="koto-desc-action">
      <slot name="action" />
    </div>
  </div>
</template>
