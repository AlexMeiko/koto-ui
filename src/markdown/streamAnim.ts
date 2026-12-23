/**
 * 流式渐显动画与动态结算调度器（独立于 Markdown 解析与 DOM 结构 diff）：
 * - 单一动态结算队列（零海量 setTimeout）；
 * - 支持自然淡入收尾与 `forceSettleAll()` 强制同步收尾（供 `flush()` 确定性拆包并合并文本节点，修复 M6）。
 */

import { snapToCodePointBoundary } from './mathMarkers'

export interface PendingSpanItem {
  el: HTMLSpanElement
  bornAt: number
  delayMs: number
}

export interface PendingDissolveItem {
  stage: HTMLElement
  srcLayer: HTMLElement
  closedAt: number
}

export function hasActiveSelectionInside(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getSelection !== 'function') return false
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !sel.anchorNode) return false
  return el.contains(sel.anchorNode) || (sel.focusNode ? el.contains(sel.focusNode) : false)
}

export class StreamRevealAnimator {
  private container: HTMLElement
  private pendingSpans: PendingSpanItem[] = []
  private pendingDissolves: PendingDissolveItem[] = []
  private suspended = false
  private getRevealMs: () => number
  private isAnimationEnabled: () => boolean

  constructor(opts: {
    container: HTMLElement
    getRevealMs: () => number
    isAnimationEnabled: () => boolean
  }) {
    this.container = opts.container
    this.getRevealMs = opts.getRevealMs
    this.isAnimationEnabled = opts.isAnimationEnabled
  }

  setSuspended(value: boolean): void {
    this.suspended = value
  }

  shouldAnimate(): boolean {
    return !this.suspended && this.isAnimationEnabled()
  }

  getRevealDurationMs(): number {
    return this.getRevealMs()
  }

  hasPendingWork(): boolean {
    return this.pendingSpans.length > 0 || this.pendingDissolves.length > 0
  }

  clear(): void {
    this.pendingSpans = []
    this.pendingDissolves = []
    this.suspended = false
  }

  trackSpan(el: HTMLSpanElement, bornAt: number, delayMs = 0): void {
    this.pendingSpans.push({ el, bornAt, delayMs })
  }

  makeRevealSpan(text: string, now: number, delayMs = 0): Node {
    if (!this.shouldAnimate() || !/\S/.test(text)) {
      return document.createTextNode(text)
    }
    const span = document.createElement('span')
    span.className = 'koto-reveal-span'
    span.textContent = text
    if (delayMs !== 0) {
      span.style.animationDelay = `${Math.round(delayMs)}ms`
    }
    this.pendingSpans.push({ el: span, bornAt: now, delayMs })
    return span
  }

  appendAnimatedText(parent: Node, text: string, beforeNode: Node | null, now: number): void {
    if (!text) return
    if (!this.shouldAnimate() || !/\S/.test(text)) {
      parent.insertBefore(document.createTextNode(text), beforeNode)
      return
    }
    if (text.length <= 2) {
      parent.insertBefore(this.makeRevealSpan(text, now), beforeNode)
      return
    }
    const pieceSize = Math.max(1, Math.ceil(text.length / 6))
    let idx = 0
    let pieceIdx = 0
    while (idx < text.length) {
      const nextIdx = snapToCodePointBoundary(text, Math.min(text.length, idx + pieceSize))
      const piece = text.slice(idx, nextIdx)
      parent.insertBefore(this.makeRevealSpan(piece, now, pieceIdx * 18), beforeNode)
      idx = nextIdx
      pieceIdx += 1
    }
  }

  dissolveMathStage(stage: HTMLElement, mathBlockEl: HTMLElement, now: number): void {
    if (stage.dataset.kotoMathClosed === '1') return
    stage.dataset.kotoMathClosed = '1'
    stage.dataset.kotoTex = mathBlockEl.dataset.kotoTex || ''

    const srcLayer = stage.querySelector<HTMLElement>('.koto-math-stage-source')
    const rndLayer = stage.querySelector<HTMLElement>('.koto-math-stage-rendered')
    if (!rndLayer) {
      stage.replaceWith(mathBlockEl.cloneNode(true))
      return
    }

    const startH = typeof stage.getBoundingClientRect === 'function' ? stage.getBoundingClientRect().height : 0
    rndLayer.innerHTML = mathBlockEl.innerHTML

    if (!this.shouldAnimate() || !srcLayer || startH <= 0 || typeof requestAnimationFrame !== 'function') {
      srcLayer?.remove()
      rndLayer.classList.add('is-visible')
      return
    }

    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(stage) : null
    const chromeY = cs
      ? (parseFloat(cs.paddingTop) || 0)
        + (parseFloat(cs.paddingBottom) || 0)
        + (parseFloat(cs.borderTopWidth) || 0)
        + (parseFloat(cs.borderBottomWidth) || 0)
      : 28
    const targetH = Math.max(56, Math.ceil(rndLayer.getBoundingClientRect().height + chromeY))

    stage.style.height = `${startH}px`
    // 强制提交初始透明度与高度状态，确保浏览器稳定启动 0 -> 1 线性溶解过渡
    void stage.offsetHeight
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!this.container.contains(stage)) return
        stage.style.height = `${targetH}px`
        srcLayer.classList.add('is-fading-out')
        rndLayer.classList.add('is-visible')
      })
    })
    this.pendingDissolves.push({ stage, srcLayer, closedAt: now })
  }

  sweepSettlements(now: number, force = false): boolean {
    const noAnim = force || !this.shouldAnimate()
    const revealMs = this.getRevealMs()
    let settledAny = false

    if (this.pendingSpans.length > 0) {
      const keep: PendingSpanItem[] = []
      for (const item of this.pendingSpans) {
        if (!this.container.contains(item.el)) continue
        if (noAnim || now >= item.bornAt + revealMs + item.delayMs + 30) {
          item.el.className = ''
          item.el.style.animationDelay = ''
          item.el.dataset.kotoSettled = '1'
          settledAny = true
        } else {
          keep.push(item)
        }
      }
      this.pendingSpans = keep
    }

    if (this.pendingDissolves.length > 0) {
      const keepD: PendingDissolveItem[] = []
      const dissolveSettleMs = Math.max(revealMs, 340) + 80
      for (const item of this.pendingDissolves) {
        if (!this.container.contains(item.stage)) continue
        if (noAnim || now >= item.closedAt + dissolveSettleMs) {
          item.stage.style.height = ''
          if (item.srcLayer.parentNode) item.srcLayer.remove()
          settledAny = true
        } else {
          keepD.push(item)
        }
      }
      this.pendingDissolves = keepD
    }

    return settledAny
  }

  unwrapSettledSpans(root: HTMLElement, forceAll = false): void {
    if (!forceAll && hasActiveSelectionInside(root)) return
    const selector = forceAll
      ? '.koto-reveal-span, [data-koto-settled="1"]'
      : '[data-koto-settled="1"]'
    root.querySelectorAll<HTMLElement>(selector).forEach((span) => {
      if (span.parentNode) {
        span.replaceWith(document.createTextNode(span.textContent || ''))
      }
    })
    root.normalize()
  }

  /** 强制同步收尾：清理所有在途动画与数学溶解，还原连续文本节点以供文件引用增强与复制 */
  forceSettleAll(root: HTMLElement): void {
    for (const item of this.pendingDissolves) {
      if (this.container.contains(item.stage)) {
        item.stage.style.height = ''
        const rndLayer = item.stage.querySelector<HTMLElement>('.koto-math-stage-rendered')
        rndLayer?.classList.add('is-visible')
      }
      if (item.srcLayer.parentNode) item.srcLayer.remove()
    }
    this.pendingSpans = []
    this.pendingDissolves = []

    root.querySelectorAll<HTMLElement>('.koto-math-inline-dissolve').forEach((el) => {
      el.classList.remove('koto-math-inline-dissolve')
      el.style.animationDelay = ''
    })

    root.querySelectorAll<HTMLElement & { _kotoCharBornAt?: number[] }>('pre.koto-shiki-pre code > span.line').forEach((lineEl) => {
      delete lineEl._kotoCharBornAt
    })

    this.unwrapSettledSpans(root, true)
  }
}
