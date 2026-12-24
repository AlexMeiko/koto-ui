# AI 流式聊天与 Markdown 渲染

`koto-ui/chat` 与 `koto-ui/markdown` 将企业级 AI 助手的实时流式体验抽离为**后端语言无关**的标准前端引擎，内置非阻塞增量流式渲染（支持 `silk` 线性长拖尾、`wash` 线性扫光、`typewriter` 打字机、`none` 无效果以及自定义 CSS 扩展效果）。

## 实时流式演示（思考 + 工具进度 + 表格 + KaTeX + Shiki）

<ClientOnly>
  <ChatStreamDemo />
</ClientOnly>

---

## 核心模块说明

### `koto-ui/markdown`（非阻塞增量流式渲染）
- **4 种内置流式呈现 + 自定义扩展**：
  - `streamStyle?: 'silk' | 'wash' | 'typewriter' | 'none' | (string & {})`（默认 `'silk'`）：
    - `silk`：模糊与透明度同步纯 `linear` 线性渐显（默认 `2px` 模糊），平滑长拖尾、无断层；
    - `wash`：非阻塞线性扫光；
    - `typewriter`：平滑 rAF 逐字打字机（默认自动开启柔和光标，可传 `:stream-cursor="false"` 关闭）；
    - `none`：无渐显动效、零延迟直出，同时保留前缀冻结与表格/公式/代码零闪烁增量同步；
    - **自定义扩展**：传入任意自定义名称（如 `stream-style="glow"`），在宿主 CSS 中编写 `[data-koto-stream-style="glow"] .koto-reveal-span { animation: ... }` 即可零侵入扩展新效果。
  - **三档预设 + 自定义时长**：`streamRevealPreset?: 'fast' | 'elegant' | 'soft'` 对应 **`300ms` / `480ms`（默认）/ `660ms`**，也可通过 `streamRevealMs` 传入任意毫秒数或通过 CSS 变量 `--koto-stream-reveal-ms` / `--koto-stream-blur` 覆盖。
- **专项结构稳定策略**：
  - **增量前缀冻结**：纯 TS `scanStableSplitOffset` 对已完成行与已确定类型的长行增量扫描，引用文档仅在有效引用变化且影响前文时校正已冻结前缀，`prepareStreamingTail` 稳定化活动尾部；
  - **表格**：首行建表不坍缩、逐行逐格同步；
  - **数学公式**：本地 KaTeX + 真 LRU 缓存 + 货币金额保护（`$100` 不误判，支持 `$2\pi r$`），块级 `$$...$$` 采用同容器光学交叉溶解，行内 `$...$` 按出生时间与正文同波渐显并原子冻结；
  - **Shiki 39 语双主题代码块**：外框与语言头锁定 + 字符时间戳保活高亮，严格保留行间 `\n` 确保复制代码换行无损。
- **可插拔 Mermaid & 大图灯箱**：通过 `configureMermaid({ loader })` 或 `{ scriptUrl }` 注入离线脚本或 npm `mermaid` 包，正文图片点击直开 `KotoImageLightbox`。

### `koto-ui/chat`
- **纯 TS 归约器 `reduceAgentStreamEvent`**：将标准 `AgentStreamFrame` 归约为有序渲染块（自动维护 `reasoning` 与 `text` 块的 `streaming` 状态）；
- **WS + SSE 自愈传输 `createChatTransport`**：内置心跳保活、指数退避重连、回页即时补拉，WS 不可用时自动降级 GET SSE；
- **智能跟底 `KotoChatTimeline` & `scrollStick`**：`pinNow()` 优先采用 `scrollTo({ top, behavior: 'instant' })`（兼容 CSS `scroll-behavior: smooth` 并对旧环境自动降级），内置 `ResizeObserver` 监听流式长高瞬时贴底，用户主动上滑立刻放权不抢滚动条；新增 `pause()` / `resume()` 及 `isPaused?: () => boolean` 选项（恢复时自动同步 `lastScrollTop` 防止锚点还原后误判上滑），`KotoChatTimeline` 同步暴露 `pauseStick()` / `resumeStick()`，同时提供纯 TS `isScrolledToBottom` 工具函数；
- **头像组件 `KotoChatAvatar`**：支持外框形状 `shape?: 'rounded' | 'circle'`（与 `avatar.shape` 语义形态 `'agent' | 'group'` 职责分离）、`size?: 'xs' | 'sm' | 'md' | 'lg' | number` 以及 `#icon` 兜底插槽；
- **Agent 块渲染 `KotoChatAgentBlocks`**：完整透传 `KotoMarkdownView` 的 `allowHtml`、`enableMermaid`、`enableLightbox`、`copyLabel`、`copiedLabel` 及 `@toc-change` 事件，并开放 `#tool="{ block, expanded, toggle }"` 自定义工具卡片插槽；
- **组合式封装 `useAgentStream` & `useFileDropUpload`**：一键驱动单房间流式会话与全页拖拽上传（含重名覆盖确认）。

> 完整的流式帧 JSON 协议规范与 Go `net/http` + `go-redis` 服务端示例请查看 [Agent 流式协议规范](/AGENT_STREAM_PROTOCOL)。
