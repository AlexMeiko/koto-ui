<script setup lang="ts">
import { useData, useRoute, useRouter } from 'vitepress'
import { useDocsLang } from '../composables/useDocsLang'

defineProps<{
  block?: boolean
}>()

const { site } = useData()
const isZh = useDocsLang()
const route = useRoute()
const router = useRouter()

function toggleLanguage() {
  const base = site.value.base.replace(/\/$/, '')
  const rawPath = route.path.startsWith(base) ? route.path.slice(base.length) || '/' : route.path
  let targetRel: string
  if (isZh.value) {
    targetRel = rawPath.replace(/^\/zh(?=\/|$)/, '') || '/'
  } else {
    targetRel = rawPath === '/' ? '/zh/' : `/zh${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`
  }
  const suffix = typeof window !== 'undefined' ? `${window.location.search}${window.location.hash}` : ''
  void router.go(`${base}${targetRel}${suffix}`)
}
</script>

<template>
  <div :class="['koto-lang-switch-wrap', { 'is-block': block }]">
    <button
      type="button"
      role="switch"
      :aria-checked="isZh"
      :aria-label="isZh ? 'Switch language to English' : '切换语言为简体中文'"
      :title="isZh ? 'Switch to English' : '切换为简体中文'"
      :class="['koto-lang-switch', { 'is-zh': isZh }]"
      @click="toggleLanguage"
    >
      <span class="koto-lang-switch-thumb" aria-hidden="true" />
      <span :class="['koto-lang-switch-opt', { 'is-active': !isZh }]">EN</span>
      <span :class="['koto-lang-switch-opt', { 'is-active': isZh }]">中</span>
    </button>
  </div>
</template>
