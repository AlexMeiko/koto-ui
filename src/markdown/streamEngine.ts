/**
 * 纯 TS 非阻塞增量流式 Markdown 渲染引擎（生命周期与 rAF 调度编排器）：
 * - 块扫描委托 `streamScanner.ts`（真正累计 O(n)，修复 M1/M2/M3）；
 * - 活动尾部稳定化委托 `streamTail.ts`（零 HTML 占位泄漏，修复 M5）；
 * - 渐显结算队列委托 `streamAnim.ts`（统一自然收尾与 `flush()` 强清，修复 M6）；
 * - DOM 增量同步委托 `streamDomSync.ts`（统一冻结晋升与活动尾段同步）；
 * - 显式区分 `idle / streaming / finalized` 阶段，隔离 `frozenEnv` 与每帧 `tailEnv`，支持动态选项与 `reRender()`（修复 M2/M4/M7）。
 */
import { snapToCodePointBoundary } from './mathMarkers'
import { highlightCodeInnerSync } from './shiki'
import { StreamRevealAnimator } from './streamAnim'
import { StreamDomSyncer } from './streamDomSync'
import {
  createStreamScanState,
  LINK_REF_DEF,
  scanStableSplitOffset,
  type StreamScanState,
} from './streamScanner'
import { prepareStreamingTail } from './streamTail'

export type KotoStreamRevealPreset = 'fast' | 'elegant' | 'soft'
export type KotoStreamRevealStyle = 'silk' | 'wash' | 'typewriter' | 'none' | (string & {})

export const KOTO_STREAM_REVEAL_PRESETS: Record<KotoStreamRevealPreset, number> = {
  fast: 300,
  elegant: 480,
  soft: 660,
}

export function resolveStreamRevealMs(
  revealMs?: number,
  preset?: KotoStreamRevealPreset,
): number {
  if (typeof revealMs === 'number' && Number.isFinite(revealMs) && revealMs >= 0) {
    return Math.round(revealMs)
  }
  if (preset && Object.prototype.hasOwnProperty.call(KOTO_STREAM_REVEAL_PRESETS, preset)) {
    return KOTO_STREAM_REVEAL_PRESETS[preset]
  }
  return KOTO_STREAM_REVEAL_PRESETS.elegant
}

export interface StreamingEngineOptions {
  container: HTMLElement
  renderHtml: (
    markdown: string,
    opts: { isTail: boolean; isFullDoc?: boolean; env?: Record<string, unknown> },
  ) => string
  /** 判定完整文档收尾时是否需要与静态路径完全一致的全量解析（如 HTML 外壳包裹 Markdown，修复 R6） */
  needsFullStaticFinalize?: (content: string) => boolean
  revealMs?: number
  revealBlurPx?: number
  revealStyle?: KotoStreamRevealStyle
  showCursor?: boolean
  onFrozenSegment?: (nodes: Node[]) => void
  onTailRendered?: (tailEl: HTMLElement) => void
  onFinalize?: (container: HTMLElement) => void
  onSettled?: (container: HTMLElement) => void
}

type EnginePhase = 'idle' | 'streaming' | 'finalized'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

function cloneMarkdownEnv(env: Record<string, unknown>): Record<string, unknown> {
  const cloned: Record<string, unknown> = { ...env }
  const refs = env.references
  if (refs && typeof refs === 'object') {
    cloned.references = { ...(refs as Record<string, unknown>) }
  }
  return cloned
}

function serializeMarkdownReferences(env: Record<string, unknown>): string {
  const refs = env.references as Record<string, { href?: string; title?: string }> | undefined
  if (!refs || typeof refs !== 'object') return ''
  const keys = Object.keys(refs).sort()
  if (keys.length === 0) return ''
  return keys.map((k) => `${k}\u0001${refs[k]?.href ?? ''}\u0001${refs[k]?.title ?? ''}`).join('\u0002')
}

/**
 * 检查文本是否包含潜在的链接引用用法（排除顶层/空行后独立的 `[ref]: url` 定义行，
 * 同时保留段落续行中形似定义的快捷引用如 `Hello\n[ref]: example.`，修复 H3）。
 */
function hasReferenceLinkUsage(md: string): boolean {
  if (!md.includes('[')) return false
  const lines = md.split('\n')
  let canStartRefDef = true
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const isBlank = /^[ \t\r]*$/.test(line)
    if (isBlank) {
      canStartRefDef = true
      continue
    }
    if (canStartRefDef && LINK_REF_DEF.test(line)) {
      // 连续多个独立引用定义行（如 `[ref1]: /a\n[ref2]: /b`）均不视为正文引用用法
      canStartRefDef = true
      continue
    }
    if (line.includes('[')) return true
    canStartRefDef = false
  }
  return false
}

export class KotoStreamingMarkdownEngine {
  private container: HTMLElement
  private renderHtml: StreamingEngineOptions['renderHtml']
  private needsFullStaticFinalize?: StreamingEngineOptions['needsFullStaticFinalize']
  private onFrozenSegment?: StreamingEngineOptions['onFrozenSegment']
  private onTailRendered?: StreamingEngineOptions['onTailRendered']
  private onFinalize?: StreamingEngineOptions['onFinalize']
  private onSettled?: StreamingEngineOptions['onSettled']

  private revealMs: number
  private revealBlurPx: number
  private revealStyle: KotoStreamRevealStyle
  private showCursor: boolean | undefined

  private phase: EnginePhase = 'idle'
  private targetText = ''
  private displayedLen = 0
  private streaming = false
  private lastRenderedStreaming = false

  private safeOffset = 0
  private preFinalizeSafeOffset = 0
  private preFinalizeFrozenNodeCount = 0
  private scanState: StreamScanState = createStreamScanState()
  /** 仅保存已冻结前缀（0..safeOffset）或已提交引用定义的 env，绝不写入全篇静态重绘的未定稿末行定义 */
  private frozenEnv: Record<string, unknown> = {}
  /** 记录已冻结 DOM 实际渲染所用的引用表签名，用于判断冻结前缀是否需回填 */
  private frozenDomRefSig = ''
  private appliedRefDefVersion = 0
  /** 零重挂载边界注释节点：所有块自诞生起即直挂 container，冻结/收尾仅移动此注释，绝不打断 CSS 过渡或重启关键帧 */
  private tailMarker: Comment | null = null
  private cursorEl: HTMLSpanElement | null = null
  private rafId: number | null = null
  private destroyed = false

  private animator: StreamRevealAnimator
  private syncer: StreamDomSyncer

  constructor(options: StreamingEngineOptions) {
    this.container = options.container
    this.renderHtml = options.renderHtml
    this.needsFullStaticFinalize = options.needsFullStaticFinalize
    this.onFrozenSegment = options.onFrozenSegment
    this.onTailRendered = options.onTailRendered
    this.onFinalize = options.onFinalize
    this.onSettled = options.onSettled

    this.revealMs = resolveStreamRevealMs(options.revealMs)
    this.revealBlurPx = typeof options.revealBlurPx === 'number' ? Math.max(0, options.revealBlurPx) : 2
    this.revealStyle = options.revealStyle ?? 'silk'
    this.showCursor = options.showCursor

    this.animator = new StreamRevealAnimator({
      container: this.container,
      getRevealMs: () => this.revealMs,
      isAnimationEnabled: () => this.shouldAnimate(),
    })
    this.syncer = new StreamDomSyncer({
      animator: this.animator,
      getCursorEl: () => this.cursorEl,
    })

    this.syncContainerVars()
  }

  private syncContainerVars(): void {
    this.container.style.setProperty('--koto-stream-reveal-ms', `${this.revealMs}ms`)
    this.container.style.setProperty('--koto-stream-blur', `${this.revealBlurPx}px`)
    this.container.dataset.kotoStreamStyle = this.revealStyle
  }

  updateOptions(opts: {
    revealMs?: number
    revealBlurPx?: number
    revealStyle?: KotoStreamRevealStyle
    showCursor?: boolean
  }): void {
    if (opts.revealMs !== undefined) {
      this.revealMs = resolveStreamRevealMs(opts.revealMs)
    }
    if (opts.revealBlurPx !== undefined && Number.isFinite(opts.revealBlurPx)) {
      this.revealBlurPx = Math.max(0, opts.revealBlurPx)
    }
    if (opts.revealStyle !== undefined) {
      this.revealStyle = opts.revealStyle
    }
    // M7 fixed: 用 `'showCursor' in opts` 支持显式 false 还原为 undefined，并即时同步光标显示状态
    if ('showCursor' in opts) {
      this.showCursor = opts.showCursor
    }
    if ('showCursor' in opts || opts.revealStyle !== undefined) {
      if (!this.effectiveShowCursor()) {
        this.detachCursor()
      } else if (this.streaming && this.tailMarker) {
        this.placeCursor(true)
      }
    }
    this.syncContainerVars()
    if (this.animator.hasPendingWork()) {
      this.ensureLoop()
    }
  }

  private effectiveShowCursor(): boolean {
    if (this.showCursor !== undefined) return this.showCursor
    return this.revealStyle === 'typewriter'
  }

  private shouldAnimate(): boolean {
    return (
      typeof requestAnimationFrame === 'function'
      && this.revealStyle !== 'none'
      && this.revealStyle !== 'typewriter'
      && this.revealMs > 0
      && !prefersReducedMotion()
    )
  }

  private shouldPace(): boolean {
    return (
      typeof requestAnimationFrame === 'function'
      && this.revealStyle !== 'none'
      && !prefersReducedMotion()
    )
  }

  setContent(content: string, isStreaming: boolean): void {
    if (this.destroyed) return
    const next = content || ''

    // 流结束后以非流式更新正文时全量重渲染，保证段落与引用结构与静态一致
    if (!isStreaming && this.phase === 'finalized') {
      this.targetText = next
      this.displayedLen = next.length
      this.streaming = false
      this.renderFullStatic(next)
      return
    }

    // 流结束后重放相同正文或在其后继续追加（如工具调用或思考重放后继续输出）：
    // 无损恢复 tailEl 与冻结边界，保留已有 DOM 与已显示长度，仅为新增后缀增量更新/动画
    if (isStreaming && this.phase === 'finalized') {
      if (next === this.targetText) {
        this.restoreTailFromFinalized()
        this.phase = 'streaming'
        this.streaming = true
        this.lastRenderedStreaming = true
        this.displayedLen = next.length
        this.placeCursor(true)
        return
      }
      if (this.targetText.length > 0 && next.startsWith(this.targetText)) {
        const prevLen = this.targetText.length
        this.restoreTailFromFinalized()
        this.phase = 'streaming'
        this.streaming = true
        this.targetText = next
        this.displayedLen = prevLen
        if (!this.shouldPace()) {
          this.displayedLen = next.length
          this.renderStreamingSnapshot(next, true, nowMs())
        } else {
          this.ensureLoop()
        }
        return
      }
      this.reset()
    }

    // 流中遇到非追加式内容替换（切房、重生成、编辑）时重置增量状态
    const isNonAppend =
      Boolean(this.targetText)
      && !next.startsWith(this.targetText.slice(0, Math.min(this.displayedLen, this.targetText.length)))
    if (isNonAppend) {
      this.reset()
    }

    this.targetText = next
    this.streaming = isStreaming

    if (!isStreaming) {
      if ((this.phase === 'idle' && this.displayedLen === 0) || !this.shouldPace()) {
        this.displayedLen = next.length
        this.finalize(false)
        return
      }
      if (this.displayedLen >= next.length) {
        this.finalize(false)
        return
      }
      this.ensureLoop()
      return
    }

    this.phase = 'streaming'

    if (!this.shouldPace()) {
      this.displayedLen = next.length
      this.renderStreamingSnapshot(next, true, nowMs())
      return
    }

    if (this.displayedLen < next.length || !this.lastRenderedStreaming) {
      this.ensureLoop()
    }
  }

  /** 当宿主渲染选项变化（如 allowHtml / copyLabel）时，以当前内容全量安全重绘（修复 M4） */
  reRender(): void {
    if (this.destroyed || this.phase === 'idle') return
    if (this.phase === 'finalized' || !this.streaming) {
      this.renderFullStatic(this.targetText)
      return
    }
    const curDisplayed = this.targetText.slice(0, this.displayedLen)
    this.clearIncrementalDom()
    this.renderStreamingSnapshot(curDisplayed, true, nowMs())
  }

  /** 将已异步生成的 Shiki 代码高亮无损写入指定 `<pre>`（保活字符出生时间戳与在途渐显波） */
  applyHighlightedCodeBlock(pre: HTMLPreElement, highlightedInnerHtml: string): void {
    if (this.destroyed || !this.container.contains(pre)) return
    this.syncer.applyHighlightedCode(pre, highlightedInnerHtml, nowMs())
    if (this.animator.hasPendingWork()) {
      this.ensureLoop()
    }
  }

  /** 异步 Shiki 语言包加载完成时刷新活动尾段、已冻结前缀及已收尾在途动画代码块高亮 */
  refreshHighlighting(loadedLang?: string): void {
    if (this.destroyed || this.displayedLen === 0) return
    const slice = this.targetText.slice(0, this.displayedLen)
    const now = nowMs()
    if (this.tailMarker && this.tailMarker.parentNode === this.container) {
      this.renderTailSlice(slice.slice(this.safeOffset), this.lastRenderedStreaming, now)
    }
    const pendingPres = this.container.querySelectorAll<HTMLPreElement>('pre.koto-shiki-pre[data-shiki-state="pending"]')
    pendingPres.forEach((pre) => {
      const lang = (pre.dataset.shikiLang || '').trim()
      if (!lang || (loadedLang && lang !== loadedLang)) return
      const codeEl = pre.querySelector('code')
      if (!codeEl) return
      const highlighted = highlightCodeInnerSync(codeEl.textContent || '', lang)
      if (highlighted !== null) {
        this.syncer.applyHighlightedCode(pre, highlighted, now)
      }
    })
    if (this.animator.hasPendingWork()) {
      this.ensureLoop()
    }
  }

  /** 同步刷空积压并强制结算全部动画；若已完成正文收尾，仅结算动画绝不覆写续流边界（修复 G2） */
  flush(): void {
    if (this.destroyed) return
    this.stopLoop()
    this.displayedLen = this.targetText.length
    this.streaming = false
    if (this.phase === 'finalized') {
      this.detachCursor()
      this.animator.forceSettleAll(this.container)
      this.onSettled?.(this.container)
      return
    }
    this.finalize(true)
  }

  reset(): void {
    this.stopLoop()
    this.clearIncrementalDom()
    this.phase = 'idle'
    this.targetText = ''
    this.displayedLen = 0
    this.streaming = false
    this.lastRenderedStreaming = false
  }

  destroy(): void {
    this.destroyed = true
    this.stopLoop()
    this.detachCursor()
    this.animator.clear()
    this.tailMarker = null
  }

  private clearIncrementalDom(): void {
    this.detachCursor()
    this.animator.clear()
    this.container.innerHTML = ''
    this.tailMarker = null
    this.safeOffset = 0
    this.preFinalizeSafeOffset = 0
    this.preFinalizeFrozenNodeCount = 0
    this.scanState = createStreamScanState()
    this.frozenEnv = {}
    this.frozenDomRefSig = ''
    this.appliedRefDefVersion = 0
  }

  /** 在不移动任何真实 DOM 节点的前提下，将边界注释重新插回首次收尾前的位置 */
  private restoreTailFromFinalized(): void {
    if (!this.tailMarker || this.tailMarker.parentNode !== this.container) {
      const marker = document.createComment('koto-tail')
      const allNodes = this.container.childNodes
      const idx = Math.max(0, Math.min(this.preFinalizeFrozenNodeCount, allNodes.length))
      this.container.insertBefore(marker, allNodes[idx] || null)
      this.tailMarker = marker
    }
    this.safeOffset = this.preFinalizeSafeOffset
    this.scanState = createStreamScanState()
  }

  private ensureLoop(): void {
    if (this.destroyed || this.rafId !== null) return
    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(() => this.onFrame())
    } else {
      this.displayedLen = this.targetText.length
      if (this.streaming) {
        this.renderStreamingSnapshot(this.targetText, true, nowMs())
      } else {
        this.finalize(false)
      }
    }
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId)
    }
    this.rafId = null
  }

  private onFrame(): void {
    this.rafId = null
    if (this.destroyed) return
    const now = nowMs()
    const settledAny = this.animator.sweepSettlements(now)

    const backlog = this.targetText.length - this.displayedLen
    if (backlog > 0) {
      const divisor = this.revealStyle === 'typewriter' ? 12 : 9
      const step = this.streaming
        ? Math.max(1, Math.ceil(backlog / divisor))
        : Math.max(3, Math.ceil(backlog / 5))
      this.displayedLen = snapToCodePointBoundary(
        this.targetText,
        Math.min(this.targetText.length, this.displayedLen + step),
      )
      const slice = this.targetText.slice(0, this.displayedLen)
      const stillStreaming = this.streaming || this.displayedLen < this.targetText.length
      this.renderStreamingSnapshot(slice, stillStreaming, now)
      if (!this.streaming && this.displayedLen >= this.targetText.length) {
        this.finalize(false)
      }
    } else if (!this.streaming && this.lastRenderedStreaming) {
      this.finalize(false)
    }

    if (settledAny && this.phase === 'finalized' && !this.animator.hasPendingWork()) {
      this.animator.unwrapSettledSpans(this.container)
      this.onSettled?.(this.container)
    }

    const needsMore =
      this.displayedLen < this.targetText.length
      || this.animator.hasPendingWork()

    // Round 3 #3 fixed: 所有补帧统一走去重的 ensureLoop()，杜绝 finalize(false) 已排帧时再重复调度第二个 rAF！
    if (needsMore && !this.destroyed) {
      this.ensureLoop()
    }
  }

  private ensureTailMarker(): Comment {
    if (this.tailMarker && this.tailMarker.parentNode === this.container) return this.tailMarker
    const marker = document.createComment('koto-tail')
    this.container.appendChild(marker)
    this.tailMarker = marker
    return marker
  }

  private getLiveTailElements(marker: Comment): HTMLElement[] {
    const out: HTMLElement[] = []
    let cur: ChildNode | null = marker.nextSibling
    while (cur) {
      if (cur.nodeType === 1) out.push(cur as HTMLElement)
      cur = cur.nextSibling
    }
    return out
  }

  private renderStreamingSnapshot(content: string, isStreaming: boolean, now: number): void {
    this.lastRenderedStreaming = isStreaming
    const marker = this.ensureTailMarker()
    const scan = scanStableSplitOffset(content, this.scanState)

    // 当出现新的已换行引用定义（含多行 URL/标题续行）时，仅在冻结前缀存在潜在引用用法时同步 references
    if (this.scanState.committedRefDefVersion !== this.appliedRefDefVersion) {
      this.syncCommittedRefDefs(content, this.scanState.committedRefDefVersion)
    }

    const nextOffset = Math.max(scan.safeOffset, this.safeOffset)
    if (nextOffset > this.safeOffset) {
      this.detachCursor()
      const segStartRefSig = serializeMarkdownReferences(this.frozenEnv)
      const segmentMd = content.slice(this.safeOffset, nextOffset)
      const temp = document.createElement('div')
      temp.innerHTML = this.renderHtml(segmentMd, { isTail: false, env: this.frozenEnv })
      const expectedElems = Array.from(temp.children) as HTMLElement[]
      const liveTailElems = this.getLiveTailElements(marker)

      let promoted: Node[] = []
      const canPromote =
        expectedElems.length > 0
        && liveTailElems.length >= expectedElems.length
        && expectedElems.every((exp, idx) => {
          const live = liveTailElems[idx]
          return Boolean(live && this.syncer.canPromoteElement(live, exp))
        })

      if (canPromote) {
        expectedElems.forEach((exp, idx) => {
          this.syncer.syncPromotedElement(liveTailElems[idx], exp, now)
        })
        const stopBefore = liveTailElems[expectedElems.length] || null
        let cur: ChildNode | null = marker.nextSibling
        while (cur && cur !== stopBefore) {
          promoted.push(cur)
          cur = cur.nextSibling
        }
        // 仅移动边界注释节点本身：晋升块保持原地不动，绝不中止进行中的数学溶解过渡或重启渐显动画！
        this.container.insertBefore(marker, stopBefore)
      } else {
        if (liveTailElems.length >= expectedElems.length && expectedElems.length > 0) {
          const stopBefore = liveTailElems[expectedElems.length] || null
          let cur: ChildNode | null = marker.nextSibling
          while (cur && cur !== stopBefore) {
            const next = cur.nextSibling
            this.container.removeChild(cur)
            cur = next
          }
        } else {
          let cur: ChildNode | null = marker.nextSibling
          while (cur) {
            const next = cur.nextSibling
            this.container.removeChild(cur)
            cur = next
          }
        }
        const inserted = Array.from(temp.childNodes)
        const frag = document.createDocumentFragment()
        frag.append(...inserted)
        this.container.insertBefore(frag, marker)
        promoted = inserted
      }

      if (this.safeOffset === 0) {
        this.frozenDomRefSig = segStartRefSig
      } else if (segStartRefSig !== this.frozenDomRefSig) {
        this.frozenDomRefSig = '__stale__'
      }
      this.safeOffset = nextOffset
      this.onFrozenSegment?.(promoted)
    }

    this.renderTailSlice(content.slice(this.safeOffset), isStreaming, now)
  }

  private syncCommittedRefDefs(content: string, nextVersion: number): void {
    this.appliedRefDefVersion = nextVersion
    const committedMd = content.slice(0, this.scanState.scannedPos)
    if (!hasReferenceLinkUsage(committedMd)) return

    const prevRefSig = serializeMarkdownReferences(this.frozenEnv)
    const harvestedEnv: Record<string, unknown> = {}
    if (committedMd.trim()) {
      this.renderHtml(committedMd, { isTail: false, env: harvestedEnv })
    }
    const nextRefSig = serializeMarkdownReferences(harvestedEnv)
    this.frozenEnv = harvestedEnv

    // 即使当前尚未冻结前缀（safeOffset === 0），也已将最新引用表写入 frozenEnv，确保紧接着的冻结段直接带入链接
    if (this.safeOffset <= 0 || !this.tailMarker) return
    if (nextRefSig === prevRefSig && this.frozenDomRefSig === nextRefSig) return

    const frozenMd = content.slice(0, this.safeOffset)
    if (!hasReferenceLinkUsage(frozenMd)) return

    const prefixDiv = document.createElement('div')
    prefixDiv.innerHTML = this.renderHtml(frozenMd, {
      isTail: false,
      env: cloneMarkdownEnv(this.frozenEnv),
    })
    const frozenNodes = Array.from(prefixDiv.childNodes)
    let cur: ChildNode | null = this.container.firstChild
    while (cur && cur !== this.tailMarker) {
      const next = cur.nextSibling
      this.container.removeChild(cur)
      cur = next
    }
    const frag = document.createDocumentFragment()
    frag.append(...frozenNodes)
    this.container.insertBefore(frag, this.tailMarker)
    this.frozenDomRefSig = nextRefSig
    if (frozenNodes.length > 0) this.onFrozenSegment?.(frozenNodes)
  }

  private renderTailSlice(rawTail: string, isStreaming: boolean, now: number): void {
    const marker = this.ensureTailMarker()
    const prepared = isStreaming ? prepareStreamingTail(rawTail) : rawTail
    const temp = document.createElement('div')
    if (prepared.trim()) {
      // 当活动尾段覆盖全文（safeOffset === 0）时必须使用全新空 env，避免继承旧版本 frozenEnv
      const tailEnv = this.safeOffset === 0 ? {} : cloneMarkdownEnv(this.frozenEnv)
      temp.innerHTML = this.renderHtml(prepared, {
        isTail: isStreaming,
        isFullDoc: !isStreaming && this.safeOffset === 0,
        env: tailEnv,
      })
    }
    this.syncer.diffChildren(this.container, temp, now, marker)
    this.placeCursor(isStreaming)
    this.onTailRendered?.(this.container)
  }

  private renderFullStatic(content: string): void {
    this.stopLoop()
    this.clearIncrementalDom()
    this.phase = 'finalized'
    this.lastRenderedStreaming = false
    if (content.trim()) {
      scanStableSplitOffset(content, this.scanState)
      this.appliedRefDefVersion = this.scanState.committedRefDefVersion
      const env: Record<string, unknown> = {}
      this.container.innerHTML = this.renderHtml(content, { isTail: false, isFullDoc: true, env })
      this.frozenEnv = {}
      this.frozenDomRefSig = serializeMarkdownReferences(env)
    }
    this.safeOffset = content.length
    this.onFinalize?.(this.container)
  }

  /** 自然流结束与 `flush()` 共享的收尾流程 */
  private finalize(forceInstant: boolean): void {
    this.phase = 'finalized'
    this.lastRenderedStreaming = false
    this.detachCursor()

    const now = nowMs()
    const content = this.targetText
    if (!content.trim()) {
      this.clearIncrementalDom()
      this.phase = 'finalized'
      this.onFinalize?.(this.container)
      return
    }

    scanStableSplitOffset(content, this.scanState)

    if (this.safeOffset > 0 && content.includes(']:') && hasReferenceLinkUsage(content.slice(0, this.safeOffset))) {
      const finalEnv: Record<string, unknown> = {}
      const fullHtml = this.renderHtml(content, { isTail: false, isFullDoc: true, env: finalEnv })
      const finalRefSig = serializeMarkdownReferences(finalEnv)
      if (finalRefSig !== this.frozenDomRefSig) {
        this.animator.clear()
        this.tailMarker = null
        this.container.innerHTML = fullHtml
        this.frozenEnv = {}
        this.frozenDomRefSig = finalRefSig
        this.appliedRefDefVersion = this.scanState.committedRefDefVersion
        this.preFinalizeSafeOffset = 0
        this.preFinalizeFrozenNodeCount = 0
        this.safeOffset = content.length
        this.onFinalize?.(this.container)
        return
      }
    }

    const needsFullRebuild =
      (!this.tailMarker && this.safeOffset === 0)
      || Boolean(this.needsFullStaticFinalize?.(content))

    if (needsFullRebuild) {
      this.animator.clear()
      this.tailMarker = null
      const fullEnv: Record<string, unknown> = {}
      this.container.innerHTML = this.renderHtml(content, { isTail: false, isFullDoc: true, env: fullEnv })
      this.frozenEnv = {}
      this.frozenDomRefSig = serializeMarkdownReferences(fullEnv)
      this.appliedRefDefVersion = this.scanState.committedRefDefVersion
      this.preFinalizeSafeOffset = 0
      this.preFinalizeFrozenNodeCount = 0
      this.safeOffset = content.length
      this.onFinalize?.(this.container)
      return
    }

    if (forceInstant) this.animator.setSuspended(true)
    try {
      this.renderTailSlice(content.slice(this.safeOffset), false, now)

      this.preFinalizeSafeOffset = this.safeOffset
      if (this.tailMarker && this.tailMarker.parentNode === this.container) {
        let frozenCount = 0
        let scanNode: ChildNode | null = this.container.firstChild
        while (scanNode && scanNode !== this.tailMarker) {
          frozenCount += 1
          scanNode = scanNode.nextSibling
        }
        this.preFinalizeFrozenNodeCount = frozenCount
        // 仅移除注释边界节点，尾段内正在进行的动画/溶解过渡全程零中断
        this.tailMarker.remove()
        this.tailMarker = null
      } else {
        this.preFinalizeFrozenNodeCount = this.container.childNodes.length
      }

      if (forceInstant || !this.shouldAnimate()) {
        this.animator.forceSettleAll(this.container)
      } else {
        this.animator.sweepSettlements(now, false)
        this.animator.unwrapSettledSpans(this.container, false)
      }
    } finally {
      if (forceInstant) this.animator.setSuspended(false)
    }

    this.appliedRefDefVersion = this.scanState.committedRefDefVersion
    this.safeOffset = content.length
    this.onFinalize?.(this.container)
    if (!forceInstant && this.animator.hasPendingWork()) {
      this.ensureLoop()
    }
  }

  private detachCursor(): void {
    if (this.cursorEl && this.cursorEl.parentNode) {
      this.cursorEl.parentNode.removeChild(this.cursorEl)
    }
  }

  private placeCursor(isStreaming: boolean): void {
    if (!isStreaming || !this.effectiveShowCursor() || !this.tailMarker || this.tailMarker.parentNode !== this.container) {
      this.detachCursor()
      return
    }
    const host = this.findCursorHost(this.tailMarker)
    if (!host) {
      this.detachCursor()
      return
    }
    if (!this.cursorEl) {
      this.cursorEl = document.createElement('span')
      this.cursorEl.className = 'koto-stream-cursor'
      this.cursorEl.setAttribute('aria-hidden', 'true')
    }
    if (this.cursorEl.parentNode !== host || host.lastChild !== this.cursorEl) {
      host.appendChild(this.cursorEl)
    }
  }

  private findCursorHost(marker: Comment): HTMLElement | null {
    let last: HTMLElement | null = null
    let cur: ChildNode | null = this.container.lastChild
    while (cur && cur !== marker) {
      if (cur.nodeType === 1) {
        last = cur as HTMLElement
        break
      }
      cur = cur.previousSibling
    }
    if (!last) return null
    if (last.classList.contains('koto-math-stage')) {
      return last.querySelector<HTMLElement>('.koto-math-stage-source:not(.is-fading-out)')
    }
    if (last.classList.contains('koto-code-block-wrap')) {
      const lines = last.querySelectorAll<HTMLElement>('pre code > span.line')
      return lines.length > 0 ? lines[lines.length - 1] : last.querySelector<HTMLElement>('pre code')
    }
    if (last.classList.contains('koto-table-wrap')) {
      const cells = Array.from(last.querySelectorAll<HTMLElement>('tbody tr:last-child td, thead tr:last-child th'))
      for (let i = cells.length - 1; i >= 0; i -= 1) {
        if ((cells[i].textContent || '').trim()) return cells[i]
      }
      return cells[0] || null
    }
    if (last.tagName === 'UL' || last.tagName === 'OL') {
      const lis = last.querySelectorAll<HTMLElement>('li')
      return lis.length > 0 ? lis[lis.length - 1] : last
    }
    return last
  }
}
