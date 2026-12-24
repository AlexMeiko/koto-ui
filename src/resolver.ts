/**
 * unplugin-vue-components 自动按需引入解析器：
 * 在 vite.config.ts 中配置 `Components({ resolvers: [KotoResolver()] })`，
 * 即可在模板里直接使用 <KotoButton /> / <KotoChatAgentBlocks /> / <KotoMarkdownView /> 而无需手写 import。
 */

export interface KotoResolverOptions {
  /** 自定义组件前缀，默认 'Koto' */
  prefix?: string
  /** 是否自动附加引入 `koto-ui/style.css`，默认 true */
  importStyle?: boolean
}

const CHAT_COMPONENTS = new Set(['ChatAgentBlocks', 'ChatAvatar', 'ChatTimeline'])
const MARKDOWN_COMPONENTS = new Set(['MarkdownView'])
const UI_COMPONENTS = new Set([
  'AlertBanner',
  'AppShell',
  'Badge',
  'Button',
  'ConfirmDialog',
  'CopyCodeBox',
  'DataTable',
  'DescriptionGrid',
  'DescriptionItem',
  'DetailState',
  'Drawer',
  'EmptyState',
  'FilterBar',
  'FormActions',
  'FormField',
  'ImageLightbox',
  'Input',
  'LoadingOverlay',
  'Modal',
  'PageHeader',
  'Pagination',
  'Popover',
  'ProgressBar',
  'SearchInput',
  'SegmentedTabs',
  'Select',
  'Switch',
  'SwitchField',
  'TagMultiSelect',
  'Textarea',
  'ToastContainer',
])

export function KotoResolver(options: KotoResolverOptions = {}) {
  const prefix = options.prefix ?? 'Koto'
  const importStyle = options.importStyle ?? true

  return {
    type: 'component' as const,
    resolve: (componentName: string) => {
      if (!componentName.startsWith(prefix)) return undefined
      const shortName = componentName.slice(prefix.length)
      const canonical = `Koto${shortName}`
      const sideEffects = importStyle ? ['koto-ui/style.css'] : undefined

      if (CHAT_COMPONENTS.has(shortName)) {
        return { name: canonical, from: 'koto-ui/chat', sideEffects }
      }
      if (MARKDOWN_COMPONENTS.has(shortName)) {
        return { name: canonical, from: 'koto-ui/markdown', sideEffects }
      }
      if (UI_COMPONENTS.has(shortName)) {
        return { name: canonical, from: 'koto-ui/ui', sideEffects }
      }
      return undefined
    },
  }
}

export default KotoResolver
