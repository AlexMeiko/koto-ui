import type { App, Component, InjectionKey, Plugin } from 'vue'
import type { KotoHttpClient } from '../core/http'
import type { MermaidConfig } from '../markdown/mermaid'

export type SFCWithInstall<T> = T & Plugin

export interface KotoUiConfig {
  /** 全局组件注册前缀，默认 'Koto'（如 <KotoButton>） */
  prefix?: string
  /** 可选：全局弹层基准 z-index（有限非负整数，默认 1000） */
  baseZIndex?: number
  /** 可选：注入统一 HTTP 客户端 */
  http?: KotoHttpClient
  /** 可选：全局 Mermaid 配置 */
  mermaid?: MermaidConfig
  /** 可选：全局 Markdown 链接拦截器 */
  linkInterceptor?: (href: string, anchor: HTMLAnchorElement, ev: MouseEvent) => boolean | void
}

export const KOTO_CONFIG_KEY: InjectionKey<KotoUiConfig> = Symbol('koto-ui-config')

export function withInstall<T extends Component>(comp: T, name: string): SFCWithInstall<T> {
  const c = comp as SFCWithInstall<T> & { name?: string }
  c.name = name
  c.install = (app: App) => {
    app.component(name, c)
  }
  return c
}
