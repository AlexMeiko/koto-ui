/**
 * 纯 TS 通用格式化工具：本地日期/时间（避免 UTC 偏移）、文件体积、Token、耗时与首字提取。
 */

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatLocalDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function formatDateTime(val?: string | number | Date | null, fallback = '—'): string {
  if (val === undefined || val === null || val === '') return fallback
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return fallback
    return `${formatLocalDate(val)} ${pad2(val.getHours())}:${pad2(val.getMinutes())}`
  }
  if (typeof val === 'number') {
    const d = new Date(val)
    return Number.isNaN(d.getTime())
      ? fallback
      : `${formatLocalDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  }
  const s = String(val).trim()
  if (!s) return fallback
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) {
    return s.slice(0, 16)
  }
  const parsed = new Date(s)
  if (!Number.isNaN(parsed.getTime())) {
    return `${formatLocalDate(parsed)} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`
  }
  return s.replace('T', ' ').slice(0, 16)
}

export function formatShortTime(val?: string | number | Date | null, fallback = '—'): string {
  const full = formatDateTime(val, '')
  if (!full) return fallback
  return full.length >= 16 ? full.slice(5, 16) : full
}

export function formatConversationTime(ts?: number | null, now = Date.now()): string {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const cur = new Date(now)
  const sameDay =
    d.getFullYear() === cur.getFullYear()
    && d.getMonth() === cur.getMonth()
    && d.getDate() === cur.getDate()
  if (sameDay) return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  const yesterday = new Date(now - 86_400_000)
  if (
    d.getFullYear() === yesterday.getFullYear()
    && d.getMonth() === yesterday.getMonth()
    && d.getDate() === yesterday.getDate()
  ) {
    return '昨天'
  }
  if (d.getFullYear() === cur.getFullYear()) {
    return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
  }
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
}

export function formatBytes(bytes?: number | null, opts?: { compact?: boolean; empty?: string }): string {
  const n = Number(bytes || 0)
  if (!Number.isFinite(n) || n <= 0) return opts?.empty ?? (opts?.compact ? '0B' : '0 B')
  const sep = opts?.compact ? '' : ' '
  if (n < 1024) return `${n}${sep}B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}${sep}KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)}${sep}MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)}${sep}GB`
}

export function formatTokens(n?: number | null): string {
  if (n === undefined || n === null) return ''
  return Number(n).toLocaleString('en-US')
}

export function formatTokensCompact(n?: number | null): string {
  const num = Number(n || 0)
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  return String(num)
}

export function formatDuration(ms?: number | null): string {
  if (ms === undefined || ms === null) return ''
  const num = Number(ms)
  if (num >= 1000) return `${(num / 1000).toFixed(1)}s`
  return `${Math.round(num)}ms`
}

export function getInitial(name?: string | null, fallback = '?'): string {
  const s = (name || '').trim()
  return (s ? s.slice(0, 1) : fallback).toUpperCase()
}

export function formatPrettyJson(raw?: string | null): string {
  if (!raw) return ''
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return String(raw)
  }
}
