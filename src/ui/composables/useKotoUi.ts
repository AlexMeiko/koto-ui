import { ref } from 'vue'

export type KotoToastType = 'info' | 'success' | 'warning' | 'error'

export interface KotoToastItem {
  id: number
  type: KotoToastType
  message: string
}

export type KotoDialogMode = 'confirm' | 'prompt' | 'choose'

export interface KotoConfirmOptions {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  closeOnBackdrop?: boolean
}

export interface KotoPromptOptions {
  title?: string
  message?: string
  label?: string
  placeholder?: string
  defaultValue?: string
  inputType?: string
  maxlength?: number
  confirmText?: string
  cancelText?: string
  closeOnBackdrop?: boolean
  validator?: (value: string) => string | void | null | undefined | Promise<string | void | null | undefined>
}

export interface KotoChooseAction<T extends string = string> {
  label: string
  value: T
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  disabled?: boolean
}

export interface KotoChooseOptions<T extends string = string> {
  title?: string
  message: string
  actions: KotoChooseAction<T>[]
  closeOnBackdrop?: boolean
}

export interface KotoConfirmState {
  open: boolean
  seq: number
  mode: KotoDialogMode
  title: string
  message: string
  confirmText: string
  cancelText: string
  danger: boolean
  closeOnBackdrop: boolean
  label: string
  placeholder: string
  defaultValue: string
  inputType: string
  maxlength?: number
  validator?: KotoPromptOptions['validator']
  actions: KotoChooseAction[]
  resolve: ((result: unknown) => void) | null
}

let nextToastId = 1
let nextDialogSeq = 1
const MAX_TOASTS = 5

function createClosedDialogState(): KotoConfirmState {
  return {
    open: false,
    seq: 0,
    mode: 'confirm',
    title: '确认操作',
    message: '',
    confirmText: '确认',
    cancelText: '取消',
    danger: false,
    closeOnBackdrop: true,
    label: '',
    placeholder: '',
    defaultValue: '',
    inputType: 'text',
    maxlength: undefined,
    validator: undefined,
    actions: [],
    resolve: null,
  }
}

/**
 * 零 Pinia 依赖的全局 Toast 与 Promise 式 Confirm / Prompt / Choose 控制器（不与宿主 Pinia store 冲突）。
 */
export function createKotoUiController() {
  const toasts = ref<KotoToastItem[]>([])
  const toastTimers = new Map<number, ReturnType<typeof setTimeout>>()
  const confirmState = ref<KotoConfirmState>(createClosedDialogState())
  const dialogQueue: Array<Omit<KotoConfirmState, 'open'>> = []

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

  function openNextDialog() {
    const next = dialogQueue.shift()
    if (!next) {
      confirmState.value = createClosedDialogState()
      return
    }
    confirmState.value = {
      ...next,
      open: true,
    }
  }

  function enqueueDialog<R>(entry: Omit<KotoConfirmState, 'open' | 'seq' | 'resolve'>): Promise<R> {
    return new Promise<R>((resolve) => {
      const item: Omit<KotoConfirmState, 'open'> = {
        ...entry,
        seq: nextDialogSeq++,
        resolve: resolve as (result: unknown) => void,
      }
      if (!confirmState.value.open) {
        confirmState.value = { ...item, open: true }
      } else {
        dialogQueue.push(item)
      }
    })
  }

  function settleDialog(value: unknown) {
    const fn = confirmState.value.resolve
    confirmState.value.resolve = null
    openNextDialog()
    fn?.(value)
  }

  function confirm(opts: KotoConfirmOptions): Promise<boolean> {
    return enqueueDialog<boolean>({
      mode: 'confirm',
      title: opts.title || '确认操作',
      message: opts.message,
      confirmText: opts.confirmText || '确认',
      cancelText: opts.cancelText || '取消',
      danger: Boolean(opts.danger),
      closeOnBackdrop: opts.closeOnBackdrop ?? true,
      label: '',
      placeholder: '',
      defaultValue: '',
      inputType: 'text',
      maxlength: undefined,
      validator: undefined,
      actions: [],
    })
  }

  function prompt(opts: KotoPromptOptions): Promise<string | null> {
    return enqueueDialog<string | null>({
      mode: 'prompt',
      title: opts.title || '请输入',
      message: opts.message || '',
      confirmText: opts.confirmText || '确认',
      cancelText: opts.cancelText || '取消',
      danger: false,
      closeOnBackdrop: opts.closeOnBackdrop ?? true,
      label: opts.label || '',
      placeholder: opts.placeholder || '',
      defaultValue: opts.defaultValue ?? '',
      inputType: opts.inputType || 'text',
      maxlength: opts.maxlength,
      validator: opts.validator,
      actions: [],
    })
  }

  function choose<T extends string = string>(opts: KotoChooseOptions<T>): Promise<T | null> {
    return enqueueDialog<T | null>({
      mode: 'choose',
      title: opts.title || '请选择操作',
      message: opts.message,
      confirmText: '确认',
      cancelText: '取消',
      danger: false,
      closeOnBackdrop: opts.closeOnBackdrop ?? true,
      label: '',
      placeholder: '',
      defaultValue: '',
      inputType: 'text',
      maxlength: undefined,
      validator: undefined,
      actions: opts.actions as KotoChooseAction[],
    })
  }

  function resolveConfirm(ok: boolean) {
    if (!confirmState.value.open) return
    if (confirmState.value.mode !== 'confirm') {
      settleDialog(null)
      return
    }
    settleDialog(ok)
  }

  function resolvePrompt(value: string | null) {
    if (!confirmState.value.open || confirmState.value.mode !== 'prompt') return
    settleDialog(value)
  }

  function resolveChoose(value: string | null) {
    if (!confirmState.value.open || confirmState.value.mode !== 'choose') return
    settleDialog(value)
  }

  function cancelAllDialogs() {
    const pending: Array<{ mode: KotoDialogMode; resolve: ((result: unknown) => void) | null }> = []
    if (confirmState.value.open) {
      pending.push({ mode: confirmState.value.mode, resolve: confirmState.value.resolve })
    }
    while (dialogQueue.length > 0) {
      const item = dialogQueue.shift()!
      pending.push({ mode: item.mode, resolve: item.resolve })
    }
    confirmState.value = createClosedDialogState()
    for (const item of pending) {
      item.resolve?.(item.mode === 'confirm' ? false : null)
    }
  }

  return {
    toasts,
    confirmState,
    notify,
    dismiss,
    toast,
    confirm,
    prompt,
    choose,
    resolveConfirm,
    resolvePrompt,
    resolveChoose,
    cancelAllDialogs,
  }
}

export type KotoUiController = ReturnType<typeof createKotoUiController>

let sharedUi: KotoUiController | null = null

export function useKotoUi(): KotoUiController {
  if (!sharedUi) sharedUi = createKotoUiController()
  return sharedUi
}
