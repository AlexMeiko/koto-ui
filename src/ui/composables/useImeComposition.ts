import { computed, getCurrentScope, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'

export type KotoImeInputElement = HTMLInputElement | HTMLTextAreaElement

export interface UseImeCompositionOptions {
  /** 绑定到原生输入控件的 ref，用于在组合期重渲染时实时读取 DOM 值避免覆写 */
  elementRef?: Ref<KotoImeInputElement | null>
  /** 读取受控模型字符串值，用于生成 SSR 安全且非组合态受控的展示值 */
  getModelValue?: () => string
  /** 组合结束（compositionend）时的提交回调 */
  onCommit?: (ev: CompositionEvent) => void
}

export interface UseImeCompositionReturn {
  /** 当前是否处于输入法组合态（如中文/日文/韩文选字期间） */
  isComposing: Readonly<Ref<boolean>>
  /** 响应式展示值（同时追踪 composingValue 与模型值，兼容直接绑定） */
  displayValue: ComputedRef<string>
  /** 每次渲染实时读取当前应绑定到原生 input/textarea 的 :value（无 computed 缓存滞后，组合期恒等于 el.value） */
  getDisplayValue: () => string
  /** 绑定至原生 input / textarea 的 @compositionstart */
  onCompositionStart: (ev: CompositionEvent) => void
  /** 绑定至原生 input / textarea 的 @compositionupdate */
  onCompositionUpdate: (ev: CompositionEvent) => void
  /** 绑定至原生 input / textarea 的 @compositionend */
  onCompositionEnd: (ev: CompositionEvent) => void
  /** 失焦时复位异常滞留的组合态与待去重提交状态 */
  onCompositionBlur: () => void
  /** 手动清空/外部重置输入框时复位组合态与待去重提交状态 */
  reset: () => void
  /** 判断当前 input 事件是否应因输入法组合态或紧随 compositionend 的同值事件而跳过派发 */
  shouldSkipInput: (ev: Event) => boolean
}

function readTargetValue(ev: Event): string {
  const target = ev.target as KotoImeInputElement | null
  return typeof target?.value === 'string' ? target.value : ''
}

/**
 * 公共输入法组合态守卫（供 KotoInput、KotoTextarea 及宿主自定义输入控件共用）：
 * - 与 Vue 原生 v-model 行为保持一致，输入法组合期间不提前触发模型更新；
 * - 组合期间异步重渲染通过 getDisplayValue() 实时返回 el.value，确保 Vue patchDOMProp 不覆写 DOM 值、不中断 Chrome 输入法；
 * - 组合结束时同步提交最终文本，并对异常缺失 compositionend 的场景提供自动恢复。
 */
export function useImeComposition(
  optionsOrCommit?: UseImeCompositionOptions | ((ev: CompositionEvent) => void),
): UseImeCompositionReturn {
  const opts: UseImeCompositionOptions =
    typeof optionsOrCommit === 'function' ? { onCommit: optionsOrCommit } : (optionsOrCommit ?? {})

  const isComposing = ref(false)
  const composingValue = ref('')
  let justCommittedValue: string | null = null
  let commitClearTimer: ReturnType<typeof setTimeout> | null = null

  function clearPendingCommit() {
    justCommittedValue = null
    if (commitClearTimer !== null) {
      clearTimeout(commitClearTimer)
      commitClearTimer = null
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(clearPendingCommit)
    if (opts.getModelValue) {
      watch(
        opts.getModelValue,
        (nextVal) => {
          if (isComposing.value) {
            // 组合期间宿主主动修改了受控值（如外部重置/快捷键清空/异步回填）：退出组合态并同步原生 DOM
            isComposing.value = false
            composingValue.value = nextVal
            clearPendingCommit()
            const el = opts.elementRef?.value
            if (el && el.value !== nextVal) {
              el.value = nextVal
            }
            return
          }
          // 若宿主在 compositionend 后将受控值重置为其他值，清理待去重状态以免吞掉后续同值输入
          if (
            justCommittedValue !== null
            && nextVal !== justCommittedValue
            && nextVal !== justCommittedValue.trim()
          ) {
            clearPendingCommit()
          }
        },
        { flush: 'post' },
      )
    }
  }

  function getDisplayValue(): string {
    if (isComposing.value) {
      const el = opts.elementRef?.value
      return el ? el.value : composingValue.value
    }
    return opts.getModelValue ? opts.getModelValue() : ''
  }

  const displayValue = computed(() => {
    const draft = composingValue.value
    if (isComposing.value) {
      const el = opts.elementRef?.value
      return el ? el.value : draft
    }
    return opts.getModelValue ? opts.getModelValue() : ''
  })

  function onCompositionStart(ev: CompositionEvent) {
    clearPendingCommit()
    isComposing.value = true
    composingValue.value = readTargetValue(ev)
  }

  function onCompositionUpdate(ev: CompositionEvent) {
    clearPendingCommit()
    isComposing.value = true
    composingValue.value = readTargetValue(ev)
  }

  function onCompositionEnd(ev: CompositionEvent) {
    if (!isComposing.value) return
    isComposing.value = false
    const committed = readTargetValue(ev)
    composingValue.value = committed
    clearPendingCommit()
    justCommittedValue = committed
    commitClearTimer = setTimeout(() => {
      justCommittedValue = null
      commitClearTimer = null
    }, 0)
    opts.onCommit?.(ev)
  }

  function reset() {
    isComposing.value = false
    clearPendingCommit()
  }

  function onCompositionBlur() {
    reset()
  }

  function shouldSkipInput(ev: Event): boolean {
    const inputEv = ev as InputEvent
    const hasExplicitFlag = typeof inputEv.isComposing === 'boolean'
    const inputType = typeof inputEv.inputType === 'string' ? inputEv.inputType : ''
    const isCompositionInputType =
      inputType === 'insertCompositionText' || inputType === 'insertFromComposition'

    if (isComposing.value) {
      // 若浏览器/系统在未派发 compositionend 的情况下恢复了常规非组合输入，自动复位组合态避免永久失步
      if (hasExplicitFlag && inputEv.isComposing === false && !isCompositionInputType) {
        isComposing.value = false
        clearPendingCommit()
        return false
      }
      composingValue.value = readTargetValue(ev)
      return true
    }

    if (hasExplicitFlag && inputEv.isComposing) {
      clearPendingCommit()
      composingValue.value = readTargetValue(ev)
      return true
    }

    // 去重 Safari/WebKit 或合成事件中紧随 compositionend 派发的同值尾部 input 事件（单次消费）
    if (justCommittedValue !== null) {
      const committed = justCommittedValue
      clearPendingCommit()
      if (readTargetValue(ev) === committed) {
        return true
      }
    }

    return false
  }

  return {
    isComposing,
    displayValue,
    getDisplayValue,
    onCompositionStart,
    onCompositionUpdate,
    onCompositionEnd,
    onCompositionBlur,
    reset,
    shouldSkipInput,
  }
}
