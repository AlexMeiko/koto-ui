/**
 * 零依赖的流式数学公式启发式判定、私有区占位标记编解码及 UTF-16 码点边界对齐工具：
 * - 让纯 TS 切分/尾段预处理模块完全脱离 KaTeX 与 DOM 依赖；
 * - 用 `$` + Unicode 私有区（PUA）标记替代裸 HTML 标签，并分别保留 `$` 与 `\(` 原始分隔符；
 * - 提供 `restoreUnparsedPendingMath` 作为最终兜底，确保未进入行内解析的代码上下文按原分隔符精确还原。
 */

// 以 markdown-it 内置行内终止符 '$' 开头 + 私有区哨兵，确保行内解析器在中途精准停顿并触发原生规则
export const KOTO_PENDING_INLINE_MATH_PREFIX = '$\uE000koto-math-inline-pending\uE001'
export const KOTO_PENDING_INLINE_PAREN_PREFIX = '$\uE000koto-math-inline-pending-p\uE001'
export const KOTO_PENDING_BLOCK_MATH_PREFIX = '\uE000koto-math-pending\uE001'
export const KOTO_PENDING_MATH_END = '\uE000'
export const KOTO_PENDING_MATH_NL = '\uE002'

const PUA_STRIP_RE = /[\uE000\uE001\uE002]/g
const UNPARSED_INLINE_PENDING_RE = /\$\uE000koto-math-inline-pending\uE001([^\uE000]*)\uE000/g
const UNPARSED_INLINE_PAREN_RE = /\$\uE000koto-math-inline-pending-p\uE001([^\uE000]*)\uE000/g
const UNPARSED_BLOCK_PENDING_RE = /\uE000koto-math-pending\uE001([^\uE000]*)\uE000/g

export function looksLikePendingInlineMath(rest: string): boolean {
  if (!rest || /^\s/.test(rest)) return false
  // 货币守卫："$100" / "$100 到" 为货币金额，而 "$2\pi" / "$1 + x" 为数学公式
  if (/^\d[\d,.]*(?:\s|$|[\u4e00-\u9fff，。、！？）】])/.test(rest)) return false
  return /[\\^_=+\-*/()a-zA-Z]/.test(rest) && !/[\u4e00-\u9fff]/.test(rest)
}

export function encodePendingInlineMath(rawTex: string, delim: '$' | '\\(' = '$'): string {
  const safe = rawTex.replace(PUA_STRIP_RE, '')
  const prefix = delim === '\\(' ? KOTO_PENDING_INLINE_PAREN_PREFIX : KOTO_PENDING_INLINE_MATH_PREFIX
  return `${prefix}${safe}${KOTO_PENDING_MATH_END}`
}

export function encodePendingBlockMath(rawTex: string): string {
  const safe = rawTex.replace(PUA_STRIP_RE, '').replace(/\r?\n/g, KOTO_PENDING_MATH_NL)
  return `${KOTO_PENDING_BLOCK_MATH_PREFIX}${safe}${KOTO_PENDING_MATH_END}`
}

export function decodePendingBlockMath(encoded: string): string {
  return encoded.split(KOTO_PENDING_MATH_NL).join('\n')
}

/** 兜底按原始分隔符还原未被 markdown-it 行内/块级规则消费的占位标记，杜绝内部标记外泄或 `\(` 误变成 `$` */
export function restoreUnparsedPendingMath(html: string): string {
  if (!html || !html.includes('\uE000')) return html
  return html
    .replace(UNPARSED_INLINE_PAREN_RE, (_m, tex: string) => `\\(${tex}`)
    .replace(UNPARSED_INLINE_PENDING_RE, (_m, tex: string) => `$${tex}`)
    .replace(UNPARSED_BLOCK_PENDING_RE, (_m, encoded: string) => `$$\n${decodePendingBlockMath(encoded)}`)
}

/** 将 UTF-16 切片位置对齐到完整码点边界，避免将 Emoji 等非 BMP 字符拆成孤立代理项 */
export function snapToCodePointBoundary(text: string, index: number): number {
  if (index <= 0) return 0
  if (index >= text.length) return text.length
  const prev = text.charCodeAt(index - 1)
  const next = text.charCodeAt(index)
  if (prev >= 0xd800 && prev <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
    return index + 1
  }
  return index
}
