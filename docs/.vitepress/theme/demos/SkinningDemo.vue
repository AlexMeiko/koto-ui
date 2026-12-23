<script setup lang="ts">
import { computed, ref } from 'vue'
import { KotoChatAgentBlocks } from '../../../../src/chat'
import { KotoBadge, KotoButton, KotoSwitchField } from '../../../../src/ui'

type PresetKey = 'linear' | 'element' | 'emerald' | 'violet'
const preset = ref<PresetKey>('emerald')
const enabled = ref(true)

const PRESETS: Record<PresetKey, { label: string; vars: Record<string, string> }> = {
  linear: {
    label: '默认 Linear 蓝',
    vars: {},
  },
  element: {
    label: 'Element Plus 风格',
    vars: {
      '--koto-accent': '#409eff',
      '--koto-accent-hover': '#337ecc',
      '--koto-accent-bg': 'rgba(64, 158, 255, 0.12)',
      '--koto-accent-border': 'rgba(64, 158, 255, 0.35)',
      '--koto-accent-text': '#409eff',
      '--koto-radius': '4px',
    },
  },
  emerald: {
    label: 'guchat 翡翠绿',
    vars: {
      '--koto-accent': '#10b981',
      '--koto-accent-hover': '#059669',
      '--koto-accent-bg': 'rgba(16, 185, 129, 0.12)',
      '--koto-accent-border': 'rgba(16, 185, 129, 0.38)',
      '--koto-accent-text': '#059669',
      '--koto-radius': '14px',
    },
  },
  violet: {
    label: '紫罗兰工作台',
    vars: {
      '--koto-accent': '#7c3aed',
      '--koto-accent-hover': '#6d28d9',
      '--koto-accent-bg': 'rgba(124, 58, 237, 0.12)',
      '--koto-accent-border': 'rgba(124, 58, 237, 0.36)',
      '--koto-accent-text': '#7c3aed',
      '--koto-radius': '10px',
    },
  },
}

const currentStyle = computed(() => PRESETS[preset.value].vars)
const demoBlocks = [
  { kind: 'reasoning' as const, key: 'r1', text: '仅覆写 6 个 --koto-* CSS 变量，无需改一行组件代码即可融入宿主设计系统。' },
  { kind: 'tool' as const, key: 't1', call_id: 'c1', name: 'host_sync_theme', label: '同步宿主主题变量', args: '{"host":"guchat"}', output: '{"ok":true}', ok: true, duration_ms: 14 },
  { kind: 'text' as const, key: 'x1', text: '当前皮肤已实时切换为 **' + PRESETS[preset.value].label + '**（组件与圆角全部自动继承）。' },
]
const reactiveBlocks = computed(() => [
  demoBlocks[0],
  demoBlocks[1],
  { kind: 'text' as const, key: 'x1', text: `当前皮肤已实时切换为 **${PRESETS[preset.value].label}**，零侵入、零 Tailwind 依赖。` },
])
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-row">
      <KotoButton
        v-for="(item, key) in PRESETS"
        :key="key"
        size="xs"
        :variant="preset === key ? 'primary' : 'secondary'"
        @click="preset = key as PresetKey"
      >
        {{ item.label }}
      </KotoButton>
    </div>

    <div
      :style="currentStyle"
      style="padding: 1rem; border-radius: var(--koto-radius, 8px); border: 1px solid var(--koto-accent-border, var(--koto-border)); background: var(--koto-surface); display: flex; flex-direction: column; gap: 0.75rem;"
    >
      <div class="koto-demo-row">
        <KotoBadge tone="primary">{{ PRESETS[preset].label }}</KotoBadge>
        <KotoButton size="xs" variant="primary">主按钮</KotoButton>
        <KotoButton size="xs">次按钮</KotoButton>
      </div>
      <KotoSwitchField
        v-model="enabled"
        label="自动跟随宿主主题变量"
        description="打开右上角暗色模式同样实时协同"
      />
      <KotoChatAgentBlocks :blocks="reactiveBlocks" />
    </div>
  </div>
</template>
