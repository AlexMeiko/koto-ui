/**
 * 纯 TS 滚动贴底判定与共享跟底控制器（无 Vue 依赖，供 KotoChatTimeline 与 KotoChatAgentBlocks 共用）：
 * - 处理小数缩放导致的 0.5~2px 残差与 display:none 容器不可见容错；
 * - 分离「用户跟随意愿」与「平滑滚动进行态」，支持 scrollend + 超时兜底校正（修复 C1）；
 * - 按程序目标位置 + 指针/键盘打断区分用户拖拽滚动条，并识别内层可滚子容器避免滚轮冒泡误伤（修复 C2）。
 */

export interface ScrollMetrics {
  scrollTop: number
  clientHeight: number
  scrollHeight: number
}

/** 默认贴底容差（px）：大于常见布局残差，又远小于用户主动上滑的幅度 */
export const BOTTOM_STICK_THRESHOLD = 24

export function isScrolledToBottom(
  metrics: ScrollMetrics,
  threshold = BOTTOM_STICK_THRESHOLD,
): boolean {
  const { scrollTop, clientHeight, scrollHeight } = metrics
  if (scrollHeight <= 0 || clientHeight <= 0) return true
  return scrollHeight - scrollTop - clientHeight <= threshold
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

/** 检查事件源到外层容器之间是否存在仍可继续向上滚动的嵌套滚动容器 */
export function hasScrollableUpwardDescendant(
  target: EventTarget | null,
  boundary: HTMLElement,
): boolean {
  let node = target instanceof HTMLElement ? target : null
  while (node && node !== boundary) {
    if (node.scrollHeight > node.clientHeight && node.scrollTop > 0) {
      return true
    }
    node = node.parentElement
  }
  return false
}

export interface StickToBottomState {
  pinned: boolean
  atBottom: boolean
  smoothScrolling: boolean
}

export interface StickToBottomOptions {
  threshold?: number | (() => number)
  smoothTimeoutMs?: number
  /** 可选外部暂停判断：返回 true 时暂停自动跟底并忽略滚动/输入事件对贴底状态的改写 */
  isPaused?: () => boolean
  onStateChange?: (state: StickToBottomState) => void
}

export interface StickToBottomController {
  attach(el: HTMLElement | null): void
  detach(): void
  pinNow(): void
  scrollToBottom(behavior?: ScrollBehavior): void
  onContentGrowth(): void
  pause(): void
  resume(): void
  isPaused(): boolean
  isPinned(): boolean
  destroy(): void
}

export function createStickToBottomController(
  options: StickToBottomOptions = {},
): StickToBottomController {
  const smoothTimeoutMs = options.smoothTimeoutMs ?? 800
  const getThreshold = () =>
    typeof options.threshold === 'function'
      ? options.threshold()
      : (options.threshold ?? BOTTOM_STICK_THRESHOLD)

  let el: HTMLElement | null = null
  let userWantsStick = true
  let paused = false
  let wasPaused = false
  let smoothScrolling = false
  let smoothDeadline = 0
  let smoothTimer: ReturnType<typeof setTimeout> | null = null
  let programmaticTargetTop: number | null = null
  let programmaticUntil = 0
  let userPointerActive = false
  let activePointerId: number | null = null
  let pointerDoc: Document | null = null
  let lastScrollTop = 0
  let touchStartY: number | null = null
  let touchTarget: EventTarget | null = null
  let lastEmittedPinned = true

  function isCurrentlyPaused(): boolean {
    const cur = paused || Boolean(options.isPaused?.())
    if (wasPaused && !cur) {
      cancelProgrammaticGuards()
      lastScrollTop = el ? el.scrollTop : 0
    }
    wasPaused = cur
    return cur
  }

  function clearSmoothTimer() {
    if (smoothTimer !== null) {
      clearTimeout(smoothTimer)
      smoothTimer = null
    }
  }

  function isAtBottomNow(): boolean {
    if (!el) return true
    return isScrolledToBottom(
      {
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      },
      getThreshold(),
    )
  }

  function emitState(force = false) {
    const atBottom = isAtBottomNow()
    const pinned = userWantsStick && (atBottom || smoothScrolling)
    if (!force && pinned === lastEmittedPinned) return
    lastEmittedPinned = pinned
    options.onStateChange?.({ pinned, atBottom, smoothScrolling })
  }

  function pinNow() {
    if (!el) return
    clearSmoothTimer()
    smoothScrolling = false
    smoothDeadline = 0
    userWantsStick = true
    const targetTop = el.scrollHeight
    let usedScrollTo = false
    if (typeof el.scrollTo === 'function') {
      try {
        el.scrollTo({ top: targetTop, behavior: 'instant' as ScrollBehavior })
        usedScrollTo = true
      } catch {
        usedScrollTo = false
      }
    }
    const maxTop = Math.max(0, el.scrollHeight - el.clientHeight)
    if (!usedScrollTo || (maxTop > 0 && el.scrollTop < maxTop - 1.5)) {
      el.scrollTop = targetTop
    }
    programmaticTargetTop = el.scrollTop
    programmaticUntil = nowMs() + 120
    lastScrollTop = el.scrollTop
    emitState()
  }

  function finishSmoothScroll() {
    if (!smoothScrolling) return
    if (isCurrentlyPaused()) {
      clearSmoothTimer()
      smoothScrolling = false
      smoothDeadline = 0
      return
    }
    clearSmoothTimer()
    smoothScrolling = false
    smoothDeadline = 0
    if (userWantsStick && el && !isAtBottomNow()) {
      pinNow()
      return
    }
    emitState()
  }

  function cancelProgrammaticGuards() {
    clearSmoothTimer()
    smoothScrolling = false
    smoothDeadline = 0
    programmaticTargetTop = null
    programmaticUntil = 0
  }

  function onScroll() {
    if (!el || isCurrentlyPaused()) return
    if (smoothScrolling && nowMs() >= smoothDeadline) {
      finishSmoothScroll()
      return
    }

    const curTop = el.scrollTop
    const atBottom = isAtBottomNow()

    if (atBottom) {
      if (!userPointerActive) {
        clearSmoothTimer()
        smoothScrolling = false
        smoothDeadline = 0
        userWantsStick = true
        programmaticTargetTop = null
        programmaticUntil = 0
      }
      lastScrollTop = curTop
      emitState()
      return
    }

    if (smoothScrolling) {
      if (userPointerActive && curTop < lastScrollTop - 2) {
        cancelProgrammaticGuards()
        userWantsStick = false
        emitState()
      }
      lastScrollTop = curTop
      return
    }

    // 仅当滚动位置与程序目标一致且非用户拖拽时，才视为本次 pinNow() 触发的异步 scroll
    if (
      !userPointerActive
      && programmaticTargetTop !== null
      && nowMs() < programmaticUntil
      && Math.abs(curTop - programmaticTargetTop) <= 2
    ) {
      lastScrollTop = curTop
      return
    }

    programmaticTargetTop = null
    programmaticUntil = 0
    const scrolledUp = curTop < lastScrollTop - 2
    lastScrollTop = curTop
    if (scrolledUp || userPointerActive) {
      userWantsStick = false
      emitState()
    } else if (!userWantsStick) {
      emitState()
    }
  }

  function onScrollEnd() {
    if (isCurrentlyPaused()) return
    if (smoothScrolling) {
      finishSmoothScroll()
      return
    }
    // R7 fixed: 滚动结束且未处于拖拽中时若已回到底部，恢复自动跟随
    if (!userPointerActive && el && isAtBottomNow()) {
      userWantsStick = true
      emitState()
    }
  }

  function onWheel(ev: WheelEvent) {
    if (!el || isCurrentlyPaused() || ev.deltaY >= 0) return
    if (hasScrollableUpwardDescendant(ev.target, el)) return
    cancelProgrammaticGuards()
    if (el.scrollHeight > el.clientHeight) {
      userWantsStick = false
      emitState()
    }
  }

  function clearDocPointerListeners() {
    if (!pointerDoc) return
    pointerDoc.removeEventListener('pointerup', onDocPointerUp)
    pointerDoc.removeEventListener('pointercancel', onDocPointerUp)
    pointerDoc.defaultView?.removeEventListener('blur', onWindowBlur)
    pointerDoc = null
  }

  function releasePointerState() {
    userPointerActive = false
    activePointerId = null
    clearDocPointerListeners()
    if (!isCurrentlyPaused() && el && isAtBottomNow()) {
      userWantsStick = true
      emitState()
    }
  }

  function onPointerDown(ev: PointerEvent) {
    if (isCurrentlyPaused()) return
    userPointerActive = true
    activePointerId = typeof ev.pointerId === 'number' ? ev.pointerId : null
    cancelProgrammaticGuards()
    const doc = el?.ownerDocument ?? null
    if (doc && doc !== pointerDoc) {
      clearDocPointerListeners()
      pointerDoc = doc
      doc.addEventListener('pointerup', onDocPointerUp, { passive: true })
      doc.addEventListener('pointercancel', onDocPointerUp, { passive: true })
      doc.defaultView?.addEventListener('blur', onWindowBlur, { passive: true })
    }
  }

  function onPointerUp(ev: PointerEvent) {
    if (!userPointerActive) return
    if (activePointerId !== null && typeof ev.pointerId === 'number' && ev.pointerId !== activePointerId) {
      return
    }
    releasePointerState()
  }

  function onDocPointerUp(ev: PointerEvent) {
    if (!userPointerActive) return
    if (activePointerId !== null && typeof ev.pointerId === 'number' && ev.pointerId !== activePointerId) {
      return
    }
    releasePointerState()
  }

  function onWindowBlur() {
    if (!userPointerActive) return
    releasePointerState()
  }

  function onKeyDown(ev: KeyboardEvent) {
    if (isCurrentlyPaused()) return
    if (
      ev.key === 'ArrowUp'
      || ev.key === 'PageUp'
      || ev.key === 'Home'
      || (ev.key === ' ' && ev.shiftKey)
    ) {
      cancelProgrammaticGuards()
      if (el && el.scrollHeight > el.clientHeight) {
        userWantsStick = false
        emitState()
      }
    }
  }

  function onTouchStart(ev: TouchEvent) {
    if (isCurrentlyPaused()) return
    touchStartY = ev.touches[0]?.clientY ?? null
    touchTarget = ev.target
  }

  function onTouchMove(ev: TouchEvent) {
    if (!el || isCurrentlyPaused() || touchStartY === null) return
    const curY = ev.touches[0]?.clientY
    if (curY !== undefined && curY - touchStartY > 6) {
      if (hasScrollableUpwardDescendant(touchTarget || ev.target, el)) return
      cancelProgrammaticGuards()
      if (el.scrollHeight > el.clientHeight) {
        userWantsStick = false
        emitState()
      }
    }
  }

  function onTouchEnd() {
    touchStartY = null
    touchTarget = null
  }

  function detach() {
    clearSmoothTimer()
    clearDocPointerListeners()
    userPointerActive = false
    activePointerId = null
    if (!el) return
    el.removeEventListener('scroll', onScroll)
    el.removeEventListener('scrollend', onScrollEnd)
    el.removeEventListener('wheel', onWheel)
    el.removeEventListener('pointerdown', onPointerDown)
    el.removeEventListener('pointerup', onPointerUp)
    el.removeEventListener('pointercancel', onPointerUp)
    el.removeEventListener('keydown', onKeyDown)
    el.removeEventListener('touchstart', onTouchStart)
    el.removeEventListener('touchmove', onTouchMove)
    el.removeEventListener('touchend', onTouchEnd)
    el = null
  }

  function attach(nextEl: HTMLElement | null) {
    if (nextEl === el) return
    detach()
    el = nextEl
    if (!el) return
    lastScrollTop = el.scrollTop
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('scrollend', onScrollEnd, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: true })
    el.addEventListener('pointerdown', onPointerDown, { passive: true })
    el.addEventListener('pointerup', onPointerUp, { passive: true })
    el.addEventListener('pointercancel', onPointerUp, { passive: true })
    el.addEventListener('keydown', onKeyDown, { passive: true })
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
  }

  function scrollToBottom(behavior: ScrollBehavior = 'auto') {
    if (!el) return
    if (behavior === 'smooth' && typeof el.scrollTo === 'function') {
      clearSmoothTimer()
      userWantsStick = true
      smoothScrolling = true
      smoothDeadline = nowMs() + smoothTimeoutMs
      programmaticTargetTop = null
      programmaticUntil = 0
      lastScrollTop = el.scrollTop
      emitState()
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
      smoothTimer = setTimeout(() => {
        finishSmoothScroll()
      }, smoothTimeoutMs)
    } else {
      pinNow()
    }
  }

  function onContentGrowth() {
    if (!el || isCurrentlyPaused()) return
    if (smoothScrolling) {
      if (nowMs() >= smoothDeadline) {
        finishSmoothScroll()
      }
      return
    }
    if (userWantsStick) {
      pinNow()
    }
  }

  function pause() {
    paused = true
    wasPaused = true
    cancelProgrammaticGuards()
  }

  function resume() {
    paused = false
    cancelProgrammaticGuards()
    lastScrollTop = el ? el.scrollTop : 0
    wasPaused = Boolean(options.isPaused?.())
    emitState()
  }

  return {
    attach,
    detach,
    pinNow,
    scrollToBottom,
    onContentGrowth,
    pause,
    resume,
    isPaused: isCurrentlyPaused,
    isPinned: () => lastEmittedPinned,
    destroy: detach,
  }
}
