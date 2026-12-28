<script lang="ts">
export type KotoSelectCheckStyle = 'none' | 'checkbox' | 'check' | 'check-muted'
export type KotoSelectActionsPlacement = 'top' | 'bottom'

export interface KotoSelectOption<V extends string | number = string | number> {
  label: string
  value: V
  disabled?: boolean
  group?: string
  /** 额外参与关键字检索的隐式文本（如拼音、首字母、编码或英文别名） */
  searchText?: string
}

/** 按 multiple 与 v-model 值类型精准推导 change 事件的选项参数：多选为 T[]，单选及 null/undefined 为 T | null */
export type KotoSelectChangeOption<T, V, M extends boolean = false> =
  boolean extends M
    ? [Extract<V, ReadonlyArray<any>>] extends [never]
      ? T | T[] | null
      : [Exclude<V, null | undefined>] extends [ReadonlyArray<any>]
        ? T[]
        : T | T[] | null
    : [M] extends [true]
      ? T[]
      : [Extract<V, ReadonlyArray<any>>] extends [never]
        ? T | null
        : [Exclude<V, null | undefined>] extends [ReadonlyArray<any>]
          ? T[]
          : T | T[] | null

const appSelectCounters = new WeakMap<object, number>()

interface HighlightSegment {
  text: string
  matched: boolean
}

function splitSearchTokens(query: string): string[] {
  const raw = query.trim().toLowerCase()
  if (!raw) return []
  return Array.from(new Set(raw.split(/\s+/).filter(Boolean)))
}

function buildHighlightSegments(text: string, tokens: readonly string[]): HighlightSegment[] {
  if (!text || tokens.length === 0) return [{ text, matched: false }]
  const escaped = [...tokens]
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean)
  if (escaped.length === 0) return [{ text, matched: false }]

  const regex = new RegExp(escaped.join('|'), 'gi')
  const segments: HighlightSegment[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1
      continue
    }
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), matched: false })
    }
    segments.push({ text: match[0], matched: true })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), matched: false })
  }
  return segments.length > 0 ? segments : [{ text, matched: false }]
}
</script>

<script setup lang="ts" generic="T extends KotoSelectOption<any> = KotoSelectOption, M extends boolean = false, V extends string | number | ReadonlyArray<string | number> | null | undefined = boolean extends M ? T['value'] | Array<T['value']> | null : M extends true ? Array<T['value']> : T['value']">
import { computed, getCurrentInstance, inject, nextTick, ref, watch } from 'vue'
import { Check, ChevronDown, Minus, Search, X } from 'lucide-vue-next'
import { useFloatingPosition, type KotoFloatingPlacement } from '../composables/useFloatingPosition'
import { useImeComposition } from '../composables/useImeComposition'
import { useOverlayStack } from '../composables/useOverlayStack'
import { KOTO_LOADING_OVERLAY_KEY } from './KotoLoadingOverlay.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: V
    options: readonly T[]
    placeholder?: string
    size?: 'xs' | 'sm' | 'md'
    disabled?: boolean
    clearable?: boolean
    /** 开启多选模式（v-model 为值数组，点选保持弹层展开） */
    multiple?: M
    /** 多选模式下最少保留的已选项数量（默认 0） */
    minSelected?: number
    /** 多选模式下触发器内最多直显的已选标签数，超出折叠为 +N（默认 1；设为 0 时显示「已选 N 项」） */
    maxTagCount?: number
    /** 选中指示器样式预设：'none'（无选中态装饰）| 'check'（右侧主色勾）| 'check-muted'（右侧浅灰勾）| 'checkbox'（左侧复选框）；缺省时多选走 'check'、单选走 'none' */
    checkStyle?: KotoSelectCheckStyle
    /** 是否在下拉面板顶部展示关键字搜索框（默认 false） */
    searchable?: boolean
    /** 搜索框占位文案 */
    searchPlaceholder?: string
    /** 关键字搜索无匹配时的空态文案 */
    noMatchText?: string
    /** 自定义本地过滤函数；缺省按空格分词匹配 label / searchText / group */
    filterOption?: (option: T, query: string) => boolean
    /** 远程检索模式：关闭本地过滤，仅通过 @search 通知宿主更新 options（默认 false） */
    remote?: boolean
    /** 搜索命中时是否高亮默认选项文案中的关键词片段（默认 true） */
    highlightMatch?: boolean
    /** 多选模式下是否显示「全选当前 / 已选数 / 清空」快捷栏（默认 false） */
    showSelectAll?: boolean
    /** 快捷栏位置（默认 'top'，位于搜索框下方；也可设为 'bottom' 固定在面板底部） */
    selectAllPlacement?: KotoSelectActionsPlacement
    placement?: KotoFloatingPlacement
    /** 弹层宽度模式：'match'（默认，与触发器等宽）| 'auto'（min-width 对齐触发器并按内容适度撑开） */
    dropdownWidth?: 'auto' | 'match'
    emptyText?: string
    ariaLabel?: string
  }>(),
  {
    modelValue: undefined,
    placeholder: '请选择',
    size: 'md',
    disabled: false,
    clearable: false,
    minSelected: 0,
    maxTagCount: 1,
    checkStyle: undefined,
    searchable: false,
    searchPlaceholder: '搜索选项…',
    noMatchText: '无匹配选项',
    filterOption: undefined,
    remote: false,
    highlightMatch: true,
    showSelectAll: false,
    selectAllPlacement: 'top',
    placement: 'bottom-start',
    dropdownWidth: 'match',
    emptyText: '暂无选项',
    ariaLabel: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: V]
  change: [val: V, option: KotoSelectChangeOption<T, V, M>]
  search: [query: string]
  clear: []
}>()

defineSlots<{
  option?: (props: { option: T; selected: boolean; active: boolean }) => unknown
  selected?: (props: { option: T; options: T[] }) => unknown
  empty?: () => unknown
}>()

interface SelectSection {
  group: string | null
  items: Array<{ option: T; flatIndex: number }>
}

function createSelectScopeId(): string {
  const inst = getCurrentInstance()
  const appKey = inst?.appContext?.app
  const idPrefix = (inst?.appContext?.config as { idPrefix?: string } | undefined)?.idPrefix
  const prefix = idPrefix ? `${idPrefix}-` : ''
  if (appKey) {
    const next = (appSelectCounters.get(appKey) ?? 0) + 1
    appSelectCounters.set(appKey, next)
    return `${prefix}${next}`
  }
  return `${prefix}${inst?.uid ?? 0}`
}

const uid = createSelectScopeId()
const listboxId = `koto-select-listbox-${uid}`
const optionId = (idx: number) => `koto-select-opt-${uid}-${idx}`

const isMultiple = computed(
  () =>
    props.multiple === true
    || (props.multiple as unknown) === ''
    || (props.multiple as unknown) === 'multiple',
)
const ancestorLoading = inject(KOTO_LOADING_OVERLAY_KEY, null)
const effectiveDisabled = computed(() => props.disabled || Boolean(ancestorLoading?.value))

const triggerRef = ref<HTMLElement | null>(null)
const comboboxRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const activeIndex = ref(-1)
const searchQuery = ref('')

const searchTokens = computed(() => (props.searchable ? splitSearchTokens(searchQuery.value) : []))
const hasSearchQuery = computed(() => props.searchable && searchQuery.value.trim().length > 0)

function updateSearchQuery(next: string) {
  if (next === searchQuery.value) return
  searchQuery.value = next
  emit('search', next)
  activeIndex.value = findEdgeEnabledIndex(false)
  if (listRef.value) listRef.value.scrollTop = 0
}

const {
  isComposing: isSearchComposing,
  getDisplayValue: getSearchDisplayValue,
  onCompositionStart: onSearchCompositionStart,
  onCompositionUpdate: onSearchCompositionUpdate,
  onCompositionEnd: onSearchCompositionEnd,
  onCompositionBlur: onSearchCompositionBlur,
  reset: resetSearchIme,
  shouldSkipInput: shouldSkipSearchInput,
} = useImeComposition({
  elementRef: searchInputRef,
  getModelValue: () => searchQuery.value,
  onCommit: (ev) => {
    updateSearchQuery((ev.target as HTMLInputElement).value)
  },
})

function onSearchInput(ev: Event) {
  if (shouldSkipSearchInput(ev)) return
  updateSearchQuery((ev.target as HTMLInputElement).value)
}

function clearSearchQuery(focusInput = true) {
  resetSearchIme()
  if (searchQuery.value !== '') {
    updateSearchQuery('')
  }
  if (focusInput) searchInputRef.value?.focus()
}

// 全量映射 + 已选项缓存：动态替换 props.options（如 remote 检索）时，仍保留当前已选项的标签与 @change 对象
const allOptionMap = computed(() => new Map<string | number, T>(props.options.map((opt) => [opt.value, opt])))
const selectedOptionCache = new Map<string | number, T>()

function resolveOptionByValue(val: string | number): T | undefined {
  return allOptionMap.value.get(val) ?? selectedOptionCache.get(val)
}

const filteredOptions = computed<readonly T[]>(() => {
  if (!props.searchable || props.remote) return props.options
  const query = searchQuery.value
  if (!query.trim()) return props.options
  if (props.filterOption) {
    return props.options.filter((opt) => props.filterOption!(opt, query))
  }
  const tokens = searchTokens.value
  return props.options.filter((opt) => {
    const hay = `${opt.label} ${opt.searchText || ''} ${opt.group || ''}`.toLowerCase()
    return tokens.every((t) => hay.includes(t))
  })
})

const sections = computed<SelectSection[]>(() => {
  const source = filteredOptions.value
  const hasAnyGroup = source.some((o) => Boolean(o.group))
  if (!hasAnyGroup) {
    return [
      {
        group: null,
        items: source.map((option, flatIndex) => ({ option, flatIndex })),
      },
    ]
  }
  const byGroup = new Map<string, T[]>()
  const order: string[] = []
  for (const opt of source) {
    const key = opt.group || ''
    if (!byGroup.has(key)) {
      byGroup.set(key, [])
      order.push(key)
    }
    byGroup.get(key)!.push(opt)
  }
  const list: SelectSection[] = []
  let idx = 0
  for (const key of order) {
    const items = byGroup.get(key)!
    list.push({
      group: key || null,
      items: items.map((option) => ({ option, flatIndex: idx++ })),
    })
  }
  return list
})

const flatOptions = computed<T[]>(() => sections.value.flatMap((sec) => sec.items.map((item) => item.option)))

const selectedValues = computed<Array<T['value']>>(() => {
  if (!isMultiple.value) return []
  const raw = Array.isArray(props.modelValue)
    ? props.modelValue
    : props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
      ? [props.modelValue]
      : []
  return Array.from(new Set(raw)) as Array<T['value']>
})

function getActiveSelectedValues(): Set<string | number> {
  const activeVals = new Set<string | number>()
  if (isMultiple.value) {
    for (const v of selectedValues.value) activeVals.add(v)
  } else if (props.modelValue !== null && props.modelValue !== undefined) {
    activeVals.add(props.modelValue as string | number)
  }
  return activeVals
}

watch(
  [allOptionMap, isMultiple, selectedValues, () => props.modelValue],
  () => {
    for (const val of getActiveSelectedValues()) {
      const fresh = allOptionMap.value.get(val)
      if (fresh) selectedOptionCache.set(val, fresh)
    }
  },
  { immediate: true, flush: 'sync' },
)

// 待 props.options 与 props.modelValue 均完成同批补丁后再清理未选中缓存，避免 remote 单选关闭同步重置 options 时误删刚选中的项
watch(
  [allOptionMap, isMultiple, selectedValues, () => props.modelValue],
  () => {
    const activeVals = getActiveSelectedValues()
    for (const key of selectedOptionCache.keys()) {
      if (!activeVals.has(key)) selectedOptionCache.delete(key)
    }
  },
  { flush: 'post' },
)

const selectedOption = computed<T | null>(() => {
  if (isMultiple.value) return null
  if (props.modelValue === null || props.modelValue === undefined) return null
  return resolveOptionByValue(props.modelValue as string | number) ?? null
})

const selectedValueSet = computed(() => new Set<string | number>(selectedValues.value))

const selectedOptions = computed<T[]>(() => {
  if (!isMultiple.value) {
    return selectedOption.value ? [selectedOption.value] : []
  }
  return selectedValues.value
    .map((val) => resolveOptionByValue(val))
    .filter((opt): opt is T => Boolean(opt))
})

const effectiveMaxTags = computed(() => Math.max(0, props.maxTagCount))
const visibleTags = computed(() => selectedOptions.value.slice(0, effectiveMaxTags.value))
const overflowTagCount = computed(() => Math.max(0, selectedOptions.value.length - effectiveMaxTags.value))
const resolvedCheckStyle = computed<KotoSelectCheckStyle>(
  () => props.checkStyle ?? (isMultiple.value ? 'check' : 'none'),
)

function isOptionSelected(opt: T): boolean {
  if (isMultiple.value) return selectedValueSet.value.has(opt.value)
  return selectedOption.value?.value === opt.value
}

function getLabelSegments(label: string): HighlightSegment[] {
  if (!props.highlightMatch || !props.searchable || searchTokens.value.length === 0) {
    return [{ text: label, matched: false }]
  }
  return buildHighlightSegments(label, searchTokens.value)
}

const canClear = computed(() => {
  if (!props.clearable || effectiveDisabled.value) return false
  if (isMultiple.value) {
    return selectedValues.value.length > 0 && Math.max(0, props.minSelected) === 0
  }
  return props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
})

// 多选快捷栏状态（仅作用于当前过滤结果中的未禁用项，保留其他已选项并遵守 minSelected 约束）
const showActionsBar = computed(() => isMultiple.value && props.showSelectAll)
const enabledFilteredOptions = computed(() => flatOptions.value.filter((opt) => !opt.disabled))
const matchedSelectedCount = computed(
  () => enabledFilteredOptions.value.filter((opt) => selectedValueSet.value.has(opt.value)).length,
)
const allFilteredSelected = computed(
  () => enabledFilteredOptions.value.length > 0 && matchedSelectedCount.value === enabledFilteredOptions.value.length,
)
const someFilteredSelected = computed(
  () => matchedSelectedCount.value > 0 && !allFilteredSelected.value,
)
const canToggleSelectAll = computed(() => {
  if (effectiveDisabled.value || enabledFilteredOptions.value.length === 0) return false
  if (allFilteredSelected.value) {
    return selectedValues.value.length > Math.max(0, props.minSelected)
  }
  return true
})
const canClearInActions = computed(
  () => !effectiveDisabled.value && selectedValues.value.length > 0 && Math.max(0, props.minSelected) === 0,
)
const selectAllLabel = computed(() => {
  const count = enabledFilteredOptions.value.length
  if (allFilteredSelected.value) {
    return hasSearchQuery.value ? `取消全选当前 (${count})` : '取消全选'
  }
  return hasSearchQuery.value ? `全选当前 (${count})` : `全选 (${count})`
})

const resolvedEmptyText = computed(() => (hasSearchQuery.value ? props.noMatchText : props.emptyText))

function emitMultipleChange(next: Array<T['value']>) {
  const nextOpts = next.map((v) => resolveOptionByValue(v)).filter((o): o is T => Boolean(o))
  emit('update:modelValue', next as unknown as V)
  emit('change', next as unknown as V, nextOpts as unknown as KotoSelectChangeOption<T, V, M>)
}

function toggleSelectAllFiltered() {
  if (!canToggleSelectAll.value) return
  const enabled = enabledFilteredOptions.value
  const current = selectedValues.value
  const minSel = Math.max(0, props.minSelected)
  let next: Array<T['value']>
  if (allFilteredSelected.value) {
    const dropSet = new Set<string | number>(enabled.map((o) => o.value))
    const kept = current.filter((v) => !dropSet.has(v))
    if (kept.length >= minSel) {
      next = kept
    } else {
      // 保底保留最早选中的若干项以满足 minSelected
      const need = minSel - kept.length
      const fallback = current.filter((v) => dropSet.has(v)).slice(0, need)
      next = [...kept, ...fallback]
    }
  } else {
    const nextSet = new Set<string | number>(current)
    for (const opt of enabled) {
      selectedOptionCache.set(opt.value, opt)
      nextSet.add(opt.value)
    }
    next = Array.from(nextSet) as Array<T['value']>
  }
  emitMultipleChange(next)
  if (props.searchable) searchInputRef.value?.focus()
  else comboboxRef.value?.focus()
}

function clearSelectionFromActions() {
  if (!canClearInActions.value) return
  emitMultipleChange([])
  emit('clear')
  if (props.searchable) searchInputRef.value?.focus()
  else comboboxRef.value?.focus()
}

function findEdgeEnabledIndex(fromEnd: boolean): number {
  const opts = flatOptions.value
  if (opts.length === 0) return -1
  if (!fromEnd) {
    for (let i = 0; i < opts.length; i += 1) {
      if (!opts[i].disabled) return i
    }
    return -1
  }
  for (let i = opts.length - 1; i >= 0; i -= 1) {
    if (!opts[i].disabled) return i
  }
  return -1
}

function findNextEnabledIndex(start: number, step: 1 | -1): number {
  const opts = flatOptions.value
  const len = opts.length
  if (len === 0) return -1
  for (let i = 0; i < len; i += 1) {
    const idx = ((start + i * step) % len + len) % len
    if (!opts[idx].disabled) return idx
  }
  return -1
}

function scrollActiveIntoView() {
  if (activeIndex.value < 0 || typeof document === 'undefined') return
  const target = document.getElementById(optionId(activeIndex.value))
  target?.scrollIntoView?.({ block: 'nearest' })
}

function openDropdown(preferEnd = false) {
  if (effectiveDisabled.value || isOpen.value) return
  isOpen.value = true
  const firstSelected = selectedOptions.value[0]
  const selIdx = firstSelected ? flatOptions.value.indexOf(firstSelected) : -1
  if (selIdx !== -1 && !flatOptions.value[selIdx]?.disabled) {
    activeIndex.value = selIdx
  } else {
    activeIndex.value = findEdgeEnabledIndex(preferEnd)
  }
  void nextTick(() => {
    if (props.searchable) {
      searchInputRef.value?.focus({ preventScroll: true })
    }
    scrollActiveIntoView()
  })
}

function closeDropdown() {
  if (!isOpen.value) return
  isOpen.value = false
  activeIndex.value = -1
  resetSearchIme()
  if (searchQuery.value !== '') {
    searchQuery.value = ''
    emit('search', '')
  }
}

function toggleDropdown() {
  if (effectiveDisabled.value) return
  if (isOpen.value) closeDropdown()
  else openDropdown()
}

function selectOption(opt: T) {
  if (effectiveDisabled.value || opt.disabled) return
  if (isMultiple.value) {
    const current = selectedValues.value
    const exists = selectedValueSet.value.has(opt.value)
    let next: Array<T['value']>
    if (exists) {
      if (current.length <= Math.max(0, props.minSelected)) return
      next = current.filter((v) => v !== opt.value)
    } else {
      selectedOptionCache.set(opt.value, opt)
      next = [...current, opt.value]
    }
    emitMultipleChange(next)
    if (props.searchable) searchInputRef.value?.focus()
    else comboboxRef.value?.focus()
    return
  }
  selectedOptionCache.set(opt.value, opt)
  emit('update:modelValue', opt.value as V)
  emit('change', opt.value as V, opt as unknown as KotoSelectChangeOption<T, V, M>)
  closeDropdown()
  comboboxRef.value?.focus()
}

function handleClear() {
  if (!canClear.value) return
  if (isMultiple.value) {
    emitMultipleChange([])
  } else {
    emit('update:modelValue', null as V)
    emit('change', null as V, null as unknown as KotoSelectChangeOption<T, V, M>)
  }
  emit('clear')
  closeDropdown()
  comboboxRef.value?.focus()
}

function handleKeydown(ev: KeyboardEvent) {
  if (effectiveDisabled.value || ev.isComposing || ev.keyCode === 229) return
  if (ev.key === 'ArrowDown') {
    ev.preventDefault()
    if (!isOpen.value) {
      openDropdown(false)
      return
    }
    activeIndex.value =
      activeIndex.value < 0
        ? findEdgeEnabledIndex(false)
        : findNextEnabledIndex(activeIndex.value + 1, 1)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'ArrowUp') {
    ev.preventDefault()
    if (!isOpen.value) {
      openDropdown(true)
      return
    }
    activeIndex.value =
      activeIndex.value < 0
        ? findEdgeEnabledIndex(true)
        : findNextEnabledIndex(activeIndex.value - 1, -1)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'Home' && isOpen.value) {
    ev.preventDefault()
    activeIndex.value = findEdgeEnabledIndex(false)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'End' && isOpen.value) {
    ev.preventDefault()
    activeIndex.value = findEdgeEnabledIndex(true)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault()
    if (!isOpen.value) {
      openDropdown(false)
      return
    }
    const activeOpt = activeIndex.value >= 0 ? flatOptions.value[activeIndex.value] : undefined
    if (activeOpt && !activeOpt.disabled) {
      selectOption(activeOpt)
    }
    return
  }
  if (ev.key === 'Escape' && isOpen.value && isTop.value) {
    ev.preventDefault()
    ev.stopPropagation()
    closeDropdown()
    return
  }
  if (ev.key === 'Tab' && isOpen.value) {
    closeDropdown()
  }
}

function handleSearchKeydown(ev: KeyboardEvent) {
  if (effectiveDisabled.value) return
  if (isSearchComposing.value || ev.isComposing || ev.keyCode === 229) {
    // 组合态下按 Esc 拦截冒泡，防止外层弹层栈误关下拉框
    if (ev.key === 'Escape') ev.stopPropagation()
    return
  }
  if (ev.key === 'ArrowDown') {
    ev.preventDefault()
    activeIndex.value =
      activeIndex.value < 0
        ? findEdgeEnabledIndex(false)
        : findNextEnabledIndex(activeIndex.value + 1, 1)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'ArrowUp') {
    ev.preventDefault()
    activeIndex.value =
      activeIndex.value < 0
        ? findEdgeEnabledIndex(true)
        : findNextEnabledIndex(activeIndex.value - 1, -1)
    void nextTick(scrollActiveIntoView)
    return
  }
  if (ev.key === 'Enter') {
    ev.preventDefault()
    const activeOpt = activeIndex.value >= 0 ? flatOptions.value[activeIndex.value] : undefined
    if (activeOpt && !activeOpt.disabled) {
      selectOption(activeOpt)
    }
    return
  }
  if (ev.key === 'Escape' && isOpen.value && isTop.value) {
    ev.preventDefault()
    ev.stopPropagation()
    if (searchQuery.value.length > 0) {
      clearSearchQuery(true)
    } else {
      closeDropdown()
      comboboxRef.value?.focus()
    }
  }
}

function getPanelTabbables(): HTMLElement[] {
  if (!panelRef.value) return []
  return Array.from(
    panelRef.value.querySelectorAll<HTMLElement>(
      'input:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.tabIndex >= 0)
}

function handlePanelKeydown(ev: KeyboardEvent) {
  if (!isOpen.value || effectiveDisabled.value) return
  if (ev.key === 'Escape' && !ev.defaultPrevented && isTop.value) {
    if (isSearchComposing.value || ev.isComposing || ev.keyCode === 229) {
      ev.stopPropagation()
      return
    }
    ev.preventDefault()
    ev.stopPropagation()
    closeDropdown()
    comboboxRef.value?.focus()
    return
  }
  if (ev.key === 'Tab') {
    const tabbables = getPanelTabbables()
    const target = ev.target as HTMLElement | null
    const idx = target ? tabbables.indexOf(target) : -1
    const canStayInPanel = ev.shiftKey
      ? idx > 0
      : idx >= 0 && idx < tabbables.length - 1
    if (!canStayInPanel) {
      // 越过 Teleport 浮层边界时先同步还原焦点至触发器，让浏览器原生 Tab 落到真实的相邻表单项
      comboboxRef.value?.focus()
      closeDropdown()
    }
  }
}

watch(effectiveDisabled, (disabled) => {
  if (disabled && isOpen.value) closeDropdown()
})

watch(
  () => props.searchable,
  (enabled) => {
    if (!enabled && searchQuery.value !== '') {
      resetSearchIme()
      searchQuery.value = ''
      emit('search', '')
    }
  },
)

watch(flatOptions, (opts) => {
  if (!isOpen.value) return
  if (activeIndex.value < 0 || activeIndex.value >= opts.length || opts[activeIndex.value]?.disabled) {
    activeIndex.value = findEdgeEnabledIndex(false)
  }
})

const { zIndex, isTop } = useOverlayStack(isOpen, closeDropdown, { lockScroll: false })
const { floatingStyle, actualPlacement, updatePosition } = useFloatingPosition(
  triggerRef,
  panelRef,
  isOpen,
  {
    placement: () => props.placement,
    offset: 4,
    widthMode: () => (props.dropdownWidth === 'match' ? 'match' : 'min-match'),
    maxHeight: 'var(--koto-select-max-height, 260px)',
    closeOnOutsideClick: () => isTop.value,
    onClose: closeDropdown,
  },
)

defineExpose({
  focus: () => comboboxRef.value?.focus(),
  open: openDropdown,
  close: closeDropdown,
  updatePosition,
})
</script>

<template>
  <div
    ref="triggerRef"
    :class="['koto-select-wrap', `koto-select--${size}`, { 'is-open': isOpen, 'is-disabled': effectiveDisabled, 'has-clear': canClear }]"
  >
    <button
      ref="comboboxRef"
      type="button"
      role="combobox"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      :aria-controls="listboxId"
      :aria-activedescendant="isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined"
      :aria-label="ariaLabel || placeholder"
      :disabled="effectiveDisabled"
      class="koto-select-trigger"
      @click="toggleDropdown"
      @keydown="handleKeydown"
    >
      <span :class="['koto-select-value', { 'is-placeholder': selectedOptions.length === 0 }]">
        <slot
          v-if="selectedOptions.length > 0"
          name="selected"
          :option="selectedOptions[0]"
          :options="selectedOptions"
        >
          <span v-if="isMultiple" class="koto-select-tags">
            <template v-if="effectiveMaxTags > 0">
              <span
                v-for="opt in visibleTags"
                :key="`${typeof opt.value}:${String(opt.value)}`"
                class="koto-select-tag"
                :title="opt.label"
              >
                {{ opt.label }}
              </span>
              <span v-if="overflowTagCount > 0" class="koto-select-tag-more">+{{ overflowTagCount }}</span>
            </template>
            <span v-else class="koto-select-tag">已选 {{ selectedOptions.length }} 项</span>
          </span>
          <template v-else>{{ selectedOptions[0].label }}</template>
        </slot>
        <template v-else>{{ placeholder }}</template>
      </span>
      <ChevronDown :class="['koto-icon-sm', 'koto-select-chevron', { 'is-open': isOpen }]" />
    </button>

    <button
      v-if="canClear"
      type="button"
      class="koto-input-action koto-select-clear"
      aria-label="清空选择"
      @mousedown.prevent.stop
      @click.stop="handleClear"
    >
      <X class="koto-icon-xs" />
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="panelRef"
        :data-placement="actualPlacement"
        :class="[
          'koto-floating-panel',
          'koto-select-dropdown',
          {
            'is-auto-width': dropdownWidth === 'auto',
            'is-multiple': isMultiple,
            'is-searchable': searchable,
          },
        ]"
        :style="[floatingStyle, { zIndex }]"
        @keydown="handlePanelKeydown"
      >
        <div v-if="searchable" class="koto-select-search">
          <div class="koto-select-search-box">
            <Search class="koto-icon-xs koto-select-search-icon" aria-hidden="true" />
            <input
              ref="searchInputRef"
              type="text"
              class="koto-select-search-input"
              autocomplete="off"
              aria-autocomplete="list"
              :aria-controls="listboxId"
              :aria-activedescendant="activeIndex >= 0 ? optionId(activeIndex) : undefined"
              :aria-label="searchPlaceholder"
              :placeholder="searchPlaceholder"
              :value="getSearchDisplayValue()"
              @compositionstart="onSearchCompositionStart"
              @compositionupdate="onSearchCompositionUpdate"
              @compositionend="onSearchCompositionEnd"
              @blur="onSearchCompositionBlur"
              @input="onSearchInput"
              @keydown="handleSearchKeydown"
            />
            <button
              v-if="searchQuery.length > 0"
              type="button"
              tabindex="-1"
              class="koto-input-action koto-select-search-clear"
              aria-label="清空关键词"
              @mousedown.prevent
              @click="clearSearchQuery(true)"
            >
              <X class="koto-icon-xs" />
            </button>
          </div>
        </div>

        <div
          v-if="showActionsBar && selectAllPlacement === 'top'"
          class="koto-select-actions koto-select-actions--top"
        >
          <button
            type="button"
            class="koto-select-action-btn"
            :disabled="!canToggleSelectAll"
            @mousedown.prevent
            @click="toggleSelectAllFiltered"
          >
            <span
              :class="[
                'koto-select-checkbox',
                { 'is-checked': allFilteredSelected, 'is-indeterminate': someFilteredSelected },
              ]"
              aria-hidden="true"
            >
              <Check v-if="allFilteredSelected" :size="11" :stroke-width="3" />
              <Minus v-else-if="someFilteredSelected" :size="11" :stroke-width="3" />
            </span>
            <span>{{ selectAllLabel }}</span>
          </button>
          <div class="koto-select-action-right">
            <span class="koto-select-action-count">已选 {{ selectedValues.length }}</span>
            <button
              type="button"
              class="koto-select-action-btn is-muted"
              :disabled="!canClearInActions"
              @mousedown.prevent
              @click="clearSelectionFromActions"
            >
              清空
            </button>
          </div>
        </div>

        <div
          :id="listboxId"
          ref="listRef"
          role="listbox"
          data-koto-floating-scroll
          :aria-multiselectable="isMultiple ? 'true' : undefined"
          :aria-label="ariaLabel || placeholder"
          class="koto-select-list"
        >
          <template v-if="flatOptions.length > 0">
            <template v-for="(sec, sIdx) in sections" :key="sec.group ?? `sec-${sIdx}`">
              <div v-if="sec.group" class="koto-select-group-label" role="presentation">
                {{ sec.group }}
              </div>
              <div v-else-if="sIdx > 0" class="koto-select-divider" role="separator" />
              <div
                v-for="{ option, flatIndex } in sec.items"
                :id="optionId(flatIndex)"
                :key="`${typeof option.value}:${String(option.value)}`"
                role="option"
                :aria-selected="isOptionSelected(option)"
                :aria-disabled="option.disabled ? 'true' : undefined"
                :title="option.label"
                :class="[
                  'koto-select-option',
                  {
                    'is-selected': isOptionSelected(option) && resolvedCheckStyle !== 'none',
                    'is-active': activeIndex === flatIndex,
                    'is-disabled': Boolean(option.disabled),
                  },
                ]"
                @mousedown.prevent
                @mouseenter="!option.disabled && (activeIndex = flatIndex)"
                @click="selectOption(option)"
              >
                <span
                  v-if="resolvedCheckStyle === 'checkbox'"
                  :class="['koto-select-checkbox', { 'is-checked': isOptionSelected(option) }]"
                  aria-hidden="true"
                >
                  <Check v-if="isOptionSelected(option)" :size="11" :stroke-width="3" />
                </span>
                <span class="koto-select-option-label">
                  <slot
                    name="option"
                    :option="option"
                    :selected="isOptionSelected(option)"
                    :active="activeIndex === flatIndex"
                  >
                    <template
                      v-for="(seg, segIdx) in getLabelSegments(option.label)"
                      :key="segIdx"
                    >
                      <mark v-if="seg.matched" class="koto-select-highlight">{{ seg.text }}</mark>
                      <template v-else>{{ seg.text }}</template>
                    </template>
                  </slot>
                </span>
                <span
                  v-if="resolvedCheckStyle === 'check' || resolvedCheckStyle === 'check-muted'"
                  class="koto-select-check-slot"
                  aria-hidden="true"
                >
                  <Check
                    v-if="isOptionSelected(option)"
                    :size="15"
                    :stroke-width="2.6"
                    :class="['koto-select-check', { 'koto-select-check--muted': resolvedCheckStyle === 'check-muted' }]"
                  />
                </span>
              </div>
            </template>
          </template>
          <div v-else class="koto-select-empty">
            <slot name="empty">{{ resolvedEmptyText }}</slot>
          </div>
        </div>

        <div
          v-if="showActionsBar && selectAllPlacement === 'bottom'"
          class="koto-select-actions koto-select-actions--bottom"
        >
          <button
            type="button"
            class="koto-select-action-btn"
            :disabled="!canToggleSelectAll"
            @mousedown.prevent
            @click="toggleSelectAllFiltered"
          >
            <span
              :class="[
                'koto-select-checkbox',
                { 'is-checked': allFilteredSelected, 'is-indeterminate': someFilteredSelected },
              ]"
              aria-hidden="true"
            >
              <Check v-if="allFilteredSelected" :size="11" :stroke-width="3" />
              <Minus v-else-if="someFilteredSelected" :size="11" :stroke-width="3" />
            </span>
            <span>{{ selectAllLabel }}</span>
          </button>
          <div class="koto-select-action-right">
            <span class="koto-select-action-count">已选 {{ selectedValues.length }}</span>
            <button
              type="button"
              class="koto-select-action-btn is-muted"
              :disabled="!canClearInActions"
              @mousedown.prevent
              @click="clearSelectionFromActions"
            >
              清空
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
