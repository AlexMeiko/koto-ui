<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  KotoBadge,
  KotoButton,
  KotoDescriptionGrid,
  KotoDescriptionItem,
  KotoDetailState,
  KotoFilterBar,
  KotoFormActions,
  KotoSwitchField,
  KotoToastContainer,
  useKotoUi,
  type KotoDescriptionVariant,
  type KotoFilterMobileMode,
} from '../../../../src/ui'

const ui = useKotoUi()

// 1. SwitchField
const enableNotify = ref(true)
const dangerLock = ref(false)

// 2. DescriptionGrid
const descVariant = ref<KotoDescriptionVariant>('card')

// 3. FilterBar
const keyword = ref('')
const statusFilter = ref('')
const mobileMode = ref<KotoFilterMobileMode>('sheet')
const activeCount = computed(() => (keyword.value.trim() ? 1 : 0) + (statusFilter.value ? 1 : 0))
function resetFilters() {
  keyword.value = ''
  statusFilter.value = ''
  ui.toast.info('已重置全部筛选条件')
}

// 4. DetailState
const detailState = ref<'skeleton' | 'error' | 'empty' | 'ready'>('skeleton')

// 5. FormActions
const formNote = ref('Release v0.2 · 通用配置说明')
const formDirty = ref(false)
const formSaving = ref(false)
function simulateSave() {
  formSaving.value = true
  setTimeout(() => {
    formSaving.value = false
    formDirty.value = false
    ui.toast.success('表单已保存')
  }, 900)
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
      <select v-model="statusFilter" class="koto-input koto-input--sm" style="width: auto; padding-left: 10px;">
        <option value="">全部状态</option>
        <option value="doing">处理中</option>
        <option value="done">已完成</option>
      </select>
    </KotoFilterBar>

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

    <!-- 5. KotoFormActions -->
    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>5. KotoFormActions：保存中自动锁取消 + 移动端零跳动</span>
    </div>
    <input
      v-model="formNote"
      type="text"
      class="koto-input koto-input--sm"
      style="padding-left: 10px;"
      @input="formDirty = true"
    />
    <KotoFormActions
      :loading="formSaving"
      :dirty="formDirty"
      :hint="formSaving ? '正在提交，取消按钮已自动锁定防误触…' : formDirty ? '有未保存的更改' : '已与服务器同步'"
      :hint-tone="formSaving ? 'accent' : formDirty ? 'warning' : 'success'"
      shortcut-hint="Ctrl+↵"
      @cancel="formDirty = false; ui.toast.info('已取消修改')"
      @submit="simulateSave"
    />
  </div>
  <KotoToastContainer />
</template>
