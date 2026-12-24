<script setup lang="ts">
import { computed, ref } from 'vue'
import { toOrderingParam } from '../../../../src/core'
import {
  KotoAlertBanner,
  KotoBadge,
  KotoButton,
  KotoConfirmDialog,
  KotoDataTable,
  KotoImageLightbox,
  KotoLoadingOverlay,
  KotoModal,
  KotoPagination,
  KotoPopover,
  KotoProgressBar,
  KotoSegmentedTabs,
  KotoSelect,
  KotoTagMultiSelect,
  KotoToastContainer,
  useKotoUi,
  type KotoModalMobilePlacement,
  type KotoTableSort,
} from '../../../../src/ui'

interface ModelOption {
  label: string
  value: string
  group?: string
  badge?: string
  disabled?: boolean
}

const ui = useKotoUi()

const tableLoading = ref(false)
const multipleSort = ref(true)
const tableSort = ref<KotoTableSort | KotoTableSort[] | null>([
  { key: 'priority', order: 'desc' },
  { key: 'due_date', order: 'asc' },
])
const orderingQuery = computed(() => toOrderingParam(tableSort.value) || '（默认排序）')
const page = ref(1)
const modalOpen = ref(false)
const modalPlacement = ref<KotoModalMobilePlacement>('sheet')
const lightboxOpen = ref(false)
const tags = ref<Array<number | string>>([1, 2])

// v0.4.0 Interactive States
const modelOptions: readonly ModelOption[] = [
  { label: 'Koto-Pro (高推理精度长上下文模型)', value: 'koto-pro', group: '旗舰模型', badge: 'Pro' },
  { label: 'Koto-Flash (低延迟高吞吐)', value: 'koto-flash', group: '旗舰模型', badge: 'Fast' },
  { label: 'Koto-Legacy (已停用)', value: 'koto-legacy', group: '归档模型', badge: 'EOL', disabled: true },
  { label: '本地私有模型', value: 'local-default', group: '归档模型', badge: 'Local' },
]
const selectedModel = ref<string | null>('koto-pro')
const modalRole = ref<string>('koto-flash')
const filterOnlyActive = ref(true)
const filterIncludeArchived = ref(false)
const popoverScope = ref<string>('all')
const multiChannels = ref<string[]>(['web', 'cli'])
const progressIndeterminate = ref(true)
const progressVal = ref(64)
const overlayLoading = ref(false)

const rows = [
  { id: 1, name: 'koto-ui/core', layer: 'Pure TS', priority: 3, due_date: '2026-12-20', summary: 'HTTP/SSE、分页归一化、排序参数序列化、请求守卫' },
  { id: 2, name: 'koto-ui/chat', layer: 'TS + Vue', priority: 3, due_date: '2026-12-16', summary: 'WS+SSE 自愈传输、Agent 流式归约与跟底暂停/恢复' },
  { id: 3, name: 'koto-ui/markdown', layer: 'TS + Vue', priority: 2, due_date: null as string | null, summary: '非阻塞流式长拖尾 + Shiki + KaTeX + 灯箱' },
  { id: 4, name: 'koto-ui/ui', layer: 'Vue 3', priority: 1, due_date: '2026-12-28', summary: '31 个无 Tailwind 作用域组件 + 公共浮层与表单引擎' },
]

function triggerOverlayRefresh() {
  overlayLoading.value = true
  setTimeout(() => {
    overlayLoading.value = false
    ui.toast.success('局部刷新完成，滚动位置与 DOM 状态零丢失')
  }, 900)
}

async function openPrompt() {
  const val = await ui.prompt({
    title: '重命名工作区',
    message: '内置复用 KotoFormField + KotoInput，回车支持中文 IME 保护。',
    label: '新名称',
    defaultValue: 'koto-workspace',
    placeholder: '请输入 2-24 位名称',
    validator: (v) => (v.trim().length < 2 ? '名称至少需要 2 个字符' : undefined),
  })
  ui.toast[val ? 'success' : 'info'](val ? `已重命名为：${val}` : '已取消输入')
}

async function openChoose() {
  const action = await ui.choose<'save' | 'discard'>({
    title: '存在未保存变更',
    message: '多动作决策框可明确区分每个动作按钮与 × / Esc 关闭（返回 null）。',
    actions: [
      { label: '放弃更改', value: 'discard', variant: 'danger' },
      { label: '保存并退出', value: 'save', variant: 'primary' },
    ],
  })
  ui.toast.info(action ? `选择了动作：${action}` : '用户关闭了对话框（返回 null）')
}

function toggleSortMode() {
  multipleSort.value = !multipleSort.value
  tableSort.value = multipleSort.value ? [] : null
}

function simulateTableRefresh() {
  tableLoading.value = true
  setTimeout(() => {
    tableLoading.value = false
    ui.toast.success('刷新完成（保留旧行 + 顶部细进度条，无高度跳动）')
  }, 1000)
}

function openModal(mode: KotoModalMobilePlacement) {
  modalPlacement.value = mode
  modalOpen.value = true
}

async function openConfirm() {
  const ok = await ui.confirm({
    title: '删除确认',
    message: '这是零 Pinia 依赖的 Promise 式确认对话框，确定继续吗？',
    danger: true,
  })
  ui.toast[ok ? 'success' : 'info'](ok ? '用户点击了确认' : '用户已取消')
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>1. 按钮、徽标、通知、Promise 对话框（Confirm / Prompt / Choose）与防误关弹窗</span>
    </div>
    <div class="koto-demo-row">
      <KotoButton size="sm" variant="primary" @click="ui.toast.success('操作已保存！')">Toast 通知</KotoButton>
      <KotoButton size="sm" @click="openConfirm">Confirm 确认框</KotoButton>
      <KotoButton size="sm" @click="openPrompt">Prompt 输入框</KotoButton>
      <KotoButton size="sm" @click="openChoose">Choose 多动作</KotoButton>
      <KotoButton size="sm" @click="openModal('sheet')">嵌套弹层弹窗 (sheet)</KotoButton>
      <KotoButton size="sm" @click="openModal('center')">居中弹窗 (center)</KotoButton>
      <KotoButton size="sm" variant="ghost" @click="lightboxOpen = true">大图预览灯箱</KotoButton>
    </div>

    <KotoAlertBanner tone="info" title="零 Pinia 强绑定">
      任何 Vue 3 项目直接调用 <code>useKotoUi()</code> 即可弹出 Toast 与 Promise Confirm。
      <template #action>
        <KotoBadge tone="ink">Apache-2.0</KotoBadge>
      </template>
    </KotoAlertBanner>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>2. KotoDataTable：单/多列优先级排序（空值沉底）+ 无闪烁刷新条 + 行内防误触</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="multipleSort ? 'primary' : 'secondary'" @click="toggleSortMode">
          {{ multipleSort ? '多列排序 (1/2/3)' : '单列排序' }}
        </KotoButton>
        <KotoButton size="xs" @click="simulateTableRefresh">模拟翻页刷新 (1s)</KotoButton>
      </div>
    </div>
    <KotoDataTable
      v-model:sort="tableSort"
      :multiple-sort="multipleSort"
      sort-mode="local"
      :columns="[
        { key: 'name', label: '子入口', width: '150px', sortable: true },
        { key: 'layer', label: '分层', width: '95px', sortable: true },
        { key: 'priority', label: '权重', width: '78px', align: 'center', sortable: true, defaultSortOrder: 'desc' },
        { key: 'due_date', label: '排期', width: '110px', sortable: true },
        { key: 'summary', label: '核心能力' },
        { key: 'actions', label: '操作', width: '80px', align: 'right' },
      ]"
      :rows="rows"
      :loading="tableLoading"
      :row-clickable="true"
      @row-click="(r) => ui.toast.info(`点击整行进入：${r.name}`)"
    >
      <template #toolbar>
        <span style="font-size: 12px; color: var(--koto-muted);">点击表头三态循环（升序 / 降序 / 恢复默认），空排期始终沉底 · </span>
        <code style="font-size: 12px; font-family: var(--koto-mono); color: var(--koto-accent-text);">?ordering={{ orderingQuery }}</code>
      </template>
      <template #cell-layer="{ value }">
        <KotoBadge tone="primary">{{ value }}</KotoBadge>
      </template>
      <template #cell-actions="{ row }">
        <KotoButton size="xs" @click="ui.toast.success(`点了【编辑 ${row.name}】，未误触整行跳转`)">编辑</KotoButton>
      </template>
    </KotoDataTable>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>3. KotoPagination：紧凑页码 + 跳页输入</span>
    </div>
    <KotoPagination v-model:page="page" :page-size="20" :total="472" unit-label="条记录" />

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>4. KotoTagMultiSelect：搜索回车秒选 + 已选区快删</span>
    </div>
    <KotoTagMultiSelect
      v-model="tags"
      :options="[
        { id: 1, label: 'Vue 3' },
        { id: 2, label: '企业管理台' },
        { id: 3, label: '零侵入换肤' },
        { id: 4, label: 'Shiki + KaTeX' },
        { id: 5, label: 'Agent SSE 流式协议' },
      ]"
    />

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>5. v0.4.0 浮层与反馈套件：KotoSelect（窄触发器自撑开 + 分组）+ KotoPopover + 多选 Tabs + 进度条 + KotoLoadingOverlay</span>
    </div>
    <div class="koto-demo-row" style="align-items: center; gap: 0.75rem;">
      <KotoSelect
        v-model="selectedModel"
        :options="modelOptions"
        size="sm"
        clearable
        style="width: 155px;"
        placeholder="选择模型"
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

      <KotoPopover placement="bottom-start" width="240px">
        <template #reference="{ open }">
          <KotoButton size="sm" :variant="open ? 'primary' : 'secondary'">高级筛选浮层</KotoButton>
        </template>
        <div style="display: flex; flex-direction: column; gap: 0.55rem;">
          <label class="koto-check-item">
            <input v-model="filterOnlyActive" type="checkbox" />
            <span>仅显示启用项</span>
          </label>
          <label class="koto-check-item">
            <input v-model="filterIncludeArchived" type="checkbox" />
            <span>包含归档记录</span>
          </label>
          <KotoSelect
            v-model="popoverScope"
            size="xs"
            :options="[
              { label: '全部范围', value: 'all' },
              { label: '仅当前空间', value: 'workspace' },
              { label: '仅我负责', value: 'mine' },
            ]"
          />
        </div>
      </KotoPopover>

      <KotoSegmentedTabs
        v-model="multiChannels"
        multiple
        :min-selected="1"
        :options="[
          { value: 'web', label: 'Web' },
          { value: 'cli', label: 'CLI' },
          { value: 'sdk', label: 'SDK' },
        ]"
      />
    </div>

    <div style="display: flex; flex-direction: column; gap: 0.45rem;">
      <div class="koto-demo-row" style="justify-content: space-between;">
        <span style="font-size: 12px; color: var(--koto-muted);">
          KotoProgressBar（{{ progressIndeterminate ? 'indeterminate 不确定态' : `${progressVal}% 确定态` }}）
        </span>
        <KotoButton size="xs" @click="progressIndeterminate = !progressIndeterminate">
          切换为{{ progressIndeterminate ? '确定进度' : '不确定态' }}
        </KotoButton>
      </div>
      <KotoProgressBar :value="progressVal" :indeterminate="progressIndeterminate" size="sm" />
    </div>

    <KotoLoadingOverlay :loading="overlayLoading" text="局部刷新数据中…">
      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 1rem; border-radius: 8px; border: 1px solid var(--koto-border); background: var(--koto-soft);">
        <div style="font-size: 13px;">
          <strong style="color: var(--koto-ink);">KotoLoadingOverlay（Style A 柔雾遮罩）</strong>
          <div style="font-size: 12px; color: var(--koto-muted); margin-top: 2px;">刷新时保留子内容 DOM 与滚动位置，遮罩底色自动跟随主题变量。</div>
        </div>
        <KotoButton size="xs" variant="primary" @click="triggerOverlayRefresh">触发局部加载 (0.9s)</KotoButton>
      </div>
    </KotoLoadingOverlay>
  </div>

  <KotoModal
    :open="modalOpen"
    title="编辑项目配置"
    subtitle="已设 closeOnBackdrop=false；弹窗内嵌套 KotoSelect 自动高于弹窗层级，按 Esc 逐层退出"
    :close-on-backdrop="false"
    :mobile-placement="modalPlacement"
    @close="modalOpen = false"
    @backdrop-blocked="ui.toast.warning('表单未保存，请点关闭或保存按钮')"
  >
    <div style="display: flex; flex-direction: column; gap: 0.75rem;">
      <p style="margin: 0; font-size: 13px; color: var(--koto-muted);">
        当前移动端展示位置：<strong>{{ modalPlacement }}</strong>。下拉框打开后按 <code>Esc</code> 仅收起下拉框，不关闭当前弹窗。
      </p>
      <KotoSelect v-model="modalRole" :options="modelOptions" size="sm" />
    </div>
    <template #footer>
      <KotoButton size="sm" @click="modalOpen = false">取消</KotoButton>
      <KotoButton size="sm" variant="primary" @click="modalOpen = false; ui.toast.success('保存成功')">保存</KotoButton>
    </template>
  </KotoModal>

  <KotoImageLightbox
    :src="lightboxOpen ? 'https://raw.githubusercontent.com/vuejs/art/master/logo.svg' : null"
    title="Vue Logo.svg"
    download-name="vue-logo.svg"
    @close="lightboxOpen = false"
  />
  <KotoConfirmDialog />
  <KotoToastContainer />
</template>
