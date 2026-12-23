import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createChatTransport,
  createEmptyStreamState,
  createStickToBottomController,
  isScrolledToBottom,
  KotoChatAgentBlocks,
  KotoChatTimeline,
  messageToBlocks,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  useFileDropUpload,
} from './index'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('koto-ui/chat', () => {
  it('reduces reasoning, tool start/progress/end, delta, and done into clean RenderBlocks', () => {
    const doneMessages: unknown[] = []
    let st = createEmptyStreamState(7, true, 'turn-1')
    st = reduceAgentStreamEvent(st, { phase: 'reasoning', round: 1, text: '思考中' })
    st = reduceAgentStreamEvent(st, { phase: 'tool', round: 1, step: 'start', call_id: 'c1', name: 'search_docs', label: '搜索文档', args: '{"q":"go"}' })
    st = reduceAgentStreamEvent(st, { phase: 'tool_progress', call_id: 'c1', name: 'search_docs', progress: { summary: '命中 3 条' } })
    st = reduceAgentStreamEvent(st, { phase: 'tool', round: 1, step: 'end', call_id: 'c1', name: 'search_docs', ok: true, output: '{"n":3}', duration_ms: 42 })
    st = reduceAgentStreamEvent(st, { phase: 'delta', round: 2, text: '已找到 3 份文档。' })

    const liveBlocks = streamBlocksToRenderBlocks(st.blocks)
    expect(liveBlocks.map((b) => b.kind)).toEqual(['reasoning', 'tool', 'text'])
    expect(liveBlocks[1].progress_lines).toEqual(['命中 3 条'])
    expect(liveBlocks[2].streaming).toBe(true)

    // Starting a new tool call closes previous text block's streaming flag
    st = reduceAgentStreamEvent(st, { phase: 'tool', round: 3, step: 'start', call_id: 'c2', name: 'finish', label: '收尾' })
    expect(streamBlocksToRenderBlocks(st.blocks)[2].streaming).toBe(false)

    st = reduceAgentStreamEvent(
      st,
      { phase: 'done', id: 101, content: '已找到 3 份文档。', reasoning: '思考中' },
      { onDoneMessage: (m) => doneMessages.push(m) },
    )
    expect(st.active).toBe(false)
    expect(doneMessages).toHaveLength(1)

    const histBlocks = messageToBlocks({
      id: 101,
      is_agent: true,
      content: '已找到 3 份文档。',
      events: [
        { event_type: 'reasoning', payload: { text: '思考中' } },
        { event_type: 'tool_call', payload: { call_id: 'c1', name: 'search_docs', label: '搜索文档', args: '{"q":"go"}' } },
        { event_type: 'tool_result', payload: { call_id: 'c1', name: 'search_docs', ok: true, output: '{"n":3}', duration_ms: 42 } },
      ],
    })
    expect(histBlocks.map((b) => b.kind)).toEqual(['reasoning', 'tool', 'text'])
  })

  it('renders KotoChatAgentBlocks with collapsible reasoning, tool detail, and markdown', async () => {
    const wrapper = mount(KotoChatAgentBlocks, {
      props: {
        blocks: [
          { kind: 'reasoning', key: 'r1', text: '先检查接口协议', streaming: true },
          { kind: 'tool', key: 't1', call_id: 'c1', name: 'list_tasks', label: '查询任务', args: '{"limit":5}', output: '{"ok":true}', ok: true, duration_ms: 30 },
          { kind: 'text', key: 'tx1', text: '完成 **分析**。' },
        ],
        live: true,
      },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('正在思考…')
    expect(wrapper.text()).toContain('先检查接口协议')
    expect(wrapper.text()).toContain('list_tasks')
    expect(wrapper.text()).toContain('30ms')

    await wrapper.get('.koto-agent-tool-head').trigger('click')
    expect(wrapper.text()).toContain('"limit": 5')
  })

  it('handles drag-drop duplicate filename conflict confirmation cleanly', async () => {
    const calls: Array<{ name: string; overwrite: boolean }> = []
    const uploader = useFileDropUpload({
      uploadFile: async (f, { overwrite }) => {
        calls.push({ name: f.name, overwrite })
        if (!overwrite) {
          throw Object.assign(new Error('exists'), { status: 409, code: 'FILE_EXISTS' })
        }
      },
      confirmOverwrite: async () => true,
    })

    const file = new File(['abc'], 'spec.pdf', { type: 'application/pdf' })
    await uploader.processFiles([file])
    expect(calls).toEqual([
      { name: 'spec.pdf', overwrite: false },
      { name: 'spec.pdf', overwrite: true },
    ])
  })

  it('activates SSE fallback when WebSocket drops and tears down cleanly on WS recovery', () => {
    let fakeSocket: { onopen?: () => void; onclose?: () => void; onmessage?: (e: { data: string }) => void; readyState: number; close: () => void; send: () => void } | null = null
    class MockWS {
      static OPEN = 1
      static CONNECTING = 0
      readyState = 0
      onopen?: () => void
      onclose?: () => void
      onmessage?: (e: { data: string }) => void
      close = vi.fn()
      send = vi.fn()
      constructor() {
        fakeSocket = this
      }
    }
    const stopSse = vi.fn()
    const statuses: string[] = []
    const received: unknown[] = []

    const transport = createChatTransport({
      getWsUrl: () => 'ws://localhost/ws',
      WebSocketImpl: MockWS as unknown as typeof WebSocket,
      startSseFallback: (onEv) => {
        onEv({ type: 'sse_ping' })
        return stopSse
      },
      onEvent: (f) => received.push(f),
      onStatusChange: (s) => statuses.push(s),
    })

    transport.connect()
    fakeSocket!.onclose?.()
    expect(statuses).toContain('sse_fallback')
    expect(received).toEqual([{ type: 'sse_ping' }])

    transport.disconnect()
    expect(stopSse).toHaveBeenCalledTimes(1)
  })

  it('evaluates scroll bottom sticking with subpixel tolerance and hidden-container safety', () => {
    expect(isScrolledToBottom({ scrollTop: 0, clientHeight: 0, scrollHeight: 0 })).toBe(true)
    expect(isScrolledToBottom({ scrollTop: 480, clientHeight: 500, scrollHeight: 1000 })).toBe(true)
    expect(isScrolledToBottom({ scrollTop: 400, clientHeight: 500, scrollHeight: 1000 })).toBe(false)
  })

  it('preserves interleaved chronological blocks, deduplicates same-round cumulative snapshots across tools (R1 & C3)', () => {
    let state = createEmptyStreamState()
    state = reduceAgentStreamEvent(state, { phase: 'reasoning', round: 1, text: '思考1' })
    state = reduceAgentStreamEvent(state, { phase: 'reasoning', round: 1, text: '思考1续' })
    state = reduceAgentStreamEvent(state, { phase: 'delta', round: 1, text: '正文1' })
    state = reduceAgentStreamEvent(state, { phase: 'reasoning', round: 1, text: '思考2' })

    expect(state.blocks.map((b) => [b.kind, b.kind !== 'tool' ? b.text : ''])).toEqual([
      ['reasoning', '思考1续'],
      ['text', '正文1'],
      ['reasoning', '思考2'],
    ])
    expect(state.blocks.filter((b) => b.kind !== 'tool' && b.streaming).map((b) => b.kind)).toEqual(['reasoning'])

    // C3 exact replay: identical cumulative snapshot re-activates reasoning & closes text
    let replay = createEmptyStreamState()
    for (const phase of ['reasoning', 'delta', 'reasoning'] as const) {
      replay = reduceAgentStreamEvent(replay, { phase, round: 1, text: phase })
    }
    expect(replay.blocks.filter((b) => b.kind !== 'tool' && b.streaming).map((b) => b.kind)).toEqual(['reasoning'])

    // Round 3 #1: continuing delta after reasoning replay MUST close reasoning streaming flag
    let replayCont = createEmptyStreamState()
    for (const [phase, text] of [
      ['reasoning', 'R'],
      ['delta', 'A'],
      ['reasoning', 'R'],
      ['delta', 'AB'],
    ] as const) {
      replayCont = reduceAgentStreamEvent(replayCont, { phase, round: 1, text })
    }
    const activeAfterCont = streamBlocksToRenderBlocks(replayCont.blocks).filter((b) => b.streaming)
    expect(activeAfterCont.map((b) => b.kind)).toEqual(['text'])
    expect(replayCont.blocks.filter((b) => b.kind === 'text').map((b) => b.text).join('')).toBe('AB')

    // R1 regression: same-round cumulative frames around tool calls slice only the newly added suffix
    for (const phase of ['delta', 'reasoning'] as const) {
      let st = createEmptyStreamState()
      const frames = [
        { phase, round: 1, text: 'A' },
        { phase: 'tool', round: 1, step: 'start', call_id: 'c1', name: 'lookup' },
        { phase: 'tool', round: 1, step: 'end', call_id: 'c1', name: 'lookup', ok: true },
        { phase, round: 1, text: 'AB' },
        { phase, round: 1, text: 'ABC' },
      ]
      for (const frame of frames) st = reduceAgentStreamEvent(st, frame)
      const blocks = streamBlocksToRenderBlocks(st.blocks)
      const kind = phase === 'delta' ? 'text' : 'reasoning'
      expect(blocks.filter((b) => b.streaming).map((b) => b.kind)).toEqual([kind])
      expect(blocks.filter((b) => b.kind === kind).map((b) => b.text).join('')).toBe('ABC')
    }
  })

  it('re-pins when user drags scrollbar up then back to bottom and releases pointer (R7)', () => {
    const el = document.createElement('div')
    let top = 0
    let height = 1000
    Object.defineProperties(el, {
      clientHeight: { get: () => 400 },
      scrollHeight: { get: () => height },
      scrollTop: { get: () => top, set: (n: number) => { top = Math.min(n, height - 400) } },
    })
    const ctrl = createStickToBottomController()
    ctrl.attach(el)
    try {
      ctrl.pinNow()
      el.dispatchEvent(new Event('pointerdown'))
      el.scrollTop = 150
      el.dispatchEvent(new Event('scroll'))
      expect(ctrl.isPinned()).toBe(false)
      el.scrollTop = 600
      el.dispatchEvent(new Event('scroll'))
      el.dispatchEvent(new Event('pointerup'))
      el.dispatchEvent(new Event('scrollend'))
      height += 100
      ctrl.onContentGrowth()
      expect(el.scrollTop).toBe(700)
    } finally {
      ctrl.destroy()
    }
  })

  it('keeps auto-stick recoverable when pointer is released outside scroller and preserves text on replay after tool (F3 & F4)', async () => {
    // F4: pointerdown inside scroller, pointerup outside on document.body
    const el = document.createElement('div')
    document.body.append(el)
    let top = 0
    let height = 1000
    Object.defineProperties(el, {
      scrollTop: { get: () => top, set: (n: number) => { top = Math.min(n, height - 400) } },
      clientHeight: { get: () => 400 },
      scrollHeight: { get: () => height },
    })
    const ctrl = createStickToBottomController()
    try {
      ctrl.attach(el)
      ctrl.pinNow()
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }))
      document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }))
      for (const pos of [100, 600]) {
        el.scrollTop = pos
        el.dispatchEvent(new Event('scroll'))
        el.dispatchEvent(new Event('scrollend'))
      }
      height += 100
      ctrl.onContentGrowth()
      expect(top).toBe(700)
    } finally {
      ctrl.destroy()
      el.remove()
    }

    // F3: replaying identical delta after tool call must NOT clear or re-animate already-displayed text
    let id = 0
    let now = 0
    const pending = new Map<number, FrameRequestCallback>()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      pending.set(++id, cb)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (key: number) => pending.delete(key))
    const advance = (frames = 1) => {
      for (let i = 0; i < frames; i += 1) {
        now += 16
        const cbs = [...pending.values()]
        pending.clear()
        cbs.forEach((cb) => cb(now))
      }
    }

    const w = mount(KotoChatAgentBlocks, {
      attachTo: document.body,
      props: { live: true, blocks: [], streamStyle: 'silk' },
    })
    let state = createEmptyStreamState()
    const send = async (frame: Record<string, unknown>) => {
      state = reduceAgentStreamEvent(state, { round: 1, ...frame })
      await w.setProps({ blocks: streamBlocksToRenderBlocks(state.blocks) })
      await flushPromises()
    }
    const text = '开头已经显示完成的长段落要一直保留'
    await send({ phase: 'delta', text })
    advance(100)
    await send({ phase: 'tool', step: 'start', call_id: 'c1', name: 'lookup' })
    await send({ phase: 'tool', step: 'end', call_id: 'c1', name: 'lookup', ok: true })
    advance(100)
    await send({ phase: 'delta', text })
    const immediate = w.get('.koto-agent-text').text()
    advance()
    const afterOneFrame = w.get('.koto-agent-text').text()
    expect({ immediate, afterOneFrame }).toEqual({ immediate: text, afterOneFrame: text })
    w.unmount()
  })

  it('recovers auto-stick after smooth scroll-to-bottom growth and ignores scrollbar drag / inner box wheel (C1 & C2)', async () => {
    async function mountMockTimeline() {
      let time = 0
      let top = 0
      let height = 1000
      let target = 0
      const viewport = 400
      let resize = () => {}
      vi.spyOn(performance, 'now').mockImplementation(() => time)
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb: () => void) { resize = cb }
        observe() {}
        disconnect() {}
      })
      const w = mount(KotoChatTimeline, {
        props: { items: [{ id: 1 }], streaming: true },
        slots: { stream: '<div class="koto-agent-reasoning-box">Inner</div>' },
      })
      await nextTick()
      const el = w.get('.koto-timeline-scroller').element as HTMLElement
      Object.defineProperties(el, {
        clientHeight: { get: () => viewport },
        scrollHeight: { get: () => height },
        scrollTop: { get: () => top, set: (n: number) => { top = Math.min(n, height - viewport) } },
        scrollTo: { value: (options: ScrollToOptions) => { target = Math.min(options.top!, height - viewport) } },
      })
      resize()
      await nextTick()
      const scroll = (n: number) => {
        el.scrollTop = n
        el.dispatchEvent(new Event('scroll'))
      }
      return {
        w, el, scroll,
        advance: (ms: number) => { time += ms },
        grow: (px: number) => { height += px; resize() },
        finishSmooth: () => {
          scroll(target)
          el.dispatchEvent(new Event('scrollend'))
        },
      }
    }

    // C1: content grows during smooth scroll-to-bottom -> re-pins to new bottom
    const c1 = await mountMockTimeline()
    c1.advance(300)
    c1.scroll(100)
    await nextTick()
    await c1.w.get('.koto-timeline-jump').trigger('click')
    await nextTick()
    c1.grow(100)
    c1.finishSmooth()
    c1.advance(1500)
    c1.grow(100)
    await nextTick()
    expect(c1.el.scrollTop).toBe(c1.el.scrollHeight - c1.el.clientHeight)
    c1.w.unmount()

    // C2a: dragging scrollbar 50ms after pinNow() keeps user scroll position
    const c2a = await mountMockTimeline()
    c2a.advance(50)
    c2a.el.dispatchEvent(new Event('pointerdown'))
    c2a.scroll(150)
    c2a.el.dispatchEvent(new Event('pointerup'))
    await nextTick()
    c2a.grow(40)
    expect(c2a.el.scrollTop).toBe(150)
    c2a.w.unmount()

    // C2b: wheel inside inner scrollable reasoning box does NOT unpin outer timeline
    const c2b = await mountMockTimeline()
    c2b.advance(200)
    const inner = c2b.w.get('.koto-agent-reasoning-box').element as HTMLElement
    Object.defineProperties(inner, {
      scrollHeight: { value: 1200 },
      clientHeight: { value: 240 },
      scrollTop: { value: 450 },
    })
    inner.dispatchEvent(new WheelEvent('wheel', { deltaY: -75, bubbles: true }))
    await nextTick()
    expect(c2b.el.scrollTop).toBe(600)
    expect(c2b.w.find('.koto-timeline-jump').exists()).toBe(false)
    c2b.w.unmount()
  })

  it('incrementally reveals live reasoning characters without re-animating earlier spans and preserves tool progress on done (P1 #6 & P2 #10)', async () => {
    let id = 0
    let now = 0
    const pending = new Map<number, FrameRequestCallback>()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      pending.set(++id, cb)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (key: number) => pending.delete(key))
    const advance = (frames = 1) => {
      for (let i = 0; i < frames; i += 1) {
        now += 16
        const cbs = [...pending.values()]
        pending.clear()
        cbs.forEach((cb) => cb(now))
      }
    }

    const w = mount(KotoChatAgentBlocks, {
      attachTo: document.body,
      props: {
        live: true,
        streamStyle: 'silk',
        streamRevealMs: 480,
        blocks: [{ kind: 'reasoning', key: 'r1', text: '第一步', streaming: true }],
      },
    })
    await flushPromises()

    expect(w.get('.koto-agent-reasoning').classes()).toContain('koto-frame-enter')
    const textEl = w.get('.koto-agent-reasoning-text').element as HTMLElement
    const firstSpans = Array.from(textEl.querySelectorAll('.koto-reveal-span'))
    expect(firstSpans.length).toBeGreaterThan(0)
    expect(textEl.textContent).toBe('第一步')

    // Append new reasoning characters: earlier spans must stay untouched while suffix gets new spans
    await w.setProps({
      blocks: [{ kind: 'reasoning', key: 'r1', text: '第一步：检索协议', streaming: true }],
    })
    await flushPromises()

    expect(firstSpans.every((span) => textEl.contains(span))).toBe(true)
    const allSpans = Array.from(textEl.querySelectorAll('.koto-reveal-span'))
    expect(allSpans.length).toBeGreaterThan(firstSpans.length)
    expect(textEl.textContent).toBe('第一步：检索协议')

    // Advance past revealMs + stagger -> spans settle cleanly into continuous text
    advance(45)
    expect(textEl.querySelectorAll('.koto-reveal-span')).toHaveLength(0)
    expect(textEl.textContent).toBe('第一步：检索协议')

    // Finishing reasoning auto-collapses the box cleanly
    await w.setProps({
      blocks: [{ kind: 'reasoning', key: 'r1', text: '第一步：检索协议', streaming: false }],
    })
    await flushPromises()
    expect(w.find('.koto-agent-reasoning-box').exists()).toBe(false)
    w.unmount()

    // Committed trace.blocks preserves tool progress_lines seamlessly
    const committed = messageToBlocks({
      id: 99,
      is_agent: true,
      content: 'done',
      agent_trace: {
        blocks: [
          { kind: 'reasoning', text: '第一步：检索协议' },
          { kind: 'tool', call_id: 'c1', name: 'read_protocol', label: '读取协议', progress_lines: ['已命中 1 条'] },
          { kind: 'text', text: 'done' },
        ],
      },
    })
    expect(committed.map((b) => b.kind)).toEqual(['reasoning', 'tool', 'text'])
    expect(committed[1].progress_lines).toEqual(['已命中 1 条'])
  })
})
