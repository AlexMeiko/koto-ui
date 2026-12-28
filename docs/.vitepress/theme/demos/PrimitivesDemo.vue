<script setup lang="ts">
import { KotoBadge, KotoButton, KotoCopyCodeBox } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. KotoButton 变体与尺寸' : '1. KotoButton Variants & Sizes' }}</span>
    </div>
    <div class="koto-demo-row">
      <KotoButton size="sm" variant="primary">{{ isZh ? '主按钮' : 'Primary' }}</KotoButton>
      <KotoButton size="sm" variant="secondary">{{ isZh ? '次按钮' : 'Secondary' }}</KotoButton>
      <KotoButton size="sm" variant="ghost">{{ isZh ? '幽灵按钮' : 'Ghost' }}</KotoButton>
      <KotoButton size="sm" variant="danger">{{ isZh ? '危险按钮' : 'Danger' }}</KotoButton>
      <KotoButton size="sm" variant="primary" loading>{{ isZh ? '加载中' : 'Loading' }}</KotoButton>
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoBadge 语义色调' : '2. KotoBadge Semantic Tones' }}</span>
    </div>
    <div class="koto-demo-row">
      <KotoBadge tone="primary">Primary</KotoBadge>
      <KotoBadge tone="info">Info</KotoBadge>
      <KotoBadge tone="success">Success</KotoBadge>
      <KotoBadge tone="warning">Warning</KotoBadge>
      <KotoBadge tone="danger">Danger</KotoBadge>
      <KotoBadge tone="ink">Ink</KotoBadge>
      <KotoBadge tone="gray">Gray</KotoBadge>
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '3. KotoCopyCodeBox 快捷复制命令盒' : '3. KotoCopyCodeBox Quick Copy Snippet' }}</span>
    </div>
    <KotoCopyCodeBox code="pnpm add koto-ui lucide-vue-next" />
  </div>
</template>
