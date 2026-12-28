<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Play, RotateCcw, Sparkles } from 'lucide-vue-next'
import {
  createEmptyStreamState,
  KotoChatAgentBlocks,
  KotoChatAvatar,
  KotoChatTimeline,
  messageToBlocks,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  type ChatMessageItem,
} from '../../../../src/chat'
import {
  KOTO_STREAM_REVEAL_PRESETS,
  type KotoStreamRevealStyle,
} from '../../../../src/markdown'
import { KotoButton } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()

const SAMPLE_REASONING_ZH = [
  '先检查当前项目架构并检索 Agent 流式帧协议规范…',
  '确认需覆盖段落、多列表格、块级/行内 KaTeX 公式与 Go SSE 代码块。',
  '准备按标准 AgentStreamFrame 顺序推送工具进度与正文增量。',
].join('\n')

const SAMPLE_REASONING_EN = [
  'Inspecting project architecture and loading the Agent streaming frame spec…',
  'Covering prose, multi-column tables, inline/block KaTeX math, and a Go SSE snippet.',
  'Ready to emit tool progress and cumulative text deltas via AgentStreamFrame.',
].join('\n')

const SAMPLE_MD_ZH = [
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

const SAMPLE_MD_EN = [
  '### Streaming Markdown Demo (Real Shiki + KaTeX + Tables)',
  '',
  'This paragraph mixes **bold text**, `koto-ui/markdown` inline code, inline math $O(n \\log n)$, digit-leading math $2\\pi r$, and currency $100 ~ $200 (never misparsed as math).',
  '',
  '| Block Type | Streaming Strategy | Full Re-Renders |',
  '| --- | --- | --- |',
  '| Prose | Frozen prefix + smooth linear reveal tail | 0 |',
  '| Markdown Table | Stable header on row 1 + cell-by-cell sync | 0 |',
  '| Display Math | Soft source preview → in-place optical dissolve | 0 |',
  '| Shiki Code | Locked frame + timestamp-preserved highlight | 0 |',
  '',
  'Multi-line display math cross-dissolves in place the moment `$$` closes:',
  '',
  '$$',
  '\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}}\\right) V',
  '$$',
  '',
  '```go',
  'func StreamAgent(w http.ResponseWriter, r *http.Request) {',
  '    // Disable proxy buffering and flush AgentStreamFrame chunks',
  '    w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")',
  '    for _, chunk := range chunks {',
  '        fmt.Fprintf(w, "data: %s\\n\\n", encodeDelta(chunk))',
  '        w.(http.Flusher).Flush()',
  '    }',
  '}',
  '```',
  '',
  'Completion settles cleanly in place without flicker or selection loss — even when toggling light and dark themes.',
].join('\n')

const speedPresets = computed(() => [
  { label: isZh.value ? '28 字/s' : '28 c/s', value: 28 },
  { label: isZh.value ? '65 字/s' : '65 c/s', value: 65 },
  { label: isZh.value ? '180 字/s' : '180 c/s', value: 180 },
])

const revealMs = ref<number>(KOTO_STREAM_REVEAL_PRESETS.elegant)
const blurPx = ref<number>(2)
const streamStyle = ref<KotoStreamRevealStyle>('silk')
const speedCps = ref<number>(65)
const showCursor = ref<boolean>(false)
const isFeeding = ref<boolean>(false)
const avatarShape = ref<'rounded' | 'circle'>('circle')
const customToolSlot = ref<boolean>(false)

watch(streamStyle, (style) => {
  showCursor.value = style === 'typewriter'
})

function buildInitialPrompt(): ChatMessageItem {
  return {
    id: 1,
    is_agent: false,
    sender_name: 'guwolf',
    content: isZh.value
      ? '演示一下 AI 思考折叠、工具进度回显，以及正文/表格/公式/代码块的流式渐显效果。'
      : 'Show me collapsible AI reasoning, live tool progress, and streaming prose, tables, math, and Shiki code.',
  }
}

const messages = ref<ChatMessageItem[]>([buildInitialPrompt()])
const stream = ref(createEmptyStreamState(1, false))
const liveBlocks = computed(() => streamBlocksToRenderBlocks(stream.value.blocks))

watch(isZh, () => {
  if (!stream.value.active && messages.value.length === 1) {
    messages.value = [buildInitialPrompt()]
  }
})

let runToken = 0
let rafId: number | null = null
let settleTimer: ReturnType<typeof setTimeout> | null = null

function stopDemo() {
  runToken += 1
  isFeeding.value = false
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  if (settleTimer !== null) {
    clearTimeout(settleTimer)
    settleTimer = null
  }
}

function applyFrame(frame: Record<string, unknown>) {
  stream.value = reduceAgentStreamEvent(stream.value, frame, {
    activeRoomId: () => 1,
    activeAgentName: () => 'Koto Agent',
    onDoneMessage: (msg) => messages.value.push(msg),
  })
}

function playDemo() {
  stopDemo()
  const myToken = ++runToken
  const zh = isZh.value
  const sampleReasoning = zh ? SAMPLE_REASONING_ZH : SAMPLE_REASONING_EN
  const sampleMd = zh ? SAMPLE_MD_ZH : SAMPLE_MD_EN

  messages.value = [buildInitialPrompt()]
  applyFrame({ phase: 'start', room_id: 1, turn_id: `docs-${myToken}` })

  type Stage = 'reasoning' | 'tools' | 'answer' | 'settling'
  let stage: Stage = 'reasoning'
  let reasoningPos = 0
  let reasoningCarry = 0
  let reasoningHoldMs = 0
  let toolElapsedMs = 0
  let toolStep = 0
  let answerPos = 0
  let answerCarry = 0
  let lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now()

  const tick = (now: number) => {
    rafId = null
    if (myToken !== runToken) return
    const dt = Math.min(100, Math.max(0, now - lastTime))
    lastTime = now

    if (stage === 'reasoning') {
      const rSpeed = Math.max(48, speedCps.value * 1.15)
      if (reasoningPos < sampleReasoning.length) {
        reasoningCarry += (rSpeed * dt) / 1000
        if (reasoningCarry >= 1) {
          const emit = Math.floor(reasoningCarry)
          reasoningCarry -= emit
          reasoningPos = Math.min(sampleReasoning.length, reasoningPos + emit)
          applyFrame({ phase: 'reasoning', round: 1, text: sampleReasoning.slice(0, reasoningPos) })
        }
      } else {
        reasoningHoldMs += dt
        const holdTarget = speedCps.value >= 150 ? 180 : 320
        if (reasoningHoldMs >= holdTarget) {
          stage = 'tools'
          toolElapsedMs = 0
        }
      }
      rafId = requestAnimationFrame(tick)
      return
    }

    if (stage === 'tools') {
      const speedMult = speedCps.value >= 150 ? 1.8 : speedCps.value <= 35 ? 0.85 : 1
      toolElapsedMs += dt * speedMult
      if (toolStep === 0) {
        toolStep = 1
        applyFrame({
          phase: 'tool',
          round: 1,
          step: 'start',
          call_id: 'c1',
          name: 'read_protocol',
          label: zh ? '读取流式协议规范' : 'Read streaming protocol spec',
          args: '{"file":"AGENT_STREAM_PROTOCOL.md"}',
        })
      } else if (toolStep === 1 && toolElapsedMs >= 340) {
        toolStep = 2
        applyFrame({
          phase: 'tool_progress',
          call_id: 'c1',
          name: 'read_protocol',
          progress: {
            summary: zh
              ? '已匹配 Go net/http + Redis Stream 参考实现…'
              : 'Matched Go net/http + Redis Stream reference…',
          },
        })
      } else if (toolStep === 2 && toolElapsedMs >= 720) {
        toolStep = 3
        applyFrame({
          phase: 'tool',
          round: 1,
          step: 'end',
          call_id: 'c1',
          name: 'read_protocol',
          ok: true,
          output: '{"status":"ok","frames":8}',
          duration_ms: 42,
        })
      } else if (toolStep === 3 && toolElapsedMs >= 920) {
        stage = 'answer'
        isFeeding.value = true
      }
      rafId = requestAnimationFrame(tick)
      return
    }

    if (stage === 'answer') {
      answerCarry += (speedCps.value * dt) / 1000
      if (answerCarry >= 1) {
        const emit = Math.floor(answerCarry)
        answerCarry -= emit
        answerPos = Math.min(sampleMd.length, answerPos + emit)
        applyFrame({ phase: 'delta', round: 2, text: sampleMd.slice(0, answerPos) })
      }
      if (answerPos < sampleMd.length) {
        rafId = requestAnimationFrame(tick)
        return
      }

      stage = 'settling'
      isFeeding.value = false
      for (const blk of stream.value.blocks) {
        if (blk.kind === 'reasoning' || blk.kind === 'text') {
          blk.streaming = false
        }
      }
      const settleWaitMs = streamStyle.value === 'none'
        ? 60
        : Math.max(revealMs.value, 340) + 200
      settleTimer = setTimeout(() => {
        settleTimer = null
        if (myToken !== runToken) return
        const committedBlocks = stream.value.blocks.map((blk) =>
          blk.kind === 'tool' ? { ...blk, running: false } : { ...blk, streaming: false },
        )
        applyFrame({
          phase: 'done',
          id: Date.now(),
          content: sampleMd,
          reasoning: sampleReasoning,
          blocks: committedBlocks,
        })
      }, settleWaitMs)
    }
  }

  rafId = requestAnimationFrame(tick)
}

function resetDemo() {
  stopDemo()
  stream.value = createEmptyStreamState(1, false)
  messages.value = [buildInitialPrompt()]
}

onBeforeUnmount(() => stopDemo())
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>
        {{
          isZh
            ? '点击播放体验真实 Shiki + KaTeX + 表格流式渲染（右上角切浅/深色零闪烁）'
            : 'Press Play for real Shiki + KaTeX + table streaming (zero flicker on theme switch)'
        }}
      </span>
      <div class="koto-demo-row">
        <KotoButton size="xs" @click="resetDemo">
          <RotateCcw class="koto-icon-xs" /> {{ isZh ? '重置' : 'Reset' }}
        </KotoButton>
        <KotoButton size="sm" variant="primary" :loading="stream.active" @click="playDemo">
          <Play class="koto-icon-xs" /> {{ isZh ? '播放 AI 流式回复' : 'Play AI Stream' }}
        </KotoButton>
      </div>
    </div>

    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem 1rem; padding: 0.6rem 0.75rem; border-radius: 8px; border: 1px solid var(--koto-border-soft); background: var(--koto-soft); font-size: 12px;">
      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">{{ isZh ? '效果：' : 'Effect:' }}</span>
        <KotoButton size="xs" :variant="streamStyle === 'silk' ? 'primary' : 'secondary'" @click="streamStyle = 'silk'">{{ isZh ? '线性模糊+透明' : 'Silk' }}</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'wash' ? 'primary' : 'secondary'" @click="streamStyle = 'wash'">{{ isZh ? '线性扫光' : 'Wash' }}</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'typewriter' ? 'primary' : 'secondary'" @click="streamStyle = 'typewriter'">{{ isZh ? '打字机' : 'Typewriter' }}</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'none' ? 'primary' : 'secondary'" @click="streamStyle = 'none'">{{ isZh ? '无效果' : 'None' }}</KotoButton>
      </div>

      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">{{ isZh ? '流速：' : 'Speed:' }}</span>
        <KotoButton
          v-for="preset in speedPresets"
          :key="preset.value"
          size="xs"
          :variant="speedCps === preset.value ? 'primary' : 'secondary'"
          @click="speedCps = preset.value"
        >
          {{ preset.label }}
        </KotoButton>
      </div>

      <div v-if="streamStyle === 'silk' || streamStyle === 'wash'" class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">{{ isZh ? '渐显档位：' : 'Reveal:' }}</span>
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
          :aria-label="isZh ? '自定义渐显时长（毫秒）' : 'Custom reveal duration (ms)'"
        />
        <span style="color: var(--koto-muted);">ms</span>
      </div>

      <div v-if="streamStyle === 'silk'" class="koto-demo-row" style="gap: 0.35rem;">
        <span style="color: var(--koto-muted);">{{ isZh ? '模糊' : 'Blur' }} {{ blurPx.toFixed(1) }}px</span>
        <input v-model.number="blurPx" type="range" min="0" max="4" step="0.2" style="width: 72px;" />
      </div>

      <label class="koto-check-item" style="font-size: 12px; color: var(--koto-muted);">
        <input v-model="showCursor" type="checkbox" />
        <span>{{ isZh ? '尾部光标' : 'Caret' }}</span>
      </label>

      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">{{ isZh ? '头像：' : 'Avatar:' }}</span>
        <KotoButton size="xs" :variant="avatarShape === 'circle' ? 'primary' : 'secondary'" @click="avatarShape = 'circle'">{{ isZh ? '圆形' : 'Circle' }}</KotoButton>
        <KotoButton size="xs" :variant="avatarShape === 'rounded' ? 'primary' : 'secondary'" @click="avatarShape = 'rounded'">{{ isZh ? '圆角' : 'Rounded' }}</KotoButton>
      </div>

      <label class="koto-check-item" style="font-size: 12px; color: var(--koto-muted);">
        <input v-model="customToolSlot" type="checkbox" />
        <span>{{ isZh ? '自定义 #tool 卡片' : 'Custom #tool slot' }}</span>
      </label>
    </div>

    <div style="height: 440px; border: 1px solid var(--koto-border); border-radius: 10px; display: flex; flex-direction: column; overflow: hidden;">
      <KotoChatTimeline
        :items="messages"
        :streaming="stream.active"
        :scroll-to-bottom-label="isZh ? '回到底部' : 'Scroll to bottom'"
      >
        <template #message="{ item }">
          <div style="display: flex; gap: 0.65rem; align-items: flex-start;">
            <KotoChatAvatar :name="item.sender_name" :is-agent="item.is_agent" :shape="avatarShape" :size="32">
              <template v-if="item.is_agent" #icon><Sparkles class="koto-icon-sm" /></template>
            </KotoChatAvatar>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--koto-ink);">{{ item.sender_name }}</div>
              <KotoChatAgentBlocks
                v-if="item.is_agent"
                :blocks="messageToBlocks(item)"
                :live="false"
                :thinking-label="isZh ? '正在思考…' : 'Thinking…'"
                :thought-label="isZh ? '思考过程' : 'Reasoning'"
                :copy-label="isZh ? '复制' : 'Copy'"
                :copied-label="isZh ? '已复制' : 'Copied'"
              >
                <template v-if="customToolSlot" #tool="{ block, expanded, toggle }">
                  <div style="padding: 0.45rem 0.7rem; border-radius: 8px; border: 1px dashed var(--koto-accent-border); background: var(--koto-accent-bg); font-size: 12px;">
                    <button type="button" style="border: 0; background: transparent; cursor: pointer; color: var(--koto-accent-text); font-weight: 600;" @click="toggle">
                      [{{ isZh ? '自定义 #tool' : 'Custom #tool' }}] {{ block.name }} · {{ expanded ? (isZh ? '收起' : 'Hide') : (isZh ? '展开详情' : 'Details') }}
                    </button>
                    <pre v-if="expanded" style="margin: 6px 0 0; font-size: 11px;">{{ block.output || block.args }}</pre>
                  </div>
                </template>
              </KotoChatAgentBlocks>
              <div v-else style="font-size: 13.5px;">{{ item.content }}</div>
            </div>
          </div>
        </template>
        <template #stream>
          <div v-if="stream.active" style="display: flex; gap: 0.65rem; align-items: flex-start;">
            <KotoChatAvatar name="Koto Agent" :is-agent="true" :shape="avatarShape" :size="32">
              <template #icon><Sparkles class="koto-icon-sm" /></template>
            </KotoChatAvatar>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--koto-ink);">Koto Agent</div>
              <KotoChatAgentBlocks
                :blocks="liveBlocks"
                :live="true"
                :stream-reveal-ms="revealMs"
                :stream-blur-px="blurPx"
                :stream-style="streamStyle"
                :stream-cursor="showCursor && isFeeding"
                :thinking-label="isZh ? '正在思考…' : 'Thinking…'"
                :thought-label="isZh ? '思考过程' : 'Reasoning'"
                :copy-label="isZh ? '复制' : 'Copy'"
                :copied-label="isZh ? '已复制' : 'Copied'"
              >
                <template v-if="customToolSlot" #tool="{ block, expanded, toggle }">
                  <div style="padding: 0.45rem 0.7rem; border-radius: 8px; border: 1px dashed var(--koto-accent-border); background: var(--koto-accent-bg); font-size: 12px;">
                    <button type="button" style="border: 0; background: transparent; cursor: pointer; color: var(--koto-accent-text); font-weight: 600;" @click="toggle">
                      [{{ isZh ? '自定义 #tool' : 'Custom #tool' }}] {{ block.name }} · {{ expanded ? (isZh ? '收起' : 'Hide') : (isZh ? '展开详情' : 'Details') }}
                    </button>
                    <pre v-if="expanded" style="margin: 6px 0 0; font-size: 11px;">{{ block.output || block.args }}</pre>
                  </div>
                </template>
              </KotoChatAgentBlocks>
            </div>
          </div>
        </template>
      </KotoChatTimeline>
    </div>
  </div>
</template>
