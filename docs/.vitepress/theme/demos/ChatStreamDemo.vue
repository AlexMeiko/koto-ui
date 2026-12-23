<script setup lang="ts">
import { computed, ref } from 'vue'
import { Play } from 'lucide-vue-next'
import {
  createEmptyStreamState,
  KotoChatAgentBlocks,
  KotoChatAvatar,
  KotoChatTimeline,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  type ChatMessageItem,
} from '../../../../src/chat'
import { KotoMarkdownView } from '../../../../src/markdown'
import { KotoButton } from '../../../../src/ui'

const sampleMd = [
  '已为您生成 **Go SSE 流式接口** 与复杂度分析 $O(n \\log n)$（价格 $100 到 $200 不会被误判成公式）：',
  '',
  '```go',
  'func StreamAgent(w http.ResponseWriter, r *http.Request) {',
  '    w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")',
  '    fmt.Fprintf(w, "data: %s\\n\\n", `{"phase":"delta","round":1,"text":"Hello koto-ui!"}`)',
  '}',
  '```',
  '',
  '$$',
  '\\text{Throughput} = \\frac{N_{\\text{tokens}}}{\\Delta t}',
  '$$',
].join('\n')

const messages = ref<ChatMessageItem[]>([
  { id: 1, is_agent: false, sender_name: 'guwolf', content: '演示一下 AI 思考折叠、工具进度回显、Shiki 双主题代码高亮和 KaTeX 数学公式。' },
])
const stream = ref(createEmptyStreamState(1, false))
const liveBlocks = computed(() => streamBlocksToRenderBlocks(stream.value.blocks))

async function playDemo() {
  if (stream.value.active) return
  const frames: Array<Record<string, unknown>> = [
    { phase: 'start', room_id: 1, turn_id: 'docs-turn' },
    { phase: 'reasoning', round: 1, text: '先检查当前项目架构并检索 Agent 流式帧协议规范…' },
    { phase: 'tool', round: 1, step: 'start', call_id: 'c1', name: 'read_protocol', label: '读取流式协议规范', args: '{"file":"AGENT_STREAM_PROTOCOL.md"}' },
    { phase: 'tool_progress', call_id: 'c1', name: 'read_protocol', progress: { summary: '已匹配 Go net/http + Redis Stream 参考实现…' } },
    { phase: 'tool', round: 1, step: 'end', call_id: 'c1', name: 'read_protocol', ok: true, output: '{"status":"ok","frames":8}', duration_ms: 42 },
    { phase: 'delta', round: 2, text: '已为您生成 **Go SSE 流式接口**…' },
    { phase: 'delta', round: 2, text: sampleMd },
    { phase: 'done', id: Date.now(), content: sampleMd },
  ]
  for (const frame of frames) {
    stream.value = reduceAgentStreamEvent(stream.value, frame, {
      activeRoomId: () => 1,
      activeAgentName: () => 'Koto Agent',
      onDoneMessage: (msg) => messages.value.push(msg),
    })
    await new Promise((resolve) => setTimeout(resolve, 360))
  }
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>点击下方按钮实时体验一轮多阶段 Agent 流式回复（右上角切浅/深色可验证 Shiki 零闪烁）</span>
      <KotoButton size="sm" variant="primary" :loading="stream.active" @click="playDemo">
        <Play class="koto-icon-xs" /> 播放 AI 流式回复
      </KotoButton>
    </div>

    <div style="height: 360px; border: 1px solid var(--koto-border); border-radius: 10px; display: flex; flex-direction: column; overflow: hidden;">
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
              <KotoChatAgentBlocks :blocks="liveBlocks" :live="true" />
            </div>
          </div>
        </template>
      </KotoChatTimeline>
    </div>
  </div>
</template>
