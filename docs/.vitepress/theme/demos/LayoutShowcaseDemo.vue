<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Check, Lock, User } from 'lucide-vue-next'
import {
  KotoBadge,
  KotoButton,
  KotoDescriptionGrid,
  KotoDescriptionItem,
  KotoDetailState,
  KotoFilterBar,
  KotoFormActions,
  KotoFormField,
  KotoInput,
  KotoSelect,
  KotoSwitchField,
  KotoTextarea,
  KotoToastContainer,
  useKotoForm,
  useKotoUi,
  type KotoDescriptionVariant,
  type KotoFilterMobileMode,
  type KotoSelectCheckStyle,
} from '../../../../src/ui'

const ui = useKotoUi()

// 1. SwitchField
const enableNotify = ref(true)
const dangerLock = ref(false)

// 2. DescriptionGrid
const descVariant = ref<KotoDescriptionVariant>('card')

// 3. FilterBar & KotoSelect checkStyle 预设
const keyword = ref('')
const statusFilters = ref<string[]>(['doing', 'review'])
const selectCheckStyle = ref<KotoSelectCheckStyle>('checkbox')
const mobileMode = ref<KotoFilterMobileMode>('sheet')
const activeCount = computed(() => (keyword.value.trim() ? 1 : 0) + statusFilters.value.length)
function resetFilters() {
  keyword.value = ''
  statusFilters.value = []
  ui.toast.info('已重置全部筛选条件')
}
const statusOptions = [
  { label: '待处理', value: 'todo' },
  { label: '处理中', value: 'doing' },
  { label: '待验收', value: 'review' },
  { label: '已完成', value: 'done' },
] as const
const checkStylePresets: ReadonlyArray<{ value: KotoSelectCheckStyle; label: string; desc: string }> = [
  { value: 'checkbox', label: 'checkbox', desc: '左侧复选框' },
  { value: 'check', label: 'check', desc: '右侧主色勾' },
  { value: 'check-muted', label: 'check-muted', desc: '右侧浅灰勾' },
]
function toggleStatusOption(val: string) {
  statusFilters.value = statusFilters.value.includes(val)
    ? statusFilters.value.filter((v) => v !== val)
    : [...statusFilters.value, val]
}

// 4. DetailState
const detailState = ref<'skeleton' | 'error' | 'empty' | 'ready'>('skeleton')

// 5. FormActions + KotoInput / KotoTextarea / useKotoForm
const formModel = reactive({
  account: 'alex',
  secret: 'koto-secret-2026',
  note: '支持 autosize 自动增高与清空回缩，以及声明式 useKotoForm 校验。',
})
const { errors: formErrors, validate: validateDemoForm, clearValidate } = useKotoForm(formModel, {
  account: [
    { required: true, message: '请输入账号' },
    { min: 3, max: 20, message: '账号长度需在 3-20 个字符之间' },
  ],
  secret: [
    { required: true, message: '请输入访问密钥' },
    { min: 6, message: '密钥不少于 6 位' },
  ],
  note: { max: 120, message: '备注最多 120 字' },
})
const formDirty = ref(false)
const formSaving = ref(false)
async function simulateSave() {
  if (!(await validateDemoForm())) {
    ui.toast.warning('请先修正标红的表单项')
    return
  }
  formSaving.value = true
  setTimeout(() => {
    formSaving.value = false
    formDirty.value = false
    ui.toast.success('校验通过，表单已保存')
  }, 800)
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <!-- 1. KotoSwitchField -->
    <div class="koto-demo-section-title">
      <span>1. KotoSwitchField：整行可点 vs 高危仅按钮可点</span>
      <KotoBadge tone="primary">clickableRow 可选</KotoBadge>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0.75rem;">
      <KotoSwitchField
        v-model="enableNotify"
        label="开启实时桌面通知（默认整行可点）"
        description="点击标题或卡片空白均可切换，行内链接自动拦截防误触"
      >
        <template #label-extra>
          <a
            href="javascript:void(0)"
            style="font-size: 12px; color: var(--koto-accent-text); text-decoration: underline;"
            @click.prevent="ui.toast.info('点了行内链接，开关未被误切')"
          >
            查看规则
          </a>
        </template>
      </KotoSwitchField>
      <KotoSwitchField
        v-model="dangerLock"
        :clickable-row="false"
        label="清空生产缓存（高危锁定）"
        description="设置 :clickable-row='false'，必须显式点击右侧开关"
      />
    </div>

    <!-- 2. KotoDescriptionGrid / Item -->
    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>2. KotoDescriptionGrid / Item：三变体 + 空值置灰 + 可选一键复制</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="descVariant === 'default' ? 'primary' : 'secondary'" @click="descVariant = 'default'">default</KotoButton>
        <KotoButton size="xs" :variant="descVariant === 'card' ? 'primary' : 'secondary'" @click="descVariant = 'card'">card</KotoButton>
        <KotoButton size="xs" :variant="descVariant === 'inline' ? 'primary' : 'secondary'" @click="descVariant = 'inline'">inline</KotoButton>
      </div>
    </div>
    <KotoDescriptionGrid :columns="3" :variant="descVariant">
      <KotoDescriptionItem label="接口地址" value="https://api.example.com/v1/stream" mono copyable @copied="ui.toast.success('已复制接口地址')" />
      <KotoDescriptionItem label="部署分支" value="release/v0.2" mono copyable @copied="ui.toast.success('已复制分支名')" />
      <KotoDescriptionItem label="负责人" value="guwolf" />
      <KotoDescriptionItem label="备注说明" :value="null" empty-text="暂未填写备注" />
      <KotoDescriptionItem label="告警状态" value="TLS 证书将于 7 天后过期" tone="danger" />
      <KotoDescriptionItem label="开源协议" value="Apache-2.0" />
    </KotoDescriptionGrid>

    <!-- 3. KotoFilterBar -->
    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>3. KotoFilterBar：Esc 清空 + 生效数重置 + 移动端收纳模式</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="mobileMode === 'sheet' ? 'primary' : 'secondary'" @click="mobileMode = 'sheet'">sheet</KotoButton>
        <KotoButton size="xs" :variant="mobileMode === 'collapse' ? 'primary' : 'secondary'" @click="mobileMode = 'collapse'">collapse</KotoButton>
        <KotoButton size="xs" :variant="mobileMode === 'scroll' ? 'primary' : 'secondary'" @click="mobileMode = 'scroll'">scroll</KotoButton>
      </div>
    </div>
    <KotoFilterBar
      v-model="keyword"
      :active-count="activeCount"
      :mobile-mode="mobileMode"
      placeholder="输入关键词（Esc 清空，窄屏自动切为筛选抽屉/折叠/横滑）…"
      @search="ui.toast.info(`触发搜索：${keyword || '全部'}`)"
      @reset="resetFilters"
    >
      <KotoSelect
        v-model="statusFilters"
        multiple
        clearable
        :check-style="selectCheckStyle"
        size="sm"
        placeholder="全部状态"
        style="width: 156px;"
        :options="statusOptions"
      />
    </KotoFilterBar>

    <!-- KotoSelect 三种选中指示器预设并排预览（联动上方筛选框） -->
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0.75rem; padding: 0.75rem; border-radius: 8px; border: 1px solid var(--koto-border-soft); background: var(--koto-soft);">
      <div v-for="preset in checkStylePresets" :key="preset.value">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px;">
          <span style="font-size: 11.5px; color: var(--koto-muted); font-weight: 600;">{{ preset.desc }}（<code>{{ preset.label }}</code>）</span>
          <KotoButton
            size="xs"
            :variant="selectCheckStyle === preset.value ? 'primary' : 'secondary'"
            @click="selectCheckStyle = preset.value"
          >
            {{ selectCheckStyle === preset.value ? '当前' : '应用' }}
          </KotoButton>
        </div>
        <div class="koto-floating-panel koto-select-dropdown" style="position: static; box-shadow: var(--koto-shadow);">
          <div
            v-for="opt in statusOptions"
            :key="`${preset.value}-${opt.value}`"
            :class="['koto-select-option', { 'is-selected': statusFilters.includes(opt.value) }]"
            @click="toggleStatusOption(opt.value)"
          >
            <span
              v-if="preset.value === 'checkbox'"
              :class="['koto-select-checkbox', { 'is-checked': statusFilters.includes(opt.value) }]"
            >
              <Check v-if="statusFilters.includes(opt.value)" :size="11" :stroke-width="3" />
            </span>
            <span class="koto-select-option-label">{{ opt.label }}</span>
            <Check
              v-if="preset.value !== 'checkbox' && statusFilters.includes(opt.value)"
              :size="15"
              :stroke-width="2.6"
              :class="['koto-select-check', { 'koto-select-check--muted': preset.value === 'check-muted' }]"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- 4. KotoDetailState -->
    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>4. KotoDetailState：骨架屏 / 独立错误警示 / 空态引导</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="detailState === 'skeleton' ? 'primary' : 'secondary'" @click="detailState = 'skeleton'">骨架屏</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'error' ? 'primary' : 'secondary'" @click="detailState = 'error'">异常态</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'empty' ? 'primary' : 'secondary'" @click="detailState = 'empty'">空态</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'ready' ? 'primary' : 'secondary'" @click="detailState = 'ready'">正文</KotoButton>
      </div>
    </div>
    <KotoDetailState
      :loading="detailState === 'skeleton'"
      :error="detailState === 'error' ? '上游接口返回 HTTP 502，数据未丢失，请稍后重试。' : ''"
      :empty="detailState === 'empty'"
      empty-title="当前项目下还没有任务"
      empty-description="与异常态视觉清晰分离，并支持透传新建操作按钮。"
      @retry="detailState = 'ready'"
    >
      <template #empty-action>
        <KotoButton size="xs" variant="primary" @click="detailState = 'ready'">+ 新建第一条任务</KotoButton>
      </template>
      <div style="padding: 0.85rem; border-radius: 8px; border: 1px solid var(--koto-border); background: var(--koto-subtle); font-size: 13px;">
        数据加载就绪，骨架屏过渡到正文的视觉高度稳定无闪烁。
      </div>
    </KotoDetailState>

    <!-- 5. KotoInput / KotoTextarea / useKotoForm / KotoFormActions -->
    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>5. KotoInput + KotoTextarea (autosize) + useKotoForm + KotoFormActions</span>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem;">
      <KotoFormField label="账号" required :error="formErrors.account">
        <KotoInput
          v-model.trim="formModel.account"
          size="sm"
          clearable
          :maxlength="20"
          show-count
          :invalid="Boolean(formErrors.account)"
          placeholder="3-20 位字符"
          @update:model-value="formDirty = true"
        >
          <template #prefix><User class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
      <KotoFormField label="访问密钥" required :error="formErrors.secret">
        <KotoInput
          v-model="formModel.secret"
          size="sm"
          show-password
          clearable
          :invalid="Boolean(formErrors.secret)"
          placeholder="至少 6 位"
          @update:model-value="formDirty = true"
        >
          <template #prefix><Lock class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
    </div>
    <KotoFormField label="多行配置说明（autosize 自动增高）" :error="formErrors.note">
      <KotoTextarea
        v-model="formModel.note"
        :autosize="{ minRows: 2, maxRows: 5 }"
        :maxlength="120"
        show-count
        :invalid="Boolean(formErrors.note)"
        placeholder="输入多行内容自动增高，清空立即回缩…"
        @update:model-value="formDirty = true"
      />
    </KotoFormField>
    <KotoFormActions
      :loading="formSaving"
      :dirty="formDirty"
      :hint="formSaving ? '正在提交，取消按钮已自动锁定防误触…' : formDirty ? '有未保存的更改' : '已与服务器同步'"
      :hint-tone="formSaving ? 'accent' : formDirty ? 'warning' : 'success'"
      shortcut-hint="Ctrl+↵"
      @cancel="formDirty = false; clearValidate(); ui.toast.info('已重置表单校验状态')"
      @submit="simulateSave"
    />
  </div>
  <KotoToastContainer />
</template>
