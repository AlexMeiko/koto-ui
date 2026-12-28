<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check } from 'lucide-vue-next'
import {
  KotoBadge,
  KotoButton,
  KotoSelect,
  type KotoSelectActionsPlacement,
  type KotoSelectCheckStyle,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

interface ModelOption {
  label: string
  value: string
  group?: string
  badge?: string
  searchText?: string
  disabled?: boolean
}

const isZh = useDocsLang()

const singleModel = ref<string | null>('koto-pro')
const multiModules = ref<string[]>(['modal', 'table'])
const searchable = ref(true)
const showSelectAll = ref(true)
const selectAllPlacement = ref<KotoSelectActionsPlacement>('top')
const checkStyle = ref<KotoSelectCheckStyle>('check')
const dropdownWidth = ref<'match' | 'auto'>('match')

const modelOptions = computed<readonly ModelOption[]>(() =>
  isZh.value
    ? [
        { label: 'Koto-Pro (高推理精度长上下文模型)', value: 'koto-pro', group: '旗舰模型', badge: 'Pro', searchText: 'flagship pro' },
        { label: 'Koto-Flash (低延迟高吞吐)', value: 'koto-flash', group: '旗舰模型', badge: 'Fast', searchText: 'fast flash' },
        { label: 'Koto-Legacy (已停用)', value: 'koto-legacy', group: '归档模型', badge: 'EOL', disabled: true },
        { label: '本地私有模型', value: 'local-default', group: '归档模型', badge: 'Local', searchText: 'local bendi' },
      ]
    : [
        { label: 'Koto-Pro (High-reasoning long context)', value: 'koto-pro', group: 'Flagship', badge: 'Pro', searchText: 'reasoning' },
        { label: 'Koto-Flash (Low-latency streaming)', value: 'koto-flash', group: 'Flagship', badge: 'Fast', searchText: 'speed' },
        { label: 'Koto-Legacy (Deprecated)', value: 'koto-legacy', group: 'Archived', badge: 'EOL', disabled: true },
        { label: 'Local Private Model', value: 'local-default', group: 'Archived', badge: 'Local', searchText: 'offline' },
      ],
)

const moduleOptions = computed(() =>
  isZh.value
    ? [
        { label: '弹窗容器 Modal', value: 'modal', searchText: 'tanchuang dialog overlay' },
        { label: '超长选项：跨模块协同配置与实时状态监控中心', value: 'long-item', searchText: 'chaochang long' },
        { label: '抽屉面板 Drawer', value: 'drawer', searchText: 'chouti side panel' },
        { label: '悬浮卡片 Popover', value: 'popover', searchText: 'xuanfu floating' },
        { label: '数据表格 DataTable', value: 'table', searchText: 'biaoge sort paixu' },
        { label: '流式渲染 MarkdownView', value: 'markdown', searchText: 'liushi katex mermaid shiki' },
        { label: '旧版兼容项（禁用）', value: 'legacy', searchText: 'disabled', disabled: true },
      ]
    : [
        { label: 'Modal Dialog', value: 'modal', searchText: 'overlay sheet' },
        { label: 'Long Option: Distributed Observability & Telemetry Pipeline', value: 'long-item', searchText: 'ellipsis long' },
        { label: 'Slide Drawer', value: 'drawer', searchText: 'side panel' },
        { label: 'Floating Popover', value: 'popover', searchText: 'tooltip menu' },
        { label: 'Sortable DataTable', value: 'table', searchText: 'grid sort' },
        { label: 'Streaming MarkdownView', value: 'markdown', searchText: 'katex mermaid shiki' },
        { label: 'Legacy Option (Disabled)', value: 'legacy', searchText: 'disabled', disabled: true },
      ],
)

const checkPresets = computed<ReadonlyArray<{ value: KotoSelectCheckStyle; label: string }>>(() => [
  { value: 'check', label: isZh.value ? 'check（多选默认）' : 'check (multi default)' },
  { value: 'check-muted', label: 'check-muted' },
  { value: 'checkbox', label: 'checkbox' },
])

function togglePreviewVal(val: string) {
  multiModules.value = multiModules.value.includes(val)
    ? multiModules.value.filter((v) => v !== val)
    : [...multiModules.value, val]
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. 多选 + 关键字搜索 + 可选全选/清空快捷栏' : '1. Multi-Select + Keyword Search + Optional Select-All Bar' }}</span>
      <code style="font-size: 11.5px; color: var(--koto-accent-text);">{{ JSON.stringify(multiModules) }}</code>
    </div>

    <div class="koto-demo-row" style="font-size: 12px; color: var(--koto-muted); gap: 0.85rem;">
      <label class="koto-check-item">
        <input v-model="searchable" type="checkbox" />
        <span><code>searchable</code></span>
      </label>
      <label class="koto-check-item">
        <input v-model="showSelectAll" type="checkbox" />
        <span><code>show-select-all</code></span>
      </label>
      <div class="koto-demo-row" style="gap: 4px;">
        <span>{{ isZh ? '快捷栏：' : 'Actions:' }}</span>
        <KotoButton size="xs" :variant="selectAllPlacement === 'top' ? 'primary' : 'secondary'" @click="selectAllPlacement = 'top'">top</KotoButton>
        <KotoButton size="xs" :variant="selectAllPlacement === 'bottom' ? 'primary' : 'secondary'" @click="selectAllPlacement = 'bottom'">bottom</KotoButton>
      </div>
      <div class="koto-demo-row" style="gap: 4px;">
        <span>{{ isZh ? '宽度：' : 'Width:' }}</span>
        <KotoButton size="xs" :variant="dropdownWidth === 'match' ? 'primary' : 'secondary'" @click="dropdownWidth = 'match'">match</KotoButton>
        <KotoButton size="xs" :variant="dropdownWidth === 'auto' ? 'primary' : 'secondary'" @click="dropdownWidth = 'auto'">auto</KotoButton>
      </div>
    </div>

    <div class="koto-demo-row" style="gap: 0.75rem; align-items: center;">
      <KotoSelect
        v-model="multiModules"
        multiple
        clearable
        :searchable="searchable"
        :show-select-all="showSelectAll"
        :select-all-placement="selectAllPlacement"
        :check-style="checkStyle"
        :dropdown-width="dropdownWidth"
        style="width: 280px;"
        :placeholder="isZh ? '多选模块（支持关键字/拼音检索）' : 'Select modules (searchable)'"
        :search-placeholder="isZh ? '输入关键字或拼音筛选…' : 'Search modules…'"
        :no-match-text="isZh ? '无匹配选项' : 'No matching options'"
        :options="moduleOptions"
      />
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. 单选（默认极简无蓝底无钩子）+ 分组 + 窄触发器 auto 撑宽' : '2. Single-Select (Minimal Default) + Groups + Narrow Auto-Width' }}</span>
      <code style="font-size: 11.5px; color: var(--koto-muted);">{{ singleModel ?? 'null' }}</code>
    </div>
    <div class="koto-demo-row" style="gap: 0.75rem;">
      <KotoSelect
        v-model="singleModel"
        :options="modelOptions"
        dropdown-width="auto"
        searchable
        clearable
        size="sm"
        style="width: 170px;"
        :placeholder="isZh ? '选择模型' : 'Select model'"
        :search-placeholder="isZh ? '搜索模型…' : 'Search models…'"
        :no-match-text="isZh ? '无匹配模型' : 'No matching models'"
      >
        <template #selected="{ option }">
          <span>{{ option.label.split(' ')[0] }}</span>
        </template>
        <template #option="{ option }">
          <span style="display: inline-flex; align-items: center; gap: 6px;">
            <span>{{ option.label }}</span>
            <KotoBadge v-if="option.badge" size="xs" tone="primary">{{ option.badge }}</KotoBadge>
          </span>
        </template>
      </KotoSelect>
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '3. 多选 checkStyle 预设对比（联动上方多选框）' : '3. Multi-Select checkStyle Presets (Linked Above)' }}</span>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0.75rem;">
      <div v-for="preset in checkPresets" :key="preset.value">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
          <span style="font-size: 11.5px; color: var(--koto-muted); font-weight: 600;">{{ preset.label }}</span>
          <KotoButton size="xs" :variant="checkStyle === preset.value ? 'primary' : 'secondary'" @click="checkStyle = preset.value">
            {{ checkStyle === preset.value ? (isZh ? '当前' : 'Active') : (isZh ? '应用' : 'Use') }}
          </KotoButton>
        </div>
        <div class="koto-floating-panel koto-select-dropdown" style="position: static; box-shadow: var(--koto-shadow);">
          <div class="koto-select-list">
            <div
              v-for="opt in moduleOptions.slice(0, 4)"
              :key="`${preset.value}-${opt.value}`"
              :class="['koto-select-option', { 'is-selected': multiModules.includes(opt.value) }]"
              @click="togglePreviewVal(opt.value)"
            >
              <span v-if="preset.value === 'checkbox'" :class="['koto-select-checkbox', { 'is-checked': multiModules.includes(opt.value) }]">
                <Check v-if="multiModules.includes(opt.value)" :size="11" :stroke-width="3" />
              </span>
              <span class="koto-select-option-label">{{ opt.label }}</span>
              <span v-if="preset.value !== 'checkbox'" class="koto-select-check-slot" aria-hidden="true">
                <Check
                  v-if="multiModules.includes(opt.value)"
                  :size="15"
                  :stroke-width="2.6"
                  :class="['koto-select-check', { 'koto-select-check--muted': preset.value === 'check-muted' }]"
                />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
