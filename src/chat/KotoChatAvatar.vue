<script setup lang="ts">
import { computed } from 'vue'
import { Bot } from 'lucide-vue-next'
import { getInitial } from '../core/format'
import type { ChatAvatarData } from './types'

const props = withDefaults(
  defineProps<{
    avatar?: ChatAvatarData | null
    name?: string
    size?: 'xs' | 'sm' | 'md' | 'lg'
    isAgent?: boolean
    active?: boolean
  }>(),
  {
    avatar: null,
    name: '',
    size: 'md',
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
</script>

<template>
  <span :class="['koto-avatar', `koto-avatar--${size}`, toneClass]">
    <img v-if="avatar?.image" :src="avatar.image" :alt="name" class="koto-avatar-img" />
    <span v-else-if="groupMembers.length > 1" class="koto-avatar-grid">
      <span v-for="(m, i) in groupMembers" :key="i" class="koto-avatar-cell">
        <img v-if="m.image || m.avatar" :src="(m.image || m.avatar)!" :alt="m.name || ''" class="koto-avatar-img" />
        <span v-else>{{ m.initial || getInitial(m.name) }}</span>
      </span>
    </span>
    <Bot v-else-if="isAgentMode" class="koto-icon-md" />
    <span v-else>{{ initialText }}</span>
  </span>
</template>
