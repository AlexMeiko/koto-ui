import type { App, Plugin } from 'vue'
import * as Core from './core'
import * as Theme from './theme'
import * as Markdown from './markdown'
import * as Chat from './chat'
import * as Ui from './ui'
import { KotoResolver } from './resolver'
import { withInstall, type KotoUiConfig } from './ui/install'

export * from './core'
export * from './theme'
export * from './markdown'
export * from './chat'
export * from './ui'
export type { KotoSortOrder, KotoTableSort } from './core'
export { KotoResolver }

const KotoMarkdownViewInstalled = withInstall(Markdown.KotoMarkdownView, 'KotoMarkdownView')
const KotoChatAgentBlocksInstalled = withInstall(Chat.KotoChatAgentBlocks, 'KotoChatAgentBlocks')
const KotoChatAvatarInstalled = withInstall(Chat.KotoChatAvatar, 'KotoChatAvatar')
const KotoChatTimelineInstalled = withInstall(Chat.KotoChatTimeline, 'KotoChatTimeline')

/**
 * 完整插件注册：一次性注册 UI + Markdown + Chat 全部组件（默认前缀 Koto）。
 */
export function createKoto(options: KotoUiConfig = {}): Plugin {
  const uiPlugin = Ui.createKotoUI(options)
  return {
    install(app: App) {
      const prefix = options.prefix ?? 'Koto'
      app.use(uiPlugin)
      app.component(`${prefix}MarkdownView`, KotoMarkdownViewInstalled)
      app.component(`${prefix}ChatAgentBlocks`, KotoChatAgentBlocksInstalled)
      app.component(`${prefix}ChatAvatar`, KotoChatAvatarInstalled)
      app.component(`${prefix}ChatTimeline`, KotoChatTimelineInstalled)
    },
  }
}

const KotoDefault: Plugin = createKoto()
export default KotoDefault
export { Core, Theme, Markdown, Chat, Ui }
