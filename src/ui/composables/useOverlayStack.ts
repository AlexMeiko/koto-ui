import { computed, onUnmounted, ref, watch, type ComputedRef, type Ref } from 'vue'

export interface KotoOverlayStackOptions {
  /** 是否锁定 document.body 滚动；Modal / Drawer / Lightbox 默认 true，Select / Popover 建议 false */
  lockScroll?: boolean
}

export interface KotoOverlayStackReturn {
  /** 当前弹层的动态 z-index（按打开顺序单调递增，并随全局 baseZIndex 响应式联动） */
  zIndex: Readonly<Ref<number>>
  /** 当前弹层是否位于栈顶 */
  isTop: Readonly<Ref<boolean>>
}

interface OverlayEntry {
  id: symbol
  onClose: () => void
  lockScroll: boolean
  order: number
}

const DEFAULT_BASE_Z_INDEX = 1000
const TOAST_Z_INDEX_OFFSET = 1000

const baseZIndex = ref(DEFAULT_BASE_Z_INDEX)
const stack: OverlayEntry[] = []
const topEntryId = ref<symbol | null>(null)
let listenerAttached = false
let bodyLockedByStack = false
let savedBodyOverflow = ''

function syncTopEntry() {
  topEntryId.value = stack.length > 0 ? stack[stack.length - 1].id : null
}

/** 设置全局弹层基准 z-index（有限非负整数），供未调用 app.use(KotoUI) 的按需引入场景直接配置 */
export function setKotoOverlayBaseZIndex(value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    return
  }
  baseZIndex.value = value
}

/** 读取当前全局弹层基准 z-index */
export function getKotoOverlayBaseZIndex(): number {
  return baseZIndex.value
}

/** 返回 Toast 容器专用响应高层级（始终高于常规弹窗与浮层） */
export function useKotoToastZIndex(): ComputedRef<number> {
  return computed(() => baseZIndex.value + TOAST_Z_INDEX_OFFSET)
}

function handleGlobalKeydown(ev: KeyboardEvent) {
  if (ev.key !== 'Escape' || ev.isComposing || ev.keyCode === 229 || stack.length === 0) return
  const top = stack[stack.length - 1]
  ev.stopPropagation()
  top.onClose()
}

function syncBodyOverflow() {
  if (typeof document === 'undefined') return
  const shouldLock = stack.some((e) => e.lockScroll)
  if (shouldLock && !bodyLockedByStack) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    bodyLockedByStack = true
  } else if (!shouldLock && bodyLockedByStack) {
    document.body.style.overflow = savedBodyOverflow
    savedBodyOverflow = ''
    bodyLockedByStack = false
  }
}

function attachListener() {
  if (listenerAttached || typeof window === 'undefined') return
  window.addEventListener('keydown', handleGlobalKeydown)
  listenerAttached = true
}

function detachListenerIfIdle() {
  if (!listenerAttached || stack.length > 0 || typeof window === 'undefined') return
  window.removeEventListener('keydown', handleGlobalKeydown)
  listenerAttached = false
}

/** 多层 Modal / Drawer / Lightbox / Select / Popover 的 Escape 栈、动态 z-index 与滚动锁管理 */
export function useOverlayStack(
  isOpen: Ref<boolean> | (() => boolean),
  onClose: () => void,
  options?: KotoOverlayStackOptions,
): KotoOverlayStackReturn {
  const id = Symbol('koto-overlay')
  const lockScroll = options?.lockScroll ?? true
  const order = ref(1)

  const push = () => {
    if (typeof window === 'undefined') return
    const idx = stack.findIndex((e) => e.id === id)
    if (idx !== -1) stack.splice(idx, 1)
    const nextOrder = stack.length > 0 ? stack[stack.length - 1].order + 1 : 1
    order.value = nextOrder
    stack.push({ id, onClose, lockScroll, order: nextOrder })
    syncTopEntry()
    attachListener()
    syncBodyOverflow()
  }

  const remove = () => {
    const idx = stack.findIndex((e) => e.id === id)
    if (idx !== -1) {
      stack.splice(idx, 1)
      syncTopEntry()
      syncBodyOverflow()
      detachListenerIfIdle()
    }
  }

  watch(
    isOpen,
    (open) => {
      if (open) push()
      else remove()
    },
    { immediate: true },
  )

  onUnmounted(remove)

  const zIndex = computed(() => baseZIndex.value + order.value)
  const isTop = computed(() => topEntryId.value === id)
  return { zIndex, isTop }
}

export function _resetOverlayStackForTest() {
  stack.splice(0, stack.length)
  topEntryId.value = null
  baseZIndex.value = DEFAULT_BASE_Z_INDEX
  if (typeof document !== 'undefined') {
    document.body.style.overflow = bodyLockedByStack ? savedBodyOverflow : ''
  }
  savedBodyOverflow = ''
  bodyLockedByStack = false
  detachListenerIfIdle()
}
