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

  it('supports KotoDataTable single-column 3-state sort, sortKey override, defaultSortOrder, and aria-sort', async () => {
    const plain = mount(KotoDataTable, {
      props: {
        columns: [{ key: 'name', label: '名称' }],
        rows: [{ id: 1, name: 'A' }],
      },
    })
    expect(plain.find('.koto-table-sort-btn').exists()).toBe(false)
    expect(plain.get('th').attributes('aria-sort')).toBeUndefined()

    const wrapper = mount(KotoDataTable, {
      props: {
        columns: [
          { key: 'title', label: '标题' },
          { key: 'priority_label', label: '优先级', sortable: true, sortKey: 'priority', defaultSortOrder: 'desc' },
          { key: 'due_date', label: '截止日期', sortable: true },
        ],
        rows: [{ id: 1, title: 'T1', priority_label: '高', due_date: '2026-12-30' }],
        sort: null,
      },
    })
    const ths = wrapper.findAll('th')
    expect(ths[0].attributes('aria-sort')).toBeUndefined()
    expect(ths[1].attributes('aria-sort')).toBe('none')

    const prioBtn = ths[1].get('.koto-table-sort-btn')
    // Click 1 -> defaultSortOrder 'desc', using sortKey 'priority'
    await prioBtn.trigger('click')
    expect(wrapper.emitted('update:sort')?.[0]).toEqual([{ key: 'priority', order: 'desc' }])
    expect(wrapper.emitted('sort-change')?.[0]?.[0]).toMatchObject({
      key: 'priority',
      order: 'desc',
      sort: { key: 'priority', order: 'desc' },
    })
    await wrapper.setProps({ sort: { key: 'priority', order: 'desc' } })
    expect(wrapper.findAll('th')[1].attributes('aria-sort')).toBe('descending')

    // Click 2 -> opposite 'asc'
    await prioBtn.trigger('click')
    expect(wrapper.emitted('update:sort')?.[1]).toEqual([{ key: 'priority', order: 'asc' }])
    await wrapper.setProps({ sort: { key: 'priority', order: 'asc' } })
    expect(wrapper.findAll('th')[1].attributes('aria-sort')).toBe('ascending')

    // Click 3 -> null (restore default)
    await prioBtn.trigger('click')
    expect(wrapper.emitted('update:sort')?.[2]).toEqual([null])
    await wrapper.setProps({ sort: null })
    expect(wrapper.findAll('th')[1].attributes('aria-sort')).toBe('none')
  })

  it('supports KotoDataTable multi-column priority ranking, flipping, and re-numbering', async () => {
    const wrapper = mount(KotoDataTable, {
      props: {
        columns: [
          { key: 'priority', label: '优先级', sortable: true, defaultSortOrder: 'desc' },
          { key: 'due_date', label: '截止日期', sortable: true },
          { key: 'created_at', label: '创建时间', sortable: true, defaultSortOrder: 'desc' },
        ],
        rows: [],
        multipleSort: true,
        sort: [],
      },
    })
    const btns = wrapper.findAll('.koto-table-sort-btn')

    // Click A -> [A:desc] (rank badge hidden when only 1 active sort)
    await btns[0].trigger('click')
    const s1 = [{ key: 'priority', order: 'desc' as const }]
    expect(wrapper.emitted('update:sort')?.[0]).toEqual([s1])
    await wrapper.setProps({ sort: s1 })
    expect(wrapper.findAll('.koto-table-sort-rank')).toHaveLength(0)

    // Click B -> [A:desc, B:asc] -> ranks 1, 2
    await btns[1].trigger('click')
    const s2 = [
      { key: 'priority', order: 'desc' as const },
      { key: 'due_date', order: 'asc' as const },
    ]
    expect(wrapper.emitted('update:sort')?.[1]).toEqual([s2])
    await wrapper.setProps({ sort: s2 })

    // Click C -> [A:desc, B:asc, C:desc] -> ranks 1, 2, 3
    await btns[2].trigger('click')
    const s3 = [...s2, { key: 'created_at', order: 'desc' as const }]
    expect(wrapper.emitted('update:sort')?.[2]).toEqual([s3])
    await wrapper.setProps({ sort: s3 })
    expect(wrapper.findAll('.koto-table-sort-rank').map((el) => el.text())).toEqual(['1', '2', '3'])

    // Click B again -> flip B to desc, preserve rank 2
    await btns[1].trigger('click')
    const s4 = [
      { key: 'priority', order: 'desc' as const },
      { key: 'due_date', order: 'desc' as const },
      { key: 'created_at', order: 'desc' as const },
    ]
    expect(wrapper.emitted('update:sort')?.[3]).toEqual([s4])
    await wrapper.setProps({ sort: s4 })

    // Click B third time -> remove B, C automatically re-numbers to 2
    await btns[1].trigger('click')
    const s5 = [
      { key: 'priority', order: 'desc' as const },
      { key: 'created_at', order: 'desc' as const },
    ]
    expect(wrapper.emitted('update:sort')?.[4]).toEqual([s5])
    await wrapper.setProps({ sort: s5 })
    expect(wrapper.findAll('.koto-table-sort-rank').map((el) => el.text())).toEqual(['1', '2'])
  })

  it('sorts rows locally without mutating input, enforces NULLS LAST in asc/desc, and supports custom sortFn', async () => {
    const originalRows = [
      { id: 1, name: 'B', priority: 2, due: null as string | null },
      { id: 2, name: 'A', priority: 3, due: '2026-12-20' },
      { id: 3, name: 'C', priority: 1, due: '' },
      { id: 4, name: 'D', priority: 3, due: '2026-12-10' },
    ]
    const snapshotIds = originalRows.map((r) => r.id)

    const wrapper = mount(KotoDataTable, {
      props: {
        columns: [
          { key: 'name', label: '名称', sortable: true },
          {
            key: 'priority',
            label: '权重',
            sortable: true,
            defaultSortOrder: 'desc',
            sortFn: (a, b) => a.priority - b.priority,
          },
          { key: 'due', label: '截止', sortable: true },
        ],
        rows: originalRows,
        sortMode: 'local',
        multipleSort: true,
      },
    })

    // Click 'due' (asc) -> non-empty dates first (12-10, 12-20), null/'' sink to bottom
    const btns = wrapper.findAll('.koto-table-sort-btn')
    await btns[2].trigger('click')
    let names = wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())
    expect(names).toEqual(['D', 'A', 'B', 'C'])

    // Click 'due' again (desc) -> 12-20, 12-10, null/'' STILL sink to bottom (NULLS LAST)
    await btns[2].trigger('click')
    names = wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())
    expect(names).toEqual(['A', 'D', 'B', 'C'])

    // Clear 'due', then multi-sort by custom sortFn priority desc + due asc
    await btns[2].trigger('click')
    await btns[1].trigger('click') // priority desc -> [A(3), D(3), B(2), C(1)]
    await btns[2].trigger('click') // tie-breaker due asc -> D(12-10) before A(12-20)
    names = wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())
    expect(names).toEqual(['D', 'A', 'B', 'C'])

    // Original rows array must remain completely untouched
    expect(originalRows.map((r) => r.id)).toEqual(snapshotIds)

    // P0-6 regression: local sort MUST respect column.sortKey when row carries sortKey distinct from display key
    const sortKeyTable = mount(KotoDataTable, {
      props: {
        columns: [
          { key: 'title', label: '任务' },
          { key: 'priority_label', label: '优先级', sortable: true, sortKey: 'priority_rank', defaultSortOrder: 'desc' },
        ],
        rows: [
          { id: 1, title: '低优', priority_label: '低', priority_rank: 1 },
          { id: 2, title: '高优', priority_label: '高', priority_rank: 3 },
          { id: 3, title: '中优', priority_label: '中', priority_rank: 2 },
        ],
        sortMode: 'local',
      },
    })
    await sortKeyTable.get('.koto-table-sort-btn').trigger('click')
    const orderedTitles = sortKeyTable.findAll('tbody tr').map((tr) => tr.find('td').text())
    expect(orderedTitles).toEqual(['高优', '中优', '低优'])

    // T2 regression: sortDirections starting with null advances to 'asc' on first click
    const nullFirstTable = mount(KotoDataTable, {
      props: {
        rows: [{ id: 1 }],
        columns: [{ key: 'id', label: 'ID', sortable: true, sortDirections: [null, 'asc', 'desc'] }],
      },
    })
    await nullFirstTable.get('.koto-table-sort-btn').trigger('click')
    expect(nullFirstTable.emitted('update:sort')?.[0]).toEqual([{ key: 'id', order: 'asc' }])

    // T3 (Option A): custom sortFn retains full control over row ordering (e.g. multi-field sort even when column value is empty)
    const customSortFnTable = mount(KotoDataTable, {
      props: {
        rows: [
          { id: 1, remark: '', pinned: 1, priority: 5 },
          { id: 2, remark: '普通', pinned: 0, priority: 1 },
        ],
        columns: [
          {
            key: 'remark',
            label: '备注',
            sortable: true,
            sortFn: (a, b) => (b.pinned - a.pinned) || (b.priority - a.priority),
          },
        ],
        sort: { key: 'remark', order: 'asc' },
        sortMode: 'local',
      },
    })
    expect(customSortFnTable.findAll('tbody tr td').map((c) => c.text())).toEqual(['', '普通'])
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
