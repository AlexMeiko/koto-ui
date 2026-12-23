/**
 * 流式思考文本增量渐显控制器（纯 TS，安全 DOM 文本节点操作，零 innerHTML）：
 * - 对新追加字符按 `streamStyle` / `revealMs` / `streamBlurPx` 做平滑渐显，绝不重刷已显示前缀；
 * - 支持自动 rAF 结算拆包为连续文本节点（尊重用户选区），折叠重开不重复播放动画；
 * - 自动遵循 `prefers-reduced-motion: reduce`。
 */
import { snapToCodePointBoundary } from '../markdown/mathMarkers'
import { hasActiveSelectionInside } from '../markdown/streamAnim'
import type { KotoStreamRevealStyle } from '../markdown/streamEngine'

interface PendingReasoningSpan {
  el: HTMLSpanElement
  bornAt: number
  delayMs: number
}

export interface ReasoningRevealOptions {
  getRevealMs: () => number
  getStreamStyle: () => KotoStreamRevealStyle
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function trimChildrenToLength(parent: HTMLElement, keepLen: number): void {
  let seen = 0
  const children = Array.from(parent.childNodes)
  for (const node of children) {
    const txt = node.textContent || ''
    if (seen >= keepLen) {
      parent.removeChild(node)
    } else if (seen + txt.length > keepLen) {
      node.textContent = txt.slice(0, keepLen - seen)
      seen = keepLen
    } else {
      seen += txt.length
    }
  }
}

export class ReasoningRevealController {
  private el: HTMLElement | null = null
  private renderedText = ''
  private seenText = ''
  private pendingSpans: PendingReasoningSpan[] = []
  private rafId: number | null = null
  private destroyed = false
  private getRevealMs: () => number
  private getStreamStyle: () => KotoStreamRevealStyle

  constructor(opts: ReasoningRevealOptions) {
    this.getRevealMs = opts.getRevealMs
    this.getStreamStyle = opts.getStreamStyle
  }

  private canAnimate(): boolean {
    const style = this.getStreamStyle()
    return (
      style !== 'none'
      && style !== 'typewriter'
      && this.getRevealMs() > 0
      && !prefersReducedMotion()
    )
  }

  attach(el: HTMLElement, text: string, streaming: boolean): void {
    if (this.destroyed) return
    if (this.el === el) {
      this.sync(text, streaming)
      return
    }
    this.stopLoop()
    this.pendingSpans = []
    this.el = el
    el.textContent = ''
    this.renderedText = ''

    if (!text) {
      this.seenText = ''
      return
    }

    if (!streaming || !this.canAnimate()) {
      el.appendChild(document.createTextNode(text))
      this.renderedText = text
      this.seenText = text
      return
    }

    // 若用户折叠后重开，已看过的前缀直接静态落地，仅对新追加后缀做渐显
    if (this.seenText && text.startsWith(this.seenText)) {
      el.appendChild(document.createTextNode(this.seenText))
      const suffix = text.slice(this.seenText.length)
      if (suffix) {
        this.appendAnimated(el, suffix, nowMs())
      }
    } else {
      this.appendAnimated(el, text, nowMs())
    }
    this.renderedText = text
    this.seenText = text
  }

  detach(): void {
    this.stopLoop()
    this.pendingSpans = []
    this.el = null
    this.renderedText = ''
  }

  sync(text: string, streaming: boolean): void {
    if (this.destroyed) return
    const next = text || ''
    if (!this.el) {
      this.seenText = next
      return
    }

    const animate = streaming && this.canAnimate()
    if (next === this.renderedText) {
      if (!streaming && this.pendingSpans.length > 0) {
        if (!this.canAnimate()) {
          this.settleAll()
        } else {
          this.ensureLoop()
        }
      }
      return
    }

    const now = nowMs()
    if (next.startsWith(this.renderedText)) {
      const delta = next.slice(this.renderedText.length)
      if (delta) {
        if (animate) {
          this.appendAnimated(this.el, delta, now)
        } else {
          this.el.appendChild(document.createTextNode(delta))
        }
      }
    } else {
      let lcp = 0
      const maxLcp = Math.min(this.renderedText.length, next.length)
      while (lcp < maxLcp && this.renderedText[lcp] === next[lcp]) lcp += 1
      if (lcp > 0) {
        trimChildrenToLength(this.el, lcp)
        this.pendingSpans = this.pendingSpans.filter((item) => this.el!.contains(item.el))
        const tail = next.slice(lcp)
        if (tail) {
          if (animate) {
            this.appendAnimated(this.el, tail, now)
          } else {
            this.el.appendChild(document.createTextNode(tail))
          }
        }
      } else {
        this.pendingSpans = []
        this.el.textContent = ''
        if (next) {
          if (animate) {
            this.appendAnimated(this.el, next, now)
          } else {
            this.el.appendChild(document.createTextNode(next))
          }
        }
      }
    }

    this.renderedText = next
    this.seenText = next
  }

  destroy(): void {
    this.destroyed = true
    this.stopLoop()
    this.pendingSpans = []
    this.el = null
  }

  private appendAnimated(parent: HTMLElement, text: string, now: number): void {
    if (!text) return
    if (!/\S/.test(text)) {
      parent.appendChild(document.createTextNode(text))
      return
    }
    if (text.length <= 2) {
      parent.appendChild(this.makeSpan(text, now, 0))
      this.ensureLoop()
      return
    }
    const pieceSize = Math.max(1, Math.ceil(text.length / 6))
    let idx = 0
    let pieceIdx = 0
    while (idx < text.length) {
      const nextIdx = snapToCodePointBoundary(text, Math.min(text.length, idx + pieceSize))
      const piece = text.slice(idx, nextIdx)
      if (!/\S/.test(piece)) {
        parent.appendChild(document.createTextNode(piece))
      } else {
        parent.appendChild(this.makeSpan(piece, now, pieceIdx * 18))
      }
      idx = nextIdx
      pieceIdx += 1
    }
    this.ensureLoop()
  }

  private makeSpan(text: string, now: number, delayMs: number): HTMLSpanElement {
    const span = document.createElement('span')
    span.className = 'koto-reveal-span'
    span.textContent = text
    if (delayMs > 0) {
      span.style.animationDelay = `${Math.round(delayMs)}ms`
    }
    this.pendingSpans.push({ el: span, bornAt: now, delayMs })
    return span
  }

  private ensureLoop(): void {
    if (this.destroyed || this.rafId !== null || this.pendingSpans.length === 0) return
    if (typeof requestAnimationFrame !== 'function') return
    this.rafId = requestAnimationFrame(() => this.onFrame())
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId)
    }
    this.rafId = null
  }

  private onFrame(): void {
    this.rafId = null
    if (this.destroyed || !this.el) return
    const now = nowMs()
    const revealMs = this.getRevealMs()
    const force = !this.canAnimate()
    const keep: PendingReasoningSpan[] = []
    let settledAny = false

    for (const item of this.pendingSpans) {
      if (!this.el.contains(item.el)) continue
      if (force || now >= item.bornAt + revealMs + item.delayMs + 30) {
        item.el.className = ''
        item.el.style.animationDelay = ''
        item.el.dataset.kotoSettled = '1'
        settledAny = true
      } else {
        keep.push(item)
      }
    }
    this.pendingSpans = keep

    if (settledAny && !hasActiveSelectionInside(this.el)) {
      this.el.querySelectorAll<HTMLElement>('[data-koto-settled="1"]').forEach((span) => {
        if (span.parentNode) {
          span.replaceWith(document.createTextNode(span.textContent || ''))
        }
      })
      this.el.normalize()
    }

    if (this.pendingSpans.length > 0 && !this.destroyed) {
      this.ensureLoop()
    }
  }

  private settleAll(): void {
    this.stopLoop()
    if (!this.el) {
      this.pendingSpans = []
      return
    }
    this.el.querySelectorAll<HTMLElement>('.koto-reveal-span, [data-koto-settled="1"]').forEach((span) => {
      if (span.parentNode) {
        span.replaceWith(document.createTextNode(span.textContent || ''))
      }
    })
    this.el.normalize()
    this.pendingSpans = []
  }
}
