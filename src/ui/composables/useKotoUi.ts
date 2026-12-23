import { ref } from 'vue'

export type KotoToastType = 'info' | 'success' | 'warning' | 'error'

export interface KotoToastItem {
  id: number
  type: KotoToastType
  message: string
}

export interface KotoConfirmState {
  open: boolean
  title: string
  message: string
  confirmText: string
  cancelText: string
  danger: boolean
  resolve: ((ok: boolean) => void) | null
}

let nextToastId = 1
const MAX_TOASTS = 5

/**
 * 零 Pinia 依赖的全局 Toast 与 Promise 式 Confirm 控制器（不与宿主 Pinia store 冲突）。
 */
export function createKotoUiController() {
  const toasts = ref<KotoToastItem[]>([])
  const toastTimers = new Map<number, ReturnType<typeof setTimeout>>()
  const confirmState = ref<KotoConfirmState>({
    open: false,
    title: '确认操作',
    message: '',
    confirmText: '确认',
    cancelText: '取消',
    danger: false,
    resolve: null,
  })

  function dismiss(id: number) {
    const handle = toastTimers.get(id)
    if (handle !== undefined) {
      clearTimeout(handle)
      toastTimers.delete(id)
    }
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function notify(message: string, type: KotoToastType = 'info', duration = 3200) {
    const id = nextToastId++
    if (toasts.value.length >= MAX_TOASTS) {
      const oldest = toasts.value[0]
      if (oldest) dismiss(oldest.id)
    }
    toasts.value.push({ id, type, message })
    if (duration > 0) {
      toastTimers.set(id, setTimeout(() => dismiss(id), duration))
    }
  }

  const toast = {
    info: (m: string) => notify(m, 'info'),
    success: (m: string) => notify(m, 'success'),
    warning: (m: string) => notify(m, 'warning', 4500),
    error: (m: string) => notify(m, 'error', 5000),
  }

  function confirm(opts: {
    title?: string
    message: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
  }): Promise<boolean> {
    return new Promise((resolve) => {
      confirmState.value = {
        open: true,
        title: opts.title || '确认操作',
        message: opts.message,
        confirmText: opts.confirmText || '确认',
        cancelText: opts.cancelText || '取消',
        danger: Boolean(opts.danger),
        resolve,
      }
    })
  }

  function resolveConfirm(ok: boolean) {
    const fn = confirmState.value.resolve
    confirmState.value.open = false
    confirmState.value.resolve = null
    fn?.(ok)
  }

  return {
    toasts,
    confirmState,
    notify,
    dismiss,
    toast,
    confirm,
    resolveConfirm,
  }
}

export type KotoUiController = ReturnType<typeof createKotoUiController>

let sharedUi: KotoUiController | null = null

export function useKotoUi(): KotoUiController {
  if (!sharedUi) sharedUi = createKotoUiController()
  return sharedUi
}
