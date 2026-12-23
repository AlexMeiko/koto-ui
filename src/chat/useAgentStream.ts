import { computed, onBeforeUnmount, ref } from 'vue'
import type { KotoHttpClient, QueryParams } from '../core/http'
import { createEmptyStreamState, reduceAgentStreamEvent, streamBlocksToRenderBlocks } from './reducer'
import type { AgentStreamState, ChatMessageItem } from './types'

export interface UseAgentStreamOptions {
  client: KotoHttpClient
  agentName?: () => string
  onDoneMessage?: (msg: ChatMessageItem) => void
  onWorkspaceUpdated?: (roomId: number | string) => void
  onEvent?: (frame: Record<string, unknown>) => void
}

/**
 * Vue 3 Composable：驱动 POST SSE 对话流与 GET SSE 断点续传，自动管理 AbortController 生命周期。
 */
export function useAgentStream(opts: UseAgentStreamOptions) {
  const state = ref<AgentStreamState>(createEmptyStreamState())
  const streaming = ref(false)
  let controller: AbortController | null = null
  let sessionSeq = 0

  const renderBlocks = computed(() => streamBlocksToRenderBlocks(state.value.blocks))
  const isRunning = computed(() => streaming.value || state.value.active)

  function cancelLocal(resetState = true) {
    sessionSeq += 1
    if (controller) {
      controller.abort()
      controller = null
    }
    streaming.value = false
    if (resetState) {
      state.value = createEmptyStreamState()
    }
  }

  function handleFrame(seq: number, data: Record<string, unknown>) {
    if (seq !== sessionSeq) return
    opts.onEvent?.(data)
    state.value = reduceAgentStreamEvent(state.value, data, {
      activeRoomId: () => state.value.roomId,
      activeAgentName: opts.agentName,
      onWorkspaceUpdated: opts.onWorkspaceUpdated,
      onDoneMessage: (msg) => opts.onDoneMessage?.(msg),
    })
  }

  async function runPostStream(path: string, body: unknown, roomId: number | string | null = null) {
    cancelLocal(true)
    const seq = sessionSeq
    const ac = new AbortController()
    controller = ac
    streaming.value = true
    state.value = createEmptyStreamState(roomId, true)
    try {
      const { done } = await opts.client.postSse(path, body, {
        signal: ac.signal,
        onEvent: (d) => handleFrame(seq, d),
      })
      await done
    } catch (err) {
      if (seq !== sessionSeq) return
      if (err instanceof DOMException && err.name === 'AbortError') return
      state.value.active = false
      state.value.waiting = false
      state.value.error = err instanceof Error ? err.message : '流式连接失败'
    } finally {
      if (seq === sessionSeq) {
        streaming.value = false
        if (controller === ac) controller = null
      }
    }
  }

  async function resumeGetStream(
    path: string,
    params?: QueryParams,
    roomId: number | string | null = null,
    turnId: string | null = null,
  ) {
    cancelLocal(true)
    const seq = sessionSeq
    const ac = new AbortController()
    controller = ac
    streaming.value = true
    state.value = createEmptyStreamState(roomId, true, turnId)
    try {
      const { done } = await opts.client.getSse(path, params, {
        signal: ac.signal,
        onEvent: (d) => handleFrame(seq, d),
      })
      await done
    } catch (err) {
      if (seq !== sessionSeq) return
      if (err instanceof DOMException && err.name === 'AbortError') return
      state.value.active = false
      state.value.waiting = false
      state.value.error = err instanceof Error ? err.message : '续传连接失败'
    } finally {
      if (seq === sessionSeq) {
        streaming.value = false
        if (controller === ac) controller = null
      }
    }
  }

  onBeforeUnmount(() => cancelLocal(true))

  return {
    state,
    streaming,
    isRunning,
    renderBlocks,
    runPostStream,
    resumeGetStream,
    cancelLocal,
  }
}
