<script lang="ts">
import MarkdownIt from 'markdown-it'
import { isMermaidSource } from './mermaid'
import { hydrateKatexHtml, markdownItMathPlugin } from './math'
import { restoreUnparsedPendingMath } from './mathMarkers'
import { highlightPendingCodeBlocks, hydrateShikiHtmlSync, onShikiLanguageLoaded } from './shiki'

export interface MarkdownTocHeading {
  id: string
  level: number
  text: string
}

export interface MarkdownFileRef {
  id?: number | string | null
  code?: string | null
  filename?: string | null
  path?: string | null
  url?: string | null
  kind?: string | null
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createSharedMarkdown(allowHtml: boolean): MarkdownIt {
  const md = new MarkdownIt({
    html: allowHtml,
    linkify: true,
    breaks: true,
    highlight(str: string, lang: string): string {
      const normLang = (lang || '').trim().toLowerCase().split(/\s+/)[0] || ''
      if (normLang === 'mermaid' || (!normLang && isMermaidSource(str))) {
        return `<pre class="koto-mermaid-source"><code class="language-mermaid">${md.utils.escapeHtml(str)}</code></pre>`
      }
      const langAttr = md.utils.escapeHtml(normLang)
      const langClass = normLang ? ` class="language-${langAttr}"` : ''
      return `<pre class="koto-code-source" data-code-lang="${langAttr}"><code${langClass}>${md.utils.escapeHtml(str)}</code></pre>`
    },
  })
  md.use(markdownItMathPlugin)
  md.linkify.set({ fuzzyLink: false, fuzzyIP: false })
  md.renderer.rules.table_open = () => '<div class="koto-table-wrap"><table>\n'
  md.renderer.rules.table_close = () => '</table></div>\n'
  return md
}

const sharedMd = createSharedMarkdown(true)
const sharedMdNoHtml = createSharedMarkdown(false)
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DOMPurify from 'dompurify'
import { isDocumentDark } from '../theme'
import { renderMermaidInContainer, type MermaidConfig } from './mermaid'
import {
  KotoStreamingMarkdownEngine,
  resolveStreamRevealMs,
  type KotoStreamRevealPreset,
  type KotoStreamRevealStyle,
} from './streamEngine'
import KotoImageLightbox from '../ui/components/KotoImageLightbox.vue'

const props = withDefaults(
  defineProps<{
    content: string
    allowHtml?: boolean
    enableMermaid?: boolean
    enableLightbox?: boolean
    mermaidConfig?: MermaidConfig
    fileRefs?: MarkdownFileRef[]
    linkInterceptor?: (href: string, anchor: HTMLAnchorElement, ev: MouseEvent) => boolean | void
    copyLabel?: string
    copiedLabel?: string
    /** 开启非阻塞流式增量渲染（长拖尾渐显 / 打字机 / 无效果） */
    streaming?: boolean
    /** 流式渐显时长预设：fast(300ms) | elegant(480ms 默认) | soft(660ms) */
    streamRevealPreset?: KotoStreamRevealPreset
    /** 自定义流式渐显时长（ms），优先级高于 streamRevealPreset */
    streamRevealMs?: number
    /** silk 模式下初始高斯模糊强度（px），默认 2 */
    streamBlurPx?: number
    /** 流式呈现效果：'silk' | 'wash' | 'typewriter' | 'none'，也支持自定义 CSS 名称 */
    streamStyle?: KotoStreamRevealStyle
    /** 是否显示尾部光标；留空时仅 typewriter 模式默认开启 */
    streamCursor?: boolean
  }>(),
  {
    allowHtml: true,
    enableMermaid: true,
    enableLightbox: true,
    mermaidConfig: undefined,
    fileRefs: () => [],
    linkInterceptor: undefined,
    copyLabel: '复制',
    copiedLabel: '已复制',
    streaming: false,
    streamRevealPreset: 'elegant',
    streamRevealMs: undefined,
    streamBlurPx: 2,
    streamStyle: 'silk',
    streamCursor: undefined,
  },
)

const emit = defineEmits<{
  'toc-change': [headings: MarkdownTocHeading[]]
  'open-file': [item: MarkdownFileRef]
}>()

const rootRef = ref<HTMLElement | null>(null)
const streamRootRef = ref<HTMLElement | null>(null)
const lightboxSrc = ref<string | null>(null)
const lightboxTitle = ref('图片预览')
const hasStreamed = ref(false)
let renderSeq = 0
let lastTocSig = ''
let streamEngine: KotoStreamingMarkdownEngine | null = null
let offShikiListener: (() => void) | null = null

const effectiveRevealMs = computed(() => resolveStreamRevealMs(props.streamRevealMs, props.streamRevealPreset))

function unwrapMarkdownInHtmlShell(raw: string): string | null {
  if (/<(h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|blockquote|pre|code|img|a|strong|em|b|i|hr|iframe)\b/i.test(raw)) {
    return null
  }
  const text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n\n')
    .replace(/<(p|div)(?:\s[^>]*)?>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .trim()
  if (!text) return null
  if (/(^|\n)\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|```|>\s|\|[^|\n]+\|)/.test(text) || /\*\*[^*\n]+\*\*/.test(text)) {
    return text
  }
  return null
}

const HTML_SHELL_START_RE =
  /^\s*<(p|div|h[1-6]|ul|ol|table|blockquote|pre|img|br|span|strong|em|b|i|section|article|figure|hr)\b/i

function renderMarkdownToSafeHtml(
  raw: string,
  opts?: { allowHtmlShellUnwrap?: boolean; env?: Record<string, unknown>; isTail?: boolean },
): string {
  if (!raw || !raw.trim()) return ''
  const allowUnwrap = opts?.allowHtmlShellUnwrap !== false
  const mdEngine = props.allowHtml ? sharedMd : sharedMdNoHtml
  const mdEnv: Record<string, unknown> = opts?.env ?? {}
  if (opts?.isTail) {
    mdEnv.__kotoStreamingTail = true
  } else if ('__kotoStreamingTail' in mdEnv) {
    delete mdEnv.__kotoStreamingTail
  }
  const looksLikeHtml = allowUnwrap && props.allowHtml && HTML_SHELL_START_RE.test(raw)
  let html: string
  if (looksLikeHtml) {
    const unwrapped = unwrapMarkdownInHtmlShell(raw)
    html = unwrapped !== null ? mdEngine.render(unwrapped, mdEnv) : raw
  } else {
    html = mdEngine.render(raw, mdEnv)
  }

  if (opts?.isTail) {
    html = restoreUnparsedPendingMath(html)
  }

  // P0-4 fixed: Node SSR lacks window so DOMPurify v3 exports a factory without .sanitize
  let cleanHtml: string
  if (typeof DOMPurify?.sanitize === 'function') {
    const sanitized = DOMPurify.sanitize(`<div>${html}</div>`, {
      ADD_ATTR: ['target', 'rel', 'class', 'id', 'data-math-display', 'data-code-lang', 'data-koto-math-pending'],
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
    })
    if (typeof document !== 'undefined') {
      const tpl = document.createElement('template')
      tpl.innerHTML = sanitized
      const only = tpl.content.childElementCount === 1 ? tpl.content.firstElementChild : null
      cleanHtml = only && only.tagName === 'DIV' && only.attributes.length === 0 ? only.innerHTML : sanitized
    } else {
      cleanHtml = sanitized.startsWith('<div>') && sanitized.endsWith('</div>') ? sanitized.slice(5, -6) : sanitized
    }
  } else {
    // Pure SSR fallback (no DOM): render via safe HTML-escaped markdown-it so SSR never throws or leaks raw HTML
    cleanHtml = sharedMdNoHtml.render(raw, mdEnv)
  }

  return hydrateShikiHtmlSync(hydrateKatexHtml(cleanHtml), { copyLabel: props.copyLabel })
}

// Pure declarative path for static / SSR content (untouched when never streamed)
const rendered = computed(() => {
  if (hasStreamed.value) return ''
  return renderMarkdownToSafeHtml(props.content || '')
})

function syncHeadingsAndEmit(el: HTMLElement): void {
  const list: MarkdownTocHeading[] = []
  const used = new Set<string>()
  el.querySelectorAll('h1, h2, h3, h4').forEach((node, idx) => {
    const text = (node.textContent || '').trim()
    if (!text) return
    const level = Number(node.tagName.slice(1))
    let id =
      node.id
      || text
        .toLowerCase()
        .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
        .replace(/^-|-$/g, '')
      || `h-${idx}`
    if (used.has(id)) id = `${id}-${idx}`
    used.add(id)
    node.id = id
    list.push({ id, level, text })
  })
  const sig = list.map((h) => `${h.level}:${h.id}:${h.text}`).join('|')
  if (sig === lastTocSig) return
  lastTocSig = sig
  emit('toc-change', list)
}

function linkifyFileRefs(el: HTMLElement): void {
  const files = props.fileRefs || []
  if (!files.length) return
  const byCode = new Map<string, MarkdownFileRef>()
  const byName = new Map<string, MarkdownFileRef>()
  const names: string[] = []
  const codes: string[] = []

  for (const f of files) {
    const code = (f.code || '').trim().toUpperCase()
    if (code && /^[A-Z]\d+$/.test(code) && !byCode.has(code)) {
      byCode.set(code, f)
      codes.push(code)
    }
    const fname = (f.filename || f.path || '').trim()
    if (fname.length >= 3 && !byName.has(fname)) {
      byName.set(fname, f)
      names.push(fname)
    }
  }
  names.sort((a, b) => b.length - a.length)
  codes.sort((a, b) => b.length - a.length)

  el.querySelectorAll<HTMLElement>('code').forEach((codeEl) => {
    if (codeEl.closest('pre, a, button, .koto-mermaid') || codeEl.dataset.kotoFile) return
    const text = (codeEl.textContent || '').trim()
    const matched = byName.get(text) || byCode.get(text.toUpperCase())
    if (!matched) return
    codeEl.dataset.kotoFile = '1'
    if (matched.id != null) codeEl.dataset.fileId = String(matched.id)
    if (matched.code) codeEl.dataset.fileCode = matched.code
    if (matched.filename) codeEl.dataset.filename = matched.filename
    codeEl.classList.add('koto-file-code')
  })

  if (!names.length && !codes.length) return
  const parts: string[] = []
  if (names.length) parts.push(names.map(escapeRegExp).join('|'))
  if (codes.length) parts.push(`(?<![A-Za-z0-9_])(?:${codes.map(escapeRegExp).join('|')})(?![A-Za-z0-9_])`)
  const matcher = new RegExp(`(${parts.join('|')})`, 'g')

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let cur = walker.nextNode()
  while (cur) {
    const p = cur.parentElement
    if (
      p
      && !p.closest(
        'a, button, code, pre, svg, script, style, .koto-mermaid, .koto-code-header, .koto-math-block, .koto-math-inline, .koto-math-stage, .katex, [data-koto-file], [data-koto-atomic]',
      )
      && (cur.nodeValue || '').trim()
    ) {
      nodes.push(cur as Text)
    }
    cur = walker.nextNode()
  }

  for (const textNode of nodes) {
    const text = textNode.nodeValue || ''
    matcher.lastIndex = 0
    if (!matcher.test(text)) continue
    matcher.lastIndex = 0
    const frag = document.createDocumentFragment()
    let lastIdx = 0
    let m: RegExpExecArray | null
    while ((m = matcher.exec(text)) !== null) {
      const token = m[1]
      const matched = byName.get(token) || byCode.get(token.toUpperCase())
      if (!matched) continue
      if (m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)))
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = token
      btn.className = byCode.has(token.toUpperCase()) && !byName.has(token) ? 'koto-file-badge' : 'koto-file-link'
      btn.dataset.kotoFile = '1'
      if (matched.id != null) btn.dataset.fileId = String(matched.id)
      if (matched.code) btn.dataset.fileCode = matched.code
      if (matched.filename) btn.dataset.filename = matched.filename
      frag.appendChild(btn)
      lastIdx = m.index + token.length
    }
    if (lastIdx > 0) {
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)))
      textNode.parentNode?.replaceChild(frag, textNode)
    }
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fallback
  }
  return false
}

function handleClick(e: MouseEvent): void {
  const target = e.target as HTMLElement | null
  if (!target) return

  const copyBtn = target.closest<HTMLButtonElement>('button[data-koto-code-copy]')
  if (copyBtn) {
    e.preventDefault()
    e.stopPropagation()
    const codeText = copyBtn.closest('.koto-code-block-wrap')?.querySelector('pre code')?.textContent || ''
    if (!codeText) return
    void copyText(codeText).then((ok) => {
      if (!ok || !copyBtn.isConnected) return
      copyBtn.textContent = props.copiedLabel
      copyBtn.dataset.copied = '1'
      window.setTimeout(() => {
        if (copyBtn.isConnected) {
          copyBtn.textContent = props.copyLabel
          delete copyBtn.dataset.copied
        }
      }, 1500)
    })
    return
  }

  const fileNode = target.closest<HTMLElement>('[data-koto-file]')
  if (fileNode) {
    e.preventDefault()
    e.stopPropagation()
    const idStr = fileNode.dataset.fileId || ''
    const codeStr = fileNode.dataset.fileCode || ''
    const fname = fileNode.dataset.filename || ''
    const found = (props.fileRefs || []).find(
      (f) => (idStr && String(f.id) === idStr) || (codeStr && f.code === codeStr) || (fname && f.filename === fname),
    )
    emit('open-file', found || { id: idStr || null, code: codeStr || null, filename: fname || null })
    return
  }

  if (props.enableLightbox) {
    const imgEl = target.closest<HTMLImageElement>('img[src]')
    if (imgEl && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      const src = imgEl.getAttribute('src') || ''
      if (src) {
        e.preventDefault()
        e.stopPropagation()
        lightboxSrc.value = src
        lightboxTitle.value = (imgEl.getAttribute('alt') || '').trim() || '图片预览'
        return
      }
    }
  }

  const anchor = target.closest<HTMLAnchorElement>('a[href]')
  if (anchor && props.linkInterceptor && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    const href = anchor.getAttribute('href') || ''
    const handled = props.linkInterceptor(href, anchor, e)
    if (handled) {
      e.preventDefault()
    }
  }
}

function wrapTables(el: HTMLElement): void {
  el.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
    if (table.closest('.koto-table-wrap')) return
    const wrap = document.createElement('div')
    wrap.className = 'koto-table-wrap'
    table.parentNode?.insertBefore(wrap, table)
    wrap.appendChild(table)
  })
}

async function enhanceContainer(el: HTMLElement, opts?: { mermaid?: boolean }): Promise<void> {
  const seq = ++renderSeq
  wrapTables(el)
  syncHeadingsAndEmit(el)
  linkifyFileRefs(el)
  const isCancelled = () => seq !== renderSeq
  const applyHighlight = streamEngine
    ? (pre: HTMLPreElement, html: string) => streamEngine?.applyHighlightedCodeBlock(pre, html)
    : undefined
  const tasks: Promise<void>[] = [highlightPendingCodeBlocks(el, { isCancelled, applyHighlight })]
  if (props.enableMermaid && opts?.mermaid !== false) {
    tasks.push(
      renderMermaidInContainer(el, {
        isDark: isDocumentDark(),
        isCancelled,
        mermaid: props.mermaidConfig,
      }),
    )
  }
  await Promise.all(tasks)
}

async function syncStaticRender(): Promise<void> {
  if (hasStreamed.value) return
  const seq = ++renderSeq
  await nextTick()
  const el = rootRef.value
  if (!el || seq !== renderSeq || hasStreamed.value) return
  await enhanceContainer(el, { mermaid: true })
}

function ensureStreamEngine(): KotoStreamingMarkdownEngine | null {
  const el = streamRootRef.value
  if (!el) return null
  if (streamEngine) return streamEngine

  streamEngine = new KotoStreamingMarkdownEngine({
    container: el,
    renderHtml: (md, { isTail, isFullDoc, env }) =>
      renderMarkdownToSafeHtml(md, { allowHtmlShellUnwrap: Boolean(isFullDoc && !isTail), env, isTail }),
    needsFullStaticFinalize: (content) =>
      Boolean(props.allowHtml && HTML_SHELL_START_RE.test(content) && unwrapMarkdownInHtmlShell(content) !== null),
    revealMs: effectiveRevealMs.value,
    revealBlurPx: props.streamBlurPx,
    revealStyle: props.streamStyle,
    showCursor: props.streamCursor,
    onFrozenSegment: (nodes) => {
      const applyHighlight = (pre: HTMLPreElement, html: string) => streamEngine?.applyHighlightedCodeBlock(pre, html)
      for (const n of nodes) {
        if (n.nodeType === 1) {
          const elem = n as HTMLElement
          linkifyFileRefs(elem)
          void highlightPendingCodeBlocks(elem, { applyHighlight })
          if (props.enableMermaid) {
            void renderMermaidInContainer(elem, {
              isDark: isDocumentDark(),
              mermaid: props.mermaidConfig,
            })
          }
        }
      }
      if (streamRootRef.value) syncHeadingsAndEmit(streamRootRef.value)
    },
    onTailRendered: (tailEl) => {
      // Proactively kick off lazy Shiki language loading (deduplicated per <pre> in shiki.ts)
      void highlightPendingCodeBlocks(tailEl, {
        applyHighlight: (pre, html) => streamEngine?.applyHighlightedCodeBlock(pre, html),
      })
    },
    onFinalize: (container) => {
      void enhanceContainer(container, { mermaid: true })
    },
    onSettled: (container) => {
      linkifyFileRefs(container)
    },
  })

  if (!offShikiListener) {
    offShikiListener = onShikiLanguageLoaded((lang) => {
      streamEngine?.refreshHighlighting(lang)
    })
  }
  return streamEngine
}

async function syncStreamingContent(): Promise<void> {
  if (!hasStreamed.value) {
    hasStreamed.value = true
    await nextTick()
  }
  const engine = ensureStreamEngine()
  if (!engine) return
  engine.setContent(props.content || '', Boolean(props.streaming))
}

function flush(): void {
  streamEngine?.flush()
}

defineExpose({ flush })

onMounted(() => {
  if (props.streaming) {
    void syncStreamingContent()
  } else {
    void syncStaticRender()
  }
})

onBeforeUnmount(() => {
  streamEngine?.destroy()
  streamEngine = null
  offShikiListener?.()
  offShikiListener = null
})

watch(
  [() => props.content, () => props.streaming],
  ([, isStreaming]) => {
    if (isStreaming || hasStreamed.value) {
      void syncStreamingContent()
    }
  },
  { flush: 'post' },
)

watch(
  [() => props.allowHtml, () => props.copyLabel],
  () => {
    if (hasStreamed.value) {
      streamEngine?.reRender()
    }
  },
  { flush: 'post' },
)

watch(
  [effectiveRevealMs, () => props.streamBlurPx, () => props.streamStyle, () => props.streamCursor],
  ([ms, blurPx, style, cursor]) => {
    streamEngine?.updateOptions({
      revealMs: ms,
      revealBlurPx: blurPx,
      revealStyle: style,
      showCursor: cursor,
    })
  },
)

watch(
  [
    rendered,
    () => props.enableMermaid,
    () => (props.fileRefs || []).map((f) => `${f.id ?? ''}:${f.code ?? ''}:${f.filename ?? ''}`).join('|'),
  ],
  () => {
    if (hasStreamed.value) {
      if (!props.streaming && streamRootRef.value) {
        void enhanceContainer(streamRootRef.value, { mermaid: true })
      }
      return
    }
    void syncStaticRender()
  },
  { flush: 'post' },
)
</script>

<template>
  <!-- Non-streaming / SSR path: pure declarative v-html (zero regression) -->
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div v-if="!hasStreamed" ref="rootRef" class="koto-prose" @click="handleClick" v-html="rendered" />
  <!-- Streaming path: dedicated imperative container latched once streaming begins (zero v-html swap flash) -->
  <div v-else ref="streamRootRef" class="koto-prose" @click="handleClick" />
  <KotoImageLightbox
    v-if="enableLightbox"
    :src="lightboxSrc"
    :title="lightboxTitle"
    :show-download="true"
    @close="lightboxSrc = null"
  />
</template>
