import { computed, onBeforeUnmount, ref, type Ref } from 'vue'

export interface UseSplitPaneOptions {
  storageKey: string
  defaultRatio?: number
  minRatio?: number
  maxRatio?: number
  minRightPx?: number
  minLeftPx?: number
  disabled?: () => boolean
}

export function useSplitPane(containerEl: Ref<HTMLElement | null>, opts: UseSplitPaneOptions) {
  const defaultRatio = opts.defaultRatio ?? 0.44
  const minRatio = opts.minRatio ?? 0.24
  const maxRatio = opts.maxRatio ?? 0.64
  const minRightPx = opts.minRightPx ?? 320
  const minLeftPx = opts.minLeftPx ?? 360

  function loadRatio(): number {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(opts.storageKey) : null
      const n = raw ? Number(raw) : NaN
      if (Number.isFinite(n) && n >= minRatio && n <= maxRatio) return n
    } catch {
      // ignore
    }
    return defaultRatio
  }

  function saveRatio(val: number) {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(opts.storageKey, val.toFixed(3))
    } catch {
      // ignore
    }
  }

  const ratio = ref(loadRatio())
  const isResizing = ref(false)

  const widthStyle = computed(() => {
    const pct = Math.round(ratio.value * 1000) / 10
    return `clamp(${minRightPx}px, ${pct}%, ${Math.round(maxRatio * 100)}%)`
  })

  function onMove(ev: PointerEvent) {
    if (!isResizing.value || !containerEl.value) return
    const rect = containerEl.value.getBoundingClientRect()
    if (rect.width <= 0) return
    const maxRight = Math.max(minRightPx, Math.min(rect.width * maxRatio, rect.width - minLeftPx))
    const desired = Math.max(minRightPx, Math.min(maxRight, rect.right - ev.clientX))
    ratio.value = desired / rect.width
  }

  function stopDrag() {
    if (!isResizing.value) return
    isResizing.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', stopDrag)
    window.removeEventListener('pointercancel', stopDrag)
    saveRatio(ratio.value)
  }

  function onPointerDown(ev: PointerEvent) {
    if (opts.disabled?.()) return
    ev.preventDefault()
    isResizing.value = true
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)
  }

  function resetRatio() {
    ratio.value = defaultRatio
    saveRatio(defaultRatio)
  }

  onBeforeUnmount(stopDrag)

  return { ratio, isResizing, widthStyle, onPointerDown, resetRatio, stopDrag }
}
