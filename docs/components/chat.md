# AI Streaming Chat Suite

Backend-agnostic real-time AI chat engine (`koto-ui/chat`) combining pure-TS stream reduction, WebSocket + SSE self-healing transport, collapsible reasoning, tool progress cards, and smart stick-to-bottom scrolling.

## Live Demo

<ClientOnly>
  <ChatStreamDemo />
</ClientOnly>

## Core Modules

- **Pure-TS Reducer (`reduceAgentStreamEvent`)**: folds `AgentStreamFrame` frames into ordered render blocks (`reasoning`, `tool`, `text`) with accurate `streaming` flags.
- **Self-Healing Transport (`createChatTransport`)**: WebSocket heartbeat, exponential backoff reconnect, visibility resume, and automatic GET SSE fallback.
- **Smart Stick-to-Bottom (`KotoChatTimeline` & `createStickToBottomController`)**: `pinNow()` prefers `scrollTo({ top, behavior: 'instant' })`, `ResizeObserver` follows streaming growth without fighting user scroll-up, plus `pause()` / `resume()` / `isPaused` and pure-TS `isScrolledToBottom`.
- **Avatar (`KotoChatAvatar`)**: `shape?: 'rounded' | 'circle'`, numeric `size`, and `#icon` fallback slot.
- **Agent Blocks (`KotoChatAgentBlocks`)**: forwards `KotoMarkdownView` props (`allowHtml`, `enableMermaid`, `enableLightbox`, `copyLabel`, `copiedLabel`, `@toc-change`) and exposes `#tool="{ block, expanded, toggle }"` for custom tool cards.
- **Ready Composables**: `useAgentStream` and `useFileDropUpload`.

> See the complete JSON frame contract and Go `net/http` + `go-redis` server reference in [Agent Stream Protocol](/AGENT_STREAM_PROTOCOL).
