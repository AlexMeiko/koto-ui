# AI 流式聊天套件

后端语言无关的实时 AI 对话引擎（`koto-ui/chat`），集成纯 TS 流式帧归约器、WS + SSE 自愈传输、思考过程折叠、工具进度卡片与智能跟底滚动。

## 实时演示

<ClientOnly>
  <ChatStreamDemo />
</ClientOnly>

## 核心模块

- **纯 TS 归约器（`reduceAgentStreamEvent`）**：将标准 `AgentStreamFrame` 归约为有序渲染块（`reasoning` / `tool` / `text`）并自动维护 `streaming` 状态。
- **WS + SSE 自愈传输（`createChatTransport`）**：内置心跳保活、指数退避重连、回页即时补拉，WS 不可用时自动降级 GET SSE。
- **智能跟底（`KotoChatTimeline` & `createStickToBottomController`）**：`pinNow()` 优先采用 `scrollTo({ top, behavior: 'instant' })`，`ResizeObserver` 跟随流式增长且用户上滑即放权，提供 `pause()` / `resume()` / `isPaused` 与纯 TS `isScrolledToBottom`。
- **头像组件（`KotoChatAvatar`）**：支持 `shape?: 'rounded' | 'circle'`、数值型 `size` 与 `#icon` 兜底插槽。
- **Agent 块渲染（`KotoChatAgentBlocks`）**：完整透传 `KotoMarkdownView` 配置并开放 `#tool="{ block, expanded, toggle }"` 自定义工具卡片插槽。
- **组合式封装**：`useAgentStream` 与 `useFileDropUpload`。

> 完整的流式帧 JSON 协议与 Go `net/http` + `go-redis` 服务端示例请查看 [Agent 流式协议规范](/zh/AGENT_STREAM_PROTOCOL)。
