import { describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  buildSortStateMap,
  compareSortValues,
  createHttpClient,
  createLatestRequestGuard,
  escapeHtml,
  formatBytes,
  formatDuration,
  formatTokensCompact,
  getNextSortOrder,
  hasVisibleHtml,
  isStaleChunkError,
  normalizePaginated,
  parseOrderingParam,
  stripHtml,
  toggleSortState,
  toOrderingParam,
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
    expect(guard.current()).toBe(0)
    const s1 = guard.next()
    expect(guard.current()).toBe(s1)
    expect(guard.current()).toBe(s1) // read-only: does not increment
    const s2 = guard.next()
    expect(guard.current()).toBe(s2)
    expect(guard.isLatest(s1)).toBe(false)
    expect(guard.isLatest(s2)).toBe(true)
    guard.invalidate()
    expect(guard.current()).toBe(s2 + 1)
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

  it('serializes and parses DRF/Go ordering params round-trip and enforces NULLS LAST comparison', () => {
    const sorts = [
      { key: 'is_mine', order: 'desc' as const },
      { key: 'priority', order: 'desc' as const },
      { key: 'due_date', order: 'asc' as const },
      { key: 'created_time', order: 'desc' as const },
    ]
    const param = toOrderingParam(sorts)
    expect(param).toBe('-is_mine,-priority,due_date,-created_time')
    expect(parseOrderingParam(param)).toEqual(sorts)

    expect(toOrderingParam(null)).toBeUndefined()
    expect(toOrderingParam([])).toBeUndefined()
    expect(toOrderingParam({ key: 'score', order: 'asc' })).toBe('score')
    expect(parseOrderingParam('')).toEqual([])
    expect(parseOrderingParam('  +name , -priority , name , - ')).toEqual([
      { key: 'name', order: 'asc' },
      { key: 'priority', order: 'desc' },
    ])

    // NULLS LAST in both asc and desc
    expect(compareSortValues(null, '2026-01-01', 'asc')).toBeGreaterThan(0)
    expect(compareSortValues(null, '2026-01-01', 'desc')).toBeGreaterThan(0)
    expect(compareSortValues('', 10, 'asc')).toBeGreaterThan(0)
    expect(compareSortValues(undefined, 10, 'desc')).toBeGreaterThan(0)
    expect(compareSortValues(null, undefined, 'desc')).toBe(0)
    expect(compareSortValues(2, 10, 'asc')).toBeLessThan(0)
    expect(compareSortValues(Infinity, Infinity, 'asc')).toBe(0)
    expect(compareSortValues('2026-01-02', '2026-01-10', 'desc')).toBeGreaterThan(0)
    // Date-only and local-datetime sort consistently in local timezone
    expect(compareSortValues('2026-12-20', '2026-12-20 01:00:00', 'asc')).toBeLessThan(0)
  })

  it('enforces strict transitivity on mixed decimals/strings and supports pure sort state helpers', () => {
    // T1 regression: mixed numbers and numeric strings MUST satisfy strict weak order transitivity
    const [a, b, c] = [1.11, 1.5, '1.7']
    expect(compareSortValues(a, b)).toBeLessThan(0)
    expect(compareSortValues(b, c)).toBeLessThan(0)
    expect(compareSortValues(a, c)).toBeLessThan(0)

    // Mixed numeric vs non-numeric string also satisfies transitivity
    expect(compareSortValues(1.11, 'v1.7')).toBeLessThan(0)
    expect(compareSortValues(1.5, 'v1.7')).toBeLessThan(0)

    // R8 regression: >2^53 integer ID strings keep exact BigInt precision & transitivity with floats
    expect(compareSortValues('9007199254740993', '9007199254740992')).toBeGreaterThan(0)
    expect(compareSortValues(9007199254740992, '9007199254740993')).toBeLessThan(0)
    expect(compareSortValues(1.5, '9007199254740993')).toBeLessThan(0)
    expect(compareSortValues('1', 1.5)).toBeLessThan(0)
    expect(compareSortValues(-2, -1.5)).toBeLessThan(0)
    expect(compareSortValues(-1, -1.5)).toBeGreaterThan(0)

    // T2 regression: sortDirections starting with null advances cleanly on first click
    expect(getNextSortOrder(null, { sortDirections: [null, 'asc', 'desc'] })).toBe('asc')
    expect(getNextSortOrder('asc', { sortDirections: [null, 'asc', 'desc'] })).toBe('desc')
    expect(getNextSortOrder('desc', { sortDirections: [null, 'asc', 'desc'] })).toBeNull()

    const multi = toggleSortState([{ key: 'priority', order: 'desc' }], 'due_date', 'asc', true)
    expect(multi).toEqual([
      { key: 'priority', order: 'desc' },
      { key: 'due_date', order: 'asc' },
    ])
    const map = buildSortStateMap(multi)
    expect(map.get('priority')).toEqual({ order: 'desc', rank: 1 })
    expect(map.get('due_date')).toEqual({ order: 'asc', rank: 2 })
  })
})
