<script setup lang="ts">
import { ref } from 'vue'
import {
  KotoButton,
  KotoDescriptionGrid,
  KotoDescriptionItem,
  KotoDetailState,
  useKotoUi,
  type KotoDescriptionVariant,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const descVariant = ref<KotoDescriptionVariant>('card')
const detailState = ref<'skeleton' | 'error' | 'empty' | 'ready'>('skeleton')
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div class="koto-demo-section-title">
      <span>{{ isZh ? '1. KotoDescriptionGrid / Item：三变体 + 空值置灰 + 一键复制' : '1. KotoDescriptionGrid / Item: 3 Variants + Muted Empty + Copyable' }}</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="descVariant === 'default' ? 'primary' : 'secondary'" @click="descVariant = 'default'">default</KotoButton>
        <KotoButton size="xs" :variant="descVariant === 'card' ? 'primary' : 'secondary'" @click="descVariant = 'card'">card</KotoButton>
        <KotoButton size="xs" :variant="descVariant === 'inline' ? 'primary' : 'secondary'" @click="descVariant = 'inline'">inline</KotoButton>
      </div>
    </div>

    <KotoDescriptionGrid :columns="3" :variant="descVariant">
      <KotoDescriptionItem :label="isZh ? '接口地址' : 'Endpoint'" value="https://api.example.com/v1/stream" mono copyable @copied="ui.toast.success(isZh ? '已复制接口地址' : 'Endpoint copied')" />
      <KotoDescriptionItem :label="isZh ? '发布分支' : 'Branch'" value="release/v0.5" mono copyable @copied="ui.toast.success(isZh ? '已复制分支名' : 'Branch copied')" />
      <KotoDescriptionItem :label="isZh ? '维护者' : 'Maintainer'" value="guwolf" />
      <KotoDescriptionItem :label="isZh ? '备注说明' : 'Notes'" :value="null" :empty-text="isZh ? '暂未填写备注' : 'No notes yet'" />
      <KotoDescriptionItem :label="isZh ? '告警状态' : 'Alert'" :value="isZh ? 'TLS 证书将于 7 天后过期' : 'TLS certificate expires in 7 days'" tone="danger" />
      <KotoDescriptionItem :label="isZh ? '开源协议' : 'License'" value="Apache-2.0" />
    </KotoDescriptionGrid>

    <div class="koto-demo-section-title" style="padding-top: 0.5rem; border-top: 1px solid var(--koto-border-soft);">
      <span>{{ isZh ? '2. KotoDetailState：骨架屏 / 独立错误警示 / 空态引导' : '2. KotoDetailState: Skeleton / Error Banner / Empty State' }}</span>
      <div class="koto-demo-row">
        <KotoButton size="xs" :variant="detailState === 'skeleton' ? 'primary' : 'secondary'" @click="detailState = 'skeleton'">{{ isZh ? '骨架屏' : 'Skeleton' }}</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'error' ? 'primary' : 'secondary'" @click="detailState = 'error'">{{ isZh ? '异常态' : 'Error' }}</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'empty' ? 'primary' : 'secondary'" @click="detailState = 'empty'">{{ isZh ? '空态' : 'Empty' }}</KotoButton>
        <KotoButton size="xs" :variant="detailState === 'ready' ? 'primary' : 'secondary'" @click="detailState = 'ready'">{{ isZh ? '正文' : 'Ready' }}</KotoButton>
      </div>
    </div>

    <KotoDetailState
      :loading="detailState === 'skeleton'"
      :loading-text="isZh ? '加载中…' : 'Loading…'"
      :error="detailState === 'error' ? (isZh ? '上游接口返回 HTTP 502，数据未丢失，请稍后重试。' : 'Upstream returned HTTP 502. No data lost; please retry.') : ''"
      :error-title="isZh ? '加载失败' : 'Failed to load'"
      :retry-label="isZh ? '重新加载' : 'Retry'"
      :empty="detailState === 'empty'"
      :empty-title="isZh ? '当前还没有记录' : 'No records yet'"
      :empty-description="isZh ? '与错误警示视觉分离，支持通过插槽引导新建操作。' : 'Visually distinct from error state with a custom action slot.'"
      @retry="detailState = 'ready'"
    >
      <template #empty-action>
        <KotoButton size="xs" variant="primary" @click="detailState = 'ready'">
          {{ isZh ? '+ 新建第一条记录' : '+ Create Record' }}
        </KotoButton>
      </template>
      <div style="padding: 0.85rem; border-radius: 8px; border: 1px solid var(--koto-border); background: var(--koto-subtle); font-size: 13px;">
        {{ isZh ? '数据加载就绪，骨架屏到正文的过渡高度稳定无闪烁。' : 'Content ready — smooth transition from skeleton without layout shift.' }}
      </div>
    </KotoDetailState>
  </div>
</template>
