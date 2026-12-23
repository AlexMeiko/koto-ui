<script setup lang="ts">
import { computed, ref } from 'vue'
import KotoSearchInput from './KotoSearchInput.vue'

export interface KotoTagOption {
  id: number | string
  label: string
  searchText?: string
  badge?: string
  priority?: number
}

const props = withDefaults(
  defineProps<{
    modelValue: Array<number | string>
    options: KotoTagOption[]
    disabled?: boolean
    searchable?: boolean
    searchPlaceholder?: string
    emptyText?: string
    noMatchText?: string
    unit?: string
  }>(),
  {
    disabled: false,
    searchable: true,
    searchPlaceholder: '输入关键词快速筛选…',
    emptyText: '暂无可选项',
    noMatchText: '未找到匹配项',
    unit: '项',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: Array<number | string>]
  change: [value: Array<number | string>]
}>()

const keyword = ref('')
const selectedSet = computed(() => new Set(props.modelValue))

const filteredList = computed(() => {
  const tokens = keyword.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matched = tokens.length
    ? props.options.filter((opt) => {
        const hay = `${opt.label} ${opt.searchText || ''}`.toLowerCase()
        return tokens.every((t) => hay.includes(t))
      })
    : props.options

  return [...matched].sort((a, b) => {
    const aSel = selectedSet.value.has(a.id) ? 0 : 1
    const bSel = selectedSet.value.has(b.id) ? 0 : 1
    if (aSel !== bSel) return aSel - bSel
    return (a.priority ?? 100) - (b.priority ?? 100)
  })
})

function toggle(id: number | string) {
  if (props.disabled) return
  const next = selectedSet.value.has(id)
    ? props.modelValue.filter((item) => item !== id)
    : [...props.modelValue, id]
  emit('update:modelValue', next)
  emit('change', next)
}

function clearSelection() {
  if (props.disabled || props.modelValue.length === 0) return
  emit('update:modelValue', [])
  emit('change', [])
}
</script>

<template>
  <div class="koto-tagselect">
    <div class="koto-tagselect-bar">
      <KotoSearchInput
        v-if="searchable"
        v-model="keyword"
        size="xs"
        clearable
        :disabled="disabled"
        :placeholder="searchPlaceholder"
        style="flex: 1; min-width: 0;"
      />
      <div class="koto-tagselect-meta">
        <span>已选 {{ modelValue.length }} {{ unit }}</span>
        <button
          v-if="modelValue.length > 0 && !disabled"
          type="button"
          class="koto-tagselect-clear"
          @click="clearSelection"
        >
          清空
        </button>
      </div>
    </div>

    <div class="koto-tagselect-list">
      <button
        v-for="opt in filteredList"
        :key="opt.id"
        type="button"
        :disabled="disabled"
        :aria-pressed="selectedSet.has(opt.id)"
        :class="['koto-tag-chip', { 'is-selected': selectedSet.has(opt.id) }]"
        @click="toggle(opt.id)"
      >
        <span>{{ opt.label }}</span>
      </button>
      <p v-if="filteredList.length === 0" style="width: 100%; text-align: center; font-size: 12px; margin: 4px 0; color: var(--koto-muted);">
        {{ keyword.trim() ? noMatchText : emptyText }}
      </p>
    </div>
  </div>
</template>
