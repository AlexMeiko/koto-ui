<script lang="ts">
import MarkdownIt from 'markdown-it'
import { isMermaidSource } from './mermaid'
import { hydrateKatexHtml, markdownItMathPlugin } from './math'
import { highlightPendingCodeBlocks, hydrateShikiHtmlSync } from './shiki'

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

const sharedMd = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: true,
  highlight(str: string, lang: string): string {
    const normLang = (lang || '').trim().toLowerCase().split(/\s+/)[0] || ''
    if (normLang === 'mermaid' || (!normLang && isMermaidSource(str))) {
      return `<pre class="koto-mermaid-source"><code class="language-mermaid">${sharedMd.utils.escapeHtml(str)}</code></pre>`
    }
    const langAttr = sharedMd.utils.escapeHtml(normLang)
    const langClass = normLang ? ` class="language-${langAttr}"` : ''
    return `<pre class="koto-code-source" data-code-lang="${langAttr}"><code${langClass}>${sharedMd.utils.escapeHtml(str)}</code></pre>`
  },
})
sharedMd.use(markdownItMathPlugin)
sharedMd.linkify.set({ fuzzyLink: false, fuzzyIP: false })
</script>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import DOMPurify from 'dompurify'
import { isDocumentDark } from '../theme'
import { renderMermaidInContainer, type MermaidConfig } from './mermaid'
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
  },
)

const emit = defineEmits<{
  'toc-change': [headings: MarkdownTocHeading[]]
  'open-file': [item: MarkdownFileRef]
}>()

const rootRef = ref<HTMLElement | null>(null)
const lightboxSrc = ref<string | null>(null)
const lightboxTitle = ref('图片预览')
let renderSeq = 0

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

const rendered = computed(() => {
  const raw = props.content || ''
  if (!raw.trim()) return ''
  const looksLikeHtml =
    props.allowHtml
    && /^\s*<(p|div|h[1-6]|ul|ol|table|blockquote|pre|img|br|span|strong|em|b|i|section|article|figure|hr)\b/i.test(raw)
  let html: string
  if (looksLikeHtml) {
    const unwrapped = unwrapMarkdownInHtmlShell(raw)
    html = unwrapped !== null ? sharedMd.render(unwrapped) : raw
  } else {
    html = sharedMd.render(raw)
  }
  const sanitized = DOMPurify.sanitize(`<div>${html}</div>`, {
    ADD_ATTR: ['target', 'rel', 'class', 'id', 'data-math-display', 'data-code-lang'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
  })
  return hydrateShikiHtmlSync(hydrateKatexHtml(sanitized), { copyLabel: props.copyLabel })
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
      && !p.closest('a, button, code, pre, svg, script, style, .koto-mermaid, .koto-code-header, .koto-math-block, .koto-math-inline, .katex, [data-koto-file]')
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

async function syncAndRender(): Promise<void> {
  const seq = ++renderSeq
  await nextTick()
  const el = rootRef.value
  if (!el || seq !== renderSeq) return
  wrapTables(el)
  syncHeadingsAndEmit(el)
  linkifyFileRefs(el)
  const isCancelled = () => seq !== renderSeq
  const tasks: Promise<void>[] = [highlightPendingCodeBlocks(el, { isCancelled })]
  if (props.enableMermaid) {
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

onMounted(() => void syncAndRender())

watch(
  [
    rendered,
    () => props.enableMermaid,
    () => (props.fileRefs || []).map((f) => `${f.id ?? ''}:${f.code ?? ''}:${f.filename ?? ''}`).join('|'),
  ],
  () => void syncAndRender(),
  { flush: 'post' },
)
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div ref="rootRef" class="koto-prose" @click="handleClick" v-html="rendered" />
  <KotoImageLightbox
    v-if="enableLightbox"
    :src="lightboxSrc"
    :title="lightboxTitle"
    :show-download="true"
    @close="lightboxSrc = null"
  />
</template>
