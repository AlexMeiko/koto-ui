import { ref, watch } from 'vue'

export type KotoThemeMode = 'light' | 'dark'
export type KotoLayoutMode = 'flat' | 'inset'
export type KotoUiScale = 90 | 100 | 110 | 120

export const KOTO_SCALE_OPTIONS: ReadonlyArray<{ value: KotoUiScale; label: string; hint: string }> = [
  { value: 90, label: '90%', hint: '紧凑' },
  { value: 100, label: '100%', hint: '标准' },
  { value: 110, label: '110%', hint: '舒适' },
  { value: 120, label: '120%', hint: '偏大' },
]

export interface KotoThemeOptions {
  storagePrefix?: string
  defaultTheme?: KotoThemeMode
  defaultLayout?: KotoLayoutMode
  defaultScale?: KotoUiScale
  /** 是否同时同步 html.dark / data-theme 以协同 Element Plus / Tailwind 暗色模式 */
  syncHostDarkClass?: boolean
}

function parseScale(raw: string | null, fallback: KotoUiScale): KotoUiScale {
  const num = Number(raw)
  if (num === 90 || num === 100 || num === 110 || num === 120) return num
  return fallback
}

export function createKotoTheme(opts: KotoThemeOptions = {}) {
  const prefix = opts.storagePrefix || 'koto'
  const THEME_KEY = `${prefix}-theme`
  const LAYOUT_KEY = `${prefix}-layout`
  const SCALE_KEY = `${prefix}-scale`
  const SIDEBAR_KEY = `${prefix}-sidebar-collapsed`
  const syncHost = opts.syncHostDarkClass ?? true

  const readStorage = (key: string): string | null => {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
    } catch {
      return null
    }
  }
  const writeStorage = (key: string, value: string) => {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
    } catch {
      // ignore
    }
  }

  const savedTheme = readStorage(THEME_KEY)
  const theme = ref<KotoThemeMode>(
    savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (opts.defaultTheme ?? 'light'),
  )
  const savedLayout = readStorage(LAYOUT_KEY)
  const layout = ref<KotoLayoutMode>(
    savedLayout === 'flat' || savedLayout === 'inset' ? savedLayout : (opts.defaultLayout ?? 'inset'),
  )
  const scale = ref<KotoUiScale>(parseScale(readStorage(SCALE_KEY), opts.defaultScale ?? 100))
  const sidebarCollapsed = ref<boolean>(readStorage(SIDEBAR_KEY) === '1')

  function applyDom() {
    if (typeof document === 'undefined') return
    const el = document.documentElement
    if (theme.value === 'dark') {
      el.setAttribute('data-koto-theme', 'dark')
      if (syncHost) {
        el.setAttribute('data-theme', 'dark')
        el.classList.add('dark')
      }
    } else {
      el.removeAttribute('data-koto-theme')
      if (syncHost) {
        el.removeAttribute('data-theme')
        el.classList.remove('dark')
      }
    }
    el.setAttribute('data-koto-layout', layout.value)
    el.setAttribute('data-koto-scale', String(scale.value))
    el.style.setProperty('--koto-scale', String(scale.value / 100))
  }

  watch(theme, (val) => {
    writeStorage(THEME_KEY, val)
    applyDom()
  }, { immediate: true })

  watch(layout, (val) => {
    writeStorage(LAYOUT_KEY, val)
    applyDom()
  }, { immediate: true })

  watch(scale, (val) => {
    writeStorage(SCALE_KEY, String(val))
    applyDom()
  }, { immediate: true })

  watch(sidebarCollapsed, (val) => {
    writeStorage(SIDEBAR_KEY, val ? '1' : '0')
  })

  function setTheme(next: KotoThemeMode) {
    theme.value = next
  }
  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }
  function setLayout(next: KotoLayoutMode) {
    layout.value = next
  }
  function setScale(next: KotoUiScale) {
    scale.value = next
  }
  function cycleScale() {
    const list: KotoUiScale[] = [90, 100, 110, 120]
    scale.value = list[(list.indexOf(scale.value) + 1) % list.length]
  }
  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  return {
    theme,
    layout,
    scale,
    sidebarCollapsed,
    setTheme,
    toggleTheme,
    setLayout,
    setScale,
    cycleScale,
    toggleSidebar,
    applyDom,
  }
}

export type KotoThemeController = ReturnType<typeof createKotoTheme>

let defaultController: KotoThemeController | null = null

export function useKotoTheme(opts?: KotoThemeOptions): KotoThemeController {
  if (!defaultController) {
    defaultController = createKotoTheme(opts)
  }
  return defaultController
}

export function isDocumentDark(): boolean {
  if (typeof document === 'undefined') return false
  const el = document.documentElement
  return (
    el.getAttribute('data-koto-theme') === 'dark'
    || el.getAttribute('data-theme') === 'dark'
    || el.classList.contains('dark')
  )
}
