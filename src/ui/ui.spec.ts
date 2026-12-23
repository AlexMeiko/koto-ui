import { createApp, defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  createKotoUI,
  KotoButton,
  KotoDataTable,
  KotoImageLightbox,
  KotoTagMultiSelect,
  useKotoUi,
} from './index'
import { KotoResolver } from '../resolver'

describe('koto-ui/ui & plugin registration', () => {
  it('registers prefixed components via app.use(createKotoUI)', () => {
    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(createKotoUI({ prefix: 'Koto' }))
    expect(app.component('KotoButton')).toBe(KotoButton)
    expect(app.component('KotoDataTable')).toBe(KotoDataTable)
    expect(app.component('KotoImageLightbox')).toBe(KotoImageLightbox)
  })

  it('resolves UI, Chat, and Markdown components cleanly via KotoResolver', () => {
    const resolver = KotoResolver()
    expect(resolver.resolve('KotoButton')).toEqual({
      name: 'KotoButton',
      from: 'koto-ui/ui',
      sideEffects: ['koto-ui/style.css'],
    })
    expect(resolver.resolve('KotoChatAgentBlocks')).toEqual({
      name: 'KotoChatAgentBlocks',
      from: 'koto-ui/chat',
      sideEffects: ['koto-ui/style.css'],
    })
    expect(resolver.resolve('KotoMarkdownView')).toEqual({
      name: 'KotoMarkdownView',
      from: 'koto-ui/markdown',
      sideEffects: ['koto-ui/style.css'],
    })
    expect(resolver.resolve('ElButton')).toBeUndefined()
  })

  it('renders KotoTagMultiSelect with search filter and selected-first ordering', async () => {
    const wrapper = mount(KotoTagMultiSelect, {
      props: {
        modelValue: [2],
        options: [
          { id: 1, label: 'Go 后端' },
          { id: 2, label: 'Vue 前端' },
          { id: 3, label: 'Docker 运维' },
        ],
      },
    })
    const buttons = wrapper.findAll('.koto-tag-chip')
    expect(buttons[0].text()).toBe('Vue 前端')
    await wrapper.get('input').setValue('Go')
    expect(wrapper.findAll('.koto-tag-chip').map((b) => b.text())).toEqual(['Go 后端'])
  })

  it('provides Promise-based confirm and toast notifications via useKotoUi', async () => {
    const ui = useKotoUi()
    ui.toast.success('已保存')
    expect(ui.toasts.value.some((t) => t.message === '已保存')).toBe(true)

    const promise = ui.confirm({ title: '删除确认', message: '确定删除？', danger: true })
    expect(ui.confirmState.value.open).toBe(true)
    ui.resolveConfirm(true)
    expect(await promise).toBe(true)
    await flushPromises()
  })
})
