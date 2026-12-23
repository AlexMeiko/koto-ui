/**
 * 纯 TS HTML 安全转义、纯文本提取与判空工具。
 */

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function stripHtml(raw?: string | null, fallback = ''): string {
  if (!raw) return fallback
  const text = String(raw)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return text || fallback
}

export function hasVisibleHtml(html?: string | null): boolean {
  if (!html) return false
  if (/<img\b/i.test(html)) return true
  return stripHtml(html, '').length > 0
}
