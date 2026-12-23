<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, X } from 'lucide-vue-next'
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
    /** 已选快捷移除胶囊条（默认 true，有选中项时展示） */
    showSelectedBar?: boolean
  }>(),
  {
    disabled: false,
    searchable: true,
    searchPlaceholder: '输入关键词快速筛选，回车切换首项…',
    emptyText: '暂无可选项',
    noMatchText: '未找到匹配项',
    unit: '项',
    showSelectedBar: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: Array<number | string>]
  change: [value: Array<number | string>]
}>()

const keyword = ref('')
const selectedSet = computed(() => new Set(props.modelValue))

const selectedOptions = computed(() => {
  const byId = new Map(props.options.map((opt) => [opt.id, opt]))
  return props.modelValue
    .map((id) => byId.get(id))
    .filter((opt): opt is KotoTagOption => Boolean(opt))
})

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

function toggleFirstMatch() {
  if (props.disabled || !keyword.value.trim()) return
  const first = filteredList.value[0]
  if (first) toggle(first.id)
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
        @search="toggleFirstMatch"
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

    <div v-if="showSelectedBar && selectedOptions.length > 0" class="koto-tagselect-selected">
      <span v-for="opt in selectedOptions" :key="opt.id" class="koto-tag-selected-pill">
        <span>{{ opt.label }}</span>
        <button
          v-if="!disabled"
          type="button"
          class="koto-tag-selected-remove"
          :aria-label="`移除 ${opt.label}`"
          @click="toggle(opt.id)"
        >
          <X class="koto-icon-xs" />
        </button>
      </span>
    </div>

    <div class="koto-tagselect-list">
      <button
        v-for="(opt, idx) in filteredList"
        :key="opt.id"
        type="button"
        :disabled="disabled"
        :aria-pressed="selectedSet.has(opt.id)"
        :class="['koto-tag-chip', { 'is-selected': selectedSet.has(opt.id), 'is-enter-target': idx === 0 && Boolean(keyword.trim()) }]"
        @click="toggle(opt.id)"
      >
        <Check v-if="selectedSet.has(opt.id)" class="koto-icon-xs" />
        <span>{{ opt.label }}</span>
      </button>
      <p v-if="filteredList.length === 0" style="width: 100%; text-align: center; font-size: 12px; margin: 4px 0; color: var(--koto-muted);">
        {{ keyword.trim() ? noMatchText : emptyText }}
      </p>
    </div>
  </div>
</template>
