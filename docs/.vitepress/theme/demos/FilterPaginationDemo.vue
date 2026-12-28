<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  KotoButton,
  KotoFilterBar,
  KotoPagination,
  KotoSelect,
  useKotoUi,
  type KotoFilterMobileMode,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const keyword = ref('')
const statuses = ref<string[]>(['doing', 'review'])
const mobileMode = ref<KotoFilterMobileMode>('sheet')
const page = ref(1)
const activeCount = computed(() => (keyword.value.trim() ? 1 : 0) + statuses.value.length)

const statusOptions = computed(() =>
  isZh.value
    ? [
        { label: '待处理', value: 'todo', searchText: 'pending' },
        { label: '处理中', value: 'doing', searchText: 'running' },
        { label: '待验收', value: 'review', searchText: 'qa' },
        { label: '已完成', value: 'done', searchText: 'finished' },
      ]
    : [
        { label: 'Pending', value: 'todo', searchText: 'backlog' },
        { label: 'In Progress', value: 'doing', searchText: 'running' },
        { label: 'In Review', value: 'review', searchText: 'qa' },
        { label: 'Completed', value: 'done', searchText: 'closed' },
      ],
)

function resetFilters() {
  keyword.value = ''
  statuses.value = []
  ui.toast.info(isZh.value ? '已重置全部筛选条件' : 'All filters reset')
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. KotoFilterBar：Esc 清空 + 生效数重置 + 移动端收纳模式' : '1. KotoFilterBar: Esc Reset + Active Count + Mobile Modes' }}</span>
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
      :placeholder="isZh ? '输入关键词（Esc 清空，窄屏自动收纳）…' : 'Search keywords (Esc clears; adapts on mobile)…'"
      :button-label="isZh ? '搜索' : 'Search'"
      :reset-label="isZh ? '重置' : 'Reset'"
      :filter-title="isZh ? '筛选条件' : 'Filters'"
      :filter-button-label="isZh ? '筛选' : 'Filter'"
      :apply-label="isZh ? '应用筛选' : 'Apply'"
      @search="ui.toast.info(isZh ? `触发搜索：${keyword || '全部'}` : `Search: ${keyword || 'all'}`)"
      @reset="resetFilters"
    >
      <KotoSelect
        v-model="statuses"
        multiple
        searchable
        show-select-all
        clearable
        size="sm"
        style="width: 185px;"
        :placeholder="isZh ? '全部状态' : 'All statuses'"
        :search-placeholder="isZh ? '筛选状态…' : 'Filter status…'"
        :no-match-text="isZh ? '无匹配状态' : 'No matching status'"
        :options="statusOptions"
      />
    </KotoFilterBar>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoPagination：紧凑省略页码 + 跳页输入' : '2. KotoPagination: Compact Ellipsis Pages + Quick Jump' }}</span>
    </div>
    <KotoPagination v-model:page="page" :page-size="20" :total="472" :unit-label="isZh ? '条记录' : 'items'" />
  </div>
</template>
