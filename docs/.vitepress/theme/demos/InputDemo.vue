<script setup lang="ts">
import { ref, watch } from 'vue'
import { Lock, Search, User } from 'lucide-vue-next'
import { KotoFormField, KotoInput, KotoTextarea } from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const username = ref('alex')
const password = ref('koto-secret')
const port = ref<number | string>(5173)
const defaultBio = (zh: boolean) =>
  zh
    ? '支持 autosize 自动增高、清空回缩、中文输入法组合态保护与字数统计。'
    : 'Supports autosize growth, clear reset, CJK IME composition safety, and maxlength counter.'
const bioDirty = ref(false)
const bio = ref(defaultBio(isZh.value))
watch(isZh, (zh) => {
  if (!bioDirty.value) bio.value = defaultBio(zh)
})
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. KotoInput：前缀/后缀、清空、密码显隐、字数统计与 .number 修饰符' : '1. KotoInput: Affixes, Clearable, Password Toggle, Counter & Modifiers' }}</span>
    </div>
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.75rem;">
      <KotoFormField :label="isZh ? '用户名（.trim + 字数统计）' : 'Username (.trim + count)'">
        <KotoInput v-model.trim="username" size="sm" clearable :maxlength="24" show-count :placeholder="isZh ? '输入用户名' : 'Enter username'">
          <template #prefix><User class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
      <KotoFormField :label="isZh ? '密码（显隐切换）' : 'Password (showPassword)'">
        <KotoInput v-model="password" size="sm" show-password clearable :placeholder="isZh ? '输入密码' : 'Enter password'">
          <template #prefix><Lock class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
      <KotoFormField :label="isZh ? '端口（.number 数值型）' : 'Port (.number modifier)'">
        <KotoInput v-model.number="port" size="sm" clearable :placeholder="isZh ? '例如 5173' : 'e.g. 5173'">
          <template #prefix><Search class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
    </div>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoTextarea：autosize 自动增高与清空回缩' : '2. KotoTextarea: Autosize Growth & Clear Shrink' }}</span>
    </div>
    <KotoTextarea
      v-model="bio"
      :autosize="{ minRows: 2, maxRows: 6 }"
      :maxlength="200"
      show-count
      :placeholder="isZh ? '输入多行文本自动增高…' : 'Type multiple lines to auto-expand…'"
      @update:model-value="bioDirty = true"
    />
  </div>
</template>
