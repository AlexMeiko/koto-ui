<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-vue-next'
import KotoButton from './KotoButton.vue'
import KotoSearchInput from './KotoSearchInput.vue'

export interface KotoNavItem {
  key: string
  label: string
  icon?: Component
  badge?: string | number
  group?: string
}

const props = withDefaults(
  defineProps<{
    brand?: string
    items: KotoNavItem[]
    activeKey?: string
    collapsed?: boolean
    searchable?: boolean
    immersive?: boolean
    pageTitle?: string
  }>(),
  {
    brand: 'Koto App',
    activeKey: '',
    collapsed: false,
    searchable: true,
    immersive: false,
    pageTitle: '',
  },
)

const emit = defineEmits<{
  select: [item: KotoNavItem]
  'update:collapsed': [val: boolean]
}>()

const query = ref('')

const groupedItems = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q ? props.items.filter((i) => i.label.toLowerCase().includes(q)) : props.items
  const map = new Map<string, KotoNavItem[]>()
  for (const item of list) {
    const g = item.group || ''
    if (!map.has(g)) map.set(g, [])
    map.get(g)!.push(item)
  }
  return Array.from(map.entries()).map(([group, items]) => ({ group, items }))
})
</script>

<template>
  <div class="koto-shell">
    <aside :class="['koto-shell-sidebar', { 'is-collapsed': collapsed }]">
      <div class="koto-shell-brand">
        <slot name="brand" :collapsed="collapsed">
          <span v-if="!collapsed" class="koto-shell-brand-title">{{ brand }}</span>
        </slot>
        <KotoButton
          size="xs"
          variant="ghost"
          icon
          aria-label="切换侧边栏"
          @click="emit('update:collapsed', !collapsed)"
        >
          <PanelLeftOpen v-if="collapsed" class="koto-icon-md" />
          <PanelLeftClose v-else class="koto-icon-md" />
        </KotoButton>
      </div>

      <div v-if="searchable && !collapsed" style="padding: 0.55rem 0.55rem 0;">
        <KotoSearchInput v-model="query" size="xs" clearable placeholder="筛选菜单…" />
      </div>

      <nav class="koto-shell-nav" aria-label="主导航">
        <template v-for="sec in groupedItems" :key="sec.group || '__root'">
          <div v-if="sec.group && !collapsed" class="koto-shell-group-label">{{ sec.group }}</div>
          <button
            v-for="item in sec.items"
            :key="item.key"
            type="button"
            :title="collapsed ? item.label : undefined"
            :class="['koto-shell-item', { 'is-active': activeKey === item.key }]"
            @click="emit('select', item)"
          >
            <component :is="item.icon" v-if="item.icon" class="koto-icon-md" />
            <span v-if="!collapsed" class="koto-truncate">{{ item.label }}</span>
            <span v-if="!collapsed && item.badge !== undefined && item.badge !== ''" class="koto-shell-item-badge">
              {{ item.badge }}
            </span>
          </button>
        </template>
      </nav>

      <div v-if="$slots['sidebar-footer']" class="koto-shell-footer">
        <slot name="sidebar-footer" :collapsed="collapsed" />
      </div>
    </aside>

    <div class="koto-shell-main">
      <header class="koto-shell-topbar">
        <slot name="topbar-left">
          <span style="font-weight: 600; color: var(--koto-ink, #18181b);">{{ pageTitle }}</span>
        </slot>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <slot name="topbar-right" />
        </div>
      </header>
      <main :class="['koto-shell-content', { 'is-immersive': immersive }]">
        <slot />
      </main>
    </div>
  </div>
</template>
