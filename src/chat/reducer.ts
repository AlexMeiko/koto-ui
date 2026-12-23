/**
 * 纯 TS Agent 流式事件归约器与历史消息块归一化器（零 Vue 依赖，可直接单测或跨框架复用）。
 */
import type {
  AgentStreamState,
  ChatEventItem,
  ChatMessageItem,
  ChatToolStep,
  RenderBlock,
  StreamBlock,
} from './types'

export interface StreamReducerCallbacks {
  activeRoomId?: () => number | string | null
  activeAgentName?: () => string
  onStandaloneEvents?: (events: ChatEventItem[]) => void
  onWorkspaceUpdated?: (roomId: number | string) => void
  onDoneMessage?: (msg: ChatMessageItem, roomId: number | string | null) => void
}

export function createEmptyStreamState(
  roomId: number | string | null = null,
  active = false,
  turnId: string | null = null,
): AgentStreamState {
  return {
    active,
    waiting: active,
    roomId,
    turnId,
    lastStreamId: null,
    reasoning: '',
    content: '',
    tools: [],
    blocks: [],
    error: null,
  }
}

function closeActiveStreamBlocks(state: AgentStreamState): void {
  for (const blk of state.blocks) {
    if (blk.kind === 'reasoning' || blk.kind === 'text') {
      blk.streaming = false
    }
  }
}

/**
 * 计算同一 (round, kind) 在 `endIdx` 之前已渲染块拼接出的累计前缀文本，
 * 使同轮穿插工具调用后的累计帧（如 A -> tool -> AB -> ABC）仅追加新增后缀（B -> BC），
 * 既保持真实穿插时间线顺序，又绝不重复上文（修复 R1）。
 */
function joinPriorRoundText(
  blocks: StreamBlock[],
  kind: 'reasoning' | 'text',
  round: number,
  endIdx: number,
): string {
  let out = ''
  for (let i = 0; i < endIdx; i += 1) {
    const blk = blocks[i]
    if (blk.kind === kind && blk.round === round) {
      out += blk.text
    }
  }
  return out
}

function resolveSegmentText(rawText: string, priorJoined: string): string {
  if (priorJoined && rawText.startsWith(priorJoined)) {
    return rawText.slice(priorJoined.length)
  }
  return rawText
}

/**
 * 统一的思考/正文累计快照归约函数：
 * 每次先关闭全部既有生成态再激活唯一目标块（续写尾块、新开穿插块或重放激活旧块），
 * 确保任意帧后至多一个思考或正文块处于 `streaming=true`（修复 Round 3 #1）。
 */
function applyCumulativeStreamBlock(
  state: AgentStreamState,
  kind: 'reasoning' | 'text',
  round: number,
  text: string,
): void {
  const lastIdx = state.blocks.length - 1
  const last = lastIdx >= 0 ? state.blocks[lastIdx] : undefined
  closeActiveStreamBlocks(state)

  if (last && last.kind === kind && last.round === round) {
    const prior = joinPriorRoundText(state.blocks, kind, round, lastIdx)
    last.text = resolveSegmentText(text, prior)
    last.streaming = true
    return
  }

  const prior = joinPriorRoundText(state.blocks, kind, round, state.blocks.length)
  const segText = resolveSegmentText(text, prior)
  if (segText) {
    state.blocks.push({ kind, round, text: segText, streaming: true })
  } else {
    const prev = [...state.blocks]
      .reverse()
      .find((b): b is Extract<StreamBlock, { kind: typeof kind }> => b.kind === kind && b.round === round)
    if (prev) prev.streaming = true
  }
}

function appendToolProgressLine(blk: Extract<StreamBlock, { kind: 'tool' }>, rawLine: string): void {
  const line = rawLine.trim()
  if (!line) return
  const lines = blk.progress_lines || []
  if (lines.slice(-8).includes(line)) return
  blk.progress_lines = [...lines.slice(-24), line]
}

/**
 * 纯 TS 状态归约：将单帧 `agent_stream`（来自 SSE 或 WebSocket）归约进 `AgentStreamState`。
 * 返回更新后的状态对象（供 Vue ref 或纯 JS 变量赋值）。
 */
export function reduceAgentStreamEvent(
  state: AgentStreamState,
  data: Record<string, unknown>,
  cb: StreamReducerCallbacks = {},
): AgentStreamState {
  const phase = String(data.phase || '')
  const activeRid = cb.activeRoomId?.() ?? state.roomId
  const rid = (data.room_id as number | string | undefined) ?? activeRid ?? null
  if (activeRid !== null && activeRid !== undefined && rid !== null && String(rid) !== String(activeRid)) {
    return state
  }

  if (typeof data.turn_id === 'string' && data.turn_id) {
    state.turnId = data.turn_id
  }
  if (typeof data.stream_id === 'string' && data.stream_id) {
    state.lastStreamId = data.stream_id
  }

  if (phase === 'start') {
    const fresh = createEmptyStreamState(rid, true, state.turnId)
    fresh.lastStreamId = state.lastStreamId
    return fresh
  }

  if (phase === 'compaction') {
    const anchor = (data.anchor as Record<string, unknown>) || {}
    cb.onStandaloneEvents?.([
      {
        id: anchor.id ? -Number(anchor.id) : -Date.now(),
        room_id: rid ?? undefined,
        event_type: 'compaction',
        payload: anchor,
        ts: Date.now(),
      },
    ])
    return state
  }

  if (phase === 'reasoning') {
    state.active = true
    state.waiting = false
    state.roomId = rid
    const rnd = Number(data.round || 1)
    const text = String(data.text || '')
    if (!text) return state
    state.reasoning = text
    applyCumulativeStreamBlock(state, 'reasoning', rnd, text)
    return state
  }

  if (phase === 'delta') {
    state.active = true
    state.waiting = false
    state.roomId = rid
    const rnd = Number(data.round || 1)
    const text = String(data.text || '')
    state.content = text
    applyCumulativeStreamBlock(state, 'text', rnd, text)
    return state
  }

  if (phase === 'tool_progress') {
    const callId = String(data.call_id || '')
    const name = String(data.name || '')
    const prog = (data.progress as Record<string, unknown>) || {}
    const line = String(prog.summary || prog.text || '').trim()
    if (!line) return state
    const targetBlk =
      state.blocks.find(
        (b): b is Extract<StreamBlock, { kind: 'tool' }> => b.kind === 'tool' && Boolean(callId) && b.call_id === callId,
      )
      || [...state.blocks]
        .reverse()
        .find(
          (b): b is Extract<StreamBlock, { kind: 'tool' }> =>
            b.kind === 'tool' && b.running && Boolean(name) && b.name === name,
        )
    if (targetBlk) appendToolProgressLine(targetBlk, line)
    return state
  }

  if (phase === 'tool') {
    state.active = true
    state.waiting = false
    state.roomId = rid
    closeActiveStreamBlocks(state)
    const subPhase = String(data.step || data.tool_phase || (data.ok === undefined ? 'start' : 'end'))
    const callId = String(data.call_id || `${data.name || 'tool'}-${state.tools.length}`)
    const name = String(data.name || '')
    const label = String(data.label || name || '工具调用')
    const existingTool = state.tools.find(
      (t) => (callId && t.call_id === callId) || (!callId && t.name === name && t.running),
    )
    const existingBlock = state.blocks.find(
      (b): b is Extract<StreamBlock, { kind: 'tool' }> =>
        b.kind === 'tool' && ((callId && b.call_id === callId) || (!callId && b.name === name && b.running)),
    )

    if (subPhase === 'start' && !existingBlock) {
      const step: ChatToolStep = {
        call_id: callId,
        name,
        label,
        args: typeof data.args === 'string' ? data.args : '',
        output: '',
        ok: true,
        running: true,
        sources: [],
      }
      state.tools.push(step)
      state.blocks.push({
        kind: 'tool',
        call_id: callId,
        name,
        label,
        args: step.args || '',
        output: '',
        ok: true,
        duration_ms: null,
        running: true,
        sources: [],
      })
    } else if (existingBlock) {
      existingBlock.running = false
      existingBlock.ok = data.ok !== false
      if (data.args !== undefined && data.args !== '') existingBlock.args = String(data.args)
      if (data.output !== undefined) existingBlock.output = String(data.output || '')
      if (data.duration_ms !== undefined && data.duration_ms !== null) existingBlock.duration_ms = Number(data.duration_ms)
      if (data.label) existingBlock.label = String(data.label)
      if (Array.isArray(data.sources)) existingBlock.sources = data.sources
      if (existingTool) {
        Object.assign(existingTool, {
          running: false,
          ok: existingBlock.ok,
          args: existingBlock.args,
          output: existingBlock.output,
          duration_ms: existingBlock.duration_ms,
          label: existingBlock.label,
          sources: existingBlock.sources,
        })
      }
    } else {
      const ok = data.ok !== false
      const args = typeof data.args === 'string' ? data.args : ''
      const output = data.output ? String(data.output) : ''
      const durationMs = data.duration_ms !== undefined && data.duration_ms !== null ? Number(data.duration_ms) : null
      const sources = Array.isArray(data.sources) ? data.sources : []
      state.tools.push({ call_id: callId, name, label, args, output, ok, duration_ms: durationMs, running: false, sources })
      state.blocks.push({ kind: 'tool', call_id: callId, name, label, args, output, ok, duration_ms: durationMs, running: false, sources })
    }

    if (data.workspace_updated && rid !== null) {
      cb.onWorkspaceUpdated?.(rid)
    }
    return state
  }

  if (phase === 'done') {
    const usage = (data.usage as Record<string, unknown>) || {}
    const msgObj = (data.message as Partial<ChatMessageItem> | undefined) || undefined
    const msgId = msgObj?.id ?? (data.id as number | string | undefined) ?? Date.now()
    const finalContent = String(msgObj?.content ?? data.content ?? state.content ?? '')
    const finalReasoning = String(data.reasoning || state.reasoning || '')
    const doneMsg: ChatMessageItem = {
      id: msgId,
      room_id: rid ?? undefined,
      sender_id: null,
      sender_name: msgObj?.sender_name || cb.activeAgentName?.() || 'AI 助手',
      is_agent: true,
      content: finalContent,
      created_time: msgObj?.created_time ?? null,
      ts: Number(data.ts || Date.now()),
      model_label: String(msgObj?.model_label || data.model_label || ''),
      total_tokens: (msgObj?.total_tokens ?? usage.total_tokens ?? null) as number | null,
      latency_ms: (msgObj?.latency_ms ?? (data.latency_ms !== undefined ? Number(data.latency_ms) : null)) as number | null,
      events: Array.isArray(msgObj?.events)
        ? msgObj.events
        : Array.isArray(data.events)
          ? (data.events as ChatEventItem[])
          : [],
      agent_trace: msgObj?.agent_trace ?? {
        reasoning: finalReasoning,
        blocks: Array.isArray(data.blocks) ? data.blocks : [],
        steps: Array.isArray(data.steps) ? data.steps : state.tools,
        sources: Array.isArray(data.sources) ? data.sources : [],
      },
    }
    cb.onDoneMessage?.(doneMsg, rid)
    return createEmptyStreamState()
  }

  if (phase === 'aborted') {
    return createEmptyStreamState()
  }

  if (phase === 'error') {
    closeActiveStreamBlocks(state)
    state.active = false
    state.waiting = false
    state.error = String(data.detail || data.message || '生成回复失败')
  }
  return state
}

/** 将历史 AI 消息的 events / agent_trace.blocks / steps 归一为有序 RenderBlock[] */
export function messageToBlocks(msg: ChatMessageItem): RenderBlock[] {
  const blocks: RenderBlock[] = []
  const events = Array.isArray(msg.events) ? msg.events : []
  if (events.length > 0) {
    const toolByCallId = new Map<string, RenderBlock>()
    events.forEach((ev, idx) => {
      if (!ev?.event_type) return
      const p = ev.payload || {}
      if (ev.event_type === 'reasoning' && p.text) {
        blocks.push({ kind: 'reasoning', key: `m-${msg.id}-r-${idx}`, text: String(p.text) })
      } else if (ev.event_type === 'assistant_text' && p.text) {
        blocks.push({ kind: 'text', key: `m-${msg.id}-t-${idx}`, text: String(p.text) })
      } else if (ev.event_type === 'tool_call') {
        const cid = String(p.call_id || `tc-${ev.id || idx}`)
        const blk: RenderBlock = {
          kind: 'tool',
          key: `m-${msg.id}-tool-${cid}-${idx}`,
          call_id: cid,
          name: String(p.name || ''),
          label: String(p.label || p.name || 'tool'),
          args: typeof p.args === 'string' ? p.args : JSON.stringify(p.args || ''),
          output: '',
          ok: true,
          duration_ms: null,
        }
        toolByCallId.set(cid, blk)
        blocks.push(blk)
      } else if (ev.event_type === 'tool_result') {
        const cid = String(p.call_id || '')
        const existing = cid ? toolByCallId.get(cid) : undefined
        if (existing) {
          if (p.label) existing.label = String(p.label)
          if (p.args) existing.args = typeof p.args === 'string' ? p.args : JSON.stringify(p.args)
          if (p.output !== undefined) existing.output = String(p.output || '')
          existing.ok = p.ok !== false
          if (p.duration_ms !== undefined && p.duration_ms !== null) existing.duration_ms = Number(p.duration_ms)
        } else {
          const blk: RenderBlock = {
            kind: 'tool',
            key: `m-${msg.id}-tool-${cid || `tr-${ev.id || idx}`}`,
            call_id: cid || `tr-${ev.id || idx}`,
            name: String(p.name || ''),
            label: String(p.label || p.name || 'tool'),
            args: typeof p.args === 'string' ? p.args : JSON.stringify(p.args || ''),
            output: String(p.output || ''),
            ok: p.ok !== false,
            duration_ms: p.duration_ms !== undefined && p.duration_ms !== null ? Number(p.duration_ms) : null,
          }
          if (cid) toolByCallId.set(cid, blk)
          blocks.push(blk)
        }
      }
    })
    if (msg.content) {
      blocks.push({ kind: 'text', key: `m-${msg.id}-final`, text: msg.content })
    }
    return blocks
  }

  const trace = (msg.agent_trace || {}) as Record<string, unknown>
  if (Array.isArray(trace.blocks) && trace.blocks.length > 0) {
    trace.blocks.forEach((blk: Record<string, unknown>, idx: number) => {
      if (!blk?.kind) return
      if (blk.kind === 'reasoning' && blk.text) {
        blocks.push({ kind: 'reasoning', key: `m-${msg.id}-tb-r-${idx}`, text: String(blk.text) })
      } else if (blk.kind === 'tool') {
        blocks.push({
          kind: 'tool',
          key: `m-${msg.id}-tb-tool-${blk.call_id || idx}`,
          call_id: String(blk.call_id || idx),
          name: String(blk.name || ''),
          label: String(blk.label || blk.name || 'tool'),
          args: typeof blk.args === 'string' ? blk.args : JSON.stringify(blk.args || ''),
          output: String(blk.output || ''),
          ...(Array.isArray(blk.progress_lines) && blk.progress_lines.length > 0
            ? { progress_lines: blk.progress_lines.map(String) }
            : {}),
          ok: blk.ok !== false,
          duration_ms: blk.duration_ms !== undefined && blk.duration_ms !== null ? Number(blk.duration_ms) : null,
        })
      } else if (blk.kind === 'text' && blk.text) {
        blocks.push({ kind: 'text', key: `m-${msg.id}-tb-t-${idx}`, text: String(blk.text) })
      }
    })
    return blocks
  }

  if (trace.reasoning) {
    blocks.push({ kind: 'reasoning', key: `m-${msg.id}-tr-r`, text: String(trace.reasoning) })
  }
  if (Array.isArray(trace.steps)) {
    trace.steps.forEach((step: Record<string, unknown>, idx: number) => {
      blocks.push({
        kind: 'tool',
        key: `m-${msg.id}-tr-s-${step.call_id || idx}`,
        call_id: String(step.call_id || idx),
        name: String(step.name || ''),
        label: String(step.label || step.name || '查询'),
        args: typeof step.args === 'string' ? step.args : JSON.stringify(step.args || ''),
        output: String(step.output || ''),
        ok: step.ok !== false,
        duration_ms: step.duration_ms !== undefined && step.duration_ms !== null ? Number(step.duration_ms) : null,
      })
    })
  }
  if (msg.content) {
    blocks.push({ kind: 'text', key: `m-${msg.id}-tr-final`, text: msg.content })
  }
  return blocks
}

export function streamBlocksToRenderBlocks(blocks: StreamBlock[]): RenderBlock[] {
  return blocks.map((blk, idx) => {
    if (blk.kind === 'reasoning') {
      return {
        kind: 'reasoning',
        key: `live-r-${blk.round}-${idx}`,
        text: blk.text,
        streaming: blk.streaming,
      }
    }
    if (blk.kind === 'tool') {
      return {
        kind: 'tool',
        key: `live-tool-${blk.call_id}`,
        call_id: blk.call_id,
        name: blk.name,
        label: blk.label,
        args: blk.args,
        output: blk.output,
        progress_lines: blk.progress_lines,
        ok: blk.ok,
        duration_ms: blk.duration_ms,
        running: blk.running,
      }
    }
    return {
      kind: 'text',
      key: `live-t-${blk.round}-${idx}`,
      text: blk.text,
      streaming: Boolean(blk.streaming),
    }
  })
}
