/**
 * koto-ui/chat 纯 TS 标准数据结构与 Agent 流式帧契约（后端无关，兼容 Django / Go / Node）。
 */

export type AgentStreamPhase =
  | 'start'
  | 'reasoning'
  | 'delta'
  | 'tool'
  | 'tool_progress'
  | 'compaction'
  | 'done'
  | 'aborted'
  | 'error'

export interface AgentStreamFrame {
  type?: 'agent_stream' | string
  phase: AgentStreamPhase
  room_id?: number | string
  turn_id?: string
  stream_id?: string
  round?: number
  text?: string
  step?: 'start' | 'end' | 'done' | string
  call_id?: string
  name?: string
  label?: string
  args?: string
  output?: string
  ok?: boolean
  duration_ms?: number | null
  sources?: unknown[]
  progress?: { summary?: string; text?: string; [k: string]: unknown }
  workspace_updated?: boolean
  content?: string
  reasoning?: string
  blocks?: unknown[]
  steps?: ChatToolStep[]
  events?: ChatEventItem[]
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number }
  latency_ms?: number | null
  model_label?: string
  id?: number | string
  message?: Partial<ChatMessageItem>
  detail?: string
  [key: string]: unknown
}

export interface ChatToolStep {
  call_id: string
  name: string
  label: string
  args?: string
  output?: string
  ok?: boolean
  duration_ms?: number | null
  running?: boolean
  sources?: unknown[]
}

export interface ChatEventItem {
  id?: number | string
  room_id?: number | string
  message_id?: number | string | null
  turn_id?: string
  event_type: string
  seq?: number
  payload?: Record<string, unknown>
  created_time?: string
  ts?: number | null
}

export interface ChatMessageItem {
  id: number | string
  room_id?: number | string
  sender_id?: number | string | null
  sender_name?: string
  sender_avatar?: string | null
  is_self?: boolean
  is_agent?: boolean
  content: string
  model_label?: string
  total_tokens?: number | null
  latency_ms?: number | null
  agent_trace?: Record<string, unknown> | null
  events?: ChatEventItem[]
  created_time?: string | null
  ts?: number | null
  [key: string]: unknown
}

export type StreamBlock =
  | { kind: 'reasoning'; round: number; text: string; streaming: boolean }
  | {
      kind: 'tool'
      call_id: string
      name: string
      label: string
      args: string
      output: string
      progress_lines?: string[]
      ok: boolean
      duration_ms?: number | null
      running: boolean
      sources: unknown[]
    }
  | { kind: 'text'; round: number; text: string; streaming?: boolean }

export interface RenderBlock {
  kind: 'reasoning' | 'tool' | 'text'
  key: string
  text?: string
  streaming?: boolean
  call_id?: string
  name?: string
  label?: string
  args?: string
  output?: string
  progress_lines?: string[]
  ok?: boolean
  duration_ms?: number | null
  running?: boolean
}

export interface AgentStreamState {
  active: boolean
  waiting: boolean
  roomId: number | string | null
  turnId: string | null
  lastStreamId: string | null
  reasoning: string
  content: string
  tools: ChatToolStep[]
  blocks: StreamBlock[]
  error: string | null
}

export interface ChatAvatarMember {
  name?: string
  avatar?: string | null
  image?: string | null
  initial?: string
}

export interface ChatAvatarData {
  shape?: 'agent' | 'group' | 'user' | string
  image?: string | null
  initial?: string
  members?: ChatAvatarMember[]
}
