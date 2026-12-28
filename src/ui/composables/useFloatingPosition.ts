import { nextTick, onBeforeUnmount, ref, watch, type CSSProperties, type Ref } from 'vue'

export type KotoFloatingPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'
export type KotoFloatingWidthMode = 'auto' | 'match' | 'min-match'

export interface UseFloatingPositionOptions {
  /** 首选弹出方位，空间不足时自动上下翻转 */
  placement?: KotoFloatingPlacement | (() => KotoFloatingPlacement)
  /** 触发器与浮层之间的间距（px），默认 6 */
  offset?: number | (() => number)
  /** 距离视口四边的安全留白（px），默认 8 */
  viewportPadding?: number
  /** 宽度策略：'auto' | 'match'（等于触发器宽）| 'min-match'（min-width 等于触发器宽） */
  widthMode?: KotoFloatingWidthMode | (() => KotoFloatingWidthMode)
  /** 显式宽度（如 '280px' 或 280），优先级高于 widthMode */
  width?: string | number | (() => string | number | undefined)
  /** 可选最大高度上限（如 'var(--koto-select-max-height, 260px)' 或 260），始终受当前视口可用高度钳制 */
  maxHeight?: string | number | (() => string | number | undefined)
  /** 点击外部区域是否回调 onClose，默认 true */
  closeOnOutsideClick?: boolean | (() => boolean)
  /** 外部点击触发时的关闭回调 */
  onClose?: () => void
}

export interface UseFloatingPositionReturn {
  /** 绑定到 Teleport 浮层的 fixed 定位样式 */
  floatingStyle: Readonly<Ref<CSSProperties>>
  /** 经过视口碰撞翻转后的实际展示方位 */
  actualPlacement: Readonly<Ref<KotoFloatingPlacement>>
  /** 立即重新计算定位 */
  updatePosition: () => void
}

function resolveExplicitMaxHeightPx(
  panelEl: HTMLElement,
  raw: number | string | undefined,
): number | null {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const trimmed = String(raw).trim()
  const varMatch = /^var\(\s*(--[^,\s)]+)\s*(?:,\s*([^)]+))?\)$/.exec(trimmed)
  if (varMatch) {
    const computedVal =
      typeof window !== 'undefined'
        ? window.getComputedStyle(panelEl).getPropertyValue(varMatch[1]).trim()
        : ''
    const candidate = computedVal || (varMatch[2]?.trim() ?? '')
    const parsed = Number.parseFloat(candidate)
    return candidate.endsWith('px') && Number.isFinite(parsed) ? parsed : null
  }
  if (trimmed.endsWith('px')) {
    const parsed = Number.parseFloat(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/**
 * 零外部依赖的 Teleport 浮层定位引擎（供 KotoPopover、KotoSelect 及宿主自定义浮层共用）：
 * - 基于 fixed 坐标自动处理视口上下翻转与左右防裁切；
 * - 监听捕获阶段 scroll + window resize + ResizeObserver，在弹窗等嵌套滚区中稳定跟随；
 * - 外部 mousedown 关闭且忽略触发器自身，避免触发器点击切换闪烁。
 */
export function useFloatingPosition(
  triggerRef: Ref<HTMLElement | null>,
  panelRef: Ref<HTMLElement | null>,
  isOpen: Ref<boolean> | (() => boolean),
  options: UseFloatingPositionOptions = {},
): UseFloatingPositionReturn {
  const pad = options.viewportPadding ?? 8
  const getOpen = () => (typeof isOpen === 'function' ? isOpen() : isOpen.value)
  const getPlacement = (): KotoFloatingPlacement =>
    typeof options.placement === 'function' ? options.placement() : (options.placement ?? 'bottom-start')
  const getOffset = (): number =>
    typeof options.offset === 'function' ? options.offset() : (options.offset ?? 6)
  const getWidthMode = (): KotoFloatingWidthMode =>
    typeof options.widthMode === 'function' ? options.widthMode() : (options.widthMode ?? 'auto')
  const getWidth = () =>
    typeof options.width === 'function' ? options.width() : options.width
  const getMaxHeight = () =>
    typeof options.maxHeight === 'function' ? options.maxHeight() : options.maxHeight
  const getCloseOnOutside = (): boolean =>
    typeof options.closeOnOutsideClick === 'function'
      ? options.closeOnOutsideClick()
      : (options.closeOnOutsideClick ?? true)

  const actualPlacement = ref<KotoFloatingPlacement>(getPlacement())
  const floatingStyle = ref<CSSProperties>({
    position: 'fixed',
    top: '0px',
    left: '0px',
  })

  let listenersBound = false
  let resizeObserver: ResizeObserver | null = null
  let lastClampedSideHeight: number | null = null

  function updatePosition() {
    if (typeof window === 'undefined') return
    const triggerEl = triggerRef.value
    if (!triggerEl) return

    const panelEl = panelRef.value
    const rect = triggerEl.getBoundingClientRect()
    const vw = window.innerWidth || document.documentElement?.clientWidth || 1024
    const vh = window.innerHeight || document.documentElement?.clientHeight || 768
    const offset = getOffset()
    const preferred = getPlacement()
    const [prefSide, align] = preferred.split('-') as ['top' | 'bottom', 'start' | 'end']

    const panelRect = panelEl?.getBoundingClientRect()
    const panelWidth =
      panelRect && panelRect.width > 0 ? panelRect.width : (panelEl?.offsetWidth || rect.width)
    const panelHeight =
      panelRect && panelRect.height > 0 ? panelRect.height : (panelEl?.offsetHeight || 0)
    const explicitMaxHeight = getMaxHeight()
    const explicitMaxPx = panelEl ? resolveExplicitMaxHeightPx(panelEl, explicitMaxHeight) : null
    // 若面板高度受限于 sideSpace（或低于显式 maxHeight）且自身/内部滚动区存在纵向溢出，还原自然高度参与翻转判定（上限不超过显式 maxHeight 防临界抖动）
    let flipMeasureHeight = panelHeight
    const isConstrainedBelowCap =
      explicitMaxPx !== null
        ? panelHeight < explicitMaxPx - 0.5
        : lastClampedSideHeight !== null && panelHeight >= lastClampedSideHeight - 0.5
    if (panelEl && isConstrainedBelowCap) {
      let overflowY = Math.max(0, panelEl.scrollHeight - panelEl.clientHeight)
      if (overflowY <= 1) {
        const innerScroll = panelEl.querySelector<HTMLElement>('[data-koto-floating-scroll]')
        if (innerScroll) {
          overflowY = Math.max(0, innerScroll.scrollHeight - innerScroll.clientHeight)
        }
      }
      if (overflowY > 1) {
        const expanded = panelHeight + overflowY
        flipMeasureHeight = Math.max(
          panelHeight,
          explicitMaxPx !== null ? Math.min(expanded, explicitMaxPx) : expanded,
        )
      }
    }

    const explicitWidth = getWidth()
    const widthMode = getWidthMode()
    const maxAllowedWidth = Math.max(0, vw - pad * 2)
    let widthCss: string | undefined
    let minWidthCss: string | undefined
    let effectiveWidth = Math.min(panelWidth, maxAllowedWidth)

    if (explicitWidth !== undefined && explicitWidth !== null && explicitWidth !== '') {
      widthCss = typeof explicitWidth === 'number' ? `${explicitWidth}px` : String(explicitWidth)
      if (typeof explicitWidth === 'number') {
        effectiveWidth = Math.min(explicitWidth, maxAllowedWidth)
      } else if (panelWidth <= 0) {
        const parsed = Number.parseFloat(explicitWidth)
        if (Number.isFinite(parsed) && explicitWidth.trim().endsWith('px')) {
          effectiveWidth = Math.min(parsed, maxAllowedWidth)
        }
      }
    } else if (widthMode === 'match') {
      if (rect.width > 0) {
        const clamped = Math.min(Math.round(rect.width), maxAllowedWidth)
        widthCss = `${clamped}px`
        effectiveWidth = clamped
      }
    } else if (widthMode === 'min-match') {
      if (rect.width > 0) {
        const clampedMin = Math.min(Math.round(rect.width), maxAllowedWidth)
        minWidthCss = `${clampedMin}px`
        effectiveWidth = Math.min(Math.max(panelWidth, clampedMin), maxAllowedWidth)
      }
    }

    const maxViewportHeight = Math.max(48, Math.floor(vh - pad * 2))
    const spaceBelow = Math.max(0, Math.floor(vh - rect.bottom - offset - pad))
    const spaceAbove = Math.max(0, Math.floor(rect.top - offset - pad))
    let side: 'top' | 'bottom' = prefSide
    if (flipMeasureHeight > 0) {
      if (prefSide === 'bottom' && spaceBelow < flipMeasureHeight && spaceAbove > spaceBelow) {
        side = 'top'
      } else if (prefSide === 'top' && spaceAbove < flipMeasureHeight && spaceBelow > spaceAbove) {
        side = 'bottom'
      }
    }

    const sideSpace = side === 'bottom' ? spaceBelow : spaceAbove
    // panelEl 尚未挂载时仅受视口总高约束，让首帧以自然高度渲染以便挂载后准确判断是否翻转
    const clampToSide = Boolean(panelEl) && sideSpace >= Math.min(120, maxViewportHeight)
    const clampedMaxHeight = clampToSide
      ? Math.min(sideSpace, maxViewportHeight)
      : maxViewportHeight
    lastClampedSideHeight = clampToSide ? clampedMaxHeight : null
    const effectiveHeight = panelHeight > 0 ? Math.min(panelHeight, clampedMaxHeight) : 0

    let top = side === 'bottom' ? rect.bottom + offset : rect.top - effectiveHeight - offset
    const maxTop = Math.max(pad, vh - effectiveHeight - pad)
    top = Math.max(pad, Math.min(top, maxTop))

    let left = align === 'end' ? rect.right - effectiveWidth : rect.left
    const maxLeft = Math.max(pad, vw - effectiveWidth - pad)
    left = Math.max(pad, Math.min(left, maxLeft))

    actualPlacement.value = `${side}-${align}` as KotoFloatingPlacement

    const maxHeightCss =
      explicitMaxHeight !== undefined && explicitMaxHeight !== null && explicitMaxHeight !== ''
        ? `min(${typeof explicitMaxHeight === 'number' ? `${explicitMaxHeight}px` : explicitMaxHeight}, ${clampedMaxHeight}px)`
        : `${clampedMaxHeight}px`

    const nextStyle: CSSProperties = {
      position: 'fixed',
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      maxHeight: maxHeightCss,
    }
    if (options.viewportPadding !== undefined) {
      nextStyle.maxWidth = `calc(100vw - ${pad * 2}px)`
    }
    if (widthCss) nextStyle.width = widthCss
    if (minWidthCss) nextStyle.minWidth = minWidthCss
    floatingStyle.value = nextStyle
  }

  function handleViewportChange(ev?: Event) {
    if (!getOpen()) return
    if (ev?.type === 'scroll') {
      if (ev.target instanceof Node && panelRef.value?.contains(ev.target)) {
        return
      }
      const triggerEl = triggerRef.value
      if (triggerEl) {
        const rect = triggerEl.getBoundingClientRect()
        const vw = window.innerWidth || document.documentElement?.clientWidth || 1024
        const vh = window.innerHeight || document.documentElement?.clientHeight || 768
        const hidden = rect.width === 0 && rect.height === 0
        const outOfView = rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw
        if (hidden || outOfView) {
          options.onClose?.()
          return
        }
      }
    }
    updatePosition()
  }

  function handleOutsideMousedown(ev: MouseEvent) {
    if (!getOpen() || !getCloseOnOutside()) return
    const target = ev.target as Node | null
    if (!target) return
    if (triggerRef.value?.contains(target) || panelRef.value?.contains(target)) {
      return
    }
    options.onClose?.()
  }

  function disconnectObserver() {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
  }

  function bindObserver() {
    disconnectObserver()
    if (typeof ResizeObserver === 'undefined' || !getOpen()) return
    const t = triggerRef.value
    const p = panelRef.value
    if (!t && !p) return
    resizeObserver = new ResizeObserver(() => {
      if (getOpen()) updatePosition()
    })
    if (t) resizeObserver.observe(t)
    if (p) resizeObserver.observe(p)
  }

  function bindListeners() {
    if (listenersBound || typeof window === 'undefined' || typeof document === 'undefined') return
    window.addEventListener('scroll', handleViewportChange, true)
    window.addEventListener('resize', handleViewportChange, { passive: true })
    document.addEventListener('mousedown', handleOutsideMousedown)
    listenersBound = true
  }

  function unbindListeners() {
    disconnectObserver()
    lastClampedSideHeight = null
    if (!listenersBound || typeof window === 'undefined' || typeof document === 'undefined') return
    window.removeEventListener('scroll', handleViewportChange, true)
    window.removeEventListener('resize', handleViewportChange)
    document.removeEventListener('mousedown', handleOutsideMousedown)
    listenersBound = false
  }

  watch(
    getOpen,
    (open) => {
      if (open) {
        bindListeners()
        updatePosition()
        void nextTick(() => {
          if (!getOpen()) return
          bindObserver()
          updatePosition()
        })
      } else {
        unbindListeners()
      }
    },
    { immediate: true },
  )

  watch([triggerRef, panelRef], () => {
    if (!getOpen()) return
    bindObserver()
    updatePosition()
  })

  watch(
    () => [getPlacement(), getOffset(), getWidthMode(), getWidth(), getMaxHeight()] as const,
    () => {
      if (getOpen()) updatePosition()
    },
  )

  onBeforeUnmount(unbindListeners)

  return {
    floatingStyle,
    actualPlacement,
    updatePosition,
  }
}
