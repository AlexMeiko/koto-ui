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

const SAMPLE_REASONING = [
  '先检查当前项目架构并检索 Agent 流式帧协议规范…',
  '确认需覆盖段落、多列表格、块级/行内 KaTeX 公式与 Go SSE 代码块。',
  '准备按标准 AgentStreamFrame 顺序推送工具进度与正文增量。',
].join('\n')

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

const SPEED_PRESETS = [
  { label: '28 字/s', value: 28 },
  { label: '65 字/s', value: 65 },
  { label: '180 字/s', value: 180 },
] as const

const revealMs = ref<number>(KOTO_STREAM_REVEAL_PRESETS.elegant)
const blurPx = ref<number>(2)
const streamStyle = ref<KotoStreamRevealStyle>('silk')
const speedCps = ref<number>(65)
const showCursor = ref<boolean>(false)
const isFeeding = ref<boolean>(false)
const avatarShape = ref<'rounded' | 'circle'>('circle')
const customToolSlot = ref<boolean>(false)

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
  messages.value = messages.value.slice(0, 1)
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
      if (reasoningPos < SAMPLE_REASONING.length) {
        reasoningCarry += (rSpeed * dt) / 1000
        if (reasoningCarry >= 1) {
          const emit = Math.floor(reasoningCarry)
          reasoningCarry -= emit
          reasoningPos = Math.min(SAMPLE_REASONING.length, reasoningPos + emit)
          applyFrame({ phase: 'reasoning', round: 1, text: SAMPLE_REASONING.slice(0, reasoningPos) })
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
          label: '读取流式协议规范',
          args: '{"file":"AGENT_STREAM_PROTOCOL.md"}',
        })
      } else if (toolStep === 1 && toolElapsedMs >= 340) {
        toolStep = 2
        applyFrame({
          phase: 'tool_progress',
          call_id: 'c1',
          name: 'read_protocol',
          progress: { summary: '已匹配 Go net/http + Redis Stream 参考实现…' },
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
        answerPos = Math.min(SAMPLE_MD.length, answerPos + emit)
        applyFrame({ phase: 'delta', round: 2, text: SAMPLE_MD.slice(0, answerPos) })
      }
      if (answerPos < SAMPLE_MD.length) {
        rafId = requestAnimationFrame(tick)
        return
      }

      // 文本推送完毕：立即停止尾部光标闪烁，通知正文块自然收尾并等待完整拖尾渐显完成（无 700ms 截断）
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
          content: SAMPLE_MD,
          reasoning: SAMPLE_REASONING,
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

    <!-- Interactive Effect, Speed & Preset Bar -->
    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem 1rem; padding: 0.6rem 0.75rem; border-radius: 8px; border: 1px solid var(--koto-border-soft); background: var(--koto-soft); font-size: 12px;">
      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">效果：</span>
        <KotoButton size="xs" :variant="streamStyle === 'silk' ? 'primary' : 'secondary'" @click="streamStyle = 'silk'">线性模糊+透明</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'wash' ? 'primary' : 'secondary'" @click="streamStyle = 'wash'">线性扫光</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'typewriter' ? 'primary' : 'secondary'" @click="streamStyle = 'typewriter'">打字机</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'none' ? 'primary' : 'secondary'" @click="streamStyle = 'none'">无效果</KotoButton>
      </div>

      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">流速：</span>
        <KotoButton
          v-for="preset in SPEED_PRESETS"
          :key="preset.value"
          size="xs"
          :variant="speedCps === preset.value ? 'primary' : 'secondary'"
          @click="speedCps = preset.value"
        >
          {{ preset.label }}
        </KotoButton>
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

      <label class="koto-check-item" style="font-size: 12px; color: var(--koto-muted);">
        <input v-model="showCursor" type="checkbox" />
        <span>尾部光标</span>
      </label>

      <div class="koto-demo-row" style="gap: 0.3rem;">
        <span style="color: var(--koto-muted);">头像：</span>
        <KotoButton size="xs" :variant="avatarShape === 'circle' ? 'primary' : 'secondary'" @click="avatarShape = 'circle'">圆形</KotoButton>
        <KotoButton size="xs" :variant="avatarShape === 'rounded' ? 'primary' : 'secondary'" @click="avatarShape = 'rounded'">圆角</KotoButton>
      </div>

      <label class="koto-check-item" style="font-size: 12px; color: var(--koto-muted);">
        <input v-model="customToolSlot" type="checkbox" />
        <span>自定义 #tool 卡片</span>
      </label>
    </div>

    <div style="height: 440px; border: 1px solid var(--koto-border); border-radius: 10px; display: flex; flex-direction: column; overflow: hidden;">
      <KotoChatTimeline :items="messages" :streaming="stream.active">
        <template #message="{ item }">
          <div style="display: flex; gap: 0.65rem; align-items: flex-start;">
            <KotoChatAvatar :name="item.sender_name" :is-agent="item.is_agent" :shape="avatarShape" :size="32">
              <template v-if="item.is_agent" #icon><Sparkles class="koto-icon-sm" /></template>
            </KotoChatAvatar>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--koto-ink);">{{ item.sender_name }}</div>
              <KotoChatAgentBlocks v-if="item.is_agent" :blocks="messageToBlocks(item)" :live="false">
                <template v-if="customToolSlot" #tool="{ block, expanded, toggle }">
                  <div style="padding: 0.45rem 0.7rem; border-radius: 8px; border: 1px dashed var(--koto-accent-border); background: var(--koto-accent-bg); font-size: 12px;">
                    <button type="button" style="border: 0; background: transparent; cursor: pointer; color: var(--koto-accent-text); font-weight: 600;" @click="toggle">
                      [自定义 #tool] {{ block.name }} · {{ expanded ? '收起' : '展开详情' }}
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
              >
                <template v-if="customToolSlot" #tool="{ block, expanded, toggle }">
                  <div style="padding: 0.45rem 0.7rem; border-radius: 8px; border: 1px dashed var(--koto-accent-border); background: var(--koto-accent-bg); font-size: 12px;">
                    <button type="button" style="border: 0; background: transparent; cursor: pointer; color: var(--koto-accent-text); font-weight: 600;" @click="toggle">
                      [自定义 #tool] {{ block.name }} · {{ expanded ? '收起' : '展开详情' }}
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
