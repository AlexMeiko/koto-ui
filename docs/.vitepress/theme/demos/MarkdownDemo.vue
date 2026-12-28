<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { Play, RotateCcw } from 'lucide-vue-next'
import {
  KOTO_STREAM_REVEAL_PRESETS,
  KotoMarkdownView,
  type KotoStreamRevealStyle,
} from '../../../../src/markdown'
import { KotoButton } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()

const MD_ZH = [
  '### KotoMarkdownView 流式增量渲染',
  '',
  '支持 **行内样式**、`koto-ui/markdown` 代码、行内公式 $O(n \\log n)$、数字开头公式 $2\\pi r$ 与价格 $100 ~ $200 保护。',
  '',
  '| 特性 | 实现策略 |',
  '| --- | --- |',
  '| 增量前缀冻结 | 已完成块零重刷，仅对活动尾部渐显 |',
  '| 块级 KaTeX | 同容器柔和预览 → 闭合光学交叉溶解 |',
  '| Shiki 双主题 | 39 语按需加载 + 浅/深色切换零闪烁 |',
  '',
  '$$',
  '\\mathcal{L}(\\theta) = -\\sum_{t=1}^{T} \\log P_{\\theta}(y_t \\mid y_{<t})',
  '$$',
  '',
  '```ts',
  'import { KotoMarkdownView } from \'koto-ui/markdown\'',
  '// streamStyle: \'silk\' | \'wash\' | \'typewriter\' | \'none\'',
  '```',
].join('\n')

const MD_EN = [
  '### KotoMarkdownView Incremental Streaming',
  '',
  'Supports **inline styles**, `koto-ui/markdown` code, inline math $O(n \\log n)$, digit-leading math $2\\pi r$, and currency $100 ~ $200 protection.',
  '',
  '| Capability | Strategy |',
  '| --- | --- |',
  '| Frozen Prefix | Zero re-render on settled blocks; animates active tail only |',
  '| Block KaTeX | Soft source preview → in-place optical cross-dissolve |',
  '| Dual-Theme Shiki | Lazy 39 languages + zero-flicker light/dark switch |',
  '',
  '$$',
  '\\mathcal{L}(\\theta) = -\\sum_{t=1}^{T} \\log P_{\\theta}(y_t \\mid y_{<t})',
  '$$',
  '',
  '```ts',
  'import { KotoMarkdownView } from \'koto-ui/markdown\'',
  '// streamStyle: \'silk\' | \'wash\' | \'typewriter\' | \'none\'',
  '```',
].join('\n')

const streamStyle = ref<KotoStreamRevealStyle>('silk')
const revealMs = ref<number>(KOTO_STREAM_REVEAL_PRESETS.elegant)
const blurPx = ref<number>(2)
const streaming = ref(false)
const content = ref(isZh.value ? MD_ZH : MD_EN)

watch(isZh, (zh) => {
  if (!streaming.value) content.value = zh ? MD_ZH : MD_EN
})

let rafId: number | null = null
let runId = 0

function stop() {
  runId += 1
  streaming.value = false
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function replay() {
  stop()
  const token = ++runId
  const target = isZh.value ? MD_ZH : MD_EN
  content.value = ''
  streaming.value = true
  let pos = 0
  let carry = 0
  let prev = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const step = (now: number) => {
    rafId = null
    if (token !== runId) return
    const dt = Math.min(100, Math.max(0, now - prev))
    prev = now
    carry += (75 * dt) / 1000
    if (carry >= 1) {
      const add = Math.floor(carry)
      carry -= add
      pos = Math.min(target.length, pos + add)
      content.value = target.slice(0, pos)
    }
    if (pos < target.length) {
      rafId = requestAnimationFrame(step)
    } else {
      streaming.value = false
    }
  }
  rafId = requestAnimationFrame(step)
}

function resetStatic() {
  stop()
  content.value = isZh.value ? MD_ZH : MD_EN
}

onBeforeUnmount(stop)
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '独立流式 Markdown 渲染器（4 种渐显模式 + 3 档时长）' : 'Standalone Streaming Markdown Renderer (4 Reveal Styles + 3 Presets)' }}</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" @click="resetStatic"><RotateCcw class="koto-icon-xs" /> {{ isZh ? '静态全文' : 'Static' }}</KotoButton>
        <KotoButton size="sm" variant="primary" :loading="streaming" @click="replay"><Play class="koto-icon-xs" /> {{ isZh ? '流式重放' : 'Stream Replay' }}</KotoButton>
      </div>
    </div>

    <div class="koto-demo-row" style="font-size: 12px; gap: 0.45rem 0.85rem; padding: 0.55rem 0.7rem; border-radius: 8px; border: 1px solid var(--koto-border-soft); background: var(--koto-soft);">
      <div class="koto-demo-row" style="gap: 4px;">
        <KotoButton size="xs" :variant="streamStyle === 'silk' ? 'primary' : 'secondary'" @click="streamStyle = 'silk'">silk</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'wash' ? 'primary' : 'secondary'" @click="streamStyle = 'wash'">wash</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'typewriter' ? 'primary' : 'secondary'" @click="streamStyle = 'typewriter'">typewriter</KotoButton>
        <KotoButton size="xs" :variant="streamStyle === 'none' ? 'primary' : 'secondary'" @click="streamStyle = 'none'">none</KotoButton>
      </div>
      <div v-if="streamStyle === 'silk' || streamStyle === 'wash'" class="koto-demo-row" style="gap: 4px;">
        <KotoButton size="xs" :variant="revealMs === 300 ? 'primary' : 'secondary'" @click="revealMs = 300">300ms</KotoButton>
        <KotoButton size="xs" :variant="revealMs === 480 ? 'primary' : 'secondary'" @click="revealMs = 480">480ms</KotoButton>
        <KotoButton size="xs" :variant="revealMs === 660 ? 'primary' : 'secondary'" @click="revealMs = 660">660ms</KotoButton>
      </div>
    </div>

    <div style="padding: 0.9rem 1rem; border-radius: 9px; border: 1px solid var(--koto-border); background: var(--koto-surface);">
      <KotoMarkdownView
        :content="content"
        :streaming="streaming"
        :stream-style="streamStyle"
        :stream-reveal-ms="revealMs"
        :stream-blur-px="blurPx"
        :stream-cursor="streamStyle === 'typewriter' && streaming"
        :copy-label="isZh ? '复制' : 'Copy'"
        :copied-label="isZh ? '已复制' : 'Copied'"
      />
    </div>
  </div>
</template>
