<script lang="ts">
export type KotoSelectCheckStyle = 'checkbox' | 'check' | 'check-muted'

export interface KotoSelectOption<V extends string | number = string | number> {
  label: string
  value: V
  disabled?: boolean
  group?: string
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
</script>

<script setup lang="ts" generic="T extends KotoSelectOption<any> = KotoSelectOption, M extends boolean = false, V extends string | number | ReadonlyArray<string | number> | null | undefined = boolean extends M ? T['value'] | Array<T['value']> | null : M extends true ? Array<T['value']> : T['value']">
import { computed, getCurrentInstance, inject, nextTick, ref, watch } from 'vue'
import { Check, ChevronDown, X } from 'lucide-vue-next'
import { useFloatingPosition, type KotoFloatingPlacement } from '../composables/useFloatingPosition'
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
    /** 选中指示器样式预设：'checkbox'（左侧复选框）| 'check'（右侧主色勾）| 'check-muted'（右侧浅灰勾）；缺省时多选走 'checkbox'、单选走 'check' */
    checkStyle?: KotoSelectCheckStyle
    placement?: KotoFloatingPlacement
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
    placement: 'bottom-start',
    dropdownWidth: 'auto',
    emptyText: '暂无选项',
    ariaLabel: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [val: V]
  change: [val: V, option: KotoSelectChangeOption<T, V, M>]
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
const isOpen = ref(false)
const activeIndex = ref(-1)

const sections = computed<SelectSection[]>(() => {
  const hasAnyGroup = props.options.some((o) => Boolean(o.group))
  if (!hasAnyGroup) {
    return [
      {
        group: null,
        items: props.options.map((option, flatIndex) => ({ option, flatIndex })),
      },
    ]
  }
  const byGroup = new Map<string, T[]>()
  const order: string[] = []
  for (const opt of props.options) {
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

const selectedOption = computed<T | null>(() => {
  if (isMultiple.value) return null
  if (props.modelValue === null || props.modelValue === undefined || props.modelValue === '') {
    const exactEmpty = flatOptions.value.find((opt) => opt.value === props.modelValue)
    return exactEmpty ?? null
  }
  return flatOptions.value.find((opt) => opt.value === props.modelValue) ?? null
})

const selectedValues = computed<Array<T['value']>>(() => {
  if (!isMultiple.value) return []
  const raw = Array.isArray(props.modelValue)
    ? props.modelValue
    : props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
      ? [props.modelValue]
      : []
  return Array.from(new Set(raw)) as Array<T['value']>
})

const selectedValueSet = computed(() => new Set<string | number>(selectedValues.value))

const selectedOptions = computed<T[]>(() => {
  if (!isMultiple.value) {
    return selectedOption.value ? [selectedOption.value] : []
  }
  const byVal = new Map<string | number, T>(flatOptions.value.map((opt) => [opt.value, opt]))
  return selectedValues.value
    .map((val) => byVal.get(val))
    .filter((opt): opt is T => Boolean(opt))
})

const effectiveMaxTags = computed(() => Math.max(0, props.maxTagCount))
const visibleTags = computed(() => selectedOptions.value.slice(0, effectiveMaxTags.value))
const overflowTagCount = computed(() => Math.max(0, selectedOptions.value.length - effectiveMaxTags.value))
const resolvedCheckStyle = computed<KotoSelectCheckStyle>(
  () => props.checkStyle ?? (isMultiple.value ? 'checkbox' : 'check'),
)

function isOptionSelected(opt: T): boolean {
  if (isMultiple.value) return selectedValueSet.value.has(opt.value)
  return selectedOption.value?.value === opt.value
}

const canClear = computed(() => {
  if (!props.clearable || effectiveDisabled.value) return false
  if (isMultiple.value) {
    return selectedValues.value.length > 0 && Math.max(0, props.minSelected) === 0
  }
  return props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
})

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
  void nextTick(scrollActiveIntoView)
}

function closeDropdown() {
  if (!isOpen.value) return
  isOpen.value = false
  activeIndex.value = -1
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
      next = [...current, opt.value]
    }
    const byVal = new Map<string | number, T>(flatOptions.value.map((o) => [o.value, o]))
    const nextOpts = next.map((v) => byVal.get(v)).filter((o): o is T => Boolean(o))
    emit('update:modelValue', next as unknown as V)
    emit('change', next as unknown as V, nextOpts as unknown as KotoSelectChangeOption<T, V, M>)
    comboboxRef.value?.focus()
    return
  }
  emit('update:modelValue', opt.value as V)
  emit('change', opt.value as V, opt as unknown as KotoSelectChangeOption<T, V, M>)
  closeDropdown()
  comboboxRef.value?.focus()
}

function handleClear() {
  if (!canClear.value) return
  if (isMultiple.value) {
    emit('update:modelValue', [] as unknown as V)
    emit('change', [] as unknown as V, [] as unknown as KotoSelectChangeOption<T, V, M>)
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

watch(effectiveDisabled, (disabled) => {
  if (disabled && isOpen.value) closeDropdown()
})

watch(
  () => flatOptions.value.length,
  (len) => {
    if (activeIndex.value >= len) activeIndex.value = findEdgeEnabledIndex(false)
  },
)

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
        :id="listboxId"
        ref="panelRef"
        role="listbox"
        :aria-multiselectable="isMultiple ? 'true' : undefined"
        :aria-label="ariaLabel || placeholder"
        :data-placement="actualPlacement"
        :class="['koto-floating-panel', 'koto-select-dropdown', { 'is-auto-width': dropdownWidth === 'auto', 'is-multiple': isMultiple }]"
        :style="[floatingStyle, { zIndex }]"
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
              :class="[
                'koto-select-option',
                {
                  'is-selected': isOptionSelected(option),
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
                  {{ option.label }}
                </slot>
              </span>
              <Check
                v-if="resolvedCheckStyle !== 'checkbox' && isOptionSelected(option)"
                :size="15"
                :stroke-width="2.6"
                :class="['koto-select-check', { 'koto-select-check--muted': resolvedCheckStyle === 'check-muted' }]"
              />
            </div>
          </template>
        </template>
        <div v-else class="koto-select-empty">
          <slot name="empty">{{ emptyText }}</slot>
        </div>
      </div>
    </Teleport>
  </div>
</template>
