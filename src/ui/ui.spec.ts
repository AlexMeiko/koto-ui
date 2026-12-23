import { createApp, defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  createKotoUI,
  KotoButton,
  KotoDataTable,
  KotoDescriptionGrid,
  KotoDescriptionItem,
  KotoDetailState,
  KotoFilterBar,
  KotoFormActions,
  KotoImageLightbox,
  KotoModal,
  KotoPagination,
  KotoSwitchField,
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
    expect(app.component('KotoSwitchField')).toBe(KotoSwitchField)
    expect(app.component('KotoFilterBar')).toBe(KotoFilterBar)
    expect(app.component('KotoDescriptionGrid')).toBe(KotoDescriptionGrid)
    expect(app.component('KotoDetailState')).toBe(KotoDetailState)
    expect(app.component('KotoFormActions')).toBe(KotoFormActions)
  })

  it('resolves UI, Chat, and Markdown components cleanly via KotoResolver', () => {
    const resolver = KotoResolver()
    expect(resolver.resolve('KotoButton')).toEqual({
      name: 'KotoButton',
      from: 'koto-ui/ui',
      sideEffects: ['koto-ui/style.css'],
    })
    for (const name of [
      'KotoDescriptionGrid',
      'KotoDescriptionItem',
      'KotoDetailState',
      'KotoFilterBar',
      'KotoFormActions',
      'KotoSwitchField',
    ]) {
      expect(resolver.resolve(name)).toEqual({
        name,
        from: 'koto-ui/ui',
        sideEffects: ['koto-ui/style.css'],
      })
    }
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

  it('renders KotoTagMultiSelect with search filter, selected bar, and Enter quick-toggle', async () => {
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
    expect(wrapper.findAll('.koto-tag-selected-pill')).toHaveLength(1)

    const input = wrapper.get('input')
    await input.setValue('Go')
    expect(wrapper.findAll('.koto-tag-chip').map((b) => b.text())).toEqual(['Go 后端'])
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([[2, 1]])
  })

  it('supports clickableRow toggle & button-only lock in KotoSwitchField', async () => {
    const clickable = mount(KotoSwitchField, {
      props: { modelValue: false, label: '实时桌面通知', clickableRow: true },
      slots: { 'label-extra': '<a class="extra-link" href="#">规则</a>' },
    })
    // Clicking nested link should not toggle
    await clickable.get('.extra-link').trigger('click')
    expect(clickable.emitted('update:modelValue')).toBeUndefined()
    // Clicking label text on whole row should toggle
    await clickable.get('.koto-switch-field-label').trigger('click')
    expect(clickable.emitted('update:modelValue')?.[0]).toEqual([true])

    // clickableRow = false forces clicking only the switch button
    const locked = mount(KotoSwitchField, {
      props: { modelValue: false, label: '高危开关', clickableRow: false },
    })
    await locked.get('.koto-switch-field-label').trigger('click')
    expect(locked.emitted('update:modelValue')).toBeUndefined()
    await locked.get('button[role="switch"]').trigger('click')
    expect(locked.emitted('update:modelValue')?.[0]).toEqual([true])
  })

  it('renders KotoDescriptionGrid/Item with muted empty state and opt-in copy button', () => {
    const Host = defineComponent({
      components: { KotoDescriptionGrid, KotoDescriptionItem },
      template: `
        <KotoDescriptionGrid :columns="3" variant="card">
          <KotoDescriptionItem label="接口" value="https://api.example.com" copyable mono />
          <KotoDescriptionItem label="负责人" value="guwolf" />
          <KotoDescriptionItem label="备注" :value="null" empty-text="未填写" />
        </KotoDescriptionGrid>
      `,
    })
    const wrapper = mount(Host)
    expect(wrapper.findAll('.koto-desc-copy')).toHaveLength(1)
    const emptyVal = wrapper.find('.koto-desc-value.is-empty')
    expect(emptyVal.exists()).toBe(true)
    expect(emptyVal.text()).toBe('未填写')
  })

  it('renders KotoFilterBar with clearable Esc, activeCount reset badge, and search', async () => {
    const wrapper = mount(KotoFilterBar, {
      props: { modelValue: 'demo-keyword', activeCount: 2 },
    })
    expect(wrapper.find('.koto-filterbar-reset').exists()).toBe(true)
    expect(wrapper.find('.koto-filterbar-badge').text()).toBe('2')

    await wrapper.get('input').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([''])

    await wrapper.get('.koto-filterbar-reset').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })

  it('renders KotoDetailState skeleton, error with retry, and empty action slot', async () => {
    const skel = mount(KotoDetailState, { props: { loading: true } })
    expect(skel.find('.koto-detail-state--skeleton').exists()).toBe(true)

    const err = mount(KotoDetailState, { props: { error: '502 Bad Gateway' } })
    expect(err.find('.koto-detail-state--error').exists()).toBe(true)
    await err.get('button').trigger('click')
    expect(err.emitted('retry')).toHaveLength(1)

    const empty = mount(KotoDetailState, {
      props: { empty: true, emptyTitle: '暂无任务' },
      slots: { 'empty-action': '<button class="new-btn">新建</button>' },
    })
    expect(empty.find('.new-btn').exists()).toBe(true)
  })

  it('locks cancel button while loading in KotoFormActions and guards KotoModal backdrop', async () => {
    const actions = mount(KotoFormActions, {
      props: { loading: true, dirty: true },
    })
    const buttons = actions.findAll('button')
    expect(buttons[0].attributes('disabled')).toBeDefined()

    const modal = mount(KotoModal, {
      props: { open: true, title: '编辑表单', closeOnBackdrop: false },
      global: { stubs: { Teleport: true } },
    })
    await modal.get('.koto-overlay-backdrop').trigger('mousedown')
    expect(modal.emitted('close')).toBeUndefined()
    expect(modal.emitted('backdrop-blocked')).toHaveLength(1)
  })

  it('guards interactive clicks inside KotoDataTable rows and supports KotoPagination page jump', async () => {
    const table = mount(KotoDataTable, {
      props: {
        columns: [
          { key: 'name', label: '名称' },
          { key: 'act', label: '操作' },
        ],
        rows: [{ id: 1, name: '项目A' }],
        loading: true,
        rowClickable: true,
      },
      slots: {
        'cell-act': '<button class="row-edit-btn">编辑</button>',
      },
    })
    expect(table.find('.koto-table-progress').exists()).toBe(true)
    await table.get('.row-edit-btn').trigger('click')
    expect(table.emitted('row-click')).toBeUndefined()
    await table.get('tbody td').trigger('click')
    expect(table.emitted('row-click')).toHaveLength(1)

    const pg = mount(KotoPagination, {
      props: { page: 1, pageSize: 20, total: 400 },
    })
    const jumpInput = pg.get('.koto-pagination-jump-input')
    await jumpInput.setValue('12')
    await jumpInput.trigger('keydown', { key: 'Enter' })
    expect(pg.emitted('update:page')?.[0]).toEqual([12])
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
