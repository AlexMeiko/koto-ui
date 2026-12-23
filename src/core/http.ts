/**
 * 后端无关的纯 TS HTTP + SSE 客户端工厂：
 * - 同时兼容 Django/DRF（Bearer / Cookie + CSRF）与 Go/Node REST API；
 * - 内置 GET/POST SSE（text/event-stream）流式解析，支持携带认证头与 AbortSignal；
 * - 内置 DRF ({count, results}) 与 Go 常见 ({total, items} / {data: {items, total}}) 分页归一化。
 */

export type QueryParams = Record<string, string | number | boolean | null | undefined>

export interface Paginated<T> {
  items: T[]
  total: number
  next?: string | null
  previous?: string | null
}

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, message: string, code = 'error', details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  params?: QueryParams
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  skipAuthRedirect?: boolean
}

export interface SseStreamOptions {
  signal?: AbortSignal
  skipAuthRedirect?: boolean
  headers?: Record<string, string>
  onEvent: (data: Record<string, unknown>) => void
}

export interface HttpClientOptions {
  /** API 根前缀（例如 '/api/v1' 或 'https://api.example.com/v1'），默认 '' */
  baseUrl?: string
  /** 可选：读取 Bearer Token；未传时走 Cookie / 匿名 */
  getToken?: () => string | null | undefined
  /** 可选：收到 401 时清理 Token */
  clearToken?: () => void
  /** 可选：读取 CSRF Token（如 Django csrftoken） */
  getCsrfToken?: () => string | null | undefined
  /** CSRF Header 名，默认 'X-CSRFToken' */
  csrfHeaderName?: string
  /** 可选：401 统一回调 */
  onUnauthorized?: () => void
  /** fetch credentials 策略，默认 'same-origin' */
  credentials?: RequestCredentials
  /** 附加默认请求头 */
  defaultHeaders?: Record<string, string>
  /** 自定义 fetch 实现（便于单测或 SSR 注入） */
  fetchImpl?: typeof fetch
  /** 自定义错误报文解析器 */
  extractError?: (payload: unknown, fallback: string) => { message: string; code: string; details?: unknown }
}

export function buildQueryString(params?: QueryParams): string {
  if (!params) return ''
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export function defaultExtractError(
  payload: unknown,
  fallback: string,
): { message: string; code: string; details?: unknown } {
  if (!payload || typeof payload !== 'object') {
    return { message: fallback, code: 'error' }
  }
  const obj = payload as Record<string, unknown>
  const code = typeof obj.code === 'string' ? obj.code : 'error'
  const direct = obj.message ?? obj.detail ?? obj.error
  if (typeof direct === 'string' && direct.trim()) {
    return { message: direct.trim(), code, details: obj.details ?? obj }
  }
  // 兼容字段校验错误对象：{ field: ['err1', 'err2'] }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'code' || k === 'ok') continue
    if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'string') {
      return { message: v[0], code, details: obj }
    }
    if (typeof v === 'string' && v.trim()) {
      return { message: v.trim(), code, details: obj }
    }
  }
  return { message: fallback, code, details: obj }
}

/**
 * 统一归一化分页结构，兼容：
 * - 原生数组 `T[]`
 * - Django DRF `{ count, results, next, previous }`
 * - Go / 通用 REST `{ total, items }` / `{ total, list }` / `{ data: { total, items | list | results } }`
 */
export function normalizePaginated<T>(raw: unknown): Paginated<T> {
  if (Array.isArray(raw)) {
    return { items: raw as T[], total: raw.length }
  }
  if (!raw || typeof raw !== 'object') {
    return { items: [], total: 0 }
  }
  const root = raw as Record<string, unknown>
  const container =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const rawList = container.items ?? container.results ?? container.list ?? (Array.isArray(root.data) ? root.data : null)
  const items = Array.isArray(rawList) ? (rawList as T[]) : []
  const rawTotal = container.total ?? container.count ?? root.total ?? root.count
  const total = typeof rawTotal === 'number' && Number.isFinite(rawTotal) ? rawTotal : items.length
  return {
    items,
    total,
    next: typeof container.next === 'string' ? container.next : null,
    previous: typeof container.previous === 'string' ? container.previous : null,
  }
}

export function dispatchSseBlock(block: string, onEvent: (data: Record<string, unknown>) => void): void {
  const dataLines: string[] = []
  for (const rawLine of block.split(/\r?\n/)) {
    if (!rawLine || rawLine.startsWith(':')) continue
    if (rawLine.startsWith('data:')) {
      const value = rawLine.slice(5)
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value)
    }
  }
  if (!dataLines.length) return
  const joined = dataLines.join('\n').trim()
  if (!joined || joined === '[DONE]') return
  try {
    const parsed = JSON.parse(joined)
    if (parsed && typeof parsed === 'object') {
      onEvent(parsed as Record<string, unknown>)
    }
  } catch {
    // 忽略非 JSON 心跳或损坏帧
  }
}

export function flushSseBuffer(buffer: string, onEvent: (data: Record<string, unknown>) => void): string {
  const parts = buffer.split(/\r?\n\r?\n/)
  const tail = parts.pop() ?? ''
  for (const block of parts) {
    if (block.trim()) dispatchSseBlock(block, onEvent)
  }
  return tail
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

export function createHttpClient(options: HttpClientOptions = {}) {
  const baseUrl = (options.baseUrl || '').replace(/\/+$/, '')
  const csrfHeaderName = options.csrfHeaderName || 'X-CSRFToken'
  const credentials = options.credentials ?? 'same-origin'
  const extractErr = options.extractError || defaultExtractError
  const getFetch = () => options.fetchImpl || globalThis.fetch

  function buildUrl(path: string, params?: QueryParams): string {
    const query = buildQueryString(params)
    if (/^https?:\/\//i.test(path)) return `${path}${query}`
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    return `${baseUrl}${normalizedPath}${query}`
  }

  function buildAuthHeaders(method: string, extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      ...(options.defaultHeaders || {}),
      ...(extra || {}),
    }
    const token = options.getToken?.()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    } else if (method !== 'GET' && method !== 'HEAD') {
      const csrf = options.getCsrfToken?.()
      if (csrf) headers[csrfHeaderName] = csrf
    }
    return headers
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const method = opts.method || 'GET'
    const url = buildUrl(path, opts.params)
    const headers = buildAuthHeaders(method, opts.headers)

    let fetchBody: BodyInit | undefined
    if (opts.body !== undefined && opts.body !== null) {
      if (opts.body instanceof FormData || opts.body instanceof Blob || typeof opts.body === 'string') {
        fetchBody = opts.body
      } else {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json'
        fetchBody = JSON.stringify(opts.body)
      }
    }

    let resp: Response
    try {
      resp = await getFetch()(url, {
        method,
        headers,
        body: fetchBody,
        credentials,
        signal: opts.signal,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      throw new ApiError(0, '网络连接失败，请检查服务是否在线', 'network_error')
    }

    if (resp.status === 204) return undefined as T

    const ctype = (resp.headers.get('content-type') || '').toLowerCase()
    let payload: unknown = null
    if (ctype.includes('application/json')) {
      try {
        payload = await resp.json()
      } catch {
        payload = null
      }
    } else {
      const text = await resp.text().catch(() => '')
      payload = text ? { detail: text.slice(0, 240) } : null
    }

    if (!resp.ok) {
      const parsed = extractErr(payload, `请求失败（HTTP ${resp.status}）`)
      if (resp.status === 401 && !opts.skipAuthRedirect) {
        options.clearToken?.()
        options.onUnauthorized?.()
      }
      throw new ApiError(resp.status, parsed.message, parsed.code, parsed.details)
    }

    return payload as T
  }

  async function openSse(
    method: 'GET' | 'POST',
    url: string,
    body: unknown,
    opts: SseStreamOptions,
  ): Promise<{ done: Promise<void> }> {
    const headers = buildAuthHeaders(method, {
      Accept: 'text/event-stream, application/json',
      ...(opts.headers || {}),
    })

    let fetchBody: BodyInit | undefined
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json'
      fetchBody = JSON.stringify(body ?? {})
    }

    let resp: Response
    try {
      resp = await getFetch()(url, {
        method,
        headers,
        body: fetchBody,
        credentials,
        signal: opts.signal,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      throw new ApiError(0, '网络连接失败，请检查服务是否在线', 'network_error')
    }

    if (!resp.ok) {
      let payload: unknown = null
      const text = await resp.text().catch(() => '')
      if (text) {
        try {
          payload = JSON.parse(text)
        } catch {
          payload = { detail: text.slice(0, 240) }
        }
      }
      const parsed = extractErr(payload, `请求失败（HTTP ${resp.status}）`)
      if (resp.status === 401 && !opts.skipAuthRedirect) {
        options.clearToken?.()
        options.onUnauthorized?.()
      }
      throw new ApiError(resp.status, parsed.message, parsed.code, parsed.details)
    }

    if (resp.status === 204) {
      return { done: Promise.resolve() }
    }

    const reader = resp.body?.getReader()
    if (!reader) {
      const fullText = await resp.text().catch(() => '')
      const tail = flushSseBuffer(fullText, opts.onEvent)
      if (tail.trim()) dispatchSseBlock(tail, opts.onEvent)
      return { done: Promise.resolve() }
    }

    const done = (async () => {
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      try {
        while (true) {
          const { value, done: streamDone } = await reader.read()
          if (streamDone) break
          buffer += decoder.decode(value, { stream: true })
          buffer = flushSseBuffer(buffer, opts.onEvent)
        }
        buffer += decoder.decode()
        if (buffer.trim()) dispatchSseBlock(buffer, opts.onEvent)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        throw err
      } finally {
        try {
          reader.releaseLock()
        } catch {
          // ignore
        }
      }
    })()

    return { done }
  }

  return {
    buildUrl,
    request,
    get: <T>(path: string, params?: QueryParams, opts?: Omit<RequestOptions, 'method' | 'params'>) =>
      request<T>(path, { ...opts, method: 'GET', params }),
    post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
      request<T>(path, { ...opts, method: 'POST', body }),
    put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
      request<T>(path, { ...opts, method: 'PUT', body }),
    patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
      request<T>(path, { ...opts, method: 'PATCH', body }),
    delete: <T = void>(path: string, opts?: Omit<RequestOptions, 'method'>) =>
      request<T>(path, { ...opts, method: 'DELETE' }),
    upload: <T>(path: string, file: File | Blob, field = 'file', extra?: Record<string, string>) => {
      const fd = new FormData()
      fd.append(field, file)
      if (extra) {
        for (const [k, v] of Object.entries(extra)) fd.append(k, v)
      }
      return request<T>(path, { method: 'POST', body: fd })
    },
    getSse: (path: string, params: QueryParams | undefined, opts: SseStreamOptions) =>
      openSse('GET', buildUrl(path, params), undefined, opts),
    postSse: (path: string, body: unknown, opts: SseStreamOptions) =>
      openSse('POST', buildUrl(path), body, opts),
  }
}

export type KotoHttpClient = ReturnType<typeof createHttpClient>
