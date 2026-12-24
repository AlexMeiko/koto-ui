<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { useFloatingPosition, type KotoFloatingPlacement } from '../composables/useFloatingPosition'
import { useOverlayStack } from '../composables/useOverlayStack'
import { KOTO_LOADING_OVERLAY_KEY } from './KotoLoadingOverlay.vue'

const props = withDefaults(
  defineProps<{
    /** 受控展开状态；未传入时在 trigger="click" 下由组件内部自控 */
    open?: boolean
    placement?: KotoFloatingPlacement
    width?: string | number
    offset?: number
    trigger?: 'click' | 'manual'
    disabled?: boolean
    panelClass?: string
  }>(),
  {
    open: undefined,
    placement: 'bottom-start',
    width: undefined,
    offset: 6,
    trigger: 'click',
    disabled: false,
    panelClass: '',
  },
)

const emit = defineEmits<{
  'update:open': [val: boolean]
  open: []
  close: []
}>()

const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const innerOpen = ref(false)

const ancestorLoading = inject(KOTO_LOADING_OVERLAY_KEY, null)
const effectiveDisabled = computed(() => props.disabled || Boolean(ancestorLoading?.value))
const isControlled = computed(() => props.open !== undefined)
const isOpen = computed(() => !effectiveDisabled.value && (isControlled.value ? Boolean(props.open) : innerOpen.value))

const handledClickEvents = new WeakSet<Event>()
let activeClickEvent: Event | null = null
let activeClickTimer: ReturnType<typeof setTimeout> | null = null

function clearActiveClick() {
  activeClickEvent = null
  if (activeClickTimer !== null) {
    clearTimeout(activeClickTimer)
    activeClickTimer = null
  }
}

function onTriggerClickCapture(ev: MouseEvent) {
  clearActiveClick()
  activeClickEvent = ev
  activeClickTimer = setTimeout(() => {
    if (activeClickEvent === ev) {
      activeClickEvent = null
      activeClickTimer = null
    }
  }, 0)
}

function setOpen(next: boolean) {
  if (next && effectiveDisabled.value) return
  if (!isControlled.value) innerOpen.value = next
  emit('update:open', next)
  if (next) emit('open')
  else emit('close')
}

function openPopover(ev?: Event) {
  const targetEvent = ev instanceof Event ? ev : activeClickEvent
  if (targetEvent) handledClickEvents.add(targetEvent)
  if (isOpen.value || effectiveDisabled.value) return
  setOpen(true)
}

function closePopover(ev?: Event) {
  const targetEvent = ev instanceof Event ? ev : activeClickEvent
  if (targetEvent) handledClickEvents.add(targetEvent)
  if (!isOpen.value) return
  setOpen(false)
}

function togglePopover(ev?: Event) {
  const targetEvent = ev instanceof Event ? ev : activeClickEvent
  if (targetEvent) handledClickEvents.add(targetEvent)
  if (effectiveDisabled.value) return
  setOpen(!isOpen.value)
}

function handleTriggerClick(ev: MouseEvent) {
  if (activeClickEvent === ev) clearActiveClick()
  if (handledClickEvents.has(ev)) return
  if (panelRef.value && ev.target instanceof Node && panelRef.value.contains(ev.target)) return
  if (effectiveDisabled.value || props.trigger !== 'click') return
  setOpen(!isOpen.value)
}

onBeforeUnmount(clearActiveClick)

watch(effectiveDisabled, (disabled) => {
  if (disabled && (innerOpen.value || props.open)) {
    if (!isControlled.value) innerOpen.value = false
    emit('update:open', false)
    emit('close')
  }
})

const { zIndex, isTop } = useOverlayStack(isOpen, closePopover, { lockScroll: false })
const { floatingStyle, actualPlacement, updatePosition } = useFloatingPosition(
  triggerRef,
  panelRef,
  isOpen,
  {
    placement: () => props.placement,
    offset: () => props.offset,
    width: () => props.width,
    widthMode: 'auto',
    closeOnOutsideClick: () => isTop.value,
    onClose: closePopover,
  },
)

defineExpose({
  open: openPopover,
  close: closePopover,
  toggle: togglePopover,
  updatePosition,
})
</script>

<template>
  <span ref="triggerRef" class="koto-popover-trigger" @click.capture="onTriggerClickCapture" @click="handleTriggerClick">
    <slot name="reference" :open="isOpen" :toggle="togglePopover" :close="closePopover" />
    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="panelRef"
        :class="['koto-floating-panel', 'koto-popover-panel', panelClass]"
        :data-placement="actualPlacement"
        :style="[floatingStyle, { zIndex }]"
      >
        <slot :close="closePopover" />
      </div>
    </Teleport>
  </span>
</template>
