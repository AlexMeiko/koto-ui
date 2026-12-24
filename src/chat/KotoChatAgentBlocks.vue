<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AlertTriangle, Check, ChevronRight, Loader2, Plug, Wrench } from 'lucide-vue-next'
import { formatDuration, formatPrettyJson } from '../core/format'
import KotoMarkdownView, { type MarkdownFileRef, type MarkdownTocHeading } from '../markdown/KotoMarkdownView.vue'
import type { MermaidConfig } from '../markdown/mermaid'
import {
  resolveStreamRevealMs,
  type KotoStreamRevealPreset,
  type KotoStreamRevealStyle,
} from '../markdown/streamEngine'
import { ReasoningRevealController } from './reasoningReveal'
import { createStickToBottomController, type StickToBottomController } from './scrollStick'
import type { RenderBlock } from './types'

const props = withDefaults(
  defineProps<{
    blocks: RenderBlock[]
    live?: boolean
    fileRefs?: MarkdownFileRef[]
    mermaidConfig?: MermaidConfig
    linkInterceptor?: (href: string, anchor: HTMLAnchorElement, ev: MouseEvent) => boolean | void
    allowHtml?: boolean
    enableMermaid?: boolean
    enableLightbox?: boolean
    copyLabel?: string
    copiedLabel?: string
    thinkingLabel?: string
    thoughtLabel?: string
    /** 透传给流式正文 KotoMarkdownView 的呈现配置 */
    streamRevealPreset?: KotoStreamRevealPreset
    streamRevealMs?: number
    streamBlurPx?: number
    streamStyle?: KotoStreamRevealStyle
    streamCursor?: boolean
  }>(),
  {
    live: false,
    fileRefs: () => [],
    mermaidConfig: undefined,
    linkInterceptor: undefined,
    allowHtml: true,
    enableMermaid: true,
    enableLightbox: true,
    copyLabel: '复制',
    copiedLabel: '已复制',
    thinkingLabel: '正在思考…',
    thoughtLabel: '思考过程',
    streamRevealPreset: 'elegant',
    streamRevealMs: undefined,
    streamBlurPx: 2,
    streamStyle: 'silk',
    streamCursor: undefined,
  },
)

const emit = defineEmits<{
  'open-file': [item: MarkdownFileRef]
  'toc-change': [headings: MarkdownTocHeading[]]
  'tool-click': [block: RenderBlock]
}>()

const expandedTools = ref<Record<string, boolean>>({})
const expandedReasoning = ref<Record<string, boolean>>({})
const manualReasoningToggle = ref<Record<string, boolean>>({})
const reasoningStickControllers = new Map<string, StickToBottomController>()
const reasoningRevealControllers = new Map<string, ReasoningRevealController>()

const effectiveRevealMs = computed(() => resolveStreamRevealMs(props.streamRevealMs, props.streamRevealPreset))
const animateFrames = computed(() => props.live && props.streamStyle !== 'none')
const streamCssVars = computed(() => ({
  '--koto-stream-reveal-ms': `${effectiveRevealMs.value}ms`,
  '--koto-stream-blur': `${Math.max(0, props.streamBlurPx)}px`,
}))

function getOrCreateReasoningReveal(key: string): ReasoningRevealController {
  let ctrl = reasoningRevealControllers.get(key)
  if (!ctrl) {
    ctrl = new ReasoningRevealController({
      getRevealMs: () => effectiveRevealMs.value,
      getStreamStyle: () => props.streamStyle,
    })
    reasoningRevealControllers.set(key, ctrl)
  }
  return ctrl
}

function setReasoningTextEl(blk: RenderBlock, el: unknown) {
  if (el instanceof HTMLElement) {
    const ctrl = getOrCreateReasoningReveal(blk.key)
    ctrl.attach(el, blk.text || '', Boolean(props.live && blk.streaming))
  } else {
    reasoningRevealControllers.get(blk.key)?.detach()
  }
}

function setReasoningEl(key: string, el: unknown) {
  if (el instanceof HTMLElement) {
    let ctrl = reasoningStickControllers.get(key)
    if (!ctrl) {
      ctrl = createStickToBottomController()
      reasoningStickControllers.set(key, ctrl)
    }
    ctrl.attach(el)
  } else {
    const ctrl = reasoningStickControllers.get(key)
    if (ctrl) {
      ctrl.destroy()
      reasoningStickControllers.delete(key)
    }
  }
}

function pinReasoningBottom(key: string) {
  reasoningStickControllers.get(key)?.onContentGrowth()
}

onBeforeUnmount(() => {
  reasoningStickControllers.forEach((ctrl) => ctrl.destroy())
  reasoningStickControllers.clear()
  reasoningRevealControllers.forEach((ctrl) => ctrl.destroy())
  reasoningRevealControllers.clear()
})

function isReasoningOpen(blk: RenderBlock): boolean {
  if (blk.key in expandedReasoning.value) return expandedReasoning.value[blk.key]
  return Boolean(blk.streaming)
}

function toggleReasoning(blk: RenderBlock) {
  manualReasoningToggle.value[blk.key] = true
  expandedReasoning.value[blk.key] = !isReasoningOpen(blk)
}

function toggleTool(blk: RenderBlock) {
  expandedTools.value[blk.key] = !expandedTools.value[blk.key]
  emit('tool-click', blk)
}

// 流式思考增量渐显、自动吸底 & 思考结束后自动折叠（尊重用户手动切换）
watch(
  () =>
    props.live
      ? props.blocks.map((b) => (b.kind === 'reasoning' ? `${b.key}:${b.streaming}:${b.text || ''}` : '')).join('\u0001')
      : '',
  () => {
    if (!props.live) return
    const activeKeys = new Set<string>()
    for (const b of props.blocks) {
      if (b.kind === 'reasoning') {
        activeKeys.add(b.key)
        reasoningRevealControllers.get(b.key)?.sync(b.text || '', Boolean(b.streaming))
        if (!b.streaming && !manualReasoningToggle.value[b.key]) {
          expandedReasoning.value[b.key] = false
        }
      }
    }
    for (const [key, ctrl] of Array.from(reasoningRevealControllers.entries())) {
      if (!activeKeys.has(key)) {
        ctrl.destroy()
        reasoningRevealControllers.delete(key)
      }
    }
    void nextTick(() => {
      for (const b of props.blocks) {
        if (b.kind === 'reasoning' && b.streaming) {
          pinReasoningBottom(b.key)
        }
      }
    })
  },
)
</script>

<template>
  <div class="koto-agent-blocks" :data-koto-stream-style="streamStyle" :style="streamCssVars">
    <template v-for="blk in blocks" :key="blk.key">
      <!-- 思考过程块 -->
      <div
        v-if="blk.kind === 'reasoning'"
        class="koto-agent-reasoning"
        :class="{ 'koto-frame-enter': animateFrames }"
      >
        <button
          type="button"
          class="koto-agent-reasoning-toggle"
          @click="toggleReasoning(blk)"
        >
          <ChevronRight
            class="koto-icon-sm koto-chevron"
            :class="{ 'is-open': isReasoningOpen(blk) }"
          />
          <span>{{ blk.streaming ? thinkingLabel : thoughtLabel }}</span>
          <span v-if="blk.streaming" class="koto-pulse-dot" />
        </button>
        <div
          v-if="isReasoningOpen(blk)"
          :ref="(el) => setReasoningEl(blk.key, el)"
          class="koto-agent-reasoning-box"
        >
          <div
            v-if="live"
            :ref="(el) => setReasoningTextEl(blk, el)"
            class="koto-agent-reasoning-text"
          />
          <div v-else class="koto-agent-reasoning-text">{{ blk.text }}</div>
        </div>
      </div>

      <!-- 工具调用卡片 -->
      <template v-else-if="blk.kind === 'tool'">
        <slot
          name="tool"
          :block="blk"
          :expanded="Boolean(expandedTools[blk.key])"
          :toggle="() => toggleTool(blk)"
        >
          <div
            class="koto-agent-tool"
            :class="{ 'koto-frame-enter': animateFrames }"
          >
            <button
              type="button"
              class="koto-agent-tool-head"
              @click="toggleTool(blk)"
            >
              <ChevronRight
                class="koto-icon-sm koto-chevron koto-muted"
                :class="{ 'is-open': expandedTools[blk.key] }"
              />
              <Loader2 v-if="blk.running" class="koto-icon-sm koto-spin koto-accent" />
              <AlertTriangle v-else-if="blk.ok === false" class="koto-icon-sm koto-danger" />
              <Check v-else class="koto-icon-sm koto-success" />
              <Plug v-if="(blk.name || '').startsWith('mcp__')" class="koto-icon-xs koto-accent" />
              <Wrench v-else class="koto-icon-xs koto-faint" />
              <span class="koto-agent-tool-name">{{ blk.name || blk.label }}</span>
              <span v-if="blk.label && blk.name && blk.label !== blk.name" class="koto-agent-tool-label">
                {{ blk.label }}
              </span>
              <span v-if="!expandedTools[blk.key] && blk.args" class="koto-agent-tool-args-preview">
                {{ blk.args }}
              </span>
              <slot name="tool-extra" :block="blk" />
              <span v-if="blk.duration_ms !== undefined && blk.duration_ms !== null" class="koto-agent-tool-dur">
                {{ formatDuration(blk.duration_ms) }}
              </span>
            </button>

            <div v-if="blk.progress_lines?.length" class="koto-agent-tool-progress">
              <div
                v-for="(pline, pIdx) in blk.progress_lines"
                :key="pIdx"
                class="koto-truncate"
                :class="{ 'koto-frame-enter': animateFrames }"
              >
                ▸ {{ pline }}
              </div>
            </div>

            <div v-if="expandedTools[blk.key]" class="koto-agent-tool-detail">
              <div v-if="blk.args" class="koto-agent-tool-section">
                <div class="koto-agent-tool-sec-label">参数</div>
                <pre class="koto-agent-tool-pre">{{ formatPrettyJson(blk.args) }}</pre>
              </div>
              <div v-if="blk.output" class="koto-agent-tool-section">
                <div class="koto-agent-tool-sec-label" :class="{ 'koto-danger': blk.ok === false }">
                  {{ blk.ok === false ? '错误输出' : '返回结果' }}
                </div>
                <pre class="koto-agent-tool-pre" :class="{ 'is-error': blk.ok === false }">{{ blk.output }}</pre>
              </div>
              <div v-if="!blk.args && !blk.output" class="koto-faint">
                {{ blk.running ? '正在执行工具，等待返回结果…' : '未保存参数与返回明细' }}
              </div>
            </div>
          </div>
        </slot>
      </template>

      <!-- 正文 Markdown -->
      <div v-else-if="blk.kind === 'text' && blk.text" class="koto-agent-text">
        <slot name="text" :block="blk">
          <KotoMarkdownView
            :content="blk.text"
            :allow-html="allowHtml"
            :enable-mermaid="enableMermaid"
            :enable-lightbox="enableLightbox"
            :copy-label="copyLabel"
            :copied-label="copiedLabel"
            :streaming="Boolean(live && blk.streaming)"
            :stream-reveal-preset="streamRevealPreset"
            :stream-reveal-ms="streamRevealMs"
            :stream-blur-px="streamBlurPx"
            :stream-style="streamStyle"
            :stream-cursor="streamCursor"
            :file-refs="fileRefs"
            :mermaid-config="mermaidConfig"
            :link-interceptor="linkInterceptor"
            @open-file="emit('open-file', $event)"
            @toc-change="emit('toc-change', $event)"
          />
        </slot>
      </div>
    </template>
  </div>
</template>
