<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Play, RotateCcw } from 'lucide-vue-next'
import {
  createEmptyStreamState,
  KotoChatAgentBlocks,
  KotoChatAvatar,
  KotoChatTimeline,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  type ChatMessageItem,
} from '../../../../src/chat'
import {
  KOTO_STREAM_REVEAL_PRESETS,
  KotoMarkdownView,
  type KotoStreamRevealStyle,
} from '../../../../src/markdown'
import { KotoButton } from '../../../../src/ui'

const SAMPLE_MD = [
  '### 流式渲染综合演示（真实 Shiki + KaTeX + 表格）',
  '',
  '这段正文混合了 **行内加粗**、`koto-ui/markdown` 代码、行内公式 $O(n \\log n)$、数字开头公式 $2\\pi r$ 与价格 $100 ~ $200（不会被误判为公式）。',
  '',
  '| 块类型 | 流式策略 | 重刷次数 |',
  '| --- | --- | --- |',
  '| 普通段落 | 稳定前缀冻结 + 长拖尾线性渐显 | 0 次 |',
  '| Markdown 表格 | 首行建表不坍缩 + 逐格增量同步 | 0 次 |',
  '| 块级数学公式 | 同容器柔和预览 → 闭合光学溶解 | 0 次 |',
  '| Shiki 代码块 | 外框锁定 + 字符时间戳保活高亮 | 0 次 |',
  '',
  '多行块级公式在 `$$` 闭合瞬间原地光学溶解：',
  '',
  '$$',
  '\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}}\\right) V',
  '$$',
  '',
  '```go',
  'func StreamAgent(w http.ResponseWriter, r *http.Request) {',
  '    // 禁用代理缓冲，逐帧推送标准 AgentStreamFrame',
  '    w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")',
  '    for _, chunk := range chunks {',
  '        fmt.Fprintf(w, "data: %s\\n\\n", encodeDelta(chunk))',
  '        w.(http.Flusher).Flush()',
  '    }',
  '}',
  '```',
  '',
  '整轮输出完成后原地收尾，不闪屏、不丢选区，右侧明暗主题切换时 Shiki 代码块同样零闪烁。',
].join('\n')

const revealMs = ref<number>(KOTO_STREAM_REVEAL_PRESETS.elegant)
const blurPx = ref<number>(2)
const streamStyle = ref<KotoStreamRevealStyle>('silk')
const speedCps = ref<number>(65)
const showCursor = ref<boolean>(false)

// 切换到打字机默认勾选光标，但允许用户在任何模式下手动取消或打开
watch(streamStyle, (style) => {
  showCursor.value = style === 'typewriter'
})

const messages = ref<ChatMessageItem[]>([
  { id: 1, is_agent: false, sender_name: 'guwolf', content: '演示一下 AI 思考折叠、工具进度回显，以及正文/表格/公式/代码块的流式渐显效果。' },
])
const stream = ref(createEmptyStreamState(1, false))
const liveBlocks = computed(() => streamBlocksToRenderBlocks(stream.value.blocks))

let runToken = 0
let timer: ReturnType<typeof setTimeout> | null = null

function stopDemo() {
  runToken += 1
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    timer = setTimeout(() => {
      timer = null
      resolve()
    }, ms)
  })
}

async function playDemo() {
  stopDemo()
  const myToken = ++runToken
  messages.value = messages.value.slice(0, 1)

  const preFrames: Array<Record<string, unknown>> = [
    { phase: 'start', room_id: 1, turn_id: `docs-${myToken}` },
    { phase: 'reasoning', round: 1, text: '先检查当前项目架构并检索 Agent 流式帧协议规范…' },
    { phase: 'reasoning', round: 1, text: '先检查当前项目架构并检索 Agent 流式帧协议规范…\n准备输出带表格、KaTeX 公式与 Go SSE 代码块的综合回复。' },
    { phase: 'tool', round: 1, step: 'start', call_id: 'c1', name: 'read_protocol', label: '读取流式协议规范', args: '{"file":"AGENT_STREAM_PROTOCOL.md"}' },
    { phase: 'tool_progress', call_id: 'c1', name: 'read_protocol', progress: { summary: '已匹配 Go net/http + Redis Stream 参考实现…' } },
    { phase: 'tool', round: 1, step: 'end', call_id: 'c1', name: 'read_protocol', ok: true, output: '{"status":"ok","frames":8}', duration_ms: 42 },
  ]

  for (const frame of preFrames) {
    if (myToken !== runToken) return
    stream.value = reduceAgentStreamEvent(stream.value, frame, {
      activeRoomId: () => 1,
      activeAgentName: () => 'Koto Agent',
      onDoneMessage: (msg) => messages.value.push(msg),
    })
    await wait(320)
  }

  // Fine-grained token streaming matching real LLM SSE pace
  const stepMs = 45
  const charsPerTick = Math.max(1, Math.round((speedCps.value * stepMs) / 1000))
  let pos = 0
  while (pos < SAMPLE_MD.length) {
    if (myToken !== runToken) return
    pos = Math.min(SAMPLE_MD.length, pos + charsPerTick)
    stream.value = reduceAgentStreamEvent(
      stream.value,
      { phase: 'delta', round: 2, text: SAMPLE_MD.slice(0, pos) },
      { activeRoomId: () => 1, activeAgentName: () => 'Koto Agent' },
    )
    await wait(stepMs)
  }

  // Let trailing reveal tail settle smoothly before committing done message
  await wait(Math.min(700, revealMs.value + 120))
  if (myToken !== runToken) return
  stream.value = reduceAgentStreamEvent(
    stream.value,
    { phase: 'done', id: Date.now(), content: SAMPLE_MD },
    {
      activeRoomId: () => 1,
      activeAgentName: () => 'Koto Agent',
      onDoneMessage: (msg) => messages.value.push(msg),
    },
  )
}

function resetDemo() {
  stopDemo()
  stream.value = createEmptyStreamState(1, false)
  messages.value = messages.value.slice(0, 1)
}

onBeforeUnmount(() => stopDemo())
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>点击播放体验真实 Shiki + KaTeX + 表格流式渲染（右上角切浅/深色零闪烁）</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" @click="resetDemo">
          <RotateCcw class="koto-icon-xs" /> 重置
        </KotoButton>
        <KotoButton size="sm" variant="primary" :loading="stream.active" @click="playDemo">
          <Play class="koto-icon-xs" /> 播放 AI 流式回复
        </KotoButton>
      </div>
    </div>

    <!-- Interactive Effect & Preset Bar -->
    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem 1rem; padding: 0.6rem 0.75rem; border-radius: 8px; border: 1px solid var(--koto-border-soft); background: var(--koto-soft); font-size: 12px;">
      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">效果：</span>
        <KotoButton size="xs" :variant="streamStyle === 'silk' ? 'primary' : 'secondary'" @click="streamStyle = 'silk'">线性模糊+透明</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'wash' ? 'primary' : 'secondary'" @click="streamStyle = 'wash'">线性扫光</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'typewriter' ? 'primary' : 'secondary'" @click="streamStyle = 'typewriter'">打字机</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'none' ? 'primary' : 'secondary'" @click="streamStyle = 'none'">无效果</KotoButton>
      </div>

      <div v-if="streamStyle === 'silk' || streamStyle === 'wash'" class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">渐显档位：</span>
        <KotoButton size="xs" :variant="revealMs === 300 ? 'primary' : 'secondary'" @click="revealMs = 300">300ms</KotoButton>
        <KotoButton size="xs" :variant="revealMs === 480 ? 'primary' : 'secondary'" @click="revealMs = 480">480ms</KotoButton>
        <KotoButton size="xs" :variant="revealMs === 660 ? 'primary' : 'secondary'" @click="revealMs = 660">660ms</KotoButton>
        <input
          v-model.number="revealMs"
          type="number"
          min="0"
          max="2000"
          step="20"
          class="koto-input koto-input--sm"
          style="width: 72px; padding-left: 8px; height: 24px;"
          aria-label="自定义渐显时长（毫秒）"
        />
        <span style="color: var(--koto-muted);">ms</span>
      </div>

      <div v-if="streamStyle === 'silk'" class="koto-demo-row" style="gap: 0.35rem;">
        <span style="color: var(--koto-muted);">模糊 {{ blurPx.toFixed(1) }}px</span>
        <input v-model.number="blurPx" type="range" min="0" max="4" step="0.2" style="width: 72px;" />
      </div>

      <label class="koto-demo-row" style="gap: 0.3rem; cursor: pointer; color: var(--koto-muted);">
        <input v-model="showCursor" type="checkbox" />
        <span>尾部光标</span>
      </label>
    </div>

    <div style="height: 440px; border: 1px solid var(--koto-border); border-radius: 10px; display: flex; flex-direction: column; overflow: hidden;">
      <KotoChatTimeline :items="messages" :streaming="stream.active">
        <template #message="{ item }">
          <div style="display: flex; gap: 0.65rem; align-items: flex-start;">
            <KotoChatAvatar :name="item.sender_name" :is-agent="item.is_agent" size="sm" />
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--koto-ink);">{{ item.sender_name }}</div>
              <KotoMarkdownView v-if="item.is_agent" :content="item.content" :enable-mermaid="false" />
              <div v-else style="font-size: 13.5px;">{{ item.content }}</div>
            </div>
          </div>
        </template>
        <template #stream>
          <div v-if="stream.active" style="display: flex; gap: 0.65rem; align-items: flex-start;">
            <KotoChatAvatar name="Koto Agent" :is-agent="true" size="sm" />
            <div style="flex: 1; min-width: 0;">
              <KotoChatAgentBlocks
                :blocks="liveBlocks"
                :live="true"
                :stream-reveal-ms="revealMs"
                :stream-blur-px="blurPx"
                :stream-style="streamStyle"
                :stream-cursor="showCursor"
              />
            </div>
          </div>
        </template>
      </KotoChatTimeline>
    </div>
  </div>
</template>
