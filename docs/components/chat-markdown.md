# AI 流式聊天与 Markdown 渲染

`koto-ui/chat` 与 `koto-ui/markdown` 将企业级 AI 助手的实时流式体验抽离为**后端语言无关**的标准前端引擎。

## 实时流式演示（思考 + 工具进度 + Shiki + KaTeX）

<ClientOnly>
  <ChatStreamDemo />
</ClientOnly>

---

## 核心模块说明

### `koto-ui/chat`
- **纯 TS 归约器 `reduceAgentStreamEvent`**：将标准 `AgentStreamFrame`（`start` / `reasoning` / `tool` / `tool_progress` / `delta` / `done` / `error`）归约为有序渲染块，可直接用于 Vue 组件或单元测试；
- **WS + SSE 自愈传输 `createChatTransport`**：内置心跳保活、指数退避重连、浏览器切回前台即时补拉，WS 不可用时自动降级 GET SSE；
- **组合式封装 `useAgentStream` & `useFileDropUpload`**：一键驱动单房间流式会话与全页拖拽文件上传（含重名覆盖确认弹窗钩子）；
- **UI 组件**：`KotoChatTimeline`（滚底吸底与「回到底部」提示）、`KotoChatAgentBlocks`（思考折叠 + 工具调用参数/耗时/状态卡片 + Markdown 正文）、`KotoChatAvatar`。

### `koto-ui/markdown`
- **Shiki 纯 JS 双主题引擎**：支持 39 种常用编程语言按需懒加载为小 chunk，零 WASM / 零外网 CDN，明暗切换零重算；
- **本地安全 KaTeX 插件**：支持 `$$...$$`、`\[...\]`、`\(...\)` 与 `$...$`，带货币保护（`$100 到 $200` 不会被误判为公式），在 DOMPurify 净化后以 `trust: false` 受控水合；
- **可插拔 Mermaid**：通过 `configureMermaid({ loader })` 或 `{ scriptUrl }` 注入离线脚本或 npm `mermaid` 包，语法出错时优雅回退展示源码块；
- **内置大图预览灯箱 & 自定义链接拦截**：正文图片点击即开 `KotoImageLightbox`，支持 `fileRefs` 正文文件名高亮点击与 `linkInterceptor` 接管 SPA 路由跳转。

> 完整的流式帧 JSON 协议规范与 Go `net/http` + `go-redis` 服务端示例请查看 [Agent 流式协议规范](/AGENT_STREAM_PROTOCOL)。
