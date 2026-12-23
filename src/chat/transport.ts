/**
 * 纯 TS 实时传输自愈引擎（WebSocket + 应用层心跳 + 指数退避重连 + 断线自动降级 GET SSE）：
 * - 后端无关，适配 Django Channels / Go gorilla/websocket + SSE；
 * - 切后台回前台（visibilitychange）自动触发补拉回调。
 */

export type TransportStatus = 'idle' | 'connecting' | 'ws' | 'sse_fallback' | 'reconnecting' | 'closed'

export interface ChatTransportOptions {
  /** 返回 WebSocket 完整地址（如 wss://host/ws/chat/） */
  getWsUrl: () => string
  /** 可选：WS 断线时启动 GET SSE 降级通道，返回停止函数 */
  startSseFallback?: (onEvent: (frame: Record<string, unknown>) => void) => () => void
  /** 收到任意 JSON 帧回调（WS 与 SSE 降级通道统一汇聚于此） */
  onEvent: (frame: Record<string, unknown>) => void
  /** 连接状态变化回调 */
  onStatusChange?: (status: TransportStatus) => void
  /** WS 重连成功或页面切回前台时触发补拉 */
  onCatchUp?: (reason: 'reconnect' | 'visibility') => void
  /** 应用层心跳间隔（ms），默认 25000 */
  heartbeatMs?: number
  /** 心跳载荷构造函数，默认 `{ type: 'ping' }` */
  buildHeartbeatPayload?: () => unknown
  /** 可注入自定义 WebSocket 构造器（便于单测） */
  WebSocketImpl?: typeof WebSocket
}

export function createChatTransport(opts: ChatTransportOptions) {
  let ws: WebSocket | null = null
  let status: TransportStatus = 'idle'
  let disposed = false
  let hasConnectedOnce = false
  let reconnectAttempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let stopSse: (() => void) | null = null

  const hbMs = opts.heartbeatMs ?? 25_000
  const buildPing = opts.buildHeartbeatPayload || (() => ({ type: 'ping' }))
  const WsCtor = opts.WebSocketImpl || (typeof WebSocket !== 'undefined' ? WebSocket : undefined)

  function setStatus(next: TransportStatus) {
    if (status === next) return
    status = next
    opts.onStatusChange?.(next)
  }

  function clearHeartbeat() {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  function clearReconnect() {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  function stopFallback() {
    if (stopSse) {
      try {
        stopSse()
      } catch {
        // ignore
      }
      stopSse = null
    }
  }

  function activateFallback() {
    if (disposed || stopSse || !opts.startSseFallback) return
    setStatus('sse_fallback')
    stopSse = opts.startSseFallback((frame) => {
      if (!disposed) opts.onEvent(frame)
    })
  }

  function scheduleReconnect() {
    if (disposed || reconnectTimer !== null) return
    const delay = Math.min(15_000, 1000 * 2 ** Math.min(reconnectAttempt, 4))
    reconnectAttempt += 1
    if (!stopSse) setStatus('reconnecting')
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  function connect() {
    if (disposed || !WsCtor) {
      activateFallback()
      return
    }
    if (ws && (ws.readyState === WsCtor.OPEN || ws.readyState === WsCtor.CONNECTING)) return
    setStatus('connecting')
    let socket: WebSocket
    try {
      socket = new WsCtor(opts.getWsUrl())
    } catch {
      activateFallback()
      scheduleReconnect()
      return
    }
    ws = socket

    socket.onopen = () => {
      if (ws !== socket || disposed) return
      const isReconnect = hasConnectedOnce
      hasConnectedOnce = true
      reconnectAttempt = 0
      clearReconnect()
      stopFallback()
      setStatus('ws')
      clearHeartbeat()
      if (hbMs > 0) {
        heartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WsCtor.OPEN) {
            try {
              ws.send(JSON.stringify(buildPing()))
            } catch {
              // ignore
            }
          }
        }, hbMs)
      }
      if (isReconnect) {
        opts.onCatchUp?.('reconnect')
      }
    }

    socket.onmessage = (ev) => {
      if (ws !== socket || disposed) return
      try {
        const parsed = JSON.parse(String(ev.data))
        if (parsed && typeof parsed === 'object') {
          if ((parsed as Record<string, unknown>).type === 'pong') return
          opts.onEvent(parsed as Record<string, unknown>)
        }
      } catch {
        // ignore non-json frames
      }
    }

    socket.onerror = () => {
      // onclose 会紧随其后统一处理降级与重连
    }

    socket.onclose = () => {
      if (ws !== socket) return
      ws = null
      clearHeartbeat()
      if (disposed) {
        setStatus('closed')
        return
      }
      activateFallback()
      scheduleReconnect()
    }
  }

  function send(payload: unknown): boolean {
    if (!WsCtor || !ws || ws.readyState !== WsCtor.OPEN) return false
    try {
      ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
      return true
    } catch {
      return false
    }
  }

  const onVisibilityChange = () => {
    if (disposed || typeof document === 'undefined') return
    if (document.visibilityState === 'visible') {
      opts.onCatchUp?.('visibility')
      if (!ws && !reconnectTimer) connect()
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  function disconnect() {
    disposed = true
    clearHeartbeat()
    clearReconnect()
    stopFallback()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    if (ws) {
      const cur = ws
      ws = null
      try {
        cur.close()
      } catch {
        // ignore
      }
    }
    setStatus('closed')
  }

  return {
    connect,
    disconnect,
    send,
    getStatus: () => status,
  }
}

export type KotoChatTransport = ReturnType<typeof createChatTransport>
