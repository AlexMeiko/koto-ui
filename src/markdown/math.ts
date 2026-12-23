/**
 * 纯 TS markdown-it 数学公式插件 + 本地 KaTeX 安全渲染器（trust: false，零 CDN）：
 * - 支持 $$...$$、\[...\] 块级公式，以及 \(...\)、$...$ 行内公式（带货币金额与代码反引号守卫）；
 * - 经 DOMPurify 净化后再由 hydrateKatexHtml 替换为安全 KaTeX HTML + MathML。
 */
import katex from 'katex'
import type MarkdownIt from 'markdown-it'
import type { StateBlock, StateInline } from 'markdown-it'
import { escapeHtml } from '../core/html'
import {
  decodePendingBlockMath,
  KOTO_PENDING_BLOCK_MATH_PREFIX,
  KOTO_PENDING_INLINE_MATH_PREFIX,
  KOTO_PENDING_INLINE_PAREN_PREFIX,
  KOTO_PENDING_MATH_END,
  looksLikePendingInlineMath,
} from './mathMarkers'

export { looksLikePendingInlineMath }

const MAX_KATEX_CACHE = 300
const katexRenderCache = new Map<string, string>()

/** 测试/诊断用途：清空本地 KaTeX LRU 缓存 */
export function clearKatexRenderCache(): void {
  katexRenderCache.clear()
}

function decodeBasicHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function isEscaped(src: string, pos: number): boolean {
  let backslashes = 0
  let i = pos - 1
  while (i >= 0 && src.charCodeAt(i) === 0x5c) {
    backslashes += 1
    i -= 1
  }
  return backslashes % 2 === 1
}

function isWhitespaceCode(ch: number): boolean {
  return ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d
}

function isAsciiDigit(ch: number): boolean {
  return ch >= 0x30 && ch <= 0x39
}

function parseMathBlock(state: StateBlock, startLine: number, endLine: number, silent: boolean): boolean {
  const startPos = state.bMarks[startLine] + state.tShift[startLine]
  const lineMax = state.eMarks[startLine]
  if (startPos + 2 > lineMax) return false

  const marker = state.src.slice(startPos, startPos + 2)
  let closeMarker = ''
  if (marker === '$$') closeMarker = '$$'
  else if (marker === '\\[') closeMarker = '\\]'
  else return false

  const firstLineRest = state.src.slice(startPos + 2, lineMax)
  const trimmedRest = firstLineRest.trimEnd()
  if (trimmedRest.length >= 2 && trimmedRest.endsWith(closeMarker)) {
    const innerRaw = trimmedRest.slice(0, -2)
    if (innerRaw.trim().length > 0 && !isEscaped(trimmedRest, trimmedRest.length - 2)) {
      if (silent) return true
      const token = state.push('koto_math_block', 'div', 0)
      token.block = true
      token.markup = marker
      token.content = innerRaw.trim()
      token.map = [startLine, startLine + 1]
      state.line = startLine + 1
      return true
    }
  }

  let nextLine = startLine
  let found = false
  let lastLineBeforeClose = ''

  while (++nextLine < endLine) {
    const pos = state.bMarks[nextLine] + state.tShift[nextLine]
    const max = state.eMarks[nextLine]
    if (pos < max && state.sCount[nextLine] < state.blkIndent) break
    const lineText = state.src.slice(pos, max)
    const trimmed = lineText.trimEnd()
    if (trimmed.endsWith(closeMarker) && !isEscaped(trimmed, trimmed.length - 2)) {
      lastLineBeforeClose = trimmed.slice(0, -2)
      found = true
      break
    }
  }

  if (!found) return false
  if (silent) return true

  const parts: string[] = []
  if (firstLineRest.trim()) parts.push(firstLineRest.trim())
  if (nextLine > startLine + 1) {
    parts.push(state.getLines(startLine + 1, nextLine, state.tShift[startLine], false))
  }
  if (lastLineBeforeClose.trim()) parts.push(lastLineBeforeClose.trimEnd())

  const content = parts.join('\n').trim()
  if (!content) return false

  const token = state.push('koto_math_block', 'div', 0)
  token.block = true
  token.markup = marker
  token.content = content
  token.map = [startLine, nextLine + 1]
  state.line = nextLine + 1
  return true
}

function parseMathInline(state: StateInline, silent: boolean): boolean {
  const src = state.src
  const pos = state.pos
  const max = state.posMax

  if (src.charCodeAt(pos) === 0x5c && pos + 1 < max) {
    const nextCh = src.charCodeAt(pos + 1)
    const isParen = nextCh === 0x28
    const isBracket = nextCh === 0x5b
    if (!isParen && !isBracket) return false
    const closeSeq = isParen ? '\\)' : '\\]'
    let search = pos + 2
    while (search < max) {
      const idx = src.indexOf(closeSeq, search)
      if (idx === -1 || idx >= max) return false
      if (!isEscaped(src, idx)) {
        const inner = src.slice(pos + 2, idx).trim()
        if (!inner) return false
        if (!silent) {
          const token = state.push(isBracket ? 'koto_math_block' : 'koto_math_inline', isBracket ? 'div' : 'span', 0)
          token.markup = isBracket ? '\\[' : '\\('
          token.content = inner
        }
        state.pos = idx + 2
        return true
      }
      search = idx + 2
    }
    return false
  }

  if (src.charCodeAt(pos) !== 0x24 || isEscaped(src, pos)) return false

  if (pos + 1 < max && src.charCodeAt(pos + 1) === 0x24) {
    let search = pos + 2
    while (search < max) {
      const idx = src.indexOf('$$', search)
      if (idx === -1 || idx >= max) return false
      if (!isEscaped(src, idx)) {
        const inner = src.slice(pos + 2, idx).trim()
        if (!inner) return false
        if (!silent) {
          const token = state.push('koto_math_block', 'div', 0)
          token.markup = '$$'
          token.content = inner
        }
        state.pos = idx + 2
        return true
      }
      search = idx + 2
    }
    return false
  }

  if (pos + 2 >= max) return false
  const afterOpen = src.charCodeAt(pos + 1)
  if (isWhitespaceCode(afterOpen) || afterOpen === 0x24) return false

  let closePos = -1
  for (let i = pos + 1; i < max; i += 1) {
    const ch = src.charCodeAt(i)
    if (ch === 0x0a || ch === 0x0d || ch === 0x60) break
    if (ch === 0x24 && !isEscaped(src, i)) {
      if (i + 1 < max && src.charCodeAt(i + 1) === 0x24) {
        i += 1
        continue
      }
      if (i + 1 < max && isAsciiDigit(src.charCodeAt(i + 1))) break
      if (isWhitespaceCode(src.charCodeAt(i - 1))) {
        if (i + 1 < max && !isWhitespaceCode(src.charCodeAt(i + 1))) break
        continue
      }
      closePos = i
      break
    }
  }

  if (closePos === -1) return false
  const inner = src.slice(pos + 1, closePos)
  if (!inner.trim()) return false
  if (/[\u4e00-\u9fff]/.test(inner) && !/[=+\-*/^_\\<>≤≥×÷±∈∑∫√()[\]{}]/.test(inner)) {
    return false
  }

  if (!silent) {
    const token = state.push('koto_math_inline', 'span', 0)
    token.markup = '$'
    token.content = inner
  }
  state.pos = closePos + 1
  return true
}

function parsePendingMathBlock(state: StateBlock, startLine: number, _endLine: number, silent: boolean): boolean {
  if (!(state.env as Record<string, unknown> | undefined)?.__kotoStreamingTail) return false
  const startPos = state.bMarks[startLine] + state.tShift[startLine]
  const lineMax = state.eMarks[startLine]
  const line = state.src.slice(startPos, lineMax)
  if (!line.startsWith(KOTO_PENDING_BLOCK_MATH_PREFIX) || !line.endsWith(KOTO_PENDING_MATH_END)) {
    return false
  }
  if (silent) return true
  const encoded = line.slice(KOTO_PENDING_BLOCK_MATH_PREFIX.length, -KOTO_PENDING_MATH_END.length)
  const token = state.push('koto_math_block_pending', 'div', 0)
  token.block = true
  token.content = decodePendingBlockMath(encoded)
  token.map = [startLine, startLine + 1]
  state.line = startLine + 1
  return true
}

function parsePendingMathInline(state: StateInline, silent: boolean): boolean {
  if (!(state.env as Record<string, unknown> | undefined)?.__kotoStreamingTail) return false
  const src = state.src
  const pos = state.pos
  let prefixLen = 0
  if (src.startsWith(KOTO_PENDING_INLINE_PAREN_PREFIX, pos)) {
    prefixLen = KOTO_PENDING_INLINE_PAREN_PREFIX.length
  } else if (src.startsWith(KOTO_PENDING_INLINE_MATH_PREFIX, pos)) {
    prefixLen = KOTO_PENDING_INLINE_MATH_PREFIX.length
  } else {
    return false
  }
  const bodyStart = pos + prefixLen
  const endIdx = src.indexOf(KOTO_PENDING_MATH_END, bodyStart)
  if (endIdx === -1 || endIdx >= state.posMax) return false
  if (!silent) {
    const token = state.push('koto_math_inline_pending', 'span', 0)
    token.content = src.slice(bodyStart, endIdx)
  }
  state.pos = endIdx + KOTO_PENDING_MATH_END.length
  return true
}

export function markdownItMathPlugin(md: MarkdownIt): void {
  md.block.ruler.before('fence', 'koto_math_block_pending', parsePendingMathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  })
  md.block.ruler.before('fence', 'koto_math_block', parseMathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  })
  md.inline.ruler.before('escape', 'koto_math_inline_pending', parsePendingMathInline)
  md.inline.ruler.before('escape', 'koto_math_inline', parseMathInline)

  md.renderer.rules.koto_math_inline = (tokens, idx) =>
    `<span class="koto-math-source" data-math-display="0">${md.utils.escapeHtml(tokens[idx].content)}</span>`

  md.renderer.rules.koto_math_block = (tokens, idx) =>
    `<div class="koto-math-source" data-math-display="1">${md.utils.escapeHtml(tokens[idx].content)}</div>\n`

  md.renderer.rules.koto_math_inline_pending = (tokens, idx) =>
    `<span class="koto-math-inline-pending" data-koto-math-pending="1">${md.utils.escapeHtml(tokens[idx].content)}</span>`

  md.renderer.rules.koto_math_block_pending = (tokens, idx) =>
    `<div class="koto-math-pending" data-koto-math-pending="1">${md.utils.escapeHtml(tokens[idx].content)}</div>\n`
}

const MATH_PLACEHOLDER_RE = /<(span|div)\b([^>]*\bkoto-math-source\b[^>]*)>([\s\S]*?)<\/\1>/g

export function renderKatexString(tex: string, displayMode: boolean): string {
  const cacheKey = `${displayMode ? '1' : '0'}:${tex}`
  const cached = katexRenderCache.get(cacheKey)
  if (cached !== undefined) {
    // 真 LRU：命中时刷新键顺序至最新端
    katexRenderCache.delete(cacheKey)
    katexRenderCache.set(cacheKey, cached)
    return cached
  }
  const rendered = katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
    trust: false,
    output: 'htmlAndMathml',
  })
  const texAttr = escapeHtml(tex)
  const html = displayMode
    ? `<div class="koto-math-block" data-koto-atomic="1" data-koto-tex="${texAttr}">${rendered}</div>`
    : `<span class="koto-math-inline" data-koto-atomic="1" data-koto-tex="${texAttr}">${rendered}</span>`
  if (katexRenderCache.size >= MAX_KATEX_CACHE) {
    const oldest = katexRenderCache.keys().next().value
    if (oldest !== undefined) katexRenderCache.delete(oldest)
  }
  katexRenderCache.set(cacheKey, html)
  return html
}

export function hydrateKatexHtml(sanitizedHtml: string): string {
  if (!sanitizedHtml || !sanitizedHtml.includes('koto-math-source')) {
    return sanitizedHtml
  }
  return sanitizedHtml.replace(MATH_PLACEHOLDER_RE, (_full, _tag, attrs: string, rawBody: string) => {
    const displayMode = /data-math-display=["']1["']/.test(attrs)
    const tex = decodeBasicHtmlEntities(rawBody).trim()
    if (!tex) return ''
    try {
      return renderKatexString(tex, displayMode)
    } catch {
      return rawBody
    }
  })
}
