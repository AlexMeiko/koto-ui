/**
 * 可插拔 Mermaid 渲染器（纯 TS）：
 * - 支持直接注入 ESM `mermaid` 实例（如 `guchat-frontend` 已装 `mermaid` npm 包），或配置本地离线脚本路径；
 * - 未配置时静默保留源码块，零外部 CDN 强依赖。
 */

export const MERMAID_SOURCE_RE =
  /^(?:%%\{init|flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|erDiagram|classDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart|sankey-beta|xychart-beta)\b/

export interface MermaidRenderResult {
  svg: string
  bindFunctions?: (element: Element) => void
}

export interface MermaidLike {
  initialize: (config: Record<string, unknown>) => void
  render?: (id: string, text: string) => Promise<MermaidRenderResult | string> | MermaidRenderResult | string
  run?: (options: { nodes: HTMLElement[]; suppressErrors?: boolean }) => Promise<void>
}

export interface MermaidConfig {
  /** 直接注入的 mermaid 实例或异步加载器（例如 `() => import('mermaid').then(m => m.default)`） */
  loader?: () => Promise<MermaidLike | null>
  /** 可选：静态托管的 mermaid.min.js 地址 */
  scriptUrl?: string
}

let customConfig: MermaidConfig = {}
let loadPromise: Promise<MermaidLike | null> | null = null
let lastTheme: string | null = null
let diagramSeq = 0

export function configureMermaid(config: MermaidConfig): void {
  customConfig = { ...customConfig, ...config }
  loadPromise = null
}

export function resetMermaidLoaderForTest(): void {
  customConfig = {}
  loadPromise = null
  lastTheme = null
}

export function isMermaidSource(text: string): boolean {
  const cleaned = (text || '').replace(/\r\n/g, '\n').trim()
  return Boolean(cleaned) && MERMAID_SOURCE_RE.test(cleaned)
}

function getWindowMermaid(): MermaidLike | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { mermaid?: MermaidLike }).mermaid
}

export function loadMermaid(override?: MermaidConfig): Promise<MermaidLike | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null)
  }
  const existingMermaid = getWindowMermaid()
  if (existingMermaid && (typeof existingMermaid.render === 'function' || typeof existingMermaid.run === 'function')) {
    return Promise.resolve(existingMermaid)
  }
  const loader = override?.loader || customConfig.loader
  if (loader) {
    return loader().catch(() => null)
  }
  const scriptUrl = override?.scriptUrl || customConfig.scriptUrl
  if (!scriptUrl) return Promise.resolve(null)
  if (loadPromise) return loadPromise

  loadPromise = new Promise<MermaidLike | null>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-koto-mermaid="1"]')
    const onReady = () => {
      const loaded = getWindowMermaid()
      if (loaded && (typeof loaded.render === 'function' || typeof loaded.run === 'function')) {
        resolve(loaded)
      } else {
        loadPromise = null
        resolve(null)
      }
    }
    const onFail = () => {
      loadPromise = null
      resolve(null)
    }
    if (existing) {
      existing.addEventListener('load', onReady, { once: true })
      existing.addEventListener('error', onFail, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = scriptUrl
    script.async = true
    script.dataset.kotoMermaid = '1'
    script.onload = onReady
    script.onerror = onFail
    document.head.appendChild(script)
  })
  return loadPromise
}

function collectCandidates(container: HTMLElement): Array<{ el: HTMLElement; source: string }> {
  const hits: Array<{ el: HTMLElement; source: string }> = []
  container.querySelectorAll<HTMLElement>('div.koto-mermaid[data-mermaid-source]').forEach((div) => {
    const source = (div.dataset.mermaidSource || '').trim()
    if (source) hits.push({ el: div, source })
  })
  container.querySelectorAll<HTMLPreElement>('pre').forEach((pre) => {
    const code = pre.querySelector('code')
    const raw = ((code?.textContent ?? pre.textContent) || '').replace(/\r\n/g, '\n').trim()
    const explicit =
      pre.classList.contains('koto-mermaid-source') || Boolean(code?.classList.contains('language-mermaid'))
    if (raw && (explicit || isMermaidSource(raw))) {
      hits.push({ el: pre, source: raw })
    }
  })
  return hits
}

function makeFallbackPre(source: string): HTMLPreElement {
  const pre = document.createElement('pre')
  pre.className = 'koto-mermaid-source is-fallback'
  const code = document.createElement('code')
  code.className = 'language-mermaid'
  code.textContent = source
  pre.appendChild(code)
  return pre
}

export async function renderMermaidInContainer(
  container: HTMLElement,
  options: { isDark: boolean; isCancelled?: () => boolean; mermaid?: MermaidConfig },
): Promise<void> {
  const candidates = collectCandidates(container)
  if (!candidates.length) return

  const mermaid = await loadMermaid(options.mermaid)
  if (options.isCancelled?.() || !mermaid) return

  const theme = options.isDark ? 'dark' : 'neutral'
  if (lastTheme !== theme) {
    try {
      mermaid.initialize({
        startOnLoad: false,
        theme,
        securityLevel: 'strict',
        suppressErrorRendering: true,
      })
      lastTheme = theme
    } catch {
      return
    }
  }

  for (const item of candidates) {
    if (options.isCancelled?.() || !container.contains(item.el)) continue
    if (typeof mermaid.render === 'function') {
      try {
        diagramSeq += 1
        const out = await mermaid.render(`koto-mmd-${diagramSeq}`, item.source)
        if (options.isCancelled?.() || !container.contains(item.el)) return
        const svg = typeof out === 'string' ? out : out?.svg
        if (!svg || !svg.includes('<svg')) throw new Error('empty svg')
        const wrapper = document.createElement('div')
        wrapper.className = 'koto-mermaid'
        wrapper.dataset.mermaidSource = item.source
        wrapper.innerHTML = svg
        if (typeof out === 'object' && out?.bindFunctions) {
          out.bindFunctions(wrapper)
        }
        item.el.replaceWith(wrapper)
      } catch {
        if (item.el.tagName !== 'PRE') {
          item.el.replaceWith(makeFallbackPre(item.source))
        } else {
          item.el.classList.add('koto-mermaid-source', 'is-fallback')
        }
      }
    }
  }
}
