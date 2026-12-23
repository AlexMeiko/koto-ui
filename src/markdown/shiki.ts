/**
 * 纯 TS Shiki 按需双主题代码高亮引擎（纯 JS 正则引擎，零 WASM / 零外网 CDN）：
 * - 39 种主流编程语言懒加载为独立按需 chunk；
 * - 原生双主题（github-light + github-dark CSS 变量），切换明暗主题零重算、零闪烁；
 * - 支持同步命中缓存（流式输出零闪烁）与异步按需补染。
 */
import { createHighlighterCoreSync, type HighlighterCore, type LanguageRegistration } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import githubDark from 'shiki/themes/github-dark.mjs'
import githubLight from 'shiki/themes/github-light.mjs'
import { escapeHtml } from '../core/html'

type LangImport = () => Promise<{ default: LanguageRegistration | LanguageRegistration[] }>

const MAX_HIGHLIGHT_CHARS = 80_000

const SHIKI_LANG_LOADERS: Record<string, LangImport> = {
  bash: () => import('shiki/langs/bash.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  graphql: () => import('shiki/langs/graphql.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  http: () => import('shiki/langs/http.mjs'),
  ini: () => import('shiki/langs/ini.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  less: () => import('shiki/langs/less.mjs'),
  lua: () => import('shiki/langs/lua.mjs'),
  make: () => import('shiki/langs/make.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  nginx: () => import('shiki/langs/nginx.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  plsql: () => import('shiki/langs/plsql.mjs'),
  powershell: () => import('shiki/langs/powershell.mjs'),
  proto: () => import('shiki/langs/proto.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  scss: () => import('shiki/langs/scss.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  vue: () => import('shiki/langs/vue.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
}

const LANG_ALIASES: Record<string, string> = {
  py: 'python',
  python3: 'python',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  shellscript: 'bash',
  console: 'bash',
  ps: 'powershell',
  ps1: 'powershell',
  pwsh: 'powershell',
  yml: 'yaml',
  md: 'markdown',
  cs: 'csharp',
  'c#': 'csharp',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  h: 'c',
  patch: 'diff',
  conf: 'ini',
  cfg: 'ini',
  env: 'ini',
  dotenv: 'ini',
  properties: 'ini',
  dockerfile: 'docker',
  htm: 'html',
  xhtml: 'html',
  svg: 'xml',
  jsonl: 'json',
  ndjson: 'json',
  golang: 'go',
  rs: 'rust',
  kt: 'kotlin',
  kts: 'kotlin',
  rb: 'ruby',
  makefile: 'make',
  mk: 'make',
  gql: 'graphql',
  protobuf: 'proto',
  mysql: 'sql',
  postgresql: 'sql',
  postgres: 'sql',
  pgsql: 'sql',
  sqlite: 'sql',
  tsql: 'sql',
  mssql: 'sql',
  oracle: 'plsql',
  txt: 'text',
  plain: 'text',
  plaintext: 'text',
  log: 'text',
}

let highlighterInstance: HighlighterCore | null = null
const loadingLanguages = new Map<string, Promise<boolean>>()
const langReadyListeners = new Set<(lang: string) => void>()
const inflightCodeBlocks = new WeakMap<HTMLPreElement, { lang: string; isCancelled?: () => boolean }>()

function getHighlighter(): HighlighterCore {
  if (!highlighterInstance) {
    highlighterInstance = createHighlighterCoreSync({
      themes: [githubLight, githubDark],
      langs: [],
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    })
  }
  return highlighterInstance
}

function decodeBasicHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function extractInnerCodeHtml(fullPreHtml: string): string {
  const openIdx = fullPreHtml.indexOf('<code')
  if (openIdx === -1) return fullPreHtml
  const contentStart = fullPreHtml.indexOf('>', openIdx)
  const contentEnd = fullPreHtml.lastIndexOf('</code>')
  if (contentStart === -1 || contentEnd === -1 || contentEnd < contentStart) {
    return fullPreHtml
  }
  return fullPreHtml.slice(contentStart + 1, contentEnd)
}

export function normalizeShikiLang(raw?: string | null): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^language-/, '')
    .replace(/^\./, '')
    .split(/\s+/)[0]
  if (!cleaned) return 'text'
  return LANG_ALIASES[cleaned] || cleaned
}

export function isShikiLangSupported(raw?: string | null): boolean {
  const lang = normalizeShikiLang(raw)
  return lang !== 'text' && Object.prototype.hasOwnProperty.call(SHIKI_LANG_LOADERS, lang)
}

export function onShikiLanguageLoaded(listener: (lang: string) => void): () => void {
  langReadyListeners.add(listener)
  return () => {
    langReadyListeners.delete(listener)
  }
}

export async function ensureShikiLanguage(raw?: string | null): Promise<boolean> {
  const lang = normalizeShikiLang(raw)
  if (lang === 'text' || !SHIKI_LANG_LOADERS[lang]) return false

  const hl = getHighlighter()
  if (hl.getLoadedLanguages().includes(lang)) return true

  const existing = loadingLanguages.get(lang)
  if (existing) return existing

  const task = (async () => {
    try {
      const mod = await SHIKI_LANG_LOADERS[lang]()
      await hl.loadLanguage(mod.default)
      langReadyListeners.forEach((fn) => {
        try {
          fn(lang)
        } catch {
          // ignore listener error
        }
      })
      return hl.getLoadedLanguages().includes(lang)
    } catch {
      return false
    } finally {
      loadingLanguages.delete(lang)
    }
  })()

  loadingLanguages.set(lang, task)
  return task
}

export function highlightCodeInnerSync(code: string, rawLang?: string | null): string | null {
  if (!code || code.length > MAX_HIGHLIGHT_CHARS) return null
  const lang = normalizeShikiLang(rawLang)
  if (lang === 'text') return null
  const hl = getHighlighter()
  if (!hl.getLoadedLanguages().includes(lang)) return null
  try {
    const fullHtml = hl.codeToHtml(code, {
      lang,
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: 'light',
    })
    return extractInnerCodeHtml(fullHtml)
  } catch {
    return null
  }
}

export async function highlightCodeInnerAsync(code: string, rawLang?: string | null): Promise<string> {
  if (!code) return ''
  if (code.length > MAX_HIGHLIGHT_CHARS || !isShikiLangSupported(rawLang)) {
    return escapeHtml(code)
  }
  const syncHit = highlightCodeInnerSync(code, rawLang)
  if (syncHit !== null) return syncHit
  const loaded = await ensureShikiLanguage(rawLang)
  if (!loaded) return escapeHtml(code)
  return highlightCodeInnerSync(code, rawLang) ?? escapeHtml(code)
}

const CODE_SOURCE_RE = /<pre\b([^>]*\bkoto-code-source\b[^>]*)><code(?:\s[^>]*)?>([\s\S]*?)<\/code><\/pre>/g

export function hydrateShikiHtmlSync(
  sanitizedHtml: string,
  opts?: { copyLabel?: string },
): string {
  if (!sanitizedHtml || !sanitizedHtml.includes('koto-code-source')) {
    return sanitizedHtml
  }
  const copyLabel = escapeHtml(opts?.copyLabel || '复制')
  return sanitizedHtml.replace(CODE_SOURCE_RE, (_full, attrs: string, escapedBody: string) => {
    const langMatch = attrs.match(/data-code-lang=["']([^"']*)["']/)
    const rawLang = (langMatch?.[1] || '').trim()
    const canonLang = normalizeShikiLang(rawLang)
    const displayLang = rawLang || (canonLang !== 'text' ? canonLang : 'code')
    const decoded = decodeBasicHtmlEntities(escapedBody).replace(/\n$/, '')
    const supported = isShikiLangSupported(canonLang)

    let innerHtml = escapeHtml(decoded)
    let state: 'done' | 'pending' | 'plain' = 'plain'
    if (supported && decoded.length <= MAX_HIGHLIGHT_CHARS) {
      const syncHit = highlightCodeInnerSync(decoded, canonLang)
      if (syncHit !== null) {
        innerHtml = syncHit
        state = 'done'
      } else {
        state = 'pending'
      }
    }

    const langAttr = escapeHtml(canonLang)
    const labelHtml = escapeHtml(displayLang)
    return (
      `<div class="koto-code-block-wrap">` +
      `<div class="koto-code-header">` +
      `<span class="koto-code-lang">${labelHtml}</span>` +
      `<button type="button" class="koto-code-copy" data-koto-code-copy="1">${copyLabel}</button>` +
      `</div>` +
      `<pre class="shiki koto-shiki-pre" data-shiki-lang="${langAttr}" data-shiki-state="${state}"><code>${innerHtml}</code></pre>` +
      `</div>`
    )
  })
}

export async function highlightPendingCodeBlocks(
  container: HTMLElement,
  opts?: {
    isCancelled?: () => boolean
    applyHighlight?: (pre: HTMLPreElement, highlightedInnerHtml: string, lang: string) => void
  },
): Promise<void> {
  const pendingNodes = Array.from(
    container.querySelectorAll<HTMLPreElement>('pre.koto-shiki-pre[data-shiki-state="pending"]'),
  )
  if (pendingNodes.length === 0) return

  const langs = new Set<string>()
  const targets: Array<{ pre: HTMLPreElement; lang: string; token: { lang: string; isCancelled?: () => boolean } }> = []

  for (const pre of pendingNodes) {
    const lang = (pre.dataset.shikiLang || '').trim()
    if (!lang || !isShikiLangSupported(lang)) continue
    const existing = inflightCodeBlocks.get(pre)
    if (existing && existing.lang === lang && (!existing.isCancelled || !existing.isCancelled())) {
      continue
    }
    const token = { lang, isCancelled: opts?.isCancelled }
    inflightCodeBlocks.set(pre, token)
    targets.push({ pre, lang, token })
    langs.add(lang)
  }
  if (targets.length === 0 || langs.size === 0) return

  try {
    await Promise.all(Array.from(langs).map((lang) => ensureShikiLanguage(lang)))
    if (opts?.isCancelled?.()) return

    for (const { pre, lang } of targets) {
      if (!container.contains(pre) || pre.dataset.shikiState !== 'pending') continue
      const codeEl = pre.querySelector('code')
      if (!codeEl) continue
      const rawCode = codeEl.textContent || ''
      const highlighted = highlightCodeInnerSync(rawCode, lang)
      if (highlighted !== null) {
        if (opts?.applyHighlight) {
          opts.applyHighlight(pre, highlighted, lang)
        } else {
          codeEl.innerHTML = highlighted
          pre.dataset.shikiState = 'done'
        }
      } else {
        pre.dataset.shikiState = 'plain'
      }
    }
  } finally {
    for (const { pre, token } of targets) {
      if (inflightCodeBlocks.get(pre) === token) {
        inflightCodeBlocks.delete(pre)
      }
    }
  }
}

export function createMdEditorHighlightShim() {
  return {
    getLanguage(language: string) {
      return isShikiLangSupported(language) ? { name: normalizeShikiLang(language) } : undefined
    },
    highlight(str: string, options: { language: string }) {
      const lang = normalizeShikiLang(options?.language)
      const hit = highlightCodeInnerSync(str, lang)
      if (hit !== null) return { value: hit }
      if (isShikiLangSupported(lang)) void ensureShikiLanguage(lang)
      return { value: escapeHtml(str) }
    },
    highlightAuto(str: string) {
      return { value: escapeHtml(str) }
    },
  }
}
