<script setup lang="ts">
import { computed, ref } from 'vue'
import { KotoChatAgentBlocks } from '../../../../src/chat'
import { KotoBadge, KotoButton, KotoSwitchField } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()

type PresetKey = 'linear' | 'element' | 'emerald' | 'violet'
const preset = ref<PresetKey>('emerald')
const enabled = ref(true)

const PRESETS: Record<PresetKey, { labelZh: string; labelEn: string; vars: Record<string, string> }> = {
  linear: {
    labelZh: '默认 Linear 蓝',
    labelEn: 'Default Linear Blue',
    vars: {},
  },
  element: {
    labelZh: 'Element Plus 风格',
    labelEn: 'Element Plus Style',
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
    labelZh: '翡翠绿主题',
    labelEn: 'Emerald Theme',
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
    labelZh: '紫罗兰主题',
    labelEn: 'Violet Theme',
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

const presetLabel = (key: PresetKey) => (isZh.value ? PRESETS[key].labelZh : PRESETS[key].labelEn)
const currentStyle = computed(() => PRESETS[preset.value].vars)
const reactiveBlocks = computed(() => [
  {
    kind: 'reasoning' as const,
    key: 'r1',
    text: isZh.value
      ? '仅覆写 6 个 --koto-* CSS 变量，无需改一行组件代码即可融入宿主设计系统。'
      : 'Override just 6 --koto-* CSS variables to blend into any host design system without touching component code.',
  },
  {
    kind: 'tool' as const,
    key: 't1',
    call_id: 'c1',
    name: 'host_sync_theme',
    label: isZh.value ? '同步宿主主题变量' : 'Sync host theme tokens',
    args: '{"host":"custom-app"}',
    output: '{"ok":true}',
    ok: true,
    duration_ms: 14,
  },
  {
    kind: 'text' as const,
    key: 'x1',
    text: isZh.value
      ? `当前皮肤已实时切换为 **${presetLabel(preset.value)}**，零侵入、零 Tailwind 依赖。`
      : `Live theme switched to **${presetLabel(preset.value)}** — zero invasion and zero Tailwind runtime dependency.`,
  },
])
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-row">
      <KotoButton
        v-for="(_, key) in PRESETS"
        :key="key"
        size="xs"
        :variant="preset === key ? 'primary' : 'secondary'"
        @click="preset = key as PresetKey"
      >
        {{ presetLabel(key as PresetKey) }}
      </KotoButton>
    </div>

    <div
      :style="currentStyle"
      style="padding: 1rem; border-radius: var(--koto-radius, 8px); border: 1px solid var(--koto-accent-border, var(--koto-border)); background: var(--koto-surface); display: flex; flex-direction: column; gap: 0.75rem;"
    >
      <div class="koto-demo-row">
        <KotoBadge tone="primary">{{ presetLabel(preset) }}</KotoBadge>
        <KotoButton size="xs" variant="primary">{{ isZh ? '主按钮' : 'Primary' }}</KotoButton>
        <KotoButton size="xs">{{ isZh ? '次按钮' : 'Secondary' }}</KotoButton>
      </div>
      <KotoSwitchField
        v-model="enabled"
        :label="isZh ? '自动跟随宿主主题变量' : 'Inherit host theme tokens automatically'"
        :description="isZh ? '打开右上角暗色模式同样实时协同' : 'Syncs with light/dark mode switch in real time'"
      />
      <KotoChatAgentBlocks
        :blocks="reactiveBlocks"
        :live="false"
        :thinking-label="isZh ? '正在思考…' : 'Thinking…'"
        :thought-label="isZh ? '思考过程' : 'Reasoning'"
        :copy-label="isZh ? '复制' : 'Copy'"
        :copied-label="isZh ? '已复制' : 'Copied'"
      />
    </div>
  </div>
</template>
