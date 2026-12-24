<script setup lang="ts" generic="T extends Record<string, any>">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowDown } from 'lucide-vue-next'
import { BOTTOM_STICK_THRESHOLD, createStickToBottomController } from './scrollStick'

const props = withDefaults(
  defineProps<{
    items: T[]
    itemKey?: string
    streaming?: boolean
    showScrollToBottom?: boolean
    scrollToBottomLabel?: string
    /** 判定"贴底"的容差像素，默认 24px */
    stickThreshold?: number
  }>(),
  {
    itemKey: 'id',
    streaming: false,
    showScrollToBottom: true,
    scrollToBottomLabel: '回到底部',
    stickThreshold: BOTTOM_STICK_THRESHOLD,
  },
)

const scrollerRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const pinnedToBottom = ref(true)
let resizeObserver: ResizeObserver | null = null

const stickController = createStickToBottomController({
  threshold: () => props.stickThreshold,
  onStateChange: ({ pinned }) => {
    pinnedToBottom.value = pinned
  },
})

function scrollToBottom(behavior: ScrollBehavior = 'auto') {
  void nextTick(() => {
    if (stickController.isPaused()) return
    stickController.scrollToBottom(behavior)
  })
}

function bindResizeObserver() {
  if (typeof ResizeObserver === 'undefined') return
  resizeObserver?.disconnect()
  resizeObserver = null
  const listEl = listRef.value
  const scrollerEl = scrollerRef.value
  if (!listEl && !scrollerEl) return
  resizeObserver = new ResizeObserver(() => {
    stickController.onContentGrowth()
  })
  if (listEl) resizeObserver.observe(listEl)
  if (scrollerEl) resizeObserver.observe(scrollerEl)
}

watch(scrollerRef, (el) => {
  stickController.attach(el)
})

watch([listRef, scrollerRef], () => bindResizeObserver())

watch(
  () => [props.items.length, props.streaming] as const,
  () => {
    if (pinnedToBottom.value && !stickController.isPaused()) {
      scrollToBottom('auto')
    }
  },
)

onMounted(() => {
  stickController.attach(scrollerRef.value)
  bindResizeObserver()
  if (pinnedToBottom.value && !stickController.isPaused()) stickController.pinNow()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  stickController.destroy()
})

function pauseStick() {
  stickController.pause()
}

function resumeStick() {
  stickController.resume()
}

defineExpose({
  scrollToBottom,
  pauseStick,
  resumeStick,
  scrollerRef,
  pinnedToBottom,
})
</script>

<template>
  <div class="koto-timeline-root">
    <div ref="scrollerRef" class="koto-timeline-scroller">
      <slot name="header" />
      <slot v-if="items.length === 0 && !streaming" name="empty" />
      <div v-else ref="listRef" class="koto-timeline-list">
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
      v-if="showScrollToBottom && !pinnedToBottom && (items.length > 0 || streaming)"
      type="button"
      class="koto-timeline-jump"
      @click="scrollToBottom('smooth')"
    >
      <ArrowDown class="koto-icon-xs" />
      <span>{{ scrollToBottomLabel }}</span>
    </button>
  </div>
</template>
