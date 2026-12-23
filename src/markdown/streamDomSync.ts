/**
 * 流式 Markdown DOM 增量同步器：
 * - 统一活动尾段 diff 与晋升冻结节点 sync（消除重复的数学/代码块同步分支）；
 * - 保留 Shiki `<span class="line">` 间的 `\n` 文本节点与每字符出生时间戳，实现异步高亮零重刷；
 * - 对 SVG 节点统一使用 `getAttribute('class')` 防止 SVGAnimatedString 异常。
 */
import { snapToCodePointBoundary } from './mathMarkers'
import { hasActiveSelectionInside, type StreamRevealAnimator } from './streamAnim'

interface TimestampedLineElement extends HTMLElement {
  _kotoCharBornAt?: number[]
}

interface CodeTokenSegment {
  style: string
  className: string
  text: string
}

export function stripTransientClasses(cls: string): string {
  return cls.replace(/\b(?:koto-math-inline-dissolve|koto-frame-enter)\b/g, '').trim()
}

function isAtomicLeaf(node: Node | null): boolean {
  if (!node || node.nodeType !== 1) return false
  const el = node as HTMLElement
  return (
    el.dataset?.kotoAtomic === '1'
    || el.classList.contains('koto-math-inline')
    || el.classList.contains('koto-math-block')
    || el.classList.contains('katex')
    || el.tagName === 'MATH'
    || el.tagName === 'SVG'
  )
}

function isTextLike(node: Node | null): boolean {
  if (!node) return false
  if (node.nodeType === 3) return true
  if (node.nodeType === 1) {
    const el = node as HTMLElement
    return el.classList.contains('koto-reveal-span') || el.dataset?.kotoSettled === '1'
  }
  return false
}

function isBlockFrameElement(el: HTMLElement): boolean {
  return (
    el.classList.contains('koto-table-wrap')
    || el.classList.contains('koto-math-stage')
    || el.classList.contains('koto-math-block')
    || el.classList.contains('koto-code-block-wrap')
    || el.tagName === 'BLOCKQUOTE'
  )
}

function extractCodeLines(codeEl: HTMLElement): CodeTokenSegment[][] {
  const lineSpans = Array.from(codeEl.children).filter(
    (c): c is HTMLElement => c.tagName === 'SPAN' && c.classList.contains('line'),
  )
  if (lineSpans.length > 0) {
    return lineSpans.map((lineEl) => {
      const segs: CodeTokenSegment[] = []
      lineEl.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          const text = child.nodeValue || ''
          if (text) segs.push({ style: '', className: '', text })
        } else if (child.nodeType === 1) {
          const el = child as HTMLElement
          const text = el.textContent || ''
          if (text) {
            segs.push({
              style: el.getAttribute('style') || '',
              className: el.getAttribute('class') || '',
              text,
            })
          }
        }
      })
      return segs
    })
  }

  const raw = codeEl.textContent || ''
  return raw.split('\n').map((line) => (line ? [{ style: '', className: '', text: line }] : []))
}

export class StreamDomSyncer {
  private animator: StreamRevealAnimator
  private getCursorEl: () => HTMLSpanElement | null

  constructor(opts: {
    animator: StreamRevealAnimator
    getCursorEl: () => HTMLSpanElement | null
  }) {
    this.animator = opts.animator
    this.getCursorEl = opts.getCursorEl
  }

  /** 判断活动尾段的既有节点是否可与冻结段目标节点结构匹配并安全晋升 */
  canPromoteElement(live: HTMLElement, exp: HTMLElement): boolean {
    if (exp.classList.contains('koto-math-block') && live.classList.contains('koto-math-stage')) {
      return live.dataset.kotoMathClosed !== '1' || live.dataset.kotoTex === (exp.dataset.kotoTex || '')
    }
    return (
      live.tagName === exp.tagName
      && stripTransientClasses(live.getAttribute('class') || '') === stripTransientClasses(exp.getAttribute('class') || '')
    )
  }

  /** 在将活动尾段节点晋升至冻结容器前，同步末帧增量内容（如表格新行或同帧闭合公式） */
  syncPromotedElement(live: HTMLElement, exp: HTMLElement, now: number): void {
    if (exp.classList.contains('koto-math-block') && live.classList.contains('koto-math-stage')) {
      if (live.dataset.kotoMathClosed !== '1') {
        this.animator.dissolveMathStage(live, exp, now)
      }
      return
    }
    if (live.classList.contains('koto-code-block-wrap') && exp.classList.contains('koto-code-block-wrap')) {
      this.syncCodeBlockWrap(live, exp, now)
      return
    }
    if (
      live.classList.contains('koto-math-block')
      && exp.classList.contains('koto-math-block')
      && live.dataset.kotoTex === exp.dataset.kotoTex
    ) {
      return
    }
    if (!live.isEqualNode(exp)) {
      this.syncElementAttributes(live, exp)
      this.diffChildren(live, exp, now)
    }
  }

  diffChildren(
    oldEl: HTMLElement,
    newEl: HTMLElement,
    now: number,
    startAfterNode: ChildNode | null = null,
  ): void {
    const cursorEl = this.getCursorEl()
    if (cursorEl && cursorEl.parentNode === oldEl) {
      oldEl.removeChild(cursorEl)
    }

    if (!hasActiveSelectionInside(oldEl)) {
      let unwrapScan: ChildNode | null = startAfterNode ? startAfterNode.nextSibling : oldEl.firstChild
      while (unwrapScan) {
        const nextScan = unwrapScan.nextSibling
        if (unwrapScan.nodeType === 1 && (unwrapScan as HTMLElement).dataset?.kotoSettled === '1') {
          oldEl.replaceChild(document.createTextNode(unwrapScan.textContent || ''), unwrapScan)
        }
        unwrapScan = nextScan
      }
      if (!startAfterNode) {
        oldEl.normalize()
      }
    }

    const newNodes = Array.from(newEl.childNodes)
    let cur: ChildNode | null = startAfterNode ? startAfterNode.nextSibling : oldEl.firstChild

    for (let i = 0; i < newNodes.length; i += 1) {
      const nn = newNodes[i]

      if (!cur) {
        if (nn.nodeType === 3) {
          this.animator.appendAnimatedText(oldEl, nn.nodeValue || '', null, now)
        } else if (nn.nodeType === 1) {
          oldEl.appendChild(this.cloneWithSoftReveal(nn as HTMLElement, now))
        }
        continue
      }

      // 1. 文本段差异更新（前缀保活 + LCP 回退）
      if (nn.nodeType === 3 && isTextLike(cur)) {
        const run: Node[] = []
        let combinedOld = ''
        let scan: ChildNode | null = cur
        while (scan && isTextLike(scan)) {
          run.push(scan)
          combinedOld += scan.textContent || ''
          scan = scan.nextSibling
        }
        const newT = nn.nodeValue || ''
        if (newT === combinedOld) {
          cur = scan
        } else if (newT.startsWith(combinedOld) && combinedOld.length > 0) {
          this.animator.appendAnimatedText(oldEl, newT.slice(combinedOld.length), scan, now)
          cur = scan
        } else if (combinedOld.startsWith(newT) && newT.length > 0) {
          this.trimRunToLength(oldEl, run, newT.length)
          cur = scan
        } else {
          let lcp = 0
          const maxLcp = Math.min(combinedOld.length, newT.length)
          while (lcp < maxLcp && combinedOld[lcp] === newT[lcp]) lcp += 1
          if (lcp > 0) {
            this.trimRunToLength(oldEl, run, lcp)
            const tail = newT.slice(lcp)
            if (tail) this.animator.appendAnimatedText(oldEl, tail, scan, now)
          } else {
            run.forEach((n) => oldEl.removeChild(n))
            this.animator.appendAnimatedText(oldEl, newT, scan, now)
          }
          cur = scan
        }
        continue
      }

      if (cur.nodeType === 1 && nn.nodeType === 1) {
        const curEl = cur as HTMLElement
        const newElNode = nn as HTMLElement

        // 2. 块级数学 `.koto-math-stage` 生命周期（已闭合舞台绝不接受新 pending 或异公式）
        if (curEl.classList.contains('koto-math-stage')) {
          if (newElNode.classList.contains('koto-math-pending') && curEl.dataset.kotoMathClosed !== '1') {
            this.updateMathStageSource(curEl, newElNode.textContent || '', now)
            cur = cur.nextSibling
            continue
          }
          if (newElNode.classList.contains('koto-math-block')) {
            if (curEl.dataset.kotoMathClosed !== '1') {
              this.animator.dissolveMathStage(curEl, newElNode, now)
              cur = cur.nextSibling
              continue
            }
            if (curEl.dataset.kotoTex === (newElNode.dataset.kotoTex || '')) {
              cur = cur.nextSibling
              continue
            }
          }
        }

        // 3. 原子数学节点（行内 & 块级）-> 相同 TeX 永不重绘
        if (
          (curEl.classList.contains('koto-math-inline') && newElNode.classList.contains('koto-math-inline'))
          || (curEl.classList.contains('koto-math-block') && newElNode.classList.contains('koto-math-block'))
        ) {
          if (curEl.dataset.kotoTex === newElNode.dataset.kotoTex) {
            cur = cur.nextSibling
            continue
          }
        }

        // 4. Shiki 代码块外框 -> 增量同步语言头与代码行
        if (curEl.classList.contains('koto-code-block-wrap') && newElNode.classList.contains('koto-code-block-wrap')) {
          this.syncCodeBlockWrap(curEl, newElNode, now)
          cur = cur.nextSibling
          continue
        }

        // 5. 同标签同语义类 -> 递归同步
        if (
          curEl.tagName === newElNode.tagName
          && stripTransientClasses(curEl.getAttribute('class') || '') === stripTransientClasses(newElNode.getAttribute('class') || '')
        ) {
          const next = cur.nextSibling
          if (!curEl.isEqualNode(newElNode)) {
            this.syncElementAttributes(curEl, newElNode)
            this.diffChildren(curEl, newElNode, now)
          }
          cur = next
          continue
        }
      }

      // 6. 节点类型变化（如 pending 行内公式 -> KaTeX，或文本 -> 元素）
      const next = cur.nextSibling
      if (nn.nodeType === 1) {
        const newElNode = nn as HTMLElement
        if (newElNode.classList.contains('koto-math-inline')) {
          const clone = newElNode.cloneNode(true) as HTMLElement
          const bornAt =
            cur.nodeType === 1 && (cur as HTMLElement).dataset?.kotoBornAt
              ? Number((cur as HTMLElement).dataset.kotoBornAt)
              : now
          const elapsed = Math.max(0, (now - bornAt) * 0.6)
          if (this.animator.shouldAnimate() && elapsed < this.animator.getRevealDurationMs()) {
            clone.classList.add('koto-math-inline-dissolve')
            if (elapsed > 0) clone.style.animationDelay = `-${Math.round(elapsed)}ms`
            clone.addEventListener(
              'animationend',
              () => {
                clone.classList.remove('koto-math-inline-dissolve')
                clone.style.animationDelay = ''
              },
              { once: true },
            )
          }
          oldEl.replaceChild(clone, cur)
          cur = next
          continue
        }

        if (isTextLike(cur)) {
          let scan = cur.nextSibling
          while (scan && isTextLike(scan)) {
            const del = scan
            scan = scan.nextSibling
            oldEl.removeChild(del)
          }
          oldEl.replaceChild(this.cloneWithSoftReveal(newElNode, now), cur)
          cur = scan
          continue
        }

        oldEl.replaceChild(this.cloneWithSoftReveal(newElNode, now), cur)
        cur = next
      } else {
        oldEl.replaceChild(this.animator.makeRevealSpan(nn.nodeValue || '', now), cur)
        cur = next
      }
    }

    while (cur) {
      const next = cur.nextSibling
      oldEl.removeChild(cur)
      cur = next
    }
  }

  private trimRunToLength(parent: HTMLElement, run: Node[], keepLen: number): void {
    let seen = 0
    for (const node of run) {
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

  private cloneWithSoftReveal(el: HTMLElement, now: number): HTMLElement {
    if (el.classList.contains('koto-math-pending')) {
      return this.createMathStage(el.textContent || '', now)
    }

    const clone = el.cloneNode(true) as HTMLElement
    const walkAndWrap = (node: Node) => {
      if (node.nodeType === 1) {
        const curEl = node as HTMLElement
        if (
          this.animator.shouldAnimate()
          && isBlockFrameElement(curEl)
          && !curEl.parentElement?.closest('.koto-frame-enter')
        ) {
          curEl.classList.add('koto-frame-enter')
        }
        if (curEl.classList.contains('koto-math-inline-pending')) {
          curEl.dataset.kotoBornAt = String(now)
        }
        if (curEl.classList.contains('koto-math-inline')) {
          if (this.animator.shouldAnimate()) {
            curEl.classList.add('koto-math-inline-dissolve')
            curEl.addEventListener('animationend', () => curEl.classList.remove('koto-math-inline-dissolve'), { once: true })
          }
          return
        }
        if (isAtomicLeaf(curEl)) return
        if (curEl.classList.contains('koto-code-block-wrap')) {
          const pre = curEl.querySelector<HTMLElement>('pre.koto-shiki-pre')
          if (pre) this.syncShikiCodeElement(pre, pre.cloneNode(true) as HTMLElement, now)
          return
        }
        Array.from(curEl.childNodes).forEach(walkAndWrap)
      } else if (node.nodeType === 3 && node.nodeValue) {
        const frag = document.createDocumentFragment()
        this.animator.appendAnimatedText(frag, node.nodeValue, null, now)
        node.parentNode?.replaceChild(frag, node)
      }
    }
    walkAndWrap(clone)
    return clone
  }

  private createMathStage(initialTex: string, now: number): HTMLElement {
    const stage = document.createElement('div')
    stage.className = this.animator.shouldAnimate() ? 'koto-math-stage koto-frame-enter' : 'koto-math-stage'
    const srcLayer = document.createElement('div')
    srcLayer.className = 'koto-math-stage-layer koto-math-stage-source'
    srcLayer.dataset.kotoRaw = initialTex
    if (initialTex) {
      this.animator.appendAnimatedText(srcLayer, initialTex, null, now)
    }
    const rndLayer = document.createElement('div')
    rndLayer.className = 'koto-math-stage-layer koto-math-stage-rendered'
    stage.append(srcLayer, rndLayer)
    return stage
  }

  private updateMathStageSource(stage: HTMLElement, nextTex: string, now: number): void {
    const srcLayer = stage.querySelector<HTMLElement>('.koto-math-stage-source')
    if (!srcLayer) return
    const prevTex = srcLayer.dataset.kotoRaw || ''
    if (nextTex === prevTex) return
    const cursorEl = this.getCursorEl()
    const beforeNode = cursorEl && cursorEl.parentNode === srcLayer ? cursorEl : null
    if (nextTex.startsWith(prevTex)) {
      this.animator.appendAnimatedText(srcLayer, nextTex.slice(prevTex.length), beforeNode, now)
    } else if (prevTex.startsWith(nextTex) && /^\s+$/.test(prevTex.slice(nextTex.length))) {
      const run = Array.from(srcLayer.childNodes).filter((n) => isTextLike(n))
      this.trimRunToLength(srcLayer, run, nextTex.length)
    } else {
      if (beforeNode) srcLayer.removeChild(beforeNode)
      srcLayer.textContent = nextTex
    }
    srcLayer.dataset.kotoRaw = nextTex
  }

  /** 将异步加载完成的 Shiki 高亮 HTML 无损应用到已冻结/已收尾代码块，保活字符出生时间戳与在途渐显波 */
  applyHighlightedCode(pre: HTMLPreElement, highlightedInnerHtml: string, now: number): void {
    const codeEl = pre.querySelector<HTMLElement>('code')
    if (!codeEl) return
    const lineEls = Array.from(codeEl.children).filter(
      (c): c is TimestampedLineElement => c.tagName === 'SPAN' && c.classList.contains('line'),
    )
    const hasCharTimestamps = lineEls.some((el) => Array.isArray(el._kotoCharBornAt))
    if (!hasCharTimestamps) {
      codeEl.innerHTML = highlightedInnerHtml
      pre.dataset.shikiState = 'done'
      return
    }
    const tempPre = document.createElement('pre')
    tempPre.className = pre.className
    tempPre.dataset.shikiLang = pre.dataset.shikiLang || ''
    tempPre.dataset.shikiState = 'done'
    const tempCode = document.createElement('code')
    tempCode.innerHTML = highlightedInnerHtml
    tempPre.appendChild(tempCode)
    this.syncShikiCodeElement(pre, tempPre, now)
  }

  private syncCodeBlockWrap(oldWrap: HTMLElement, newWrap: HTMLElement, now: number): void {
    const oldLang = oldWrap.querySelector<HTMLElement>('.koto-code-lang')
    const newLang = newWrap.querySelector<HTMLElement>('.koto-code-lang')
    if (oldLang && newLang && oldLang.textContent !== newLang.textContent) {
      oldLang.textContent = newLang.textContent
    }
    const oldPre = oldWrap.querySelector<HTMLElement>('pre.koto-shiki-pre')
    const newPre = newWrap.querySelector<HTMLElement>('pre.koto-shiki-pre')
    if (oldPre && newPre) {
      this.syncShikiCodeElement(oldPre, newPre, now)
    }
  }

  syncShikiCodeElement(oldPre: HTMLElement, newPre: HTMLElement, now: number): void {
    const newLang = newPre.dataset.shikiLang || ''
    const newState = newPre.dataset.shikiState || ''
    if (oldPre.dataset.shikiLang !== newLang) oldPre.dataset.shikiLang = newLang
    if (oldPre.dataset.shikiState !== newState) oldPre.dataset.shikiState = newState

    let oldCode = oldPre.querySelector<HTMLElement>('code')
    const newCode = newPre.querySelector<HTMLElement>('code')
    if (!newCode) return
    if (!oldCode) {
      oldCode = document.createElement('code')
      oldPre.appendChild(oldCode)
    }

    const nextLines = extractCodeLines(newCode)
    const existingLineEls = Array.from(oldCode.children).filter(
      (c): c is TimestampedLineElement => c.tagName === 'SPAN' && c.classList.contains('line'),
    )

    if (existingLineEls.length === 0 && oldCode.childNodes.length > 0) {
      oldCode.innerHTML = ''
    }

    const animate = this.animator.shouldAnimate()
    const revealMs = this.animator.getRevealDurationMs()

    for (let lineIdx = 0; lineIdx < nextLines.length; lineIdx += 1) {
      let lineEl = existingLineEls[lineIdx]
      if (!lineEl) {
        if (lineIdx > 0) {
          oldCode.appendChild(document.createTextNode('\n'))
        }
        lineEl = document.createElement('span') as TimestampedLineElement
        lineEl.className = 'line'
        oldCode.appendChild(lineEl)
        existingLineEls.push(lineEl)
      }

      const segs = nextLines[lineIdx]
      const fullText = segs.map((s) => s.text).join('')
      if (!lineEl._kotoCharBornAt) lineEl._kotoCharBornAt = []
      const bornArr = lineEl._kotoCharBornAt
      const prevLen = bornArr.length
      if (fullText.length > prevLen) {
        // 按完整码点赋予一致的出生时间戳，避免 Emoji 代理对高低项被拆入不同动画节点（修复 G5）
        let idx = prevLen
        let cpStep = 0
        while (idx < fullText.length) {
          const nextIdx = snapToCodePointBoundary(fullText, idx + 1)
          const stamp = now + Math.min(cpStep, 5) * 16
          for (let j = idx; j < nextIdx; j += 1) {
            bornArr.push(stamp)
          }
          idx = nextIdx
          cpStep += 1
        }
      } else if (fullText.length < prevLen) {
        bornArr.length = fullText.length
      }

      const tokenSig = segs.map((s) => `${s.style}|${s.className}|${s.text}`).join('\u0001')
      if (lineEl.dataset.kotoLineSig === tokenSig) continue
      lineEl.dataset.kotoLineSig = tokenSig

      const frag = document.createDocumentFragment()
      let charOffset = 0
      for (const seg of segs) {
        const host: Node = seg.style || seg.className ? document.createElement('span') : frag
        if (host !== frag) {
          const hostEl = host as HTMLElement
          if (seg.style) hostEl.setAttribute('style', seg.style)
          if (seg.className) hostEl.setAttribute('class', seg.className)
        }

        let pos = 0
        while (pos < seg.text.length) {
          const bornAt = bornArr[charOffset + pos] ?? now
          const elapsed = now - bornAt
          if (!animate || elapsed >= revealMs) {
            let end = snapToCodePointBoundary(seg.text, pos + 1)
            while (
              end < seg.text.length
              && (!animate || now - (bornArr[charOffset + end] ?? now) >= revealMs)
            ) {
              end = snapToCodePointBoundary(seg.text, end + 1)
            }
            host.appendChild(document.createTextNode(seg.text.slice(pos, end)))
            pos = end
          } else {
            let end = snapToCodePointBoundary(seg.text, pos + 1)
            while (end < seg.text.length && (bornArr[charOffset + end] ?? now) === bornAt) {
              end = snapToCodePointBoundary(seg.text, end + 1)
            }
            const span = document.createElement('span')
            span.className = 'koto-reveal-span'
            span.textContent = seg.text.slice(pos, end)
            if (elapsed > 0) {
              span.style.animationDelay = `-${Math.round(elapsed)}ms`
            } else if (elapsed < 0) {
              span.style.animationDelay = `${Math.round(-elapsed)}ms`
            }
            this.animator.trackSpan(span, bornAt, 0)
            host.appendChild(span)
            pos = end
          }
        }

        if (host !== frag) frag.appendChild(host)
        charOffset += seg.text.length
      }

      lineEl.replaceChildren(frag)
    }

    while (existingLineEls.length > nextLines.length) {
      const last = existingLineEls.pop()!
      const prev = last.previousSibling
      if (prev && prev.nodeType === 3 && prev.nodeValue === '\n') {
        oldCode.removeChild(prev)
      }
      oldCode.removeChild(last)
    }
  }

  private syncElementAttributes(oldEl: HTMLElement, newEl: HTMLElement): void {
    const syncStyle = oldEl.tagName === 'TH' || oldEl.tagName === 'TD'
    Array.from(oldEl.attributes).forEach((attr) => {
      if (attr.name.startsWith('data-koto-') || attr.name === 'class') return
      if (attr.name === 'style' && !syncStyle) return
      if (!newEl.hasAttribute(attr.name)) oldEl.removeAttribute(attr.name)
    })
    Array.from(newEl.attributes).forEach((attr) => {
      if (attr.name === 'class') return
      if (attr.name === 'style' && !syncStyle) return
      if (oldEl.getAttribute(attr.name) !== attr.value) {
        oldEl.setAttribute(attr.name, attr.value)
      }
    })
  }
}
