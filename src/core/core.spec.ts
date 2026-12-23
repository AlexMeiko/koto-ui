import { describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  createHttpClient,
  createLatestRequestGuard,
  escapeHtml,
  formatBytes,
  formatDuration,
  formatTokensCompact,
  hasVisibleHtml,
  isStaleChunkError,
  normalizePaginated,
  stripHtml,
} from './index'

describe('koto-ui/core', () => {
  it('normalizes DRF, Go REST, nested data, and plain array pagination shapes', () => {
    expect(normalizePaginated({ count: 42, results: [{ id: 1 }] })).toEqual({
      items: [{ id: 1 }],
      total: 42,
      next: null,
      previous: null,
    })
    expect(normalizePaginated({ code: 0, data: { total: 100, items: [{ id: 2 }] } })).toEqual({
      items: [{ id: 2 }],
      total: 100,
      next: null,
      previous: null,
    })
    expect(normalizePaginated([{ id: 3 }, { id: 4 }])).toEqual({
      items: [{ id: 3 }, { id: 4 }],
      total: 2,
    })
  })

  it('parses GET/POST SSE streams and handles 401 callbacks cleanly', async () => {
    const encoder = new TextEncoder()
    const chunks = [
      'data: {"phase":"start","turn_id":"t1"}\n\n',
      ': keepalive\n\n',
      'data: {"phase":"delta","text":"hello"}\n\n',
      'data: [DONE]\n\n',
    ]
    const stream = new ReadableStream({
      start(controller) {
        for (const c of chunks) controller.enqueue(encoder.encode(c))
        controller.close()
      },
    })

    const onUnauthorized = vi.fn()
    const clearToken = vi.fn()
    const fakeFetch = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('/unauth')) {
        return new Response(JSON.stringify({ detail: '未登录' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      })
    }) as unknown as typeof fetch

    const client = createHttpClient({
      baseUrl: '/api/v1',
      getToken: () => 'tok-123',
      clearToken,
      onUnauthorized,
      fetchImpl: fakeFetch,
    })

    const events: Array<Record<string, unknown>> = []
    const { done } = await client.getSse('/chat/stream', { room_id: 9 }, { onEvent: (e) => events.push(e) })
    await done
    expect(events).toEqual([
      { phase: 'start', turn_id: 't1' },
      { phase: 'delta', text: 'hello' },
    ])

    await expect(client.get('/unauth')).rejects.toBeInstanceOf(ApiError)
    expect(clearToken).toHaveBeenCalledTimes(1)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('guards out-of-order async responses and formats common values', () => {
    const guard = createLatestRequestGuard()
    const s1 = guard.next()
    const s2 = guard.next()
    expect(guard.isLatest(s1)).toBe(false)
    expect(guard.isLatest(s2)).toBe(true)
    guard.invalidate()
    expect(guard.isLatest(s2)).toBe(false)

    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatDuration(1500)).toBe('1.5s')
    expect(formatTokensCompact(12500)).toBe('12.5k')
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;')
    expect(stripHtml('<p>Hello <b>Koto</b></p>')).toBe('Hello Koto')
    expect(hasVisibleHtml('<p><br></p>')).toBe(false)
    expect(hasVisibleHtml('<p><img src="a.png"></p>')).toBe(true)
    expect(isStaleChunkError(new Error('Failed to fetch dynamically imported module'))).toBe(true)
  })
})
