<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  KotoBadge,
  KotoSegmentedTabs,
  KotoSwitchField,
  KotoTagMultiSelect,
  useKotoUi,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const enableNotify = ref(true)
const dangerLock = ref(false)
const singleView = ref('list')
const multiChannels = ref<string[]>(['web', 'cli'])
const tags = ref<Array<number | string>>([1, 3])

const tagOptions = computed(() =>
  isZh.value
    ? [
        { id: 1, label: 'Vue 3', searchText: 'vue' },
        { id: 2, label: '可搜索下拉', searchText: 'select' },
        { id: 3, label: '零侵入换肤', searchText: 'theme skin' },
        { id: 4, label: 'Shiki + KaTeX', searchText: 'markdown' },
        { id: 5, label: 'Agent SSE 流式协议', searchText: 'sse chat' },
      ]
    : [
        { id: 1, label: 'Vue 3', searchText: 'vue' },
        { id: 2, label: 'Searchable Select', searchText: 'select' },
        { id: 3, label: 'Zero-Invasion Theming', searchText: 'skin' },
        { id: 4, label: 'Shiki + KaTeX', searchText: 'markdown' },
        { id: 5, label: 'Agent SSE Protocol', searchText: 'chat' },
      ],
)
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. KotoSwitchField：整行可点 vs 高危仅按钮可点' : '1. KotoSwitchField: Full-Row Click vs Guarded Switch-Only' }}</span>
      <KotoBadge tone="primary">clickableRow</KotoBadge>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 0.75rem;">
      <KotoSwitchField
        v-model="enableNotify"
        :label="isZh ? '开启桌面通知（整行可点）' : 'Desktop notifications (row-clickable)'"
        :description="isZh ? '行内链接自动拦截防误触' : 'Inline links stop propagation cleanly'"
      >
        <template #label-extra>
          <a
            href="javascript:void(0)"
            style="font-size: 12px; color: var(--koto-accent-text); text-decoration: underline;"
            @click.prevent="ui.toast.info(isZh ? '点击行内链接未触发开关' : 'Link clicked without toggling switch')"
          >
            {{ isZh ? '查看规则' : 'Rules' }}
          </a>
        </template>
      </KotoSwitchField>
      <KotoSwitchField
        v-model="dangerLock"
        :clickable-row="false"
        :label="isZh ? '清空生产缓存（高危锁定）' : 'Purge production cache (guarded)'"
        :description="isZh ? ':clickable-row=false 仅开关本身可点' : 'Requires direct click on the switch'"
      />
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoSegmentedTabs：单选与多选（minSelected）' : '2. KotoSegmentedTabs: Single & Multi-Select (minSelected)' }}</span>
    </div>
    <div class="koto-demo-row" style="gap: 1rem;">
      <KotoSegmentedTabs
        v-model="singleView"
        :options="[
          { value: 'list', label: isZh ? '列表' : 'List' },
          { value: 'board', label: isZh ? '看板' : 'Board' },
          { value: 'timeline', label: isZh ? '时间线' : 'Timeline' },
        ]"
      />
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

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '3. KotoTagMultiSelect：搜索回车秒选 + 已选区快删' : '3. KotoTagMultiSelect: Search-and-Enter + Selected Bar' }}</span>
    </div>
    <KotoTagMultiSelect
      v-model="tags"
      :search-placeholder="isZh ? '输入关键词快速筛选，回车切换首项…' : 'Filter tags, press Enter to toggle first match…'"
      :no-match-text="isZh ? '未找到匹配项' : 'No matching tags'"
      :empty-text="isZh ? '暂无可选项' : 'No options'"
      :unit="isZh ? '项' : 'items'"
      :options="tagOptions"
    />
  </div>
</template>
