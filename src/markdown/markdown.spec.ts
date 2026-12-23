import katex from 'katex'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as markdownExports from './index'
import KotoMarkdownView from './KotoMarkdownView.vue'
import { clearKatexRenderCache, renderKatexString } from './math'
import { ensureShikiLanguage, highlightPendingCodeBlocks } from './shiki'
import { isCompleteTableSepLine } from './streamScanner'
import {
  createStreamScanState,
  findStableSplitOffset,
  prepareStreamingTail,
  scanStableSplitOffset,
} from './streamSplit'
import {
  KotoStreamingMarkdownEngine,
  KOTO_STREAM_REVEAL_PRESETS,
  resolveStreamRevealMs,
} from './streamEngine'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function controlFrames() {
  let id = 0
  let time = 0
  const pending = new Map<number, FrameRequestCallback>()
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    pending.set(++id, fn)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (n: number) => pending.delete(n))
  return (count = 1) => {
    for (let i = 0; i < count; i += 1) {
      time += 16
      const current = [...pending.values()]
      pending.clear()
      current.forEach((fn) => fn(time))
    }
  }
}

describe('koto-ui/markdown', () => {
  it('renders Shiki dual-theme code blocks and local KaTeX while preserving currency text', async () => {
    const md = [
      '价格 $100 到 $200 不应误判，但 $E = mc^2$ 应渲染为公式。',
      '',
      '$$',
      '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}',
      '$$',
      '',
      '```ts',
      'export const greet = (name: string) => `Hello ${name}`',
      '```',
    ].join('\n')

    const wrapper = mount(KotoMarkdownView, {
      props: { content: md, enableMermaid: false },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()
    await new Promise((r) => setTimeout(r, 80))
    await flushPromises()

    expect(wrapper.html()).toContain('katex')
    expect(wrapper.text()).toContain('$100')
    expect(wrapper.find('pre.koto-shiki-pre').exists()).toBe(true)
    expect(wrapper.findAll('pre.koto-shiki-pre span[style*="--shiki-dark"]').length).toBeGreaterThan(0)
  })

  it('intercepts links via custom linkInterceptor and opens lightbox on inline image click', async () => {
    const interceptor = vi.fn(() => true)
    const wrapper = mount(KotoMarkdownView, {
      props: {
        content: '[Open](/app/docs/1)\n\n![架构图](/media/arch.png)',
        enableMermaid: false,
        linkInterceptor: interceptor,
      },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()

    await wrapper.get('a').trigger('click')
    expect(interceptor).toHaveBeenCalledTimes(1)

    await wrapper.get('img').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="koto-image-lightbox"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('架构图')
  })

  it('resolves 300/480/660ms presets and custom reveal duration cleanly', () => {
    expect(KOTO_STREAM_REVEAL_PRESETS).toEqual({ fast: 300, elegant: 480, soft: 660 })
    expect(resolveStreamRevealMs()).toBe(480)
    expect(resolveStreamRevealMs(undefined, 'fast')).toBe(300)
    expect(resolveStreamRevealMs(undefined, 'soft')).toBe(660)
    expect(resolveStreamRevealMs(520, 'fast')).toBe(520)
    expect(resolveStreamRevealMs(0)).toBe(0)
  })

  it('keeps stable split points outside unclosed fences, display math, and tables while stabilizing streaming tails', () => {
    const unclosedMath = '段落一\n\n$$\n\\frac{a}{b'
    expect(findStableSplitOffset(unclosedMath)).toBe('段落一\n\n'.length)

    const unclosedCode = '段落一\n\n```go\nfunc main() {'
    expect(findStableSplitOffset(unclosedCode)).toBe('段落一\n\n'.length)

    // Streaming table header + trailing newline must stay a table (never collapse back to <p>)
    const tableHeaderWithNl = '| 列A | 列B |\n'
    expect(prepareStreamingTail(tableHeaderWithNl)).toContain('| --- | --- |')

    // P0-1 regression: streaming table with valid separator MUST keep tbody rows during streaming!
    const streamingTable = '| 列A | 列B |\n| --- | --- |\n| 行1A | 行1B |\n| 行2A | 行2'
    const preparedTable = prepareStreamingTail(streamingTable)
    expect(preparedTable).toContain('| 行1A | 行1B |')
    expect(preparedTable).toContain('| 行2A | 行2 |')

    // P0-2 regression: closing $$ and closing ``` on final line must NOT be mangled by inline closure!
    expect(prepareStreamingTail('$$\nE = mc^2\n$$')).toBe('$$\nE = mc^2\n$$')
    expect(prepareStreamingTail('$$E = mc^2$$')).toBe('$$E = mc^2$$')
    expect(prepareStreamingTail('```go\nfmt.Println(1)\n```')).toBe('```go\nfmt.Println(1)\n```')

    // P1-2 & P1-3 regression: trailing space inside bold stays right-flanking; currency $100 never blocks later bold
    expect(prepareStreamingTail('Hello **world ')).toBe('Hello **world** ')
    expect(prepareStreamingTail('价格 $100 买 **MacBook')).toBe('价格 $100 买 **MacBook**')

    // Suppresses stray closing fence `` and stray closing $ inside display math
    expect(prepareStreamingTail('```go\nfmt.Println(1)\n``')).not.toContain('``\n```')
    expect(prepareStreamingTail('$$\nE=mc^2\n$')).not.toContain('E=mc^2\n$')

    // Speculative bold/code/inline-math while protecting $100 currency & never speculatively closing images
    expect(prepareStreamingTail('演示 **加粗')).toBe('演示 **加粗**')
    expect(prepareStreamingTail('价格 $100 很划算')).toBe('价格 $100 很划算')
    expect(prepareStreamingTail('公式 $2\\pi r')).toContain('koto-math-inline-pending')
    expect(prepareStreamingTail('图 ![alt](https://example.com/half')).toBe('图 ![alt](https://example.com/half')
  })

  it('renders streaming table tbody rows live and handles consecutive display math blocks without overwriting', async () => {
    const tableStep = '| 项 | 值 |\n| --- | --- |\n| 第一行 | 100 |'
    const wrapper = mount(KotoMarkdownView, {
      props: { content: tableStep, streaming: true, streamStyle: 'none', enableMermaid: false },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()
    // P0-1 regression: tbody row MUST exist while still streaming=true!
    expect(wrapper.findAll('.koto-table-wrap tbody tr')).toHaveLength(1)
    expect(wrapper.find('.koto-table-wrap tbody tr td').text()).toBe('第一行')

    // P0-3 regression: consecutive display math blocks must both render their own distinct formulas!
    const math1 = `${tableStep}\n\n$$\na = 1\n$$`
    await wrapper.setProps({ content: math1, streaming: true })
    await flushPromises()

    const math2 = `${math1}\n\n$$\nb = 2\n$$`
    await wrapper.setProps({ content: math2, streaming: true })
    await flushPromises()

    await wrapper.setProps({ content: math2, streaming: false })
    ;(wrapper.vm as { flush: () => void }).flush()
    await flushPromises()

    const renderedText = wrapper.text()
    expect(renderedText).toContain('a=1')
    expect(renderedText).toContain('b=2')
    wrapper.unmount()
  })

  it('streams prose, tables, math, and Shiki code incrementally and preserves newlines for copy across silk/typewriter/none/custom styles', async () => {
    const sample = [
      '### 流式测试',
      '',
      '正文包含 **加粗**、$O(n \\log n)$、$2\\pi r$ 与价格 $100。',
      '',
      '| 名称 | 状态 |',
      '| --- | --- |',
      '| 表格 | 正常 |',
      '',
      '$$',
      'E = mc^2',
      '$$',
      '',
      '```ts',
      'const a = 1',
      'const b = 2',
      '```',
    ].join('\n')

    const wrapper = mount(KotoMarkdownView, {
      props: {
        content: sample.slice(0, 12),
        streaming: true,
        streamStyle: 'none',
        streamRevealMs: 520,
        enableMermaid: false,
      },
      global: { stubs: { teleport: true } },
    })
    await flushPromises()

    // Feed progressively in chunks (exercises table, math, code, and finalization)
    for (let pos = 24; pos < sample.length; pos += 18) {
      await wrapper.setProps({ content: sample.slice(0, pos), streaming: true })
    }
    await wrapper.setProps({ content: sample, streaming: false })
    ;(wrapper.vm as { flush: () => void }).flush()
    await flushPromises()

    // Table wrapped cleanly with header & body
    expect(wrapper.findAll('.koto-table-wrap table thead th')).toHaveLength(2)
    expect(wrapper.findAll('.koto-table-wrap table tbody tr')).toHaveLength(1)
    // Inline + display KaTeX rendered, currency preserved
    expect(wrapper.findAll('.koto-math-inline[data-koto-atomic="1"]').length).toBeGreaterThanOrEqual(2)
    expect(wrapper.text()).toContain('$100')
    expect(wrapper.html()).toContain('katex')
    // Code block keeps newline between lines so copy button copies multi-line code intact
    const codeText = wrapper.find('pre.koto-shiki-pre code').text()
    expect(codeText).toContain('const a = 1\nconst b = 2')

    // Verify custom extensible streamStyle attribute propagates to container
    await wrapper.setProps({ streamStyle: 'custom-glow', streamRevealPreset: 'soft', streamRevealMs: undefined })
    await flushPromises()
    expect(wrapper.find('.koto-prose').attributes('data-koto-stream-style')).toBe('custom-glow')
    expect(wrapper.find('.koto-prose').attributes('style')).toContain('--koto-stream-reveal-ms: 660ms')

    // Verify typewriter mode enables cursor while streaming unless explicitly disabled
    await wrapper.setProps({ content: `${sample}\n\n继续输入`, streaming: true, streamStyle: 'typewriter' })
    await flushPromises()
    expect(wrapper.find('.koto-prose').attributes('data-koto-stream-style')).toBe('typewriter')

    wrapper.unmount()
  })

  it.each(['none', 'silk'] as const)('preserves HTML comment starts inside code fences and following text in %s mode (M1)', async (style) => {
    const advance = controlFrames()
    const content = '~~~html\n<!-- example\n~~~\n\nEnd of answer'
    const w = mount(KotoMarkdownView, {
      props: { content, streaming: true, streamStyle: style, enableMermaid: false, enableLightbox: false },
    })
    await flushPromises()
    advance(60)
    await w.setProps({ streaming: false })
    advance(60)
    const staticView = mount(KotoMarkdownView, {
      props: { content, streaming: false, enableMermaid: false, enableLightbox: false },
    })
    await flushPromises()
    expect(w.text()).toBe(staticView.text())
    expect(w.text()).toContain('End of answer')
    w.unmount()
    staticView.unmount()
  })

  it('resolves reference links across EOF definitions, trailing newlines, split URLs, and blockquotes (M2 & R2)', async () => {
    const first = 'See [Koto][ref]\n\nNext'
    const url = 'https://example.com/koto'

    // M2a: EOF reference definition without trailing newline
    const wEof = mount(KotoMarkdownView, {
      props: { content: first, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wEof.setProps({ content: `${first}\n\n[ref]: ${url}` })
    await wEof.setProps({ streaming: false })
    expect(wEof.get('a').attributes('href')).toBe(url)
    wEof.unmount()

    // M2b: split URL definition retains full URL
    const partialRef = '[Koto][ref]\n\n[ref]: https://example.com/k'
    const wSplit = mount(KotoMarkdownView, {
      props: { content: partialRef, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wSplit.setProps({ content: `${partialRef}oto` })
    await wSplit.setProps({ streaming: false })
    expect(wSplit.get('a').attributes('href')).toBe(url)
    wSplit.unmount()

    // R2a: appending trailing blank line after ref-def keeps link intact in none & silk
    for (const style of ['none', 'silk'] as const) {
      const advance = controlFrames()
      const definition = `\n\n[ref]: ${url}\n`
      const w = mount(KotoMarkdownView, {
        props: { content: first, streaming: true, streamStyle: style, enableMermaid: false },
      })
      await flushPromises()
      advance(90)
      await w.setProps({ content: first + definition })
      advance(90)
      expect(w.get('a').attributes('href')).toBe(url)
      await w.setProps({ content: `${first}${definition}\n` })
      advance(90)
      await w.setProps({ streaming: false })
      advance(90)
      expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual([url])
      w.unmount()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }

    // R2b & Round 3 #2: reference definitions inside blockquote, unordered list, and ordered list resolve earlier links
    for (const def of [`> [ref]: ${url}`, `- [ref]: ${url}`, `1. [ref]: ${url}`]) {
      const wContainer = mount(KotoMarkdownView, {
        props: { content: first, streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      await wContainer.setProps({ content: `${first}\n\n${def}` })
      await wContainer.setProps({ streaming: false })
      expect(wContainer.findAll('a').map((a) => a.attributes('href'))).toEqual([url])
      wContainer.unmount()
    }

    // F1: multi-line ref-def (label/URL/title across frames) & list fence before top-level ref-def
    for (const chunks of [
      ['[ref]:\n', '  /koto\n\nEnd'],
      ['[ref]: /koto\n', '  "Koto UI"\n\nEnd'],
      ['- ~~~sh\n  echo hi\n  ~~~\n\n', '[ref]: /koto\n\nEnd'],
    ]) {
      const prefix = 'See [Koto][ref]\n\nNext\n\n'
      const full = prefix + chunks.join('')
      const normal = mount(KotoMarkdownView, {
        props: { content: full, streaming: false, enableMermaid: false },
      })
      await flushPromises()
      const wMulti = mount(KotoMarkdownView, {
        props: { content: prefix, streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      let cur = prefix
      for (const ch of chunks) {
        cur += ch
        await wMulti.setProps({ content: cur })
      }
      await wMulti.setProps({ streaming: false })
      expect(wMulti.findAll('a').map((a) => a.attributes())).toEqual(normal.findAll('a').map((a) => a.attributes()))
      wMulti.unmount()
      normal.unmount()
    }
  })

  it('keeps ordered lists unified across split numeric markers and handles post-stream edits & HTML shells (M3, M4, R6)', async () => {
    const wList = mount(KotoMarkdownView, {
      props: { content: '1. first\n\n2', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wList.setProps({ content: '1. first\n\n2. second' })
    await wList.setProps({ streaming: false })
    expect(wList.findAll('ol')).toHaveLength(1)
    expect(wList.findAll('li')).toHaveLength(2)
    wList.unmount()

    const wPost = mount(KotoMarkdownView, {
      props: { content: 'abc', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wPost.setProps({ streaming: false })
    await wPost.setProps({ content: 'abcdef' })
    expect(wPost.findAll('p').map((el) => el.text())).toEqual(['abcdef'])
    await wPost.setProps({ content: '<b>HTML</b>' })
    expect(wPost.find('b').exists()).toBe(true)
    await wPost.setProps({ allowHtml: false })
    expect(wPost.find('b').exists()).toBe(false)
    expect(wPost.text()).toBe('<b>HTML</b>')
    wPost.unmount()

    // R6: HTML shell wrapping Markdown finalizes identically to static rendering
    const wShell = mount(KotoMarkdownView, {
      props: { content: '<p>**bold**</p>', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wShell.setProps({ streaming: false })
    expect(wShell.findAll('strong').map((b) => b.text())).toEqual(['bold'])
    wShell.unmount()
  })

  it('hides internal math placeholders under allowHtml=false including indented and quoted fences (M5 & R5)', async () => {
    const wInline = mount(KotoMarkdownView, {
      props: { content: 'Example $x+1', streaming: true, streamStyle: 'none', allowHtml: false, enableMermaid: false },
    })
    await flushPromises()
    expect(wInline.text()).not.toContain('koto-math-inline-pending')
    expect(wInline.find('.koto-math-inline-pending').exists()).toBe(true)
    wInline.unmount()

    for (const [codeSample, expected] of [
      ['~~~sh\necho $HOME', 'echo $HOME'],
      ['    echo $HOME', 'echo $HOME'],
      ['> ~~~sh\n> echo $HOME', 'echo $HOME'],
      ['- ~~~sh\n  echo $HOME', 'echo $HOME'],
      ['1. Run\n\n    ```bash\n    echo $HOME', 'echo $HOME'],
      ['10. Run\n\n    ~~~sh\n    echo $HOME', 'echo $HOME'],
      ['~~~sh\r\necho $HOME', 'echo $HOME'],
      ['    - echo $HOME', '- echo $HOME'],
      ['~~~sh\n> ~~~\necho $HOME', '> ~~~\necho $HOME'],
    ] as const) {
      const wCode = mount(KotoMarkdownView, {
        props: { content: codeSample, streaming: true, streamStyle: 'none', allowHtml: false, enableMermaid: false },
      })
      await flushPromises()
      expect(wCode.get('pre code').text()).toBe(expected)
      wCode.unmount()
    }
  })

  it.each(['flush', 'natural'] as const)('makes file references clickable after %s stream end in silk mode (M6 & R4)', async (mode) => {
    const advance = controlFrames()
    const file = { id: 1, filename: 'report.pdf' }
    const w = mount(KotoMarkdownView, {
      props: {
        content: 'report.pdf\n\nnext',
        streaming: true,
        streamStyle: 'silk',
        fileRefs: [file],
        enableMermaid: false,
      },
    })
    await flushPromises()
    advance(100)
    if (mode === 'flush') {
      ;(w.vm as { flush: () => void }).flush()
    } else {
      await w.setProps({ streaming: false })
    }
    advance(100)
    await flushPromises()
    expect(w.find('.koto-file-link').exists()).toBe(true)
    expect(w.findAll('.koto-reveal-span, [data-koto-settled]')).toHaveLength(0)
    await w.get('.koto-file-link').trigger('click')
    expect(w.emitted('open-file')?.[0]).toEqual([file])
    w.unmount()
  })

  it('toggles dynamic streamCursor while paused, restores typewriter default, and keeps baseline exports (M7 & R3)', async () => {
    expect('MERMAID_SOURCE_RE' in markdownExports).toBe(true)
    expect('resetMermaidLoaderForTest' in markdownExports).toBe(true)

    const advance = controlFrames()
    const w = mount(KotoMarkdownView, {
      props: { content: 'abc', streaming: true, streamStyle: 'typewriter', streamCursor: false, enableMermaid: false },
    })
    await flushPromises()
    advance(10)
    expect(w.find('.koto-stream-cursor').exists()).toBe(false)
    await w.setProps({ streamCursor: true })
    advance()
    expect(w.find('.koto-stream-cursor').exists()).toBe(true)
    await w.setProps({ streamCursor: false })
    expect(w.find('.koto-stream-cursor').exists()).toBe(false)
    await w.setProps({ streamCursor: undefined, content: 'abcd' })
    advance()
    expect(w.find('.koto-stream-cursor').exists()).toBe(true)
    w.unmount()
  })

  it('deduplicates rAF scheduling on natural finalize and avoids recursion without rAF (Round 3 #3)', () => {
    let id = 0
    const pending = new Map<number, FrameRequestCallback>()
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      pending.set(++id, cb)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (key: number) => pending.delete(key))
    vi.spyOn(performance, 'now').mockReturnValue(10)

    const container = document.createElement('div')
    const engine = new KotoStreamingMarkdownEngine({
      container,
      renderHtml: (s) => `<p>${s}</p>`,
    })
    engine.setContent('abc', true)
    engine.setContent('abc', false)
    const firstBatch = Array.from(pending.values())
    pending.clear()
    firstBatch.forEach((cb) => cb(10))
    expect(container.textContent).toBe('abc')
    expect(pending.size).toBe(1)
    engine.destroy()
    expect(pending.size).toBe(0)

    // Without requestAnimationFrame, finalize runs synchronously once with zero recursion
    vi.stubGlobal('requestAnimationFrame', undefined)
    let finalizeCalls = 0
    const noRafEngine = new KotoStreamingMarkdownEngine({
      container: document.createElement('div'),
      renderHtml: (s) => `<p>${s}</p>`,
      onFinalize: () => {
        finalizeCalls += 1
        if (finalizeCalls >= 3) noRafEngine.destroy()
      },
    })
    try {
      noRafEngine.setContent('abc', true)
      noRafEngine.setContent('abc', false)
      expect(finalizeCalls).toBe(1)
    } finally {
      noRafEngine.destroy()
    }
  })

  it('preserves UTF-16 surrogate pairs across pacing frames and keeps scanner signature stable and O(n) (F5 & F6)', async () => {
    // F5: emoji surrogate pair never splits into lone surrogate mid-stream
    for (const style of ['none', 'silk', 'typewriter'] as const) {
      const advance = controlFrames()
      const w = mount(KotoMarkdownView, {
        attachTo: document.body,
        props: { content: 'A🚀B', streaming: true, streamStyle: style, enableMermaid: false },
      })
      await flushPromises()
      const frames: string[] = []
      for (let i = 0; i < 5; i += 1) {
        advance()
        frames.push(w.get('p').element.textContent || '')
      }
      expect(frames.at(-1)).toBe('A🚀B')
      expect(frames.filter((t) => /[\uD800-\uDFFF]/u.test(t))).toEqual([])
      w.unmount()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }

    // F6: scanning identical unchanged ref-def produces deterministic signature
    const sigState = createStreamScanState()
    const firstSnap = scanStableSplitOffset('[ref]: /koto', sigState)
    expect(scanStableSplitOffset('[ref]: /koto', sigState)).toEqual(firstSnap)

    // F6: pure '-', pure ' ', plain, table, and ref-def long lines all scan in O(n)
    for (const [prefix, ch, withNewline] of [
      ['', 'x', true],
      ['', 'x', false],
      ['', '-', false],
      ['', ' ', false],
      ['| k | v |\n| --- | --- |\n| 1 | ', 'x', false],
      ['[ref]: https://example.org/', 'x', false],
    ] as const) {
      const state = createStreamScanState()
      let doc: string = prefix
      const chunk = withNewline ? `${ch.repeat(31)}\n` : ch.repeat(32)
      for (let i = 0; i < 500; i += 1) {
        doc += chunk
        scanStableSplitOffset(doc, state)
      }
      expect(state.totalScannedChars).toBeLessThan(doc.length * 3)
    }

    // True LRU KaTeX eviction verification
    clearKatexRenderCache()
    const spy = vi.spyOn(katex, 'renderToString')
    for (let i = 0; i < 300; i += 1) {
      renderKatexString(`x_${i}`, false)
    }
    expect(spy).toHaveBeenCalledTimes(300)
    renderKatexString('x_0', false)
    expect(spy).toHaveBeenCalledTimes(300)
    renderKatexString('x_300', false)
    expect(spy).toHaveBeenCalledTimes(301)
    renderKatexString('x_0', false)
    expect(spy).toHaveBeenCalledTimes(301)
    renderKatexString('x_1', false)
    expect(spy).toHaveBeenCalledTimes(302)
  })

  it('keeps links consistent across same-batch ref+def chunking and shortcut refs before colon (G1)', async () => {
    const start = 'See [Koto][ref]\n\nNext'
    const withRef = `${start}\n\n[ref]: /koto\n`
    const end = `${withRef}\nEnd`

    for (const chunks of [
      [end],
      [start, withRef, end],
      [withRef, end],
      ['See [Koto][ref]', withRef, end],
    ] as const) {
      const w = mount(KotoMarkdownView, {
        props: { content: chunks[0], streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      for (const content of chunks.slice(1)) {
        await w.setProps({ content })
      }
      await w.setProps({ streaming: false })
      expect(w.findAll('a').map((el) => el.attributes('href'))).toEqual(['/koto'])
      w.unmount()
    }

    // Inline shortcut reference immediately followed by ':'
    const first = 'Visit [ref]: example.\n\nNext'
    const full = `${first}\n\n[ref]: /koto`
    for (const style of ['none', 'silk'] as const) {
      const advance = controlFrames()
      const w = mount(KotoMarkdownView, {
        attachTo: document.body,
        props: { content: first, streaming: true, streamStyle: style, enableMermaid: false },
      })
      await flushPromises()
      advance(100)
      await w.setProps({ content: full })
      advance(100)
      await w.setProps({ streaming: false })
      advance(100)
      expect(w.findAll('a').map((el) => el.attributes('href'))).toEqual(['/koto'])
      w.unmount()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })

  it('keeps single paragraph/fence after repeated natural/flush finalizations and preserves updated ref URL after copyLabel reRender (G2 & G3)', async () => {
    for (const mode of ['natural', 'flush', 'natural+flush', 'flush+flush'] as const) {
      const w = mount(KotoMarkdownView, {
        props: { content: 'Hello', streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      if (mode.startsWith('natural')) await w.setProps({ streaming: false })
      else (w.vm as { flush: () => void }).flush()
      if (mode.endsWith('+flush')) (w.vm as { flush: () => void }).flush()
      await w.setProps({ content: 'Hello World', streaming: true })
      await w.setProps({ streaming: false })
      expect(w.findAll('p').map((el) => el.text())).toEqual(['Hello World'])
      w.unmount()
    }

    const wFence = mount(KotoMarkdownView, {
      props: { content: '~~~text\necho ', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wFence.setProps({ streaming: false })
    ;(wFence.vm as { flush: () => void }).flush()
    await wFence.setProps({ content: '~~~text\necho hi\n~~~', streaming: true })
    await wFence.setProps({ streaming: false })
    expect(wFence.findAll('pre code').map((el) => el.text())).toEqual(['echo hi'])
    expect(wFence.find('p').exists()).toBe(false)
    wFence.unmount()

    // G3: copyLabel re-render after finalize must not lock old partial ref URL on resume
    const firstRef = 'See [Koto][ref]\n\n[ref]: /ko'
    const wCopy = mount(KotoMarkdownView, {
      props: { content: firstRef, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wCopy.setProps({ streaming: false })
    await wCopy.setProps({ copyLabel: 'Copy' })
    expect(wCopy.get('a').attributes('href')).toBe('/ko')
    await wCopy.setProps({ content: `${firstRef}to`, streaming: true })
    await wCopy.setProps({ streaming: false })
    expect(wCopy.get('a').attributes('href')).toBe('/koto')
    wCopy.unmount()
  })

  it('preserves backslash-paren in nested quoted list fences, 2/4-space list fences, and emoji surrogate pairs in code reveal spans (G4 & G5)', async () => {
    const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    for (const content of ['~~~sh\necho \\(HOME', '- > ~~~sh\n  > echo \\(HOME']) {
      copy.mockClear()
      const w = mount(KotoMarkdownView, {
        attachTo: document.body,
        props: { content, streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      await w.get('[data-koto-code-copy]').trigger('click')
      await w.setProps({ streaming: false })
      await w.get('[data-koto-code-copy]').trigger('click')
      expect(copy.mock.calls).toEqual([['echo \\(HOME'], ['echo \\(HOME']])
      w.unmount()
    }

    for (const spaces of [2, 4]) {
      const indent = ' '.repeat(spaces)
      const content = `- shell\n\n${indent}~~~sh\n${indent}echo $HOME`
      const w = mount(KotoMarkdownView, {
        props: { content, streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      expect(w.findAll('pre code').map((n) => n.text())).toEqual(['echo $HOME'])
      w.unmount()
    }

    // G5: code block reveal spans keep emoji surrogate pair intact
    const advance = controlFrames()
    const wEmoji = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: { content: '~~~text\n🚀ABC\n~~~', streaming: true, streamStyle: 'silk', enableMermaid: false },
    })
    await flushPromises()
    advance(20)
    expect(wEmoji.get('pre code').text()).toBe('🚀ABC')
    const pieces = wEmoji.findAll('pre code .koto-reveal-span').map((el) => el.text())
    expect(pieces.filter((text) => /[\uD800-\uDFFF]/u.test(text))).toEqual([])
    wEmoji.unmount()
  })

  it('preserves container ref titles without trailing newline, paragraph-continuation shortcut refs, and container fence exits (H1-H4)', async () => {
    const links = (w: ReturnType<typeof mount>) =>
      w.findAll('a').map((a) => [a.text(), a.attributes('href'), a.attributes('title')])

    // H1: list & blockquote ref definitions appending title without trailing newline (natural & flush)
    for (const [prefix, title] of [
      ['- Visit [Koto][ref]\n\n  [ref]: /koto\n', '  "Koto UI"'],
      ['> Visit [Koto][ref]\n>\n> [ref]: /koto\n', '> "Koto UI"'],
    ] as const) {
      const content = prefix + title
      const live = mount(KotoMarkdownView, {
        props: { content: prefix, streaming: true, streamStyle: 'none', enableMermaid: false },
      })
      await flushPromises()
      await live.setProps({ content })
      await live.setProps({ streaming: false })
      expect(links(live)).toEqual([['Koto', '/koto', 'Koto UI']])
      live.unmount()
    }

    for (const style of ['none', 'silk', 'typewriter'] as const) {
      const advance = controlFrames()
      const prefix = '- Visit [Koto][ref]\n\n  [ref]: /koto\n'
      const live = mount(KotoMarkdownView, {
        attachTo: document.body,
        props: { content: prefix, streaming: true, streamStyle: style, enableMermaid: false },
      })
      await flushPromises()
      advance(100)
      await live.setProps({ content: `${prefix}  "Koto UI"` })
      ;(live.vm as { flush: () => void }).flush()
      expect(links(live)).toEqual([['Koto', '/koto', 'Koto UI']])
      live.unmount()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }

    // H2: exiting unclosed quoted list fence into top-level backtick fence copies clean code
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const h2Content = '- > ~~~sh\n  > echo in\n```sh\necho out'
    const wH2 = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: { content: h2Content, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    const copyBtns = wH2.findAll('[data-koto-code-copy]')
    expect(copyBtns).toHaveLength(2)
    await copyBtns[1].trigger('click')
    expect(write.mock.calls).toEqual([['echo out']])
    wH2.unmount()

    // H3: paragraph continuation looking like ref-def resolves as shortcut ref link
    const h3First = 'Hello\n[ref]: example.\n\nNext'
    const wH3 = mount(KotoMarkdownView, {
      props: { content: h3First, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    await wH3.setProps({ content: `${h3First}\n\n[ref]: /koto` })
    await wH3.setProps({ streaming: false })
    expect(links(wH3)).toEqual([['ref', '/koto', undefined]])
    wH3.unmount()

    // H4a: sibling list item exits unclosed list fence cleanly without extra empty code block
    const wH4a = mount(KotoMarkdownView, {
      props: { content: '- ~~~sh\n  echo hi\n- Next', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    expect(wH4a.findAll('pre code').map((n) => n.text())).toEqual(['echo hi'])
    wH4a.unmount()

    // H4b: indented code starting with $$ stays raw code block during streaming
    const wH4b = mount(KotoMarkdownView, {
      props: { content: '    $$value\n    more', streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    expect(wH4b.findAll('pre code').map((n) => n.text())).toEqual(['$$value\nmore'])
    wH4b.unmount()
  })

  it('never re-parents .koto-math-stage on promotion or finalize so CSS cross-dissolve runs uninterrupted', async () => {
    const advance = controlFrames()
    const prefix = '公式如下：\n\n$$\nE = mc^2'
    const closed = `${prefix}\n$$`
    const withNextBlock = `${closed}\n\n\`\`\`go\nfmt.Println(1)\n\`\`\``

    const w = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: { content: prefix, streaming: true, streamStyle: 'silk', enableMermaid: false },
    })
    await flushPromises()
    advance(60)

    const container = w.get('.koto-prose').element as HTMLElement
    const stage = container.querySelector<HTMLElement>('.koto-math-stage')!
    expect(stage).toBeTruthy()
    // Mock non-zero height so dissolveMathStage activates the real CSS transition path
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      width: 300,
      height: 64,
      top: 0,
      left: 0,
      right: 300,
      bottom: 64,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    const movedRealNodes: Node[] = []
    const origInsertBefore = container.insertBefore.bind(container)
    vi.spyOn(container, 'insertBefore').mockImplementation(<T extends Node>(node: T, child: Node | null): T => {
      if ((node as Node) === stage) movedRealNodes.push(node)
      return origInsertBefore(node, child)
    })

    // Close $$ -> starts cross-dissolve
    await w.setProps({ content: closed })
    advance(15)
    // Subsequent block arrives immediately -> promotes math stage past safeOffset
    await w.setProps({ content: withNextBlock })
    advance(30)
    // Finalize stream -> removes comment marker without moving stage
    await w.setProps({ streaming: false })
    advance(10)

    expect(movedRealNodes).toEqual([])
    expect(container.querySelector('.koto-math-stage')).toBe(stage)
    expect(stage.querySelector('.koto-math-stage-rendered')?.classList.contains('is-visible')).toBe(true)
    w.unmount()
  })

  it('measures block math startH BEFORE populating rndLayer and keeps height transition past 340ms for short revealMs (P0 #1)', async () => {
    const advance = controlFrames()
    const w = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: {
        content: '$$\n\\frac{a}{b}',
        streaming: true,
        streamStyle: 'silk',
        streamRevealMs: 180,
        enableMermaid: false,
      },
    })
    await flushPromises()
    advance(40)

    const stage = w.get('.koto-math-stage').element as HTMLElement
    const rndLayer = stage.querySelector<HTMLElement>('.koto-math-stage-rendered')!
    expect(rndLayer.innerHTML).toBe('')

    // Simulate real CSS Grid behavior: stage height grows as soon as rndLayer receives tall KaTeX markup
    vi.spyOn(stage, 'getBoundingClientRect').mockImplementation(() => {
      const h = rndLayer.innerHTML.length > 0 ? 120 : 64
      return { width: 320, height: h, top: 0, left: 0, right: 320, bottom: h, x: 0, y: 0, toJSON: () => ({}) }
    })
    vi.spyOn(rndLayer, 'getBoundingClientRect').mockReturnValue({
      width: 300,
      height: 92,
      top: 0,
      left: 0,
      right: 300,
      bottom: 92,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      paddingTop: '12px',
      paddingBottom: '12px',
      borderTopWidth: '1px',
      borderBottomWidth: '1px',
    } as CSSStyleDeclaration)

    await w.setProps({ content: '$$\n\\frac{a}{b}\n$$' })
    // Advance frames until dissolveMathStage triggers (locks startH = 64px BEFORE innerHTML grew stage to 120px)
    let lockedHeight = ''
    for (let i = 0; i < 10; i += 1) {
      advance(1)
      if (stage.dataset.kotoMathClosed === '1') {
        lockedHeight = stage.style.height
        break
      }
    }
    expect(lockedHeight).toBe('64px')

    // Double-rAF transitions height to targetH = ceil(92 + 26) = 118px
    advance(2)
    expect(stage.style.height).toBe('118px')
    expect(rndLayer.classList.contains('is-visible')).toBe(true)

    // With short revealMs=180, at +280ms (< 340+80=420ms) height MUST still remain locked (not cut off early)
    advance(16) // 16 * 16ms = 256ms
    expect(stage.style.height).toBe('118px')

    // Past 340 + 80 = 420ms, height releases cleanly and source layer is removed
    advance(15)
    expect(stage.style.height).toBe('')
    expect(stage.querySelector('.koto-math-stage-source')).toBeNull()
    w.unmount()
  })

  it('never collapses multi-column streaming tables across partial separator lines and validates column counts (P0 #2)', async () => {
    expect(isCompleteTableSepLine('| --- |', 3)).toBe(false)
    expect(isCompleteTableSepLine('| --- | --- |', 3)).toBe(false)
    expect(isCompleteTableSepLine('| --- | --- | :', 3)).toBe(false)
    expect(isCompleteTableSepLine('| --- | --- | -', 3)).toBe(true)
    expect(isCompleteTableSepLine('| :--- | :---: | ---: |', 3)).toBe(true)

    const fullTable = [
      '| 块类型 | 流式策略 | 重刷次数 |',
      '| :--- | :---: | ---: |',
      '| 表格 | 逐格同步 | 0 次 |',
    ].join('\n')

    const headerEnd = fullTable.indexOf('\n')
    const w = mount(KotoMarkdownView, {
      props: {
        content: fullTable.slice(0, headerEnd),
        streaming: true,
        streamStyle: 'none',
        enableMermaid: false,
      },
    })
    await flushPromises()
    expect(w.find('table').exists()).toBe(true)
    expect(w.findAll('thead th')).toHaveLength(3)

    // Stream character-by-character across the entire separator line and body row
    for (let pos = headerEnd + 1; pos <= fullTable.length; pos += 1) {
      await w.setProps({ content: fullTable.slice(0, pos), streaming: true })
      expect(w.find('table').exists(), `collapsed at prefix: ${JSON.stringify(fullTable.slice(0, pos))}`).toBe(true)
      expect(w.findAll('thead th')).toHaveLength(3)
    }

    // Escaped pipe inside header cell keeps accurate 2-column count
    const escapedHeader = '| A \\| B | C |\n| -'
    expect(prepareStreamingTail(escapedHeader)).toContain('| --- | --- |')
    w.unmount()
  })

  it('preserves active .koto-reveal-span nodes in block math source across trailing newline and lone closing $ (P1 #5)', async () => {
    const advance = controlFrames()
    const base = '$$\n\\text{Attention}(Q, K, V) = V'
    const w = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: {
        content: base,
        streaming: true,
        streamStyle: 'silk',
        streamRevealMs: 800,
        enableMermaid: false,
      },
    })
    await flushPromises()
    advance(25)

    const srcLayer = w.get('.koto-math-stage-source').element as HTMLElement
    const initialSpans = Array.from(srcLayer.querySelectorAll('.koto-reveal-span'))
    expect(initialSpans.length).toBeGreaterThan(0)

    // Append trailing newline, then lone '$' right before closing '$$'
    await w.setProps({ content: `${base}\n` })
    advance(2)
    await w.setProps({ content: `${base}\n$` })
    advance(2)

    // Every previously animating reveal span MUST remain intact (zero textContent wipe)
    expect(initialSpans.every((span) => srcLayer.contains(span))).toBe(true)
    w.unmount()
  })

  it('applies .koto-frame-enter to newly inserted block frames when animation is enabled and skips it in none mode (P1 #6)', async () => {
    const sample = [
      '> 引用块',
      '',
      '| 列A | 列B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      '$$\nE = mc^2',
    ].join('\n')

    const advance = controlFrames()
    const wSilk = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: { content: sample, streaming: true, streamStyle: 'silk', enableMermaid: false },
    })
    await flushPromises()
    advance(60)
    expect(wSilk.get('blockquote').classes()).toContain('koto-frame-enter')
    expect(wSilk.get('.koto-table-wrap').classes()).toContain('koto-frame-enter')
    expect(wSilk.get('.koto-math-stage').classes()).toContain('koto-frame-enter')

    await wSilk.setProps({ content: `${sample}\n$$\n\n\`\`\`text\nhello\n\`\`\`` })
    advance(40)
    expect(wSilk.get('.koto-code-block-wrap').classes()).toContain('koto-frame-enter')
    wSilk.unmount()

    vi.unstubAllGlobals()
    vi.restoreAllMocks()

    const wNone = mount(KotoMarkdownView, {
      props: { content: `${sample}\n$$\n\n\`\`\`text\nhello\n\`\`\``, streaming: true, streamStyle: 'none', enableMermaid: false },
    })
    await flushPromises()
    expect(wNone.find('.koto-frame-enter').exists()).toBe(false)
    wNone.unmount()
  })

  it('preserves code reveal timestamps when lazy Shiki grammar finishes loading after finalize and deduplicates pending requests (P1 #7)', async () => {
    const advance = controlFrames()
    const codeMd = '```lua\nlocal x = 42\nreturn x\n```\n\n后续段落'
    const w = mount(KotoMarkdownView, {
      attachTo: document.body,
      props: {
        content: codeMd,
        streaming: true,
        streamStyle: 'silk',
        streamRevealMs: 1200,
        enableMermaid: false,
      },
    })
    await flushPromises()
    advance(25)

    // Finalize stream while reveal spans are still well within 1200ms window
    await w.setProps({ streaming: false })
    advance(10)

    const pre = w.get('pre.koto-shiki-pre').element as HTMLPreElement
    // Wait for lazy Lua grammar to finish loading and apply via syncShikiCodeElement
    await ensureShikiLanguage('lua')
    await flushPromises()

    expect(pre.dataset.shikiState).toBe('done')
    expect(pre.querySelectorAll('span[style*="--shiki-dark"]').length).toBeGreaterThan(0)
    const lines = Array.from(pre.querySelectorAll<HTMLElement & { _kotoCharBornAt?: number[] }>('code > span.line'))
    expect(lines.length).toBe(2)
    expect(lines.every((l) => Array.isArray(l._kotoCharBornAt) && l._kotoCharBornAt.length > 0)).toBe(true)
    // Active reveal spans still present because elapsed < 1200ms (not wiped by blind innerHTML!)
    expect(pre.querySelectorAll('.koto-reveal-span').length).toBeGreaterThan(0)
    expect(pre.querySelector('code')?.textContent).toBe('local x = 42\nreturn x')
    w.unmount()

    // Deduplication: concurrent highlightPendingCodeBlocks calls for the same pending <pre> invoke applyHighlight only once
    const host = document.createElement('div')
    host.innerHTML = '<pre class="shiki koto-shiki-pre" data-shiki-lang="kotlin" data-shiki-state="pending"><code>val n = 1</code></pre>'
    const applySpy = vi.fn((targetPre: HTMLPreElement, html: string) => {
      targetPre.querySelector('code')!.innerHTML = html
      targetPre.dataset.shikiState = 'done'
    })
    await Promise.all([
      highlightPendingCodeBlocks(host, { applyHighlight: applySpy }),
      highlightPendingCodeBlocks(host, { applyHighlight: applySpy }),
      highlightPendingCodeBlocks(host, { applyHighlight: applySpy }),
    ])
    expect(applySpy).toHaveBeenCalledTimes(1)
  })
})
