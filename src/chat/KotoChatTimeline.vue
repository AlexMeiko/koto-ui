<script setup lang="ts" generic="T extends Record<string, any>">
import { nextTick, ref, watch } from 'vue'
import { ArrowDown } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    items: T[]
    itemKey?: string
    streaming?: boolean
    stickThreshold?: number
    showScrollToBottom?: boolean
    scrollToBottomLabel?: string
  }>(),
  {
    itemKey: 'id',
    streaming: false,
    stickThreshold: 120,
    showScrollToBottom: true,
    scrollToBottomLabel: '回到底部',
  },
)

const scrollerRef = ref<HTMLElement | null>(null)
const pinnedToBottom = ref(true)

function checkPinned() {
  const el = scrollerRef.value
  if (!el) return
  pinnedToBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight <= props.stickThreshold
}

function scrollToBottom(behavior: ScrollBehavior = 'auto') {
  void nextTick(() => {
    const el = scrollerRef.value
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    pinnedToBottom.value = true
  })
}

watch(
  () => [props.items.length, props.streaming] as const,
  () => {
    if (pinnedToBottom.value) {
      scrollToBottom('auto')
    }
  },
)

defineExpose({
  scrollToBottom,
  scrollerRef,
  pinnedToBottom,
})
</script>

<template>
  <div class="koto-timeline-root">
    <div ref="scrollerRef" class="koto-timeline-scroller" @scroll.passive="checkPinned">
      <slot name="header" />
      <slot v-if="items.length === 0 && !streaming" name="empty" />
      <div v-else class="koto-timeline-list">
        <div
          v-for="(item, index) in items"
          :key="(item[itemKey] as string | number) ?? index"
          class="koto-timeline-item"
        >
          <slot name="message" :item="item" :index="index" />
        </div>
        <slot name="stream" />
      </div>
      <slot name="footer" />
    </div>

    <button
      v-if="showScrollToBottom && !pinnedToBottom && items.length > 0"
      type="button"
      class="koto-timeline-jump"
      @click="scrollToBottom('smooth')"
    >
      <ArrowDown class="koto-icon-xs" />
      <span>{{ scrollToBottomLabel }}</span>
    </button>
  </div>
</template>
