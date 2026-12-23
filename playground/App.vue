<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bot, LayoutDashboard, Moon, Palette, Play, Sun } from 'lucide-vue-next'
import {
  createEmptyStreamState,
  KotoAppShell,
  KotoBadge,
  KotoButton,
  KotoChatAgentBlocks,
  KotoChatAvatar,
  KotoChatTimeline,
  KotoConfirmDialog,
  KotoDataTable,
  KotoImageLightbox,
  KotoMarkdownView,
  KotoPageHeader,
  KotoTagMultiSelect,
  KotoToastContainer,
  reduceAgentStreamEvent,
  streamBlocksToRenderBlocks,
  useKotoTheme,
  useKotoUi,
  type ChatMessageItem,
  type KotoNavItem,
} from '@/index'

const theme = useKotoTheme()
const ui = useKotoUi()
const activeTab = ref('workbench')
const collapsed = ref(false)
const selectedTags = ref<Array<number | string>>([1, 3])
const lightboxOpen = ref(false)

const navItems: KotoNavItem[] = [
  { key: 'workbench', label: '后台套件演示', icon: LayoutDashboard, group: '核心能力' },
  { key: 'chat', label: 'AI 流式聊天区', icon: Bot, badge: 'SSE', group: '核心能力' },
  { key: 'skinning', label: '零侵入换皮 (guchat)', icon: Palette, group: '宿主集成' },
]

const demoRows = [
  { id: 1, name: 'koto-ui/core', kind: 'Pure TS', desc: 'HTTP/SSE 客户端、分页归一化、防竞态守卫' },
  { id: 2, name: 'koto-ui/chat', kind: 'TS + Vue', desc: 'WS+SSE 自愈传输、Agent 思考/工具流组件' },
  { id: 3, name: 'koto-ui/markdown', kind: 'TS + Vue', desc: 'Shiki 按需双主题 + 本地 KaTeX + Mermaid' },
  { id: 4, name: 'koto-ui/ui', kind: 'Vue 3', desc: '20+ 无 Tailwind 作用域组件 + KotoAppShell' },
]

const demoMd = [
  '### Go 后端流式 SSE 示例 + 行内公式 $O(n \\log n)$',
  '',
  '```go',
  'func StreamTurn(w http.ResponseWriter, r *http.Request) {',
  '    w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")',
  '    fmt.Fprintf(w, "data: %s\\n\\n", `{"phase":"delta","round":1,"text":"Hello Koto!"}`)',
  '}',
  '```',
].join('\n')

const messages = ref<ChatMessageItem[]>([
  { id: 1, is_agent: false, sender_name: 'guwolf', content: '演示一下 AI 思考、调用工具并输出代码高亮和公式。' },
])
const stream = ref(createEmptyStreamState(1, false))
const liveBlocks = computed(() => streamBlocksToRenderBlocks(stream.value.blocks))

async function simulateStream() {
  if (stream.value.active) return
  const frames: Array<Record<string, unknown>> = [
    { phase: 'start', room_id: 1, turn_id: 'demo-turn' },
    { phase: 'reasoning', round: 1, text: '先检查当前项目架构并检索协议规范…' },
    { phase: 'tool', round: 1, step: 'start', call_id: 't1', name: 'search_docs', label: '检索协议文档', args: '{"topic":"agent_stream"}' },
    { phase: 'tool_progress', call_id: 't1', name: 'search_docs', progress: { summary: '正在读取 docs/AGENT_STREAM_PROTOCOL.md…' } },
    { phase: 'tool', round: 1, step: 'end', call_id: 't1', name: 'search_docs', ok: true, output: '{"matched": 1}', duration_ms: 68 },
    { phase: 'delta', round: 2, text: '已就绪！\n\n' },
    { phase: 'delta', round: 2, text: `已就绪！\n\n${demoMd}` },
    { phase: 'done', id: Date.now(), content: `已就绪！\n\n${demoMd}` },
  ]
  for (const frame of frames) {
    stream.value = reduceAgentStreamEvent(stream.value, frame, {
      activeRoomId: () => 1,
      activeAgentName: () => 'Koto Agent',
      onDoneMessage: (msg) => messages.value.push(msg),
    })
    await new Promise((r) => setTimeout(r, 380))
  }
}

const skinDemoBlocks = computed(() => [
  { kind: 'reasoning' as const, key: 'sk-r', text: '这段思考过程和工具卡片已自动继承宿主的翡翠绿强调色与 14px 圆角。' },
  { kind: 'tool' as const, key: 'sk-t', call_id: 'c1', name: 'guchat_fetch_history', label: '拉取聊天上下文', args: '{"room":"general"}', output: '{"messages":20}', ok: true, duration_ms: 19 },
  { kind: 'text' as const, key: 'sk-tx', text: demoMd },
])

async function testConfirm() {
  const ok = await ui.confirm({ title: '确认操作', message: '这是零 Pinia 依赖的 Promise 式确认框。' })
  ui.toast[ok ? 'success' : 'info'](ok ? '已确认' : '已取消')
}
</script>

<template>
  <KotoAppShell
    brand="koto-ui"
    :items="navItems"
    :active-key="activeTab"
    :collapsed="collapsed"
    :page-title="navItems.find((i) => i.key === activeTab)?.label"
    @update:collapsed="collapsed = $event"
    @select="activeTab = $event.key"
  >
    <template #topbar-right>
      <KotoButton size="xs" @click="theme.cycleScale()">缩放 {{ theme.scale.value }}%</KotoButton>
      <KotoButton size="xs" @click="theme.toggleTheme()">
        <Sun v-if="theme.theme.value === 'dark'" class="koto-icon-sm" />
        <Moon v-else class="koto-icon-sm" />
        <span>{{ theme.theme.value === 'dark' ? '浅色' : '暗色' }}</span>
      </KotoButton>
    </template>

    <!-- Tab 1: 后台套件 -->
    <div v-if="activeTab === 'workbench'" style="display: flex; flex-direction: column; gap: 1rem;">
      <KotoPageHeader title="koto-ui 企业后台与 AI 聊天套件" subtitle="零 Tailwind 运行时依赖 · 独立作用域 CSS · 支持多入口按需引入">
        <template #actions>
          <KotoButton size="sm" @click="testConfirm">测试确认框</KotoButton>
          <KotoButton size="sm" variant="primary" @click="ui.toast.success('Toast 提示生效！')">测试通知</KotoButton>
        </template>
      </KotoPageHeader>

      <KotoDataTable
        :columns="[
          { key: 'name', label: '子入口', width: '180px' },
          { key: 'kind', label: '分层', width: '110px' },
          { key: 'desc', label: '核心能力' },
        ]"
        :rows="demoRows"
        :total="demoRows.length"
      >
        <template #cell-kind="{ value }">
          <KotoBadge tone="primary">{{ value }}</KotoBadge>
        </template>
      </KotoDataTable>

      <KotoTagMultiSelect
        v-model="selectedTags"
        :options="[
          { id: 1, label: 'Vue 3' },
          { id: 2, label: 'Go 开源 OA' },
          { id: 3, label: 'guchat 换皮' },
          { id: 4, label: 'Shiki + KaTeX' },
        ]"
      />
    </div>

    <!-- Tab 2: AI 流式聊天区 -->
    <div v-else-if="activeTab === 'chat'" style="display: flex; flex-direction: column; gap: 0.75rem; height: 100%;">
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <span style="font-weight: 600;">实时流式思考 + 工具进度 + Shiki/KaTeX 渲染</span>
        <KotoButton size="sm" variant="primary" :loading="stream.active" @click="simulateStream">
          <Play class="koto-icon-xs" /> 模拟一轮 Agent 流式回复
        </KotoButton>
      </div>

      <div style="flex: 1; min-height: 0; border: 1px solid var(--koto-border); border-radius: 10px; display: flex; flex-direction: column;">
        <KotoChatTimeline :items="messages" :streaming="stream.active">
          <template #message="{ item }">
            <div style="display: flex; gap: 0.65rem; align-items: flex-start;">
              <KotoChatAvatar :name="item.sender_name" :is-agent="item.is_agent" size="sm" />
              <div style="flex: 1; min-width: 0;">
                <div style="font-size: 12px; font-weight: 600; margin-bottom: 4px;">{{ item.sender_name }}</div>
                <KotoMarkdownView v-if="item.is_agent" :content="item.content" />
                <div v-else>{{ item.content }}</div>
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

    <!-- Tab 3: 宿主零侵入换皮演示 -->
    <div v-else style="display: flex; flex-direction: column; gap: 1rem;">
      <KotoPageHeader
        title="零侵入 CSS 变量换皮演示（模拟 Element Plus / guchat 宿主）"
        subtitle="下方卡片仅覆盖 6 个 --koto-* 变量，组件代码零改动即融入宿主品牌色与圆角"
      />
      <div
        style="
          --koto-accent: #10b981;
          --koto-accent-hover: #059669;
          --koto-accent-bg: #ecfdf5;
          --koto-accent-border: #6ee7b7;
          --koto-accent-text: #047857;
          --koto-radius: 14px;
          padding: 1rem;
          border: 1px solid var(--koto-accent-border);
          border-radius: 14px;
          background: var(--koto-surface);
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        "
      >
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <KotoBadge tone="primary">自定义宿主皮肤</KotoBadge>
          <KotoButton size="xs" variant="primary" @click="lightboxOpen = true">体验大图预览灯箱</KotoButton>
        </div>
        <KotoChatAgentBlocks :blocks="skinDemoBlocks" />
      </div>
    </div>
  </KotoAppShell>

  <KotoImageLightbox
    :src="lightboxOpen ? 'https://raw.githubusercontent.com/vuejs/art/master/logo.svg' : null"
    title="Vue Logo.svg"
    download-name="vue-logo.svg"
    @close="lightboxOpen = false"
  />
  <KotoConfirmDialog />
  <KotoToastContainer />
</template>
