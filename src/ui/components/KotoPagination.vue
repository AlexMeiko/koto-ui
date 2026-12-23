<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import KotoButton from './KotoButton.vue'

const props = withDefaults(
  defineProps<{
    page: number
    pageSize: number
    total: number
    unitLabel?: string
    hideOnSinglePage?: boolean
  }>(),
  { unitLabel: '条', hideOnSinglePage: true },
)

const emit = defineEmits<{ 'update:page': [page: number] }>()

const safeTotal = computed(() => Math.max(0, Number(props.total) || 0))
const safePageSize = computed(() => Math.max(1, Number(props.pageSize) || 20))
const totalPages = computed(() => Math.max(1, Math.ceil(safeTotal.value / safePageSize.value)))
const visible = computed(() => (!props.hideOnSinglePage ? true : safeTotal.value > safePageSize.value))

function go(next: number) {
  if (next < 1 || next > totalPages.value || next === props.page) return
  emit('update:page', next)
}
</script>

<template>
  <nav v-if="visible" aria-label="分页导航" class="koto-pagination">
    <span>共 {{ safeTotal }} {{ unitLabel }} · 第 {{ page }} / {{ totalPages }} 页</span>
    <div class="koto-pagination-btns">
      <KotoButton size="xs" :disabled="page <= 1" @click="go(page - 1)">
        <ChevronLeft class="koto-icon-sm" /> 上一页
      </KotoButton>
      <KotoButton size="xs" :disabled="page >= totalPages" @click="go(page + 1)">
        下一页 <ChevronRight class="koto-icon-sm" />
      </KotoButton>
    </div>
  </nav>
</template>
