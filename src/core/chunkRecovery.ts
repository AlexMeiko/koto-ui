/**
 * 发版后旧标签页懒加载已过期哈希 chunk 的自动无感恢复工具（无业务前缀绑定）。
 */

export interface ChunkRecoveryOptions {
  /** sessionStorage 防刷新循环记录键，默认 'koto_stale_chunk_reload_at' */
  storageKey?: string
  /** 两次自动刷新最小间隔（ms），默认 15000 */
  cooldownMs?: number
  /** 可选：SPA 路由前缀（如 '/app'），用于拼装重定向地址 */
  basePath?: string
}

const STALE_CHUNK_PATTERNS = [
  /error loading dynamically imported module/i,
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /loading chunk [\w-]+ failed/i,
  /loading css chunk [\w-]+ failed/i,
  /unable to preload css/i,
  /ns_error_corrupted_content/i,
]

export function isStaleChunkError(err: unknown): boolean {
  if (!err) return false
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? `${err.name}: ${err.message}`
        : typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message ?? '')
          : ''
  if (!msg) return false
  return STALE_CHUNK_PATTERNS.some((re) => re.test(msg))
}

export function buildRecoveryTargetUrl(targetPath?: string, basePath = ''): string {
  if (typeof window === 'undefined') return targetPath || '/'
  if (!targetPath) return window.location.href
  if (/^https?:\/\//i.test(targetPath)) return targetPath
  const normalized = targetPath.startsWith('/') ? targetPath : `/${targetPath}`
  const cleanBase = basePath.replace(/\/+$/, '')
  if (!cleanBase || normalized === cleanBase || normalized.startsWith(`${cleanBase}/`)) {
    return normalized
  }
  return `${cleanBase}${normalized}`
}

export function recoverFromStaleChunk(
  targetPath?: string,
  opts: ChunkRecoveryOptions & { now?: number } = {},
): boolean {
  if (typeof window === 'undefined') return false
  const key = opts.storageKey || 'koto_stale_chunk_reload_at'
  const cooldown = opts.cooldownMs ?? 15_000
  const now = opts.now ?? Date.now()
  try {
    const raw = window.sessionStorage.getItem(key)
    const lastReloadAt = raw ? Number(raw) : 0
    if (Number.isFinite(lastReloadAt) && lastReloadAt > 0 && now - lastReloadAt < cooldown) {
      return false
    }
    window.sessionStorage.setItem(key, String(now))
  } catch {
    // 隐私模式禁用 sessionStorage 时退化为单次刷新
  }
  const dest = buildRecoveryTargetUrl(targetPath, opts.basePath)
  const currentRel = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (dest === window.location.href || dest === currentRel) {
    window.location.reload()
  } else {
    window.location.assign(dest)
  }
  return true
}

export function installStaleChunkRecovery(opts: ChunkRecoveryOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {}
  const listener = (event: Event) => {
    if (recoverFromStaleChunk(undefined, opts)) {
      event.preventDefault()
    }
  }
  window.addEventListener('vite:preloadError', listener)
  return () => window.removeEventListener('vite:preloadError', listener)
}
