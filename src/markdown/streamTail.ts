/**
 * 零依赖的流式活动尾部前瞻闭合（Speculative Closure）：
 * - 复用 `streamScanner.ts` 统一块语法规则，消除重复的围栏与表格正则；
 * - 使用 `mathMarkers.ts` 私有区标记替代裸 HTML，确保 `allowHtml=false` 下安全无泄漏；
 * - 仅对活动尾段做严格追加式前瞻闭合（**bold**、`code`、$math$、表格、围栏），绝不改写已吐文字。
 */
import {
  encodePendingBlockMath,
  encodePendingInlineMath,
  looksLikePendingInlineMath,
} from './mathMarkers'
import {
  countLeadingSpaces,
  extractBlockquotePrefix,
  inspectContainerFenceLine,
  isCompleteTableSepLine,
  isFenceClose,
  isPartialTableSepLine,
  matchContainerFenceOpen,
  splitTableColumns,
  stripTrailingCR,
  updateListIndent,
  type FenceState,
} from './streamScanner'

function buildSynthesizedSepLine(headerCount: number, partialSep?: string): string {
  const typedCols = partialSep ? splitTableColumns(partialSep) : []
  const cells: string[] = []
  for (let i = 0; i < headerCount; i += 1) {
    const typed = typedCols[i] || ''
    if (typed.includes(':') && /^:?-{1,}:?$/.test(typed)) {
      cells.push(typed)
    } else {
      cells.push('---')
    }
  }
  return `| ${cells.join(' | ')} |`
}

function closeStreamingInlineLine(line: string): string {
  if (!line) return line

  let inCode = false
  let codeTicks = 0
  let boldOpen = false
  let mathOpenIdx = -1
  let mathOpenDelim: '$' | '\\(' | null = null

  let i = 0
  const len = line.length
  while (i < len) {
    const ch = line[i]
    if (ch === '\\' && !inCode) {
      if (line[i + 1] === '(' && mathOpenIdx === -1) {
        mathOpenIdx = i
        mathOpenDelim = '\\('
        i += 2
        continue
      }
      if (line[i + 1] === ')' && mathOpenDelim === '\\(') {
        mathOpenIdx = -1
        mathOpenDelim = null
        i += 2
        continue
      }
      i += 2
      continue
    }

    if (ch === '`') {
      let tickCount = 1
      while (i + tickCount < len && line[i + tickCount] === '`') tickCount += 1
      if (!inCode) {
        inCode = true
        codeTicks = tickCount
      } else if (tickCount === codeTicks) {
        inCode = false
        codeTicks = 0
      }
      i += tickCount
      continue
    }

    if (inCode) {
      i += 1
      continue
    }

    if (ch === '$') {
      if (line[i + 1] === '$') {
        i += 2
        continue
      }
      if (mathOpenIdx === -1) {
        const afterDollar = line.slice(i + 1)
        if (/^\d[\d,.]*(?:\s|$|[\u4e00-\u9fff，。、！？）】])/.test(afterDollar)) {
          i += 1
          continue
        }
        let closeIdx = -1
        for (let k = i + 1; k < len; k += 1) {
          if (line[k] === '`') break
          if (line[k] === '$' && line[k - 1] !== '\\') {
            if (line[k + 1] === '$') {
              k += 1
              continue
            }
            closeIdx = k
            break
          }
        }
        if (closeIdx !== -1) {
          i = closeIdx + 1
          continue
        }
        mathOpenIdx = i
        mathOpenDelim = '$'
        i += 1
        continue
      }
    }

    if (mathOpenIdx !== -1) {
      i += 1
      continue
    }

    if (ch === '*' && line[i + 1] === '*') {
      boldOpen = !boldOpen
      i += 2
      continue
    }

    i += 1
  }

  let result = line

  // 1. 未闭合行内代码
  if (inCode) {
    const ticks = '`'.repeat(codeTicks)
    result = result.endsWith(ticks) ? result.slice(0, -ticks.length) : `${result}${ticks}`
    if (boldOpen) result = `${result}**`
    return result
  }

  // 2. 未闭合行内数学公式（$ 或 \(）：使用 PUA 安全占位标记，兼容 allowHtml=false
  if (mathOpenIdx !== -1 && mathOpenDelim) {
    const before = result.slice(0, mathOpenIdx)
    const rest = result.slice(mathOpenIdx + mathOpenDelim.length)
    if (rest.length === 0) {
      return boldOpen ? `${before}**` : before
    }
    if (looksLikePendingInlineMath(rest)) {
      const joined = `${before}${encodePendingInlineMath(rest, mathOpenDelim)}`
      return boldOpen ? `${joined}**` : joined
    }
    return boldOpen ? `${result}**` : result
  }

  // 3. 未闭合加粗 **（尾随空白留在闭合 ** 外侧，符合 CommonMark 右翼规则）
  if (boldOpen) {
    if (result.endsWith('**')) return result.slice(0, -2)
    if (result.endsWith('*')) result = result.slice(0, -1)
    const lastOpen = result.lastIndexOf('**')
    if (lastOpen !== -1) {
      const inner = result.slice(lastOpen + 2)
      const trimmedInner = inner.trimEnd()
      if (trimmedInner.length === 0) return result.slice(0, lastOpen)
      const trailingSpace = inner.slice(trimmedInner.length)
      return `${result.slice(0, lastOpen + 2)}${trimmedInner}**${trailingSpace}`
    }
    return `${result}**`
  }

  // 4. 抑制末尾可能正准备输入 ** 的孤立 *
  if (result.endsWith('*') && !result.endsWith('\\*') && !result.endsWith('**')) {
    const prev = result.length >= 2 ? result[result.length - 2] : ' '
    if (/[\s，。、：（(\u4e00-\u9fff]/.test(prev) || result.length === 1) {
      return result.slice(0, -1)
    }
  }

  return result
}

/**
 * 预处理活动尾段 Markdown，防止流式输出期间表格坍缩、围栏闪烁、未闭合公式裸露或孤立语法符闪动。
 */
export function prepareStreamingTail(tail: string): string {
  if (!tail) return ''
  const lines = tail.split(/\r?\n/)

  let fence: FenceState | null = null
  let mathOpenIdx = -1
  let mathCloseMarker: '$$' | '\\]' | null = null
  let lastLineClosedStructuralBlock = false
  let listIndent = 0

  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = stripTrailingCR(lines[idx])
    const isLast = idx === lines.length - 1

    if (fence) {
      const inspected = inspectContainerFenceLine(rawLine, fence)
      if (inspected.status === 'inside') {
        const trimmedCandidate = inspected.candidate.trim()
        if (isFenceClose(inspected.candidate, fence)) {
          fence = null
          if (isLast) lastLineClosedStructuralBlock = true
        } else if (
          isLast
          && new RegExp(`^${fence.char}{1,${fence.length - 1}}$`).test(trimmedCandidate)
        ) {
          lines.pop()
        }
        continue
      }
      // 离开容器（如顶层反引号围栏或相邻列表项）-> 结束旧围栏并按外层上下文重新处理当前行（修复 H2 & H4a）
      fence = null
      listIndent = 0
    }

    const { prefix: quotePrefix, rest: line } = extractBlockquotePrefix(rawLine)
    const trimmed = line.trim()

    if (mathCloseMarker) {
      if (trimmed.endsWith(mathCloseMarker)) {
        mathOpenIdx = -1
        mathCloseMarker = null
        if (isLast) lastLineClosedStructuralBlock = true
      } else if (
        isLast
        && ((mathCloseMarker === '$$' && trimmed === '$') || (mathCloseMarker === '\\]' && trimmed === '\\'))
      ) {
        lines.pop()
      }
      continue
    }

    // 复用与 streamScanner 完全一致的容器围栏检测（覆盖顶层/块引用/列表首行/列表缩进续行围栏）
    const fenceOpen = matchContainerFenceOpen(rawLine, listIndent)
    if (fenceOpen) {
      fence = fenceOpen.fence
      listIndent = fenceOpen.nextListIndent
      continue
    }

    listIndent = updateListIndent(line, listIndent)

    // 仅在顶层非缩进代码行（无块引用前缀且缩进 < listIndent + 4）启用块级公式舞台占位（修复 H4b）
    if (
      !quotePrefix
      && countLeadingSpaces(line) < listIndent + 4
      && (trimmed.startsWith('$$') || trimmed.startsWith('\\['))
    ) {
      const closeMarker = trimmed.startsWith('$$') ? '$$' : '\\]'
      const rest = trimmed.slice(2).trimEnd()
      if (rest.length >= 2 && rest.endsWith(closeMarker)) {
        if (isLast) lastLineClosedStructuralBlock = true
      } else {
        mathOpenIdx = idx
        mathCloseMarker = closeMarker
      }
      continue
    }
  }

  // Case A: 未闭合围栏代码块 -> 按同级容器前缀闭合
  if (fence) {
    return `${lines.join('\n')}\n${fence.closePrefix}${fence.char.repeat(fence.length)}`
  }

  // Case B: 未闭合块级数学公式 -> 输出非 HTML PUA 占位标记（剥离尾随空白行，避免 `\n` -> `\n$` 时源码文本缩短触发 span 重置）
  if (mathCloseMarker && mathOpenIdx !== -1) {
    const beforeMath = lines.slice(0, mathOpenIdx).join('\n')
    const firstLineRest = lines[mathOpenIdx].trim().slice(2).trim()
    const mathBodyLines: string[] = []
    if (firstLineRest) mathBodyLines.push(firstLineRest)
    for (let k = mathOpenIdx + 1; k < lines.length; k += 1) {
      mathBodyLines.push(lines[k])
    }
    while (mathBodyLines.length > 0 && /^[ \t]*$/.test(mathBodyLines[mathBodyLines.length - 1])) {
      mathBodyLines.pop()
    }
    const pendingMarker = encodePendingBlockMath(mathBodyLines.join('\n'))
    return beforeMath ? `${beforeMath}\n\n${pendingMarker}` : pendingMarker
  }

  // 刚闭合代码块或块级公式时不再走行内前瞻闭合
  if (lastLineClosedStructuralBlock) {
    return lines.join('\n')
  }

  // Case C: 抑制行尾孤立的未成形块标记
  const lastIdx = lines.length - 1
  const lastTrimmed = lines[lastIdx].trim()
  if (/^(?:#{1,6}|`{1,2}|~{1,2}|\$|\|\s*)$/.test(lastTrimmed)) {
    const prevLine = lastIdx > 0 ? lines[lastIdx - 1].trim() : ''
    if (lastTrimmed.startsWith('|') && prevLine.startsWith('|')) {
      lines.pop()
    } else if (!lastTrimmed.startsWith('|') || !prevLine.startsWith('|')) {
      lines.pop()
      if (lines.length === 0) return ''
    }
  }

  // Case D: 表格流式稳定化（多列分隔行未打完前持续补全列数，彻底杜绝半途坍缩为 <p>）
  let tableStart = -1
  for (let k = lines.length - 1; k >= 0; k -= 1) {
    const t = lines[k].trim()
    if (t === '' && k === lines.length - 1 && k > 0 && lines[k - 1].trim().startsWith('|')) {
      continue
    }
    if (t.startsWith('|')) {
      tableStart = k
    } else if (
      k > 0
      && lines[k - 1].trim().startsWith('|')
      && t.includes('|')
      && (isCompleteTableSepLine(t) || (k === lines.length - 1 && /^[\|\s:\-]+$/.test(t)))
    ) {
      continue
    } else {
      break
    }
  }

  if (tableStart !== -1) {
    const headerLine = lines[tableStart]
    const headerCols = splitTableColumns(headerLine)
    if (headerCols.length >= 1 && headerCols.some((c) => c.length > 0)) {
      const nextIdx = tableStart + 1
      const nextLine = nextIdx < lines.length ? lines[nextIdx].trim() : undefined

      if (nextLine !== undefined && isCompleteTableSepLine(nextLine, headerCols.length)) {
        const lastRowIdx = lines.length - 1
        if (lastRowIdx > nextIdx && lines[lastRowIdx].trim().startsWith('|')) {
          const cells = splitTableColumns(lines[lastRowIdx])
          const lastNonEmpty = Math.max(0, cells.length - 1)
          cells[lastNonEmpty] = closeStreamingInlineLine(cells[lastNonEmpty] || '')
          while (cells.length < headerCols.length) cells.push('')
          lines[lastRowIdx] = `| ${cells.slice(0, headerCols.length).join(' | ')} |`
        }
        return lines.join('\n')
      }

      if (
        nextLine === undefined
        || (nextIdx === lines.length - 1 && isPartialTableSepLine(nextLine, headerCols.length))
      ) {
        const sepLine = buildSynthesizedSepLine(headerCols.length, nextLine)
        const closedHeaderCols = headerCols.map((c, ci) =>
          ci === headerCols.length - 1 ? closeStreamingInlineLine(c) : c,
        )
        const normalizedHeader = `| ${closedHeaderCols.join(' | ')} |`
        const prefix = lines.slice(0, tableStart).join('\n')
        const tbl = `${normalizedHeader}\n${sepLine}`
        return prefix ? `${prefix}\n${tbl}` : tbl
      }
    }
  }

  // Case E: 普通段落/标题/列表末行前瞻闭合（跳过缩进代码块：顶层 >=4 格或列表项内 >= listIndent + 4 格）
  const finalIdx = lines.length - 1
  if (finalIdx >= 0 && lines[finalIdx].trim()) {
    const { rest: strippedFinal } = extractBlockquotePrefix(lines[finalIdx])
    const isIndentedCode = countLeadingSpaces(strippedFinal) >= listIndent + 4
    if (!isIndentedCode) {
      lines[finalIdx] = closeStreamingInlineLine(lines[finalIdx])
    }
  }

  return lines.join('\n')
}
