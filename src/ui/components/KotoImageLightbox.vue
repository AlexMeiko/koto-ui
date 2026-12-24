<script lang="ts">
export interface LightboxImageItem {
  src: string
  title?: string
  downloadName?: string
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif)(?:[?#].*)?$/i

export function isImageAttachment(
  att:
    | {
        is_image?: boolean | null
        kind?: string | null
        name?: string | null
        file_name?: string | null
        url?: string | null
        file_url?: string | null
      }
    | null
    | undefined,
): boolean {
  if (!att) return false
  if (att.is_image || att.kind === 'image') return true
  const probe = att.name || att.file_name || att.url || att.file_url || ''
  return IMAGE_EXT_RE.test(probe)
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-vue-next'
import { useOverlayStack } from '../composables/useOverlayStack'

const props = withDefaults(
  defineProps<{
    src?: string | null
    title?: string
    downloadName?: string
    images?: LightboxImageItem[]
    initialIndex?: number
    showDownload?: boolean
    downloadLabel?: string
  }>(),
  {
    src: null,
    title: '大图预览',
    downloadName: '',
    images: () => [],
    initialIndex: 0,
    showDownload: true,
    downloadLabel: '下载',
  },
)

const emit = defineEmits<{
  close: []
}>()

const currentIdx = ref(0)

const gallery = computed<LightboxImageItem[]>(() => {
  if (props.images && props.images.length > 0) {
    return props.images.filter((item) => Boolean(item?.src))
  }
  if (props.src) {
    return [{ src: props.src, title: props.title, downloadName: props.downloadName }]
  }
  return []
})

const isOpen = computed(() => gallery.value.length > 0)

const activeItem = computed<LightboxImageItem | null>(() => {
  if (!gallery.value.length) return null
  const idx = Math.max(0, Math.min(currentIdx.value, gallery.value.length - 1))
  return gallery.value[idx] || null
})

const activeSrc = computed(() => activeItem.value?.src || '')
const activeTitle = computed(() => activeItem.value?.title || props.title || '大图预览')
const activeDownloadName = computed(() => activeItem.value?.downloadName || activeItem.value?.title || props.downloadName || '')
const hasMultiple = computed(() => gallery.value.length > 1)

function prevImage() {
  if (!hasMultiple.value) return
  currentIdx.value = (currentIdx.value - 1 + gallery.value.length) % gallery.value.length
}

function nextImage() {
  if (!hasMultiple.value) return
  currentIdx.value = (currentIdx.value + 1) % gallery.value.length
}

function onKeydown(e: KeyboardEvent) {
  if (!isOpen.value || !isTop.value) return
  if (e.key === 'ArrowLeft') prevImage()
  else if (e.key === 'ArrowRight') nextImage()
}

const { zIndex, isTop } = useOverlayStack(() => isOpen.value, () => emit('close'), { lockScroll: true })

watch(
  () => [isOpen.value, props.initialIndex, props.src, props.images?.length] as const,
  ([open, initIdx]) => {
    if (open) {
      const maxIdx = Math.max(0, gallery.value.length - 1)
      currentIdx.value = Math.max(0, Math.min(initIdx || 0, maxIdx))
    }
    if (typeof window === 'undefined') return
    if (open) window.addEventListener('keydown', onKeydown)
    else window.removeEventListener('keydown', onKeydown)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && activeSrc"
      role="dialog"
      aria-modal="true"
      :aria-label="activeTitle"
      data-testid="koto-image-lightbox"
      class="koto-lightbox-backdrop"
      :style="{ zIndex }"
      @click.self="emit('close')"
    >
      <div class="koto-lightbox-bar">
        <div class="koto-lightbox-meta">
          <span class="koto-lightbox-title">{{ activeTitle }}</span>
          <span v-if="hasMultiple" class="koto-lightbox-counter">
            {{ currentIdx + 1 }} / {{ gallery.length }}
          </span>
        </div>
        <div class="koto-lightbox-actions">
          <a
            v-if="showDownload"
            :href="activeSrc"
            :download="activeDownloadName || true"
            rel="noopener noreferrer"
            data-testid="koto-image-lightbox-download"
            class="koto-lightbox-btn"
            title="下载原图"
            @click.stop
          >
            <Download class="koto-icon-sm" />
            <span>{{ downloadLabel }}</span>
          </a>
          <button
            type="button"
            aria-label="关闭大图预览"
            data-testid="koto-image-lightbox-close"
            class="koto-lightbox-btn koto-lightbox-btn-icon"
            @click="emit('close')"
          >
            <X class="koto-icon-md" />
          </button>
        </div>
      </div>

      <div class="koto-lightbox-stage">
        <button
          v-if="hasMultiple"
          type="button"
          aria-label="上一张图片"
          class="koto-lightbox-nav koto-lightbox-nav-prev"
          @click.stop="prevImage"
        >
          <ChevronLeft class="koto-icon-lg" />
        </button>

        <img
          :src="activeSrc"
          :alt="activeTitle"
          class="koto-lightbox-img"
          @click.stop
        />

        <button
          v-if="hasMultiple"
          type="button"
          aria-label="下一张图片"
          class="koto-lightbox-nav koto-lightbox-nav-next"
          @click.stop="nextImage"
        >
          <ChevronRight class="koto-icon-lg" />
        </button>
      </div>
    </div>
  </Teleport>
</template>
