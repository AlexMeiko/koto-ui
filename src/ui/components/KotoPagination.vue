<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import KotoButton from './KotoButton.vue'

const props = withDefaults(
  defineProps<{
    page: number
    pageSize: number
    total: number
    unitLabel?: string
    hideOnSinglePage?: boolean
    /** 是否展示紧凑数字页码按钮（默认 true） */
    showPages?: boolean
    /** 是否展示快捷跳页输入框；留空时总页数 >= 5 自动显示 */
    showJump?: boolean
  }>(),
  {
    unitLabel: '条',
    hideOnSinglePage: true,
    showPages: true,
    showJump: undefined,
  },
)

const emit = defineEmits<{ 'update:page': [page: number] }>()

const jumpDraft = ref<string | number>('')
const safeTotal = computed(() => Math.max(0, Number(props.total) || 0))
const safePageSize = computed(() => Math.max(1, Number(props.pageSize) || 20))
const totalPages = computed(() => Math.max(1, Math.ceil(safeTotal.value / safePageSize.value)))
const visible = computed(() => (!props.hideOnSinglePage ? true : safeTotal.value > safePageSize.value))
const resolvedShowJump = computed(() =>
  props.showJump !== undefined ? props.showJump : totalPages.value >= 5,
)

const pageTokens = computed<Array<number | 'ellipsis'>>(() => {
  const total = totalPages.value
  const current = Math.min(Math.max(1, props.page), total)
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }
  const set = new Set<number>([1, total, current - 1, current, current + 1])
  const sorted = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const out: Array<number | 'ellipsis'> = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('ellipsis')
    out.push(sorted[i])
  }
  return out
})

function go(next: number) {
  const clamped = Math.min(Math.max(1, next), totalPages.value)
  if (clamped === props.page) return
  emit('update:page', clamped)
}

function submitJump() {
  const n = Number.parseInt(String(jumpDraft.value ?? '').trim(), 10)
  if (!Number.isFinite(n)) return
  go(n)
  jumpDraft.value = ''
}
</script>

<template>
  <nav v-if="visible" aria-label="分页导航" class="koto-pagination">
    <span class="koto-pagination-summary">共 {{ safeTotal }} {{ unitLabel }} · 第 {{ page }} / {{ totalPages }} 页</span>
    <div class="koto-pagination-controls">
      <div class="koto-pagination-btns">
        <KotoButton size="xs" :disabled="page <= 1" aria-label="上一页" @click="go(page - 1)">
          <ChevronLeft class="koto-icon-sm" />
          <span v-if="!showPages">上一页</span>
        </KotoButton>

        <template v-if="showPages">
          <template v-for="(token, idx) in pageTokens" :key="`${token}-${idx}`">
            <span v-if="token === 'ellipsis'" class="koto-pagination-ellipsis">…</span>
            <KotoButton
              v-else
              size="xs"
              :variant="token === page ? 'primary' : 'secondary'"
              class="koto-pagination-num"
              :aria-current="token === page ? 'page' : undefined"
              @click="go(token)"
            >
              {{ token }}
            </KotoButton>
          </template>
        </template>

        <KotoButton size="xs" :disabled="page >= totalPages" aria-label="下一页" @click="go(page + 1)">
          <span v-if="!showPages">下一页</span>
          <ChevronRight class="koto-icon-sm" />
        </KotoButton>
      </div>

      <label v-if="resolvedShowJump" class="koto-pagination-jump">
        <span>跳至</span>
        <input
          v-model="jumpDraft"
          type="number"
          :min="1"
          :max="totalPages"
          placeholder="页"
          class="koto-input koto-input--xs koto-pagination-jump-input"
          @keydown.enter.prevent="submitJump"
        />
        <KotoButton size="xs" variant="secondary" @click="submitJump">GO</KotoButton>
      </label>
    </div>
  </nav>
</template>
