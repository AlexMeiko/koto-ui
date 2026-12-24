<script setup lang="ts">
import { computed, type CSSProperties } from 'vue'
import { Bot } from 'lucide-vue-next'
import { getInitial } from '../core/format'
import type { ChatAvatarData } from './types'

const props = withDefaults(
  defineProps<{
    avatar?: ChatAvatarData | null
    name?: string
    /** 预设尺寸或自定义像素尺寸 */
    size?: 'xs' | 'sm' | 'md' | 'lg' | number
    /**
     * 外框圆角形状：'rounded'（圆角矩形，默认）| 'circle'（正圆形）。
     * 与 `avatar.shape`（语义形态 'agent' | 'group'）职责区分。
     */
    shape?: 'rounded' | 'circle'
    isAgent?: boolean
    active?: boolean
  }>(),
  {
    avatar: null,
    name: '',
    size: 'md',
    shape: 'rounded',
    isAgent: false,
    active: false,
  },
)

function toneIndex(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0
  }
  return h % 5
}

const initialText = computed(() => props.avatar?.initial || getInitial(props.name, '?'))
const isAgentMode = computed(() => props.isAgent || props.avatar?.shape === 'agent')
const groupMembers = computed(() =>
  props.avatar?.shape === 'group' && Array.isArray(props.avatar.members)
    ? props.avatar.members.slice(0, 4)
    : [],
)
const toneClass = computed(() =>
  props.active ? 'is-active' : isAgentMode.value ? 'is-agent' : `is-tone-${toneIndex(props.name || initialText.value)}`,
)
const validNumericSize = computed(() => typeof props.size === 'number' && Number.isFinite(props.size) && props.size > 0)
const sizeClass = computed(() =>
  typeof props.size === 'string' ? `koto-avatar--${props.size}` : validNumericSize.value ? '' : 'koto-avatar--md',
)
const shapeClass = computed(() => (props.shape === 'circle' ? 'koto-avatar--circle' : ''))
const customSizeStyle = computed<CSSProperties | undefined>(() => {
  if (!validNumericSize.value) return undefined
  const px = Math.max(12, Math.round(props.size as number))
  return {
    width: `${px}px`,
    height: `${px}px`,
    fontSize: `${Math.max(10, Math.round(px * 0.42))}px`,
    ...(props.shape === 'circle' ? {} : { borderRadius: `${Math.max(4, Math.round(px * 0.2))}px` }),
  }
})
</script>

<template>
  <span :class="['koto-avatar', sizeClass, shapeClass, toneClass]" :style="customSizeStyle">
    <img v-if="avatar?.image" :src="avatar.image" :alt="name" class="koto-avatar-img" />
    <span v-else-if="groupMembers.length > 1" class="koto-avatar-grid">
      <span v-for="(m, i) in groupMembers" :key="i" class="koto-avatar-cell">
        <img v-if="m.image || m.avatar" :src="(m.image || m.avatar)!" :alt="m.name || ''" class="koto-avatar-img" />
        <span v-else>{{ m.initial || getInitial(m.name) }}</span>
      </span>
    </span>
    <slot v-else name="icon">
      <Bot v-if="isAgentMode" class="koto-icon-md" />
      <span v-else>{{ initialText }}</span>
    </slot>
  </span>
</template>
