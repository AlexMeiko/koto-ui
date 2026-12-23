import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import KotoMarkdownView from './KotoMarkdownView.vue'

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
})
