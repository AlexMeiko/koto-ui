<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useSlots } from 'vue'
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-vue-next'
import KotoButton from './KotoButton.vue'
import KotoModal from './KotoModal.vue'
import KotoSearchInput from './KotoSearchInput.vue'

export type KotoFilterMobileMode = 'sheet' | 'collapse' | 'scroll' | 'wrap'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    buttonLabel?: string
    hideButton?: boolean
    loading?: boolean
    buttonVariant?: 'default' | 'primary'
    clearable?: boolean
    /** 当前已生效的非空筛选条件数量，大于 0 时自动展示重置入口与移动端角标 */
    activeCount?: number
    /** 强制显示/隐藏重置按钮；留空时按 activeCount > 0 自动判断 */
    showReset?: boolean
    resetLabel?: string
    /** 移动端（< 640px）筛选项收纳方式：贴底抽屉 / 原地折叠 / 单行横滑 / 原样折行 */
    mobileMode?: KotoFilterMobileMode
    filterTitle?: string
    filterButtonLabel?: string
    applyLabel?: string
    /** collapse 模式下是否需要点击「应用筛选」才触发 search，默认即时生效 */
    manualApply?: boolean
    /** 输入防抖自动搜索毫秒数，0 表示仅回车或点击按钮触发 */
    debounceMs?: number
  }>(),
  {
    placeholder: '搜索关键词…',
    buttonLabel: '搜索',
    hideButton: false,
    loading: false,
    buttonVariant: 'default',
    clearable: true,
    activeCount: 0,
    showReset: undefined,
    resetLabel: '重置',
    mobileMode: 'sheet',
    filterTitle: '筛选条件',
    filterButtonLabel: '筛选',
    applyLabel: '应用筛选',
    manualApply: false,
    debounceMs: 0,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  search: []
  reset: []
  apply: []
}>()

const slots = useSlots()
const isMobile = ref(false)
const panelOpen = ref(false)
let mediaQuery: MediaQueryList | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const hasFilterSlot = computed(() => Boolean(slots.default))
const resolvedShowReset = computed(() =>
  props.showReset !== undefined ? props.showReset : props.activeCount > 0,
)
const useMobileChrome = computed(
  () => isMobile.value && hasFilterSlot.value && props.mobileMode !== 'wrap',
)

function syncMedia() {
  isMobile.value = Boolean(mediaQuery?.matches)
}

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mediaQuery = window.matchMedia('(max-width: 639px)')
    syncMedia()
    mediaQuery.addEventListener?.('change', syncMedia)
  }
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener?.('change', syncMedia)
  if (debounceTimer) clearTimeout(debounceTimer)
})

function triggerSearch() {
  if (props.loading) return
  emit('search')
}

function handleInput(val: string) {
  emit('update:modelValue', val)
  if (props.debounceMs > 0) {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      triggerSearch()
    }, props.debounceMs)
  }
}

function handleReset() {
  emit('update:modelValue', '')
  emit('reset')
}

function handleApplySheet() {
  panelOpen.value = false
  emit('apply')
  triggerSearch()
}

function handleResetSheet() {
  handleReset()
  panelOpen.value = false
}
</script>

<template>
  <div class="koto-filterbar">
    <div :class="['koto-filterbar-row', { 'is-mobile-compact': useMobileChrome }]">
      <KotoSearchInput
        class="koto-filterbar-search"
        :model-value="modelValue"
        :placeholder="placeholder"
        :clearable="clearable"
        size="sm"
        @update:model-value="handleInput"
        @search="triggerSearch"
      />

      <!-- Desktop inline or wrap mode: single-mount default slot -->
      <template v-if="!useMobileChrome">
        <slot />
        <KotoButton
          v-if="resolvedShowReset"
          size="sm"
          variant="secondary"
          class="koto-filterbar-reset"
          @click="handleReset"
        >
          <RotateCcw class="koto-icon-xs" />
          <span>{{ resetLabel }}</span>
          <span v-if="activeCount > 0" class="koto-filterbar-badge">{{ activeCount }}</span>
        </KotoButton>
        <KotoButton
          v-if="!hideButton"
          size="sm"
          :variant="buttonVariant === 'primary' ? 'primary' : 'secondary'"
          :loading="loading"
          @click="triggerSearch"
        >
          {{ buttonLabel }}
        </KotoButton>
        <slot name="actions" />
      </template>

      <!-- Mobile sheet / collapse trigger -->
      <template v-else-if="mobileMode === 'sheet' || mobileMode === 'collapse'">
        <KotoButton
          size="sm"
          :variant="activeCount > 0 || (mobileMode === 'collapse' && panelOpen) ? 'secondary' : 'secondary'"
          :class="['koto-filterbar-trigger', { 'is-active': activeCount > 0 || (mobileMode === 'collapse' && panelOpen) }]"
          :aria-expanded="panelOpen"
          @click="panelOpen = !panelOpen"
        >
          <SlidersHorizontal class="koto-icon-xs" />
          <span>{{ filterButtonLabel }}</span>
          <span v-if="activeCount > 0" class="koto-filterbar-badge">{{ activeCount }}</span>
          <ChevronUp v-if="mobileMode === 'collapse' && panelOpen" class="koto-icon-xs" />
          <ChevronDown v-else-if="mobileMode === 'collapse'" class="koto-icon-xs" />
        </KotoButton>
        <slot name="actions" />
      </template>

      <!-- Mobile scroll mode: fixed Reset right next to search box (never hidden at end of horizontal scroll!) -->
      <template v-else-if="mobileMode === 'scroll'">
        <KotoButton
          v-if="resolvedShowReset"
          size="sm"
          variant="secondary"
          class="koto-filterbar-reset"
          @click="handleReset"
        >
          <RotateCcw class="koto-icon-xs" />
          <span>{{ resetLabel }}</span>
          <span v-if="activeCount > 0" class="koto-filterbar-badge">{{ activeCount }}</span>
        </KotoButton>
        <slot name="actions" />
      </template>
    </div>

    <!-- Mobile collapse panel (no backdrop; symmetric bordered footer buttons) -->
    <div v-if="useMobileChrome && mobileMode === 'collapse' && panelOpen" class="koto-filterbar-collapse">
      <div class="koto-filterbar-collapse-fields">
        <slot />
      </div>
      <div class="koto-filterbar-collapse-foot">
        <span class="koto-filterbar-collapse-meta">
          {{ activeCount > 0 ? `已生效 ${activeCount} 项` : manualApply ? '选择后点击应用生效' : '修改条件后立即生效' }}
        </span>
        <div class="koto-filterbar-collapse-btns">
          <KotoButton v-if="resolvedShowReset" size="xs" variant="secondary" @click="handleReset">
            {{ resetLabel }}
          </KotoButton>
          <KotoButton v-if="manualApply" size="xs" variant="primary" :loading="loading" @click="handleApplySheet">
            {{ applyLabel }}
          </KotoButton>
          <KotoButton size="xs" variant="secondary" @click="panelOpen = false">
            收起
            <ChevronUp class="koto-icon-xs" />
          </KotoButton>
        </div>
      </div>
    </div>

    <!-- Mobile single-row horizontal scroll strip -->
    <div v-if="useMobileChrome && mobileMode === 'scroll'" class="koto-filterbar-scroll">
      <slot />
    </div>

    <!-- Optional active filter chips strip -->
    <div
      v-if="$slots.chips && (!useMobileChrome || mobileMode === 'sheet' || (mobileMode === 'collapse' && !panelOpen))"
      class="koto-filterbar-chips"
    >
      <slot name="chips" />
    </div>

    <!-- Mobile bottom-sheet drawer for sheet mode -->
    <KotoModal
      v-if="useMobileChrome && mobileMode === 'sheet'"
      :open="panelOpen"
      :title="filterTitle"
      size="sm"
      mobile-placement="sheet"
      @close="panelOpen = false"
    >
      <div class="koto-filterbar-sheet-fields">
        <slot />
      </div>
      <template #footer>
        <div class="koto-filterbar-sheet-foot">
          <KotoButton size="sm" variant="secondary" style="flex: 1;" @click="handleResetSheet">
            {{ resetLabel }}
          </KotoButton>
          <KotoButton size="sm" variant="primary" :loading="loading" style="flex: 2;" @click="handleApplySheet">
            {{ applyLabel }}
          </KotoButton>
        </div>
      </template>
    </KotoModal>
  </div>
</template>
