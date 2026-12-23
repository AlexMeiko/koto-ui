/**
 * 零依赖的流式 Markdown 增量块状态扫描器与共享容器语法辅助：
 * - 为 `streamScanner.ts` 与 `streamTail.ts` 提供统一的围栏、列表缩进、块引用前缀与 CRLF 处理，
 *   消除两端上下文判断漂移；
 * - 持久化已完成行（以 `\n` 结尾）状态，并对已明确类型的末行（普通长行、长表格行、长引用定义、
 *   纯空白行、纯短横线行）启用增量锁定快路径，保证 O(n) 扫描与稳定签名；
 * - 追踪多行引用定义（标签 / URL / 标题跨 1~3 行）变更版本，支撑跨段引用回填。
 */

export const BLANK_LINE = /^[ \t]*$/
export const LEADING_INDENT = /^[ \t]/
export const LIST_MARKER = /^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/
export const LIST_ITEM_PREFIX_RE = /^( {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]+)(.*)$/
export const BLOCKQUOTE = /^ {0,3}>/
export const BLOCKQUOTE_PREFIX = /^(?: {0,3}>[ \t]?)+/
export const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/
export const LINK_REF_DEF = /^(?: {0,3}(?:>[ \t]?|(?:[-*+]|\d{1,9}[.)])[ \t]+))* {0,3}\[[^\]^]+\]:/
export const FENCE_START = /^ {0,3}(?:(`{3,})[^`]*$|(~{3,}).*$)/
export const FENCE_END = /^ {0,3}(`{3,}|~{3,})[ \t]*$/
export const HTML_BLOCK_START = /^ {0,3}(?:<!--|<\?|<!\[CDATA\[|<!\/?[A-Za-z][^>\s]*|<\/?[A-Za-z][^>\s]*)/
export const TABLE_LINE = /^ {0,3}\|/
export const TABLE_SEP_LINE = /^\|?\s*:?-{1,}:?\s*(?:\|\s*:?-{1,}:?\s*)*\|?\s*$/
export const PARTIAL_TABLE_SEP = /^\|[\|\s:\-]*$/

const INCOMPLETE_TRAILING_MARKER = /^ {0,3}(?:\d{1,9}|[-*+]|>|\[|=+|-+)[ \t]*$/
const MAYBE_REF_DEF_START = /^(?: {0,3}(?:>[ \t]?|(?:[-*+]|\d{1,9}[.)])[ \t]+))* {0,3}\[/
const TABLE_SEP_CHARS_ONLY = /^[\s|:\-]+$/
const TABLE_SEP_CELL_COMPLETE = /^:?-{1,}:?$/
const TABLE_SEP_CELL_PARTIAL = /^(?:|:?-{0,}:?)$/
const SETEXT_DELTA_ONLY = /^[-= \t\r]*$/

const HTML_BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'base', 'basefont', 'blockquote', 'body', 'caption',
  'center', 'col', 'colgroup', 'dd', 'details', 'dialog', 'dir', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'frame', 'frameset', 'h1', 'h2',
  'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hr', 'html', 'iframe', 'legend', 'li',
  'link', 'main', 'menu', 'menuitem', 'nav', 'noframes', 'ol', 'optgroup', 'option',
  'p', 'param', 'section', 'source', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th',
  'thead', 'title', 'tr', 'track', 'ul',
])

export interface FenceState {
  char: string
  length: number
  /** 围栏所属容器的续行前缀（用于判定容器退出、精确闭合匹配及 Case A 自动补全） */
  closePrefix: string
}

export type PartialLockKind = 'none' | 'locked' | 'blank' | 'setext'

export interface StreamScanState {
  /** 下一次待扫描的完整行起始偏移（始终为 0 或紧跟在 '\n' 之后） */
  scannedPos: number
  /** 已累计扫描的字符数 */
  totalScannedChars: number
  /** 已确认完整行中最近一次安全冻结边界 */
  committedSafeOffset: number
  prevBlank: boolean
  prevBlockClosed: boolean
  prevTableLine: boolean
  tableHeaderCols: number
  listIndent: number
  fence: FenceState | null
  mathCloseMarker: '$$' | '\\]' | null
  htmlEndToken: string | null
  inHtmlBlock: boolean
  /** 代码上下文之外的未闭合行内/跨行 HTML 注释状态 */
  inHtmlComment: boolean
  /** 已确认完整行中引用定义（含最多 2 行续行 URL/标题）的递增版本号 */
  committedRefDefVersion: number
  hasCommittedRefDef: boolean
  /** 多行引用定义剩余可捕获的续行计数（最多 2 行：URL + 标题） */
  refDefContinuationsLeft: number
  /** 末行增量锁定状态（避免长行在无换行追加时退化为二次扫描） */
  partialLockKind: PartialLockKind
  partialCursor: number
  partialSafeOffset: number
  partialIsRefDef: boolean
}

export interface StreamScanSnapshot {
  safeOffset: number
  /** 稳定的引用定义版本签名（同一未变内容连续扫描返回完全一致的签名） */
  refDefSignature: string
  hasAnyRefDef: boolean
}

export function stripTrailingCR(line: string): string {
  return line.endsWith('\r') ? line.slice(0, -1) : line
}

/**
 * 按 GFM 表格规则拆分列：正确剥离首尾可选未转义 `|`，并保留单元格内转义 `\|`。
 */
export function splitTableColumns(line: string): string[] {
  const trimmed = stripTrailingCR(line).trim()
  if (!trimmed) return []
  let start = 0
  let end = trimmed.length
  if (trimmed[0] === '|') start = 1
  if (end > start && trimmed[end - 1] === '|') {
    let backslashes = 0
    for (let i = end - 2; i >= start && trimmed[i] === '\\'; i -= 1) {
      backslashes += 1
    }
    if (backslashes % 2 === 0) {
      end -= 1
    }
  }
  if (start >= end) return []
  const body = trimmed.slice(start, end)
  const cols: string[] = []
  let cell = ''
  let backslashes = 0
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i]
    if (ch === '|' && backslashes % 2 === 0) {
      cols.push(cell.trim())
      cell = ''
      backslashes = 0
      continue
    }
    cell += ch
    backslashes = ch === '\\' ? backslashes + 1 : 0
  }
  cols.push(cell.trim())
  return cols
}

/**
 * 判断分隔行是否已完整且列数与表头一致（严格对齐 markdown-it GFM 表格规则）。
 */
export function isCompleteTableSepLine(line: string, expectedCols?: number): boolean {
  const trimmed = stripTrailingCR(line).trim()
  if (!trimmed || !trimmed.includes('|') || !TABLE_SEP_LINE.test(trimmed)) return false
  const cols = splitTableColumns(trimmed)
  if (cols.length === 0) return false
  if (expectedCols !== undefined && cols.length !== expectedCols) return false
  return cols.every((c) => TABLE_SEP_CELL_COMPLETE.test(c))
}

/**
 * 判断分隔行是否处于合法的流式输入中间态（列数 <= 表头列数，已输入单元格均为合法分隔符或空白）。
 */
export function isPartialTableSepLine(line: string, expectedCols: number): boolean {
  const trimmed = stripTrailingCR(line).trim()
  if (trimmed === '') return true
  if (!/^\|?[\|\s:\-]*$/.test(trimmed)) return false
  const cols = splitTableColumns(trimmed)
  if (cols.length > expectedCols) return false
  return cols.every((c) => TABLE_SEP_CELL_PARTIAL.test(c))
}

export function countLeadingSpaces(line: string): number {
  let cols = 0
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === ' ') cols += 1
    else if (ch === '\t') cols += 4 - (cols % 4)
    else break
  }
  return cols
}

export function extractBlockquotePrefix(line: string): { prefix: string; rest: string } {
  const clean = stripTrailingCR(line)
  const matched = BLOCKQUOTE_PREFIX.exec(clean)
  if (!matched) return { prefix: '', rest: clean }
  return { prefix: matched[0], rest: clean.slice(matched[0].length) }
}

export function updateListIndent(lineWithoutQuote: string, currentListIndent: number): number {
  const listMatch = LIST_ITEM_PREFIX_RE.exec(lineWithoutQuote)
  if (listMatch) return listMatch[1].length
  if (BLANK_LINE.test(lineWithoutQuote)) return currentListIndent
  if (currentListIndent > 0 && countLeadingSpaces(lineWithoutQuote) >= currentListIndent) {
    return currentListIndent
  }
  return 0
}

export function isFenceClose(line: string, fence: Pick<FenceState, 'char' | 'length'>): boolean {
  const matched = FENCE_END.exec(stripTrailingCR(line))
  if (!matched) return false
  return matched[1][0] === fence.char && matched[1].length >= fence.length
}

/**
 * 统一的容器感知围栏起始识别：覆盖顶层围栏、块引用内围栏、任意层列表+块引用嵌套围栏（如 `- > ~~~sh`）、
 * 以及活跃列表项内的续行缩进围栏（2 格与 4 格缩进均按实际容器缩进补齐闭合围栏）。
 */
export function matchContainerFenceOpen(
  rawLine: string,
  currentListIndent: number,
): { fence: FenceState; nextListIndent: number } | null {
  const clean = stripTrailingCR(rawLine)

  // 1. 活跃列表项内缩进续行围栏（优先于 0..3 空格顶层规则，保证 2 格缩进 `  ~~~sh` 保留 `'  '` 闭合前缀）
  const { prefix: leadQuote, rest: afterLeadQuote } = extractBlockquotePrefix(clean)
  if (currentListIndent > 0) {
    const leadingSpaces = /^ */.exec(afterLeadQuote)?.[0].length ?? 0
    if (leadingSpaces >= currentListIndent && leadingSpaces <= currentListIndent + 3) {
      const indentedCandidate = afterLeadQuote.slice(currentListIndent)
      const { prefix: innerQuote, rest: afterInnerQuote } = extractBlockquotePrefix(indentedCandidate)
      const indentedFence = FENCE_START.exec(afterInnerQuote)
      if (indentedFence) {
        const seq = indentedFence[1] || indentedFence[2]
        return {
          fence: {
            char: seq[0],
            length: seq.length,
            closePrefix: `${leadQuote}${' '.repeat(leadingSpaces)}${innerQuote}`,
          },
          nextListIndent: currentListIndent,
        }
      }
    }
  }

  // 2. 剥离任意层交替的块引用与列表项前缀（涵盖顶层、`> ~~~`、`- ~~~`、`- > ~~~`、`> - ~~~` 等）
  let rest = clean
  let closePrefix = ''
  let nextListIndent = currentListIndent
  let peeledContainer = false

  while (rest.length > 0) {
    const qMatch = /^( {0,3}>[ \t]?)/.exec(rest)
    if (qMatch) {
      closePrefix += qMatch[1]
      rest = rest.slice(qMatch[1].length)
      peeledContainer = true
      continue
    }
    const lMatch = LIST_ITEM_PREFIX_RE.exec(rest)
    if (lMatch) {
      const markerWidth = lMatch[1].length
      closePrefix += ' '.repeat(markerWidth)
      nextListIndent = markerWidth
      rest = lMatch[2]
      peeledContainer = true
      continue
    }
    break
  }

  const fenceMatched = FENCE_START.exec(rest)
  if (fenceMatched) {
    const seq = fenceMatched[1] || fenceMatched[2]
    return {
      fence: {
        char: seq[0],
        length: seq.length,
        closePrefix,
      },
      nextListIndent: peeledContainer ? nextListIndent : updateListIndent(afterLeadQuote, currentListIndent),
    }
  }

  return null
}

/**
 * 判定当前行在已开启围栏容器中的状态：
 * - 返回 `{ status: 'inside', candidate }` 表示仍在容器内（`candidate` 为剥离容器前缀后的行文本）；
 * - 返回 `{ status: 'exited' }` 表示该行已退出围栏所在块引用或列表项容器（应立即闭合旧围栏并重新解析本行，修复 H2 & H4a）。
 */
export function inspectContainerFenceLine(
  rawLine: string,
  fence: FenceState,
): { status: 'inside'; candidate: string } | { status: 'exited' } {
  const clean = stripTrailingCR(rawLine)
  if (!fence.closePrefix) {
    return { status: 'inside', candidate: clean }
  }

  const blank = BLANK_LINE.test(clean)
  const hasBlockquote = fence.closePrefix.includes('>')

  // 纯列表缩进容器内允许空行继续保持围栏开启；块引用容器遇到不含 `>` 的空行即退出块引用
  if (blank) {
    return hasBlockquote ? { status: 'exited' } : { status: 'inside', candidate: '' }
  }

  let candidate = clean
  let idx = 0
  while (idx < fence.closePrefix.length) {
    const expected = fence.closePrefix[idx]
    if (expected === ' ') {
      if (candidate.startsWith(' ')) {
        candidate = candidate.slice(1)
        idx += 1
      } else if (candidate.startsWith('\t')) {
        // 一个 Tab 最多折算 4 格缩进
        candidate = candidate.slice(1)
        let consumed = 1
        while (consumed < 4 && idx + consumed < fence.closePrefix.length && fence.closePrefix[idx + consumed] === ' ') {
          consumed += 1
        }
        idx += consumed
      } else {
        return { status: 'exited' }
      }
    } else if (expected === '>') {
      const qMatch = /^ {0,3}>[ \t]?/.exec(candidate)
      if (!qMatch) return { status: 'exited' }
      candidate = candidate.slice(qMatch[0].length)
      idx += 1
      if (idx < fence.closePrefix.length && (fence.closePrefix[idx] === ' ' || fence.closePrefix[idx] === '\t')) {
        idx += 1
      }
    } else {
      idx += 1
    }
  }

  return { status: 'inside', candidate }
}

export function extractFenceCloseCandidate(rawLine: string, fence: FenceState): string | null {
  const res = inspectContainerFenceLine(rawLine, fence)
  return res.status === 'inside' ? res.candidate : null
}

export function isContainerFenceClose(rawLine: string, fence: FenceState): boolean {
  const candidate = extractFenceCloseCandidate(rawLine, fence)
  return candidate !== null && isFenceClose(candidate, fence)
}

export function createStreamScanState(): StreamScanState {
  return {
    scannedPos: 0,
    totalScannedChars: 0,
    committedSafeOffset: 0,
    prevBlank: true,
    prevBlockClosed: false,
    prevTableLine: false,
    tableHeaderCols: 0,
    listIndent: 0,
    fence: null,
    mathCloseMarker: null,
    htmlEndToken: null,
    inHtmlBlock: false,
    inHtmlComment: false,
    committedRefDefVersion: 0,
    hasCommittedRefDef: false,
    refDefContinuationsLeft: 0,
    partialLockKind: 'none',
    partialCursor: 0,
    partialSafeOffset: 0,
    partialIsRefDef: false,
  }
}

function resolveHtmlBlockEndToken(line: string): string | null {
  const trimmed = line.trim()
  if (trimmed.startsWith('<!--')) return '-->'
  if (trimmed.startsWith('<?')) return '?>'
  if (trimmed.startsWith('<![CDATA[')) return ']]>'
  if (trimmed.startsWith('<!')) return '>'
  const matched = /^<\/?([A-Za-z][A-Za-z0-9-]*)/.exec(trimmed)
  if (!matched) return null
  const tag = matched[1].toLowerCase()
  if (tag === 'pre' || tag === 'script' || tag === 'style' || tag === 'textarea') {
    return `</${tag}>`
  }
  return HTML_BLOCK_TAGS.has(tag) ? `</${tag}>` : null
}

function htmlBlockEndsOnLine(line: string, endToken: string | null): boolean {
  if (endToken === null) return false
  const idx = line.indexOf(endToken)
  if (idx === -1) return false
  return /^[ \t]*$/.test(line.slice(idx + endToken.length))
}

function updateInlineHtmlCommentState(line: string, currentlyInComment: boolean): boolean {
  let inComment = currentlyInComment
  let i = 0
  const len = line.length

  while (i < len) {
    if (inComment) {
      const closeIdx = line.indexOf('-->', i)
      if (closeIdx === -1) return true
      inComment = false
      i = closeIdx + 3
      continue
    }

    const ch = line[i]
    if (ch === '\\') {
      i += 2
      continue
    }

    if (ch === '`') {
      let tickCount = 1
      while (i + tickCount < len && line[i + tickCount] === '`') tickCount += 1
      let closePos = -1
      let scan = i + tickCount
      while (scan < len) {
        if (line[scan] === '`') {
          let run = 1
          while (scan + run < len && line[scan + run] === '`') run += 1
          if (run === tickCount) {
            closePos = scan + run
            break
          }
          scan += run
          continue
        }
        scan += 1
      }
      if (closePos === -1) return false
      i = closePos
      continue
    }

    if (ch === '<' && line.startsWith('<!--', i)) {
      inComment = true
      i += 4
      continue
    }

    i += 1
  }

  return inComment
}

interface LineStepContext {
  safeOffset: number
  prevBlank: boolean
  prevBlockClosed: boolean
  prevTableLine: boolean
  tableHeaderCols: number
  listIndent: number
  fence: FenceState | null
  mathCloseMarker: '$$' | '\\]' | null
  htmlEndToken: string | null
  inHtmlBlock: boolean
  inHtmlComment: boolean
  refDefContinuationsLeft: number
  matchedRefDefOrContinuation: boolean
}

function stepLine(
  ctx: LineStepContext,
  rawLine: string,
  lineStartPos: number,
  isTrailingPartialLine: boolean,
): void {
  const line = stripTrailingCR(rawLine)
  const trimmed = line.trim()
  const blank = BLANK_LINE.test(line)
  ctx.matchedRefDefOrContinuation = false

  if (ctx.fence) {
    const inspected = inspectContainerFenceLine(line, ctx.fence)
    if (inspected.status === 'inside') {
      if (isFenceClose(inspected.candidate, ctx.fence)) {
        ctx.fence = null
        ctx.prevBlockClosed = true
      } else {
        ctx.prevBlockClosed = false
      }
      ctx.prevTableLine = false
      ctx.tableHeaderCols = 0
      ctx.prevBlank = blank
      ctx.refDefContinuationsLeft = 0
      return
    }
    // 离开嵌套围栏所在容器 -> 自动闭合旧围栏并继续解析当前行（修复 H2 & H4a）
    ctx.fence = null
    ctx.prevBlockClosed = true
    ctx.listIndent = 0
  }

  if (ctx.mathCloseMarker) {
    if (trimmed.endsWith(ctx.mathCloseMarker)) {
      ctx.mathCloseMarker = null
      ctx.prevBlockClosed = true
    } else {
      ctx.prevBlockClosed = false
    }
    ctx.prevTableLine = false
    ctx.tableHeaderCols = 0
    ctx.prevBlank = blank
    ctx.refDefContinuationsLeft = 0
    return
  }

  if (ctx.inHtmlBlock) {
    if (ctx.htmlEndToken === null) {
      if (blank) ctx.inHtmlBlock = false
    } else if (line.includes(ctx.htmlEndToken)) {
      ctx.inHtmlBlock = false
    }
    ctx.prevBlockClosed = !ctx.inHtmlBlock
    ctx.prevTableLine = false
    ctx.tableHeaderCols = 0
    ctx.prevBlank = blank
    ctx.refDefContinuationsLeft = 0
    return
  }

  if (ctx.inHtmlComment) {
    ctx.inHtmlComment = updateInlineHtmlCommentState(line, true)
    ctx.prevBlockClosed = !ctx.inHtmlComment
    ctx.prevTableLine = false
    ctx.tableHeaderCols = 0
    ctx.prevBlank = blank
    ctx.refDefContinuationsLeft = 0
    return
  }

  if (!blank) {
    const startsHtml = HTML_BLOCK_START.test(line)
    const isTableRow = TABLE_LINE.test(line)
    const expectedTableCols = ctx.tableHeaderCols > 0 ? ctx.tableHeaderCols : undefined
    const isTableContinuation: boolean =
      ctx.prevTableLine && (isTableRow || isCompleteTableSepLine(trimmed, expectedTableCols))
    const isRefDef = LINK_REF_DEF.test(line)
    const isIncompleteMarker = isTrailingPartialLine && INCOMPLETE_TRAILING_MARKER.test(line)
    const isRefDefContinuation = !isRefDef && ctx.refDefContinuationsLeft > 0

    if (isRefDef) {
      ctx.matchedRefDefOrContinuation = true
      ctx.refDefContinuationsLeft = 2
    } else if (isRefDefContinuation) {
      ctx.matchedRefDefOrContinuation = true
      ctx.refDefContinuationsLeft -= 1
    }

    const isStableBoundary =
      (ctx.prevBlank || ctx.prevBlockClosed)
      && !isTableContinuation
      && !startsHtml
      && !LEADING_INDENT.test(line)
      && !LIST_MARKER.test(line)
      && !BLOCKQUOTE.test(line)
      && !SETEXT_UNDERLINE.test(line)
      && !isRefDef
      && !isRefDefContinuation
      && !isIncompleteMarker

    if (isStableBoundary) {
      ctx.safeOffset = lineStartPos
    }

    if (startsHtml) {
      ctx.htmlEndToken = resolveHtmlBlockEndToken(line)
      ctx.inHtmlBlock = !htmlBlockEndsOnLine(line, ctx.htmlEndToken)
      ctx.prevBlockClosed = !ctx.inHtmlBlock
      ctx.prevTableLine = false
      ctx.tableHeaderCols = 0
      ctx.listIndent = 0
      ctx.refDefContinuationsLeft = 0
    } else if (countLeadingSpaces(line) < ctx.listIndent + 4 && (trimmed.startsWith('$$') || trimmed.startsWith('\\['))) {
      const closeMarker = trimmed.startsWith('$$') ? '$$' : '\\]'
      const rest = trimmed.slice(2).trimEnd()
      if (rest.length >= 2 && rest.endsWith(closeMarker)) {
        ctx.prevBlockClosed = true
      } else {
        ctx.mathCloseMarker = closeMarker
        ctx.prevBlockClosed = false
      }
      ctx.prevTableLine = false
      ctx.tableHeaderCols = 0
      ctx.listIndent = 0
      ctx.refDefContinuationsLeft = 0
    } else {
      ctx.prevBlockClosed = false
      const fenceOpen = matchContainerFenceOpen(line, ctx.listIndent)
      if (fenceOpen) {
        ctx.fence = fenceOpen.fence
        ctx.listIndent = fenceOpen.nextListIndent
        ctx.prevTableLine = false
        ctx.tableHeaderCols = 0
        ctx.refDefContinuationsLeft = 0
      } else {
        const { rest: lineNoQuote } = extractBlockquotePrefix(line)
        ctx.listIndent = updateListIndent(lineNoQuote, ctx.listIndent)
        const nextTableLine = isTableRow || isTableContinuation
        if (nextTableLine) {
          if (!ctx.prevTableLine) {
            ctx.tableHeaderCols = splitTableColumns(line).length
          }
        } else {
          ctx.tableHeaderCols = 0
        }
        ctx.prevTableLine = nextTableLine
        ctx.inHtmlComment = updateInlineHtmlCommentState(line, false)
      }
    }
  } else {
    ctx.prevBlockClosed = false
    ctx.prevTableLine = false
    ctx.tableHeaderCols = 0
    ctx.refDefContinuationsLeft = 0
  }

  ctx.prevBlank = blank
}

function formatRefDefSignature(
  committedVersion: number,
  hasPartialRefDef: boolean,
  scannedPos: number,
  total: number,
): string {
  if (!hasPartialRefDef) {
    return committedVersion > 0 ? `v${committedVersion}` : ''
  }
  return `v${committedVersion}:p${scannedPos}:${total}`
}

/**
 * 增量扫描追加内容：
 * - 已换行完整行只扫描一次并持久化状态；
 * - 末行明确语法类型（普通长行、表格长行、引用定义、纯空白、纯短横线）启用增量锁定，
 *   且对未变化内容返回确定一致的签名。
 */
export function scanStableSplitOffset(
  content: string,
  state: StreamScanState,
): StreamScanSnapshot {
  if (content.length < state.scannedPos || content.length < state.partialCursor) {
    Object.assign(state, createStreamScanState())
  }

  const total = content.length

  if (state.partialLockKind !== 'none') {
    const nl = content.indexOf('\n', state.partialCursor)
    if (nl === -1) {
      const delta = content.slice(state.partialCursor)
      const stillValid =
        state.partialLockKind === 'locked'
        || (state.partialLockKind === 'blank' && !/\S/.test(delta))
        || (state.partialLockKind === 'setext' && SETEXT_DELTA_ONLY.test(delta))

      if (stillValid) {
        state.totalScannedChars += delta.length
        state.partialCursor = total
        return {
          safeOffset: state.partialSafeOffset,
          refDefSignature: formatRefDefSignature(
            state.committedRefDefVersion,
            state.partialIsRefDef,
            state.scannedPos,
            total,
          ),
          hasAnyRefDef: state.hasCommittedRefDef || state.partialIsRefDef,
        }
      }
    }
    state.partialLockKind = 'none'
    state.partialIsRefDef = false
  }

  const ctx: LineStepContext = {
    safeOffset: state.committedSafeOffset,
    prevBlank: state.prevBlank,
    prevBlockClosed: state.prevBlockClosed,
    prevTableLine: state.prevTableLine,
    tableHeaderCols: state.tableHeaderCols,
    listIndent: state.listIndent,
    fence: state.fence ? { ...state.fence } : null,
    mathCloseMarker: state.mathCloseMarker,
    htmlEndToken: state.htmlEndToken,
    inHtmlBlock: state.inHtmlBlock,
    inHtmlComment: state.inHtmlComment,
    refDefContinuationsLeft: state.refDefContinuationsLeft,
    matchedRefDefOrContinuation: false,
  }

  let pos = state.scannedPos

  // 1. 持久化以 '\n' 结束的完整行
  while (pos < total) {
    const nl = content.indexOf('\n', pos)
    if (nl === -1) break
    const line = content.slice(pos, nl)
    state.totalScannedChars += nl - pos + 1
    stepLine(ctx, line, pos, false)
    if (ctx.matchedRefDefOrContinuation) {
      state.committedRefDefVersion += 1
      state.hasCommittedRefDef = true
    }
    pos = nl + 1
  }

  state.scannedPos = pos
  state.partialCursor = pos
  state.partialLockKind = 'none'
  state.partialIsRefDef = false
  state.committedSafeOffset = ctx.safeOffset
  state.prevBlank = ctx.prevBlank
  state.prevBlockClosed = ctx.prevBlockClosed
  state.prevTableLine = ctx.prevTableLine
  state.tableHeaderCols = ctx.tableHeaderCols
  state.listIndent = ctx.listIndent
  state.fence = ctx.fence ? { ...ctx.fence } : null
  state.mathCloseMarker = ctx.mathCloseMarker
  state.htmlEndToken = ctx.htmlEndToken
  state.inHtmlBlock = ctx.inHtmlBlock
  state.inHtmlComment = ctx.inHtmlComment
  state.refDefContinuationsLeft = ctx.refDefContinuationsLeft

  // 2. 非破坏性预览未换行末行，并在条件满足时锁定增量游标
  let liveSafeOffset = state.committedSafeOffset
  let partialIsRefDef = false
  if (pos < total) {
    const partialLine = stripTrailingCR(content.slice(pos))
    state.totalScannedChars += total - pos
    const previewCtx: LineStepContext = {
      ...ctx,
      fence: ctx.fence ? { ...ctx.fence } : null,
      matchedRefDefOrContinuation: false,
    }
    stepLine(previewCtx, partialLine, pos, true)
    liveSafeOffset = previewCtx.safeOffset
    partialIsRefDef = previewCtx.matchedRefDefOrContinuation

    const couldStillBecomeRefDef =
      !partialIsRefDef
      && MAYBE_REF_DEF_START.test(partialLine)
      && partialLine.length <= 256
    const couldStillBeTableSep =
      ctx.prevTableLine
      && !TABLE_LINE.test(partialLine)
      && TABLE_SEP_CHARS_ONLY.test(partialLine)

    let nextLockKind: PartialLockKind = 'none'
    if (partialIsRefDef) {
      nextLockKind = 'locked'
    } else if (partialLine.length >= 16) {
      if (BLANK_LINE.test(partialLine)) {
        nextLockKind = 'blank'
      } else if (SETEXT_UNDERLINE.test(partialLine)) {
        nextLockKind = 'setext'
      } else if (!couldStillBecomeRefDef && !couldStillBeTableSep) {
        nextLockKind = 'locked'
      }
    }

    if (nextLockKind !== 'none') {
      state.partialLockKind = nextLockKind
      state.partialCursor = total
      state.partialSafeOffset = liveSafeOffset
      state.partialIsRefDef = partialIsRefDef
    }
  }

  return {
    safeOffset: liveSafeOffset,
    refDefSignature: formatRefDefSignature(
      state.committedRefDefVersion,
      partialIsRefDef,
      state.scannedPos,
      total,
    ),
    hasAnyRefDef: state.hasCommittedRefDef || partialIsRefDef,
  }
}

export function findStableSplitOffset(content: string): number {
  return scanStableSplitOffset(content, createStreamScanState()).safeOffset
}
