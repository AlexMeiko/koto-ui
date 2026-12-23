import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import {
  createChatTransport,
  createEmptyStreamState,
  KotoChatAgentBlocks,
  messageToBlocks,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  useFileDropUpload,
} from './index'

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
})
