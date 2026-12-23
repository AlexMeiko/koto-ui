import { onUnmounted, watch, type Ref } from 'vue'

interface OverlayEntry {
  id: symbol
  onClose: () => void
}

const stack: OverlayEntry[] = []
let listenerAttached = false

function handleGlobalKeydown(ev: KeyboardEvent) {
  if (ev.key !== 'Escape' || stack.length === 0) return
  const top = stack[stack.length - 1]
  ev.stopPropagation()
  top.onClose()
}

function syncBodyOverflow() {
  if (typeof document === 'undefined') return
  document.body.style.overflow = stack.length > 0 ? 'hidden' : ''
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

/** 多层 Modal / Drawer / ConfirmDialog 的 Escape 栈与滚动锁 */
export function useOverlayStack(isOpen: Ref<boolean> | (() => boolean), onClose: () => void) {
  const id = Symbol('koto-overlay')

  const push = () => {
    const idx = stack.findIndex((e) => e.id === id)
    if (idx !== -1) stack.splice(idx, 1)
    stack.push({ id, onClose })
    attachListener()
    syncBodyOverflow()
  }

  const remove = () => {
    const idx = stack.findIndex((e) => e.id === id)
    if (idx !== -1) {
      stack.splice(idx, 1)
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
}

export function _resetOverlayStackForTest() {
  stack.splice(0, stack.length)
  syncBodyOverflow()
  detachListenerIfIdle()
}
