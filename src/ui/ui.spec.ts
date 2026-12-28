import { createApp, createSSRApp, defineComponent, nextTick, reactive, ref, watch } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  _resetOverlayStackForTest,
  createKotoUI,
  getKotoOverlayBaseZIndex,
  KotoButton,
  KotoConfirmDialog,
  KotoDataTable,
  KotoDescriptionGrid,
  KotoDescriptionItem,
  KotoDetailState,
  KotoDrawer,
  KotoFilterBar,
  KotoFormActions,
  KotoImageLightbox,
  KotoInput,
  KotoLoadingOverlay,
  KotoModal,
  KotoPagination,
  KotoPopover,
  KotoProgressBar,
  KotoSegmentedTabs,
  KotoSelect,
  KotoSwitchField,
  KotoTagMultiSelect,
  KotoTextarea,
  KotoToastContainer,
  setKotoOverlayBaseZIndex,
  useFloatingPosition,
  useKotoForm,
  useKotoUi,
  useOverlayStack,
  type KotoSelectChangeOption,
  type KotoSelectOption,
} from './index'
import { KotoResolver } from '../resolver'

afterEach(() => {
  _resetOverlayStackForTest()
  useKotoUi().cancelAllDialogs()
  useKotoUi().toasts.value.splice(0)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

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
    expect(app.component('KotoInput')).toBe(KotoInput)
    expect(app.component('KotoTextarea')).toBe(KotoTextarea)
    expect(app.component('KotoPopover')).toBe(KotoPopover)
    expect(app.component('KotoSelect')).toBe(KotoSelect)
    expect(app.component('KotoLoadingOverlay')).toBe(KotoLoadingOverlay)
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
      'KotoInput',
      'KotoLoadingOverlay',
      'KotoPopover',
      'KotoSelect',
      'KotoSwitchField',
      'KotoTextarea',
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

  it('manages dynamic overlay z-index, baseZIndex, lockScroll differentiation, Lightbox Escape stack, and Toast layering (REQ-09)', async () => {
    expect(getKotoOverlayBaseZIndex()).toBe(1000)
    // Invalid values are ignored
    setKotoOverlayBaseZIndex(-5)
    setKotoOverlayBaseZIndex(Number.NaN)
    setKotoOverlayBaseZIndex(12.5)
    expect(getKotoOverlayBaseZIndex()).toBe(1000)

    // createKotoUI({ baseZIndex }) updates base z-index on install
    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(createKotoUI({ baseZIndex: 2500 }))
    expect(getKotoOverlayBaseZIndex()).toBe(2500)

    // Non-scroll-locking overlay does NOT lock document.body.style.overflow
    const popOpen = ref(false)
    let popClosed = false
    const PopHost = defineComponent({
      setup() {
        const { zIndex } = useOverlayStack(popOpen, () => { popClosed = true; popOpen.value = false }, { lockScroll: false })
        return { zIndex }
      },
      template: '<div :data-z="zIndex" />',
    })
    const popW = mount(PopHost)
    popOpen.value = true
    await nextTick()
    expect(document.body.style.overflow).toBe('')
    expect(Number(popW.attributes('data-z'))).toBe(2501)
    popOpen.value = false
    await nextTick()
    expect(popClosed).toBe(false)
    popW.unmount()

    // Modal -> Lightbox stacked: z-index increases, Escape closes ONLY Lightbox, Toast stays above both
    const modalOpen = ref(true)
    const lightboxSrc = ref<string | null>('https://example.com/pic.png')
    const ui = useKotoUi()
    ui.toast.info('提示消息')

    const StackHost = defineComponent({
      components: { KotoModal, KotoDrawer, KotoImageLightbox, KotoToastContainer },
      setup: () => ({ modalOpen, lightboxSrc }),
      template: `
        <KotoModal :open="modalOpen" title="外层弹窗" modal-class="custom-modal" backdrop-class="custom-bg" initial-focus=".focus-me" @close="modalOpen = false">
          <input class="focus-me" />
        </KotoModal>
        <KotoImageLightbox :src="lightboxSrc" @close="lightboxSrc = null" />
        <KotoToastContainer />
      `,
    })
    const stackW = mount(StackHost, { attachTo: document.body })
    await flushPromises()

    const modalBackdrop = document.body.querySelector('.koto-overlay-backdrop') as HTMLElement
    const modalEl = document.body.querySelector('.koto-modal') as HTMLElement
    const lightboxBackdrop = document.body.querySelector('.koto-lightbox-backdrop') as HTMLElement
    const toastStack = document.body.querySelector('.koto-toast-stack') as HTMLElement

    expect(modalBackdrop.classList.contains('custom-bg')).toBe(true)
    expect(modalEl.classList.contains('custom-modal')).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')

    const zModal = Number(modalBackdrop.style.zIndex)
    const zLightbox = Number(lightboxBackdrop.style.zIndex)
    const zToast = Number(toastStack.style.zIndex)
    expect(zLightbox).toBeGreaterThan(zModal)
    expect(zToast).toBe(3500)
    expect(zToast).toBeGreaterThan(zLightbox)

    // Press Escape once -> closes Lightbox ONLY, Modal stays open
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(lightboxSrc.value).toBeNull()
    expect(modalOpen.value).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')

    // Press Escape second time -> closes Modal and unlocks body scroll
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(modalOpen.value).toBe(false)
    expect(document.body.style.overflow).toBe('')

    stackW.unmount()
  })

  it('supports single-select backward compatibility and multi-select with minSelected & ARIA in KotoSegmentedTabs (REQ-06)', async () => {
    const opts = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
    ]
    const singleRef = ref('a')
    const singleHost = mount(
      defineComponent({
        components: { KotoSegmentedTabs },
        setup: () => ({ singleRef, opts }),
        template: '<KotoSegmentedTabs v-model="singleRef" :options="opts" />',
      }),
    )
    expect(singleHost.get('.koto-tabs').attributes('role')).toBe('tablist')
    const singleBtns = singleHost.findAll('button')
    expect(singleBtns[0].attributes('role')).toBe('tab')
    expect(singleBtns[0].attributes('aria-selected')).toBe('true')
    await singleBtns[1].trigger('click')
    expect(singleRef.value).toBe('b')

    const multiRef = ref<string[]>(['a'])
    const multiHost = mount(
      defineComponent({
        components: { KotoSegmentedTabs },
        setup: () => ({ multiRef, opts }),
        template: '<KotoSegmentedTabs v-model="multiRef" :options="opts" multiple :min-selected="1" />',
      }),
    )
    expect(multiHost.get('.koto-tabs').attributes('role')).toBe('group')
    const multiBtns = multiHost.findAll('button')
    expect(multiBtns[0].attributes('role')).toBeUndefined()
    expect(multiBtns[0].attributes('aria-pressed')).toBe('true')

    // minSelected=1 prevents deselecting the only active item
    await multiBtns[0].trigger('click')
    expect(multiRef.value).toEqual(['a'])

    // Adding second item then removing first works
    await multiBtns[1].trigger('click')
    expect(multiRef.value).toEqual(['a', 'b'])
    await multiBtns[0].trigger('click')
    expect(multiRef.value).toEqual(['b'])
  })

  it('supports optional value, indeterminate mode (omitting ARIA bounds), and size in KotoProgressBar (REQ-07)', () => {
    const indet = mount(KotoProgressBar, { props: { indeterminate: true, size: 'md' } })
    const root = indet.get('[role="progressbar"]')
    expect(root.classes()).toContain('koto-progress--md')
    expect(root.attributes('aria-valuenow')).toBeUndefined()
    expect(root.attributes('aria-valuemax')).toBeUndefined()
    expect(indet.find('.koto-progress-fill.is-indeterminate').exists()).toBe(true)

    const det = mount(KotoProgressBar, { props: { value: 45, max: 100, size: 'xs' } })
    expect(det.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('45')
    expect(det.get('[role="progressbar"]').attributes('aria-valuemax')).toBe('100')
    expect(det.get('.koto-progress-fill').attributes('style')).toContain('width: 45%')
  })

  it('supports prompt validation/IME guard, choose actions, and FIFO dialog queue in useKotoUi + KotoConfirmDialog (REQ-08)', async () => {
    const ui = useKotoUi()
    const w = mount(KotoConfirmDialog, { attachTo: document.body })

    // Queue prompt + choose back-to-back
    const promptPromise = ui.prompt({
      title: '重命名',
      label: '名称',
      defaultValue: 'old',
      validator: (v) => (!v.trim() ? '名称不能为空' : undefined),
    })
    const choosePromise = ui.choose<'save' | 'discard'>({
      title: '未保存变更',
      message: '请选择操作',
      actions: [
        { label: '放弃', value: 'discard', variant: 'danger' },
        { label: '保存', value: 'save', variant: 'primary' },
      ],
    })
    await flushPromises()

    // Prompt reuses KotoFormField + KotoInput
    expect(document.body.querySelector('.koto-field .koto-input-box')).not.toBeNull()
    const input = document.body.querySelector('.koto-input-native') as HTMLInputElement
    expect(input.value).toBe('old')

    // Clear input and trigger confirm -> blocked by validator
    input.value = '   '
    input.dispatchEvent(new Event('input'))
    await nextTick()
    const confirmBtn = Array.from(document.body.querySelectorAll('.koto-modal-foot button')).at(-1) as HTMLButtonElement
    confirmBtn.click()
    await flushPromises()
    expect(document.body.querySelector('.koto-field-err')?.textContent).toBe('名称不能为空')
    expect(ui.confirmState.value.open).toBe(true)

    // Enter during IME composition must NOT submit
    input.value = 'new-name'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    const imeEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    Object.defineProperty(imeEnter, 'isComposing', { value: true })
    input.dispatchEvent(imeEnter)
    await flushPromises()
    expect(ui.confirmState.value.mode).toBe('prompt')

    // Normal Enter submits prompt and automatically advances FIFO queue to choose dialog
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    expect(await promptPromise).toBe('new-name')
    await flushPromises()

    expect(ui.confirmState.value.open).toBe(true)
    expect(ui.confirmState.value.mode).toBe('choose')

    // Clicking choose action returns its typed value
    const saveBtn = Array.from(document.body.querySelectorAll('.koto-modal-foot button')).find(
      (b) => b.textContent?.trim() === '保存',
    ) as HTMLButtonElement
    saveBtn.click()
    expect(await choosePromise).toBe('save')

    // Closing choose via Escape returns null
    const cancelChoose = ui.choose<'a' | 'b'>({
      title: '退出',
      message: '选择方式',
      actions: [{ label: 'A', value: 'a' }],
    })
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(await cancelChoose).toBeNull()

    w.unmount()
  })

  it('supports KotoInput and KotoTextarea with attrs forwarding, password toggle, clearable, count, and autosize shrink (REQ-03)', async () => {
    const keydownSpy = vi.fn()
    const compSpy = vi.fn()
    const val = ref('secret')
    const inputHost = mount(
      defineComponent({
        components: { KotoInput },
        setup: () => ({ val, keydownSpy, compSpy }),
        template: `
          <KotoInput
            v-model="val"
            class="outer-cls"
            clearable
            show-password
            :maxlength="20"
            show-count
            autocomplete="current-password"
            @keydown="keydownSpy"
            @compositionstart="compSpy"
          >
            <template #prefix><span class="pre-slot">@</span></template>
            <template #suffix><span class="suf-slot">#</span></template>
          </KotoInput>
        `,
      }),
    )

    expect(inputHost.get('.koto-input-box').classes()).toContain('outer-cls')
    const nativeInput = inputHost.get('input.koto-input-native')
    expect(nativeInput.attributes('type')).toBe('password')
    expect(nativeInput.attributes('autocomplete')).toBe('current-password')
    expect(inputHost.find('.pre-slot').exists()).toBe(true)
    expect(inputHost.find('.suf-slot').exists()).toBe(true)
    expect(inputHost.get('.koto-input-count').text()).toBe('6/20')

    // Internal action buttons MUST be type="button"
    const actionBtns = inputHost.findAll('.koto-input-action')
    expect(actionBtns).toHaveLength(2)
    for (const btn of actionBtns) {
      expect(btn.attributes('type')).toBe('button')
    }

    // Toggle password visibility
    await actionBtns[1].trigger('click')
    expect(nativeInput.attributes('type')).toBe('text')

    // Attrs event forwarding
    await nativeInput.trigger('keydown', { key: 'a' })
    await nativeInput.trigger('compositionstart')
    expect(keydownSpy).toHaveBeenCalledTimes(1)
    expect(compSpy).toHaveBeenCalledTimes(1)

    // Clearable button clears model
    await actionBtns[0].trigger('click')
    expect(val.value).toBe('')

    // KotoTextarea autosize grows & shrinks cleanly on programmatic reset + forwards events
    const taKeydown = vi.fn()
    const taVal = ref('line 1\nline 2\nline 3\nline 4')
    const taHost = mount(
      defineComponent({
        components: { KotoTextarea },
        setup: () => ({ taVal, taKeydown }),
        template: '<KotoTextarea v-model="taVal" :autosize="{ minRows: 2, maxRows: 5 }" :maxlength="100" show-count @keydown="taKeydown" />',
      }),
    )
    const taEl = taHost.get('textarea').element as HTMLTextAreaElement
    let mockScrollH = 140
    Object.defineProperty(taEl, 'scrollHeight', { get: () => mockScrollH, configurable: true })
    taHost.findComponent(KotoTextarea).vm.resize()
    expect(Number.parseInt(taEl.style.height, 10)).toBeGreaterThan(80)
    expect(taEl.style.overflowY).toBe('auto')

    // Programmatically clear value -> shrinks back to minRows
    mockScrollH = 30
    taVal.value = ''
    await flushPromises()
    expect(Number.parseInt(taEl.style.height, 10)).toBeLessThan(60)
    expect(taEl.style.overflowY).toBe('hidden')

    await taHost.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(taKeydown).toHaveBeenCalledTimes(1)
  })

  it('supports KotoPopover click/controlled toggle, outside click, Escape without scroll lock, and useFloatingPosition flip (REQ-02)', async () => {
    const popW = mount(KotoPopover, {
      attachTo: document.body,
      props: { placement: 'bottom-start', width: 220 },
      slots: {
        reference: '<button type="button" class="pop-btn">筛选</button>',
        default: '<div class="pop-body">筛选面板</div>',
      },
    })
    await popW.get('.pop-btn').trigger('click')
    await flushPromises()
    const panel = document.body.querySelector('.koto-popover-panel') as HTMLElement
    expect(panel).not.toBeNull()
    expect(panel.textContent).toContain('筛选面板')
    expect(document.body.style.overflow).toBe('') // lockScroll: false

    // Escape closes popover via useOverlayStack
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(document.body.querySelector('.koto-popover-panel')).toBeNull()

    // Reopen then click outside closes cleanly
    await popW.get('.pop-btn').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.koto-popover-panel')).not.toBeNull()
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-popover-panel')).toBeNull()
    popW.unmount()

    // Direct test of useFloatingPosition viewport flip + horizontal clamping
    const trigger = document.createElement('div')
    const panelEl = document.createElement('div')
    document.body.append(trigger, panelEl)
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      top: 720, bottom: 754, left: 950, right: 1010, width: 60, height: 34, x: 950, y: 720, toJSON: () => ({}),
    })
    vi.spyOn(panelEl, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 180, left: 0, right: 200, width: 200, height: 180, x: 0, y: 0, toJSON: () => ({}),
    })
    const origW = window.innerWidth
    const origH = window.innerHeight
    Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true })
    const isOpen = ref(true)
    const FloatingHost = defineComponent({
      setup() {
        const res = useFloatingPosition(ref(trigger), ref(panelEl), isOpen, { placement: 'bottom-start', offset: 6 })
        return { res }
      },
      template: '<div />',
    })
    const fh = mount(FloatingHost)
    await flushPromises()
    expect(fh.vm.res.actualPlacement.value).toBe('top-start')
    expect(Number.parseInt(String(fh.vm.res.floatingStyle.value.left), 10)).toBeLessThanOrEqual(1024 - 200 - 8)
    fh.unmount()
    Object.defineProperty(window, 'innerWidth', { value: origW, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: origH, configurable: true })
  })

  it('supports KotoSelect generic slots, groups, clearable, keyboard nav, match-width default, and nested Modal layering (REQ-01)', async () => {
    interface RoleOption extends KotoSelectOption<string> {
      badge: string
    }
    const options: RoleOption[] = [
      { label: '管理员（含全部权限）', value: 'admin', group: '核心角色', badge: 'VIP' },
      { label: '只读访客', value: 'guest', group: '核心角色', disabled: true, badge: 'RO' },
      { label: '普通成员', value: 'member', group: '扩展角色', badge: 'STD' },
    ]
    const selected = ref<string | null>('admin')
    const modalOpen = ref(true)

    const Host = defineComponent({
      components: { KotoModal, KotoSelect },
      setup: () => ({ options, selected, modalOpen }),
      template: `
        <KotoModal :open="modalOpen" title="角色配置" @close="modalOpen = false">
          <KotoSelect v-model="selected" :options="options" clearable>
            <template #selected="{ option }">
              <span class="sel-custom">{{ option.label }} [{{ option.badge }}]</span>
            </template>
            <template #option="{ option, selected: isSel }">
              <span class="opt-custom">{{ option.label }} ({{ option.badge }}){{ isSel ? '*' : '' }}</span>
            </template>
          </KotoSelect>
        </KotoModal>
      `,
    })
    const w = mount(Host, { attachTo: document.body })
    await flushPromises()

    expect(document.body.querySelector('.sel-custom')?.textContent).toBe('管理员（含全部权限） [VIP]')
    const combobox = document.body.querySelector('[role="combobox"]') as HTMLButtonElement
    expect(combobox.getAttribute('aria-expanded')).toBe('false')

    // Open with ArrowDown -> dropdown z-index > modal z-index, grouped headers rendered, match-width default (no auto-width class)
    combobox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flushPromises()

    const modalBackdrop = document.body.querySelector('.koto-overlay-backdrop') as HTMLElement
    const dropdown = document.body.querySelector('.koto-select-dropdown') as HTMLElement
    expect(dropdown).not.toBeNull()
    expect(dropdown.classList.contains('is-auto-width')).toBe(false)
    // Single-select defaults to checkStyle='none' (minimal: no blue is-selected class, no checkmark)
    const firstOpt = dropdown.querySelector('[role="option"]') as HTMLElement
    expect(firstOpt.getAttribute('aria-selected')).toBe('true')
    expect(firstOpt.classList.contains('is-selected')).toBe(false)
    expect(dropdown.querySelector('.koto-select-check')).toBeNull()
    expect(Number(dropdown.style.zIndex)).toBeGreaterThan(Number(modalBackdrop.style.zIndex))
    expect(dropdown.querySelectorAll('.koto-select-group-label')).toHaveLength(2)

    // ArrowDown skips disabled 'guest' and moves directly to 'member', Enter selects it
    combobox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    combobox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    expect(selected.value).toBe('member')
    expect(document.body.querySelector('.koto-select-dropdown')).toBeNull()

    // Reopen then press Escape -> closes Select ONLY, Modal remains open!
    combobox.click()
    await flushPromises()
    expect(document.body.querySelector('.koto-select-dropdown')).not.toBeNull()
    combobox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')).toBeNull()
    expect(modalOpen.value).toBe(true)

    // Clearable button resets value to null
    const clearBtn = document.body.querySelector('.koto-select-clear') as HTMLButtonElement
    clearBtn.click()
    await nextTick()
    expect(selected.value).toBeNull()
    w.unmount()
  })

  it('preserves child DOM and scroll position while toggling KotoLoadingOverlay (REQ-04)', async () => {
    const loading = ref(false)
    const w = mount(
      defineComponent({
        components: { KotoLoadingOverlay },
        setup: () => ({ loading }),
        template: `
          <KotoLoadingOverlay :loading="loading" text="刷新中…">
            <div class="inner-scroll">列表内容</div>
            <template #spinner><span class="custom-spin">...</span></template>
          </KotoLoadingOverlay>
        `,
      }),
    )
    const innerEl = w.get('.inner-scroll').element as HTMLElement
    innerEl.scrollTop = 180
    expect(w.get('.koto-loading-overlay').attributes('aria-busy')).toBeUndefined()

    loading.value = true
    await nextTick()
    expect(w.get('.koto-loading-overlay').attributes('aria-busy')).toBe('true')
    expect(w.find('.koto-loading-overlay-mask').exists()).toBe(true)
    expect(w.get('.koto-loading-overlay-text').text()).toBe('刷新中…')
    expect(w.find('.custom-spin').exists()).toBe(true)
    // Exact same DOM node & preserved scrollTop
    expect(w.get('.inner-scroll').element).toBe(innerEl)
    expect(innerEl.scrollTop).toBe(180)

    loading.value = false
    await nextTick()
    expect(w.find('.koto-loading-overlay-mask').exists()).toBe(false)
    expect(w.get('.inner-scroll').element).toBe(innerEl)
    expect(innerEl.scrollTop).toBe(180)
  })

  it('validates required, min/max, pattern, and async validators cleanly in useKotoForm (REQ-05)', async () => {
    const model = reactive({
      username: '   ',
      age: 12,
      tags: [] as string[],
      code: 'bad',
      password: 'abc',
      confirm: 'xyz',
    })
    const { errors, validate, validateField, clearValidate } = useKotoForm(model, {
      username: [
        { required: true, message: '请输入用户名' },
        { min: 3, max: 10, message: '长度需 3-10 位' },
      ],
      age: { min: 18, max: 60, message: '年龄需 18-60' },
      tags: [
        { required: true, message: '至少选一项' },
        { min: 2, message: '至少两项' },
      ],
      code: { pattern: /^[A-Z]{3}$/g, message: '需 3 位大写字母' },
      confirm: {
        validator: async (val, m) => {
          await Promise.resolve()
          if (val !== m.password) return '两次密码不一致'
        },
      },
    })

    expect(await validate()).toBe(false)
    expect(errors.username).toBe('请输入用户名')
    expect(errors.age).toBe('年龄需 18-60')
    expect(errors.tags).toBe('至少选一项')
    expect(errors.code).toBe('需 3 位大写字母')
    expect(errors.confirm).toBe('两次密码不一致')

    model.username = 'ab'
    expect(await validateField('username')).toBe(false)
    expect(errors.username).toBe('长度需 3-10 位')

    model.username = 'alex'
    model.age = 28
    model.tags = ['vue', 'ts']
    model.code = 'ABC'
    model.confirm = 'abc'
    expect(await validate()).toBe(true)
    expect(Object.keys(errors)).toHaveLength(0)

    // Repeat regex check with /g flag works consistently
    expect(await validateField('code')).toBe(true)

    // clearValidate single & all
    model.age = 99
    await validateField('age')
    expect(errors.age).toBe('年龄需 18-60')
    clearValidate('age')
    expect(errors.age).toBeUndefined()

    model.age = 99
    model.code = '123'
    await validate()
    clearValidate()
    expect(Object.keys(errors)).toHaveLength(0)

    // Reactive rules shrinking clears stale error keys on validate()
    const dynRules = ref<Record<string, { required?: boolean; message?: string }>>({
      username: { required: true, message: '必填' },
      code: { required: true, message: '编码必填' },
    })
    const dynModel = reactive({ username: 'ok', code: '' })
    const dynForm = useKotoForm(dynModel, dynRules)
    expect(await dynForm.validate()).toBe(false)
    expect(dynForm.errors.code).toBe('编码必填')
    dynRules.value = { username: { required: true, message: '必填' } }
    expect(await dynForm.validate()).toBe(true)
    expect(dynForm.errors.code).toBeUndefined()
  })

  it('inherits root attrs without fragment warnings and accepts strict interface/readonly options in KotoSelect & KotoPopover (P0)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    interface ModelOpt {
      label: string
      value: 'gpt' | 'claude'
      badge?: string
    }
    const opts: readonly ModelOpt[] = [
      { label: 'GPT', value: 'gpt', badge: 'Fast' },
      { label: 'Claude', value: 'claude', badge: 'Deep' },
    ]
    const val = ref<string>('gpt')

    const Host = defineComponent({
      components: { KotoSelect, KotoPopover },
      setup: () => ({ opts, val }),
      template: `
        <KotoSelect v-model="val" :options="opts" class="sel-extra" style="width: 140px" data-testid="strict-sel">
          <template #selected="{ option }">{{ option.label }}-{{ option.badge }}</template>
          <template #option="{ option }">{{ option.label }} ({{ option.badge }})</template>
        </KotoSelect>
        <KotoPopover class="pop-extra" data-testid="strict-pop">
          <template #reference><button type="button">触发</button></template>
          <div>内容</div>
        </KotoPopover>
      `,
    })
    const w = mount(Host, { attachTo: document.body })
    await flushPromises()

    const selRoot = w.get('[data-testid="strict-sel"]')
    expect(selRoot.classes()).toContain('sel-extra')
    expect(selRoot.attributes('style')).toContain('width: 140px')
    expect(selRoot.text()).toContain('GPT-Fast')

    const popRoot = w.get('[data-testid="strict-pop"]')
    expect(popRoot.classes()).toContain('pop-extra')

    const nonPropWarnings = warnSpy.mock.calls.filter((args) =>
      String(args[0]).includes('Extraneous non-props attributes'),
    )
    expect(nonPropWarnings).toHaveLength(0)
    w.unmount()
  })

  it('handles KotoPopover #reference toggle without double-toggle, disabled initial open, and nested KotoSelect layering (P1)', async () => {
    // Mounting with :open="true" :disabled="true" never renders open
    const disabledPop = mount(KotoPopover, {
      attachTo: document.body,
      props: { open: true, disabled: true },
      slots: { reference: '<button type="button">禁</button>', default: '<div class="dis-panel">不应出现</div>' },
    })
    await flushPromises()
    expect(document.body.querySelector('.dis-panel')).toBeNull()
    disabledPop.unmount()

    // #reference="{ toggle }" in trigger="click" opens cleanly (no double-toggle) and works in trigger="manual"
    const slotToggleW = mount(
      defineComponent({
        components: { KotoPopover },
        template: `
          <KotoPopover trigger="click">
            <template #reference="{ toggle }">
              <button type="button" class="slot-toggle-btn" @click="toggle">点我</button>
            </template>
            <div class="slot-toggle-body">已打开</div>
          </KotoPopover>
        `,
      }),
      { attachTo: document.body },
    )
    await slotToggleW.get('.slot-toggle-btn').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.slot-toggle-body')).not.toBeNull()
    slotToggleW.unmount()

    const manualW = mount(
      defineComponent({
        components: { KotoPopover },
        template: `
          <KotoPopover trigger="manual">
            <template #reference="{ toggle }">
              <button type="button" class="manual-toggle-btn" @click="toggle">手动</button>
            </template>
            <div class="manual-body">手动面板</div>
          </KotoPopover>
        `,
      }),
      { attachTo: document.body },
    )
    await manualW.get('.manual-toggle-btn').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.manual-body')).not.toBeNull()
    manualW.unmount()

    // Nested KotoSelect inside KotoPopover using isTop outside-click (zero @mousedown.stop)
    const nestedVal = ref('a')
    const nestedOpts = [
      { label: '选项 A', value: 'a', group: '常用' },
      { label: '选项 B', value: 'b' },
    ]
    const NestedHost = defineComponent({
      components: { KotoPopover, KotoSelect },
      setup: () => ({ nestedVal, nestedOpts }),
      template: `
        <KotoPopover>
          <template #reference><button type="button" class="outer-pop-btn">高级筛选</button></template>
          <div class="outer-pop-inner">
            <span class="outer-pop-label">状态</span>
            <KotoSelect v-model="nestedVal" :options="nestedOpts" />
          </div>
        </KotoPopover>
      `,
    })
    const nw = mount(NestedHost, { attachTo: document.body })
    await nw.get('.outer-pop-btn').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.outer-pop-inner')).not.toBeNull()

    // Open Select inside Popover
    const combo = document.body.querySelector('[role="combobox"]') as HTMLButtonElement
    combo.click()
    await flushPromises()
    const dropdown = document.body.querySelector('.koto-select-dropdown') as HTMLElement
    expect(dropdown).not.toBeNull()
    // Mixed grouped -> ungrouped renders separator divider
    expect(dropdown.querySelector('.koto-select-divider')).not.toBeNull()

    // Mousedown on dropdown container itself is NOT prevented (allows scrollbar dragging)
    const containerDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    dropdown.dispatchEvent(containerDown)
    expect(containerDown.defaultPrevented).toBe(false)

    // Clicking option inside Teleported Select keeps parent Popover open & updates value
    const optB = dropdown.querySelectorAll('[role="option"]')[1] as HTMLElement
    optB.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    optB.click()
    await flushPromises()
    expect(nestedVal.value).toBe('b')
    expect(document.body.querySelector('.koto-select-dropdown')).toBeNull()
    expect(document.body.querySelector('.outer-pop-inner')).not.toBeNull()

    // Reopen Select, then mousedown inside Popover panel -> closes Select, keeps Popover open
    combo.click()
    await flushPromises()
    expect(document.body.querySelector('.koto-select-dropdown')).not.toBeNull()
    const popLabel = document.body.querySelector('.outer-pop-label') as HTMLElement
    popLabel.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')).toBeNull()
    expect(document.body.querySelector('.outer-pop-inner')).not.toBeNull()
    nw.unmount()
  })

  it('preserves host body overflow, guards IME Escape, bounds overlay z-index, and closes floating panels scrolled out of view (P1)', async () => {
    document.body.style.overflow = 'clip'
    const drawerOpen = ref(true)
    const popOpen = ref(false)
    let drawerZ = 0
    let popZ = 0
    let drawerClosed = false

    const Host = defineComponent({
      setup() {
        const d = useOverlayStack(drawerOpen, () => { drawerClosed = true; drawerOpen.value = false }, { lockScroll: true })
        const p = useOverlayStack(popOpen, () => { popOpen.value = false }, { lockScroll: false })
        return { d, p }
      },
      template: '<div />',
    })
    const w = mount(Host)
    await nextTick()
    drawerZ = w.vm.d.zIndex.value
    expect(document.body.style.overflow).toBe('hidden')

    // Repeatedly opening/closing non-locking overlay while Drawer stays open keeps z-index bounded
    for (let i = 0; i < 5; i += 1) {
      popOpen.value = true
      await nextTick()
      popZ = w.vm.p.zIndex.value
      expect(popZ).toBe(drawerZ + 1)
      popOpen.value = false
      await nextTick()
    }

    // IME composing Escape must NOT close overlay
    const imeEsc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    Object.defineProperty(imeEsc, 'isComposing', { value: true })
    window.dispatchEvent(imeEsc)
    await nextTick()
    expect(drawerClosed).toBe(false)

    // Unlock restores exact host inline overflow ('clip'), not ''
    drawerOpen.value = false
    await nextTick()
    expect(document.body.style.overflow).toBe('clip')
    document.body.style.overflow = ''
    w.unmount()

    // useFloatingPosition ignores panel scroll & closes when trigger scrolls out of viewport
    const trigger = document.createElement('div')
    const panel = document.createElement('div')
    const panelChild = document.createElement('div')
    panel.appendChild(panelChild)
    document.body.append(trigger, panel)
    let triggerRect = { top: 100, bottom: 134, left: 50, right: 200, width: 150, height: 34, x: 50, y: 100, toJSON: () => ({}) }
    vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => triggerRect)
    const onClose = vi.fn()
    const openRef = ref(true)
    const Fh = mount(
      defineComponent({
        setup() {
          const fp = useFloatingPosition(ref(trigger), ref(panel), openRef, { widthMode: 'match', onClose })
          return { fp }
        },
        template: '<div />',
      }),
    )
    await flushPromises()
    // Scroll inside panel does NOT close
    panelChild.dispatchEvent(new Event('scroll', { bubbles: false }))
    expect(onClose).not.toHaveBeenCalled()
    // Trigger scrolled above viewport -> closes
    triggerRect = { top: -80, bottom: -46, left: 50, right: 200, width: 150, height: 34, x: 50, y: -80, toJSON: () => ({}) }
    window.dispatchEvent(new Event('scroll'))
    expect(onClose).toHaveBeenCalledTimes(1)
    Fh.unmount()
  })

  it('hardens KotoConfirmDialog async prompt validator, KotoInput readonly/modifiers, KotoLoadingOverlay inert, and KotoSegmentedTabs dedup (P1/P2)', async () => {
    // 1. KotoConfirmDialog async validator error catch & snapshot
    const ui = useKotoUi()
    const dlg = mount(KotoConfirmDialog, { attachTo: document.body })
    let rejectValidator!: (e: Error) => void
    const p = ui.prompt({
      title: '异步校验',
      defaultValue: 'init',
      validator: () => new Promise<string | void>((_res, rej) => { rejectValidator = rej }),
    })
    await flushPromises()
    const confirmBtn = Array.from(document.body.querySelectorAll('.koto-modal-foot button')).at(-1) as HTMLButtonElement
    confirmBtn.click()
    await nextTick()
    expect((document.body.querySelector('.koto-input-native') as HTMLInputElement).disabled).toBe(true)
    rejectValidator(new Error('服务校验失败'))
    await flushPromises()
    expect(document.body.querySelector('.koto-field-err')?.textContent).toBe('服务校验失败')
    expect((document.body.querySelector('.koto-input-native') as HTMLInputElement).disabled).toBe(false)
    ui.resolvePrompt(null)
    expect(await p).toBeNull()
    dlg.unmount()

    // 2. KotoInput readonly hides clearable; v-model.trim / v-model.number work without DOM attr leak
    const roW = mount(KotoInput, { props: { modelValue: 'fixed', clearable: true, readonly: true } })
    expect(roW.find('.koto-input-action').exists()).toBe(false)

    const trimVal = ref('')
    const numVal = ref<number>(0)
    const modHost = mount(
      defineComponent({
        components: { KotoInput },
        setup: () => ({ trimVal, numVal }),
        template: `
          <KotoInput v-model.trim="trimVal" class="trim-in" />
          <KotoInput v-model.number="numVal" class="num-in" />
        `,
      }),
    )
    const trimNative = modHost.get('.trim-in input')
    expect(trimNative.attributes('modelmodifiers')).toBeUndefined()
    await trimNative.setValue('  hello  ')
    expect(trimVal.value).toBe('hello')
    const numNative = modHost.get('.num-in input')
    await numNative.setValue('42.5')
    expect(numVal.value).toBe(42.5)

    // 3. KotoLoadingOverlay sets inert on body wrapper while loading
    const loW = mount(KotoLoadingOverlay, { props: { loading: true }, slots: { default: '<button>点我</button>' } })
    expect(loW.get('.koto-loading-overlay-body').attributes('inert')).toBeDefined()
    await loW.setProps({ loading: false })
    expect(loW.get('.koto-loading-overlay-body').attributes('inert')).toBeUndefined()

    // 4. KotoSegmentedTabs deduplicates repeated values before minSelected check
    const dupTabs = mount(KotoSegmentedTabs, {
      props: {
        modelValue: ['a', 'a'],
        multiple: true,
        minSelected: 1,
        options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
      },
    })
    await dupTabs.findAll('button')[0].trigger('click')
    expect(dupTabs.emitted('update:modelValue')).toBeUndefined()
  })

  it('supports KotoSelect multiple mode with toggle-without-close, +N tags, minSelected, clearable=[], and keyboard nav', async () => {
    const selected = ref<string[]>(['doing', 'doing'])
    const changes: Array<{ val: string[]; opts: string[] }> = []
    const MultiHost = defineComponent({
      components: { KotoSelect },
      setup() {
        const opts = [
          { label: '待处理', value: 'todo' },
          { label: '处理中', value: 'doing' },
          { label: '待验收', value: 'review' },
          { label: '已完成', value: 'done', disabled: true },
        ] as const
        return {
          selected,
          opts,
          onChange: (val: string[], list: Array<{ value: string }>) => {
            changes.push({ val, opts: list.map((o) => o.value) })
          },
        }
      },
      template: `<KotoSelect v-model="selected" :options="opts" multiple clearable :max-tag-count="1" @change="onChange" />`,
    })

    const w = mount(MultiHost, { attachTo: document.body })
    // Duplicate initial values deduplicated to single tag
    expect(w.findAll('.koto-select-tag').map((n) => n.text())).toEqual(['处理中'])
    expect(w.find('.koto-select-tag-more').exists()).toBe(false)

    const combo = w.get('[role="combobox"]')
    await combo.trigger('click')
    await nextTick()

    const listbox = document.body.querySelector('[role="listbox"]')!
    expect(listbox.getAttribute('aria-multiselectable')).toBe('true')
    const options = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]'))

    // Selecting another option appends without closing dropdown
    options[2].click()
    await nextTick()
    expect(selected.value).toEqual(['doing', 'review'])
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()
    expect(w.findAll('.koto-select-tag').map((n) => n.text())).toEqual(['处理中'])
    expect(w.get('.koto-select-tag-more').text()).toBe('+1')
    expect(changes.at(-1)).toEqual({ val: ['doing', 'review'], opts: ['doing', 'review'] })

    // Keyboard ArrowDown skips disabled 'done' -> wraps to 'todo' -> Enter selects while staying open
    await combo.trigger('keydown', { key: 'ArrowDown' })
    await combo.trigger('keydown', { key: 'ArrowDown' })
    await combo.trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(selected.value).toContain('todo')
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()

    // Clearable emits [] and closes dropdown
    await w.get('.koto-select-clear').trigger('click')
    await nextTick()
    expect(selected.value).toEqual([])
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
    w.unmount()

    // minSelected=1 prevents deselecting last item and hides clear button
    const minW = mount(KotoSelect, {
      attachTo: document.body,
      props: {
        modelValue: ['doing'],
        multiple: true,
        minSelected: 1,
        clearable: true,
        options: [
          { label: '待处理', value: 'todo' },
          { label: '处理中', value: 'doing' },
        ],
      },
    })
    expect(minW.find('.koto-select-clear').exists()).toBe(false)
    await minW.get('[role="combobox"]').trigger('click')
    await nextTick()
    const opts2 = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
    opts2[1].click()
    await nextTick()
    expect(minW.emitted('update:modelValue')).toBeUndefined()
    minW.unmount()

    // checkStyle defaults: multiple defaults to 'check' with reserved check slot; presets 'none' | 'check' | 'check-muted' | 'checkbox' all work
    const styleW = mount(KotoSelect, {
      attachTo: document.body,
      props: {
        modelValue: ['doing'],
        multiple: true,
        dropdownWidth: 'auto',
        options: [
          { label: '待处理', value: 'todo' },
          { label: '处理中', value: 'doing' },
        ],
      },
    })
    await styleW.get('[role="combobox"]').trigger('click')
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')?.classList.contains('is-auto-width')).toBe(true)
    expect(document.body.querySelector('.koto-select-checkbox')).toBeNull()
    expect(document.body.querySelector('.koto-select-check')).not.toBeNull()
    // Fixed check slot rendered on BOTH unselected and selected rows so long text never wobbles
    expect(document.body.querySelectorAll('.koto-select-check-slot')).toHaveLength(2)
    await styleW.setProps({ checkStyle: 'check-muted' })
    await nextTick()
    expect(document.body.querySelector('.koto-select-check--muted')).not.toBeNull()
    await styleW.setProps({ checkStyle: 'checkbox' })
    await nextTick()
    expect(document.body.querySelector('.koto-select-checkbox.is-checked')).not.toBeNull()
    await styleW.setProps({ checkStyle: 'none' })
    await nextTick()
    expect(document.body.querySelector('.koto-select-option.is-selected')).toBeNull()
    expect(document.body.querySelector('.koto-select-check-slot')).toBeNull()
    styleW.unmount()
  })

  it('supports searchable filtering, IME protection, highlighting, showSelectAll actions, and remote search in KotoSelect', async () => {
    const searchEvents: string[] = []
    const changeEvents: Array<{ val: string[]; labels: string[] }> = []
    const selected = ref<string[]>(['modal'])
    const options = [
      { label: '弹窗容器 Modal', value: 'modal', group: '基础交互', searchText: 'tanchuang dialog' },
      { label: '抽屉面板 Drawer', value: 'drawer', group: '基础交互', searchText: 'chouti side' },
      { label: '数据表格 DataTable', value: 'table', group: '数据展示', searchText: 'biaoge sort' },
      { label: '旧版禁用项', value: 'legacy', group: '其他', searchText: 'disabled', disabled: true },
    ] as const

    const Host = defineComponent({
      components: { KotoModal, KotoSelect },
      setup() {
        const modalOpen = ref(true)
        const placement = ref<'top' | 'bottom'>('top')
        return { modalOpen, placement, selected, options, searchEvents, changeEvents }
      },
      template: `
        <KotoModal :open="modalOpen" title="外层弹窗" @close="modalOpen = false">
          <KotoSelect
            v-model="selected"
            multiple
            searchable
            show-select-all
            :select-all-placement="placement"
            :options="options"
            search-placeholder="搜索组件…"
            no-match-text="找不到组件"
            @search="(q) => searchEvents.push(q)"
            @change="(v, opts) => changeEvents.push({ val: [...v], labels: opts.map((o) => o.label) })"
          />
        </KotoModal>
      `,
    })

    const w = mount(Host, { attachTo: document.body })
    await flushPromises()
    const combo = document.body.querySelector('[role="combobox"]') as HTMLButtonElement
    combo.click()
    await flushPromises()

    const searchInput = document.body.querySelector('.koto-select-search-input') as HTMLInputElement
    expect(searchInput).not.toBeNull()
    expect(document.activeElement).toBe(searchInput)
    expect(document.body.querySelector('.koto-select-actions--top')).not.toBeNull()
    expect(document.body.querySelector('.koto-select-action-count')?.textContent).toContain('已选 1')

    // 1. IME composition does NOT filter or close on Esc while composing
    searchInput.dispatchEvent(new CompositionEvent('compositionstart'))
    searchInput.value = 'chouti'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(searchEvents).toEqual([])
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(4)

    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')).not.toBeNull()

    // Commit '抽屉' -> filters to 1 match, hides empty groups, highlights matched segment without v-html
    searchInput.value = '抽屉'
    searchInput.dispatchEvent(new CompositionEvent('compositionend'))
    searchInput.dispatchEvent(new Event('input', { bubbles: true })) // trailing Safari input deduplicated
    await nextTick()
    expect(searchEvents).toEqual(['抽屉'])
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(document.body.querySelectorAll('.koto-select-group-label')).toHaveLength(1)
    expect(document.body.querySelector('.koto-select-highlight')?.textContent).toBe('抽屉')

    // 2. Pressing Enter toggles highlighted match WITHOUT losing out-of-filter selected 'modal'
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    expect(selected.value).toEqual(['modal', 'drawer'])
    expect(changeEvents.at(-1)).toEqual({
      val: ['modal', 'drawer'],
      labels: ['弹窗容器 Modal', '抽屉面板 Drawer'],
    })
    expect(document.body.querySelector('.koto-select-dropdown')).not.toBeNull()

    // 3. First Escape clears search query ONLY (keeps dropdown & outer modal open); second Escape closes dropdown ONLY
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(searchInput.value).toBe('')
    expect(searchEvents.at(-1)).toBe('')
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(4)
    expect(w.vm.modalOpen).toBe(true)

    // 4. Multi-token search via searchText + group; noMatchText when nothing matches
    searchInput.value = '数据 biaoge'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(document.body.querySelector('[role="option"]')?.textContent).toContain('数据表格 DataTable')

    // Select-all on filtered subset adds 'table' while preserving previously selected ['modal', 'drawer']
    const toggleAllBtn = document.body.querySelector('.koto-select-action-btn') as HTMLButtonElement
    toggleAllBtn.click()
    await nextTick()
    expect(selected.value).toEqual(['modal', 'drawer', 'table'])

    // Clicking toggle-all again deselects ONLY the filtered subset ('table'), preserving ['modal', 'drawer']
    toggleAllBtn.click()
    await nextTick()
    expect(selected.value).toEqual(['modal', 'drawer'])

    // No match displays noMatchText
    searchInput.value = '不存在的关键词'
    searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-select-empty')?.textContent?.trim()).toBe('找不到组件')

    // Clear query button resets to all options, then Select All skips disabled 'legacy'
    ;(document.body.querySelector('.koto-select-search-clear') as HTMLButtonElement).click()
    await nextTick()
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(4)
    ;(document.body.querySelector('.koto-select-action-btn') as HTMLButtonElement).click()
    await nextTick()
    expect(selected.value).toEqual(['modal', 'drawer', 'table'])
    expect(selected.value).not.toContain('legacy')

    // Switch actions placement to bottom & test Clear button in actions bar
    w.vm.placement = 'bottom'
    await nextTick()
    expect(document.body.querySelector('.koto-select-actions--bottom')).not.toBeNull()
    expect(document.body.querySelector('.koto-select-actions--top')).toBeNull()
    ;(document.body.querySelector('.koto-select-action-btn.is-muted') as HTMLButtonElement).click()
    await nextTick()
    expect(selected.value).toEqual([])

    // Tab from search input keeps panel open for action buttons; Shift+Tab at panel start restores focus to combobox & closes
    searchInput.focus()
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')).not.toBeNull()
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }))
    expect(document.activeElement).toBe(combo)
    await nextTick()
    expect(document.body.querySelector('.koto-select-dropdown')).toBeNull()
    expect(w.vm.modalOpen).toBe(true)
    w.unmount()

    // 5. Remote mode: retains selected labels/options across dynamic options replacement, updates activeIndex on async load,
    //    and honors minSelected in actions bar
    const remoteQueries: string[] = []
    const remoteChanges: Array<{ val: string[]; labels: string[] }> = []
    let remoteCleared = 0
    const remoteVal = ref<string[]>(['u1'])
    const remoteOpts = ref<Array<{ label: string; value: string; disabled?: boolean }>>([
      { label: 'Alice', value: 'u1' },
      { label: 'Bob', value: 'u2' },
    ])
    const remoteW = mount(
      defineComponent({
        components: { KotoSelect },
        setup: () => ({ remoteVal, remoteOpts, remoteQueries, remoteChanges, onClear: () => { remoteCleared += 1 } }),
        template: `
          <KotoSelect
            v-model="remoteVal"
            multiple
            searchable
            remote
            show-select-all
            :min-selected="1"
            :options="remoteOpts"
            @search="(q) => remoteQueries.push(q)"
            @change="(v, opts) => remoteChanges.push({ val: [...v], labels: opts.map((o) => o.label) })"
            @clear="onClear"
          />
        `,
      }),
      { attachTo: document.body },
    )
    expect(remoteW.get('.koto-select-tag').text()).toBe('Alice')
    await remoteW.get('[role="combobox"]').trigger('click')
    await flushPromises()
    const rInput = document.body.querySelector('.koto-select-search-input') as HTMLInputElement
    rInput.value = 'charlie'
    rInput.dispatchEvent(new Event('input', { bubbles: true }))
    remoteOpts.value = []
    await nextTick()
    expect(remoteQueries).toEqual(['charlie'])
    // Trigger STILL displays cached 'Alice' even though remote options are currently empty
    expect(remoteW.get('.koto-select-tag').text()).toBe('Alice')

    // Async results arrive with disabled item first, enabled 'Charlie' second -> activeIndex skips disabled to Charlie
    remoteOpts.value = [
      { label: 'Disabled One', value: 'u0', disabled: true },
      { label: 'Charlie', value: 'u3' },
    ]
    await nextTick()
    rInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    expect(remoteVal.value).toEqual(['u1', 'u3'])
    expect(remoteChanges.at(-1)).toEqual({ val: ['u1', 'u3'], labels: ['Alice', 'Charlie'] })
    expect(remoteW.get('.koto-select-tag').text()).toBe('Alice')
    expect(remoteW.get('.koto-select-tag-more').text()).toBe('+1')

    // Clear button disabled when minSelected > 0; deselecting filtered subset keeps Alice (>= minSelected)
    const rClear = document.body.querySelector('.koto-select-action-btn.is-muted') as HTMLButtonElement
    expect(rClear.disabled).toBe(true)
    const rToggleAll = document.body.querySelector('.koto-select-action-btn') as HTMLButtonElement
    rToggleAll.click()
    await nextTick()
    expect(remoteVal.value).toEqual(['u1'])
    // Closing dropdown resets non-empty search query and notifies remote consumer with ''
    await remoteW.get('[role="combobox"]').trigger('click')
    await nextTick()
    expect(remoteQueries).toEqual(['charlie', ''])
    expect(remoteCleared).toBe(0)
    remoteW.unmount()

    // Single-select remote: selecting an item when @search('') synchronously resets options to defaults keeps label visible
    const defaultRemoteOpts = [{ label: 'Alice', value: 'u1' }]
    const singleRemoteVal = ref<string | null>(null)
    const singleRemoteOpts = ref(defaultRemoteOpts)
    const singleRemoteW = mount(
      defineComponent({
        components: { KotoSelect },
        setup: () => ({
          singleRemoteVal,
          singleRemoteOpts,
          onSearch: (q: string) => {
            singleRemoteOpts.value = q.trim()
              ? [{ label: 'Charlie', value: 'u3' }]
              : defaultRemoteOpts
          },
        }),
        template: `
          <KotoSelect
            v-model="singleRemoteVal"
            searchable
            remote
            :options="singleRemoteOpts"
            placeholder="请选择"
            @search="onSearch"
          />
        `,
      }),
      { attachTo: document.body },
    )
    await singleRemoteW.get('[role="combobox"]').trigger('click')
    await flushPromises()
    const srInput = document.body.querySelector('.koto-select-search-input') as HTMLInputElement
    srInput.value = 'charlie'
    srInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    ;(document.body.querySelector('[role="option"]') as HTMLElement).click()
    await flushPromises()
    expect(singleRemoteVal.value).toBe('u3')
    expect(singleRemoteW.get('.koto-select-value').text()).toBe('Charlie')
    singleRemoteW.unmount()

    // 6. Custom filterOption, highlightMatch=false, and @clear emission from actions bar
    const customVal = ref<string[]>(['k1'])
    let customCleared = 0
    const customW = mount(
      defineComponent({
        components: { KotoSelect },
        setup: () => ({
          customVal,
          opts: [
            { label: 'Alpha Item', value: 'k1', code: 'X-01' },
            { label: 'Beta Item', value: 'k2', code: 'X-02' },
          ] as const,
          filterFn: (opt: { code: string }, q: string) => opt.code.toLowerCase().includes(q.trim().toLowerCase()),
          onClear: () => { customCleared += 1 },
        }),
        template: `
          <KotoSelect
            v-model="customVal"
            multiple
            searchable
            show-select-all
            :highlight-match="false"
            :filter-option="filterFn"
            :options="opts"
            @clear="onClear"
          />
        `,
      }),
      { attachTo: document.body },
    )
    await customW.get('[role="combobox"]').trigger('click')
    await flushPromises()
    const cInput = document.body.querySelector('.koto-select-search-input') as HTMLInputElement
    cInput.value = 'x-02'
    cInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(document.body.querySelector('[role="option"]')?.textContent?.trim()).toBe('Beta Item')
    expect(document.body.querySelector('.koto-select-highlight')).toBeNull()
    ;(document.body.querySelector('.koto-select-action-btn.is-muted') as HTMLButtonElement).click()
    await nextTick()
    expect(customVal.value).toEqual([])
    expect(customCleared).toBe(1)
    customW.unmount()

    // 7. useFloatingPosition inner [data-koto-floating-scroll] overflow flip restoration & zero boundary oscillation
    const origInnerHeight = window.innerHeight
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true })
    const floatOpen = ref(true)
    const tEl = document.createElement('div')
    const pEl = document.createElement('div')
    const innerList = document.createElement('div')
    innerList.setAttribute('data-koto-floating-scroll', '')
    pEl.appendChild(innerList)
    document.body.append(tEl, pEl)

    let triggerBottom = 460
    tEl.getBoundingClientRect = () =>
      ({ top: triggerBottom - 34, bottom: triggerBottom, left: 40, right: 240, width: 200, height: 34, x: 40, y: triggerBottom - 34, toJSON: () => ({}) }) as DOMRect
    let panelH = 128
    pEl.getBoundingClientRect = () =>
      ({ top: 0, bottom: panelH, left: 40, right: 240, width: 200, height: panelH, x: 40, y: 0, toJSON: () => ({}) }) as DOMRect
    Object.defineProperty(pEl, 'clientHeight', { get: () => panelH, configurable: true })
    Object.defineProperty(pEl, 'scrollHeight', { get: () => panelH, configurable: true })
    Object.defineProperty(innerList, 'clientHeight', { get: () => panelH - 34, configurable: true })
    Object.defineProperty(innerList, 'scrollHeight', { get: () => 420, configurable: true })

    const FloatHost = defineComponent({
      setup() {
        const res = useFloatingPosition(ref(tEl), ref(pEl), floatOpen, {
          placement: 'bottom-start',
          offset: 4,
          maxHeight: 'var(--koto-select-max-height, 260px)',
        })
        return { ...res }
      },
      template: '<div />',
    })
    const fw = mount(FloatHost)
    await nextTick()
    // spaceBelow = 600 - 460 - 4 - 8 = 128 (< 260), spaceAbove = 426 - 12 = 414 -> flips to top!
    fw.vm.updatePosition()
    expect(fw.vm.actualPlacement).toBe('top-start')

    // At boundary spaceBelow = 260 (exact explicit maxHeight = 260) and spaceAbove = 282: stays stably at bottom-start without flip-flop!
    triggerBottom = 328
    panelH = 260
    fw.vm.updatePosition()
    expect(fw.vm.actualPlacement).toBe('bottom-start')
    fw.vm.updatePosition()
    expect(fw.vm.actualPlacement).toBe('bottom-start')
    fw.unmount()
    tEl.remove()
    pEl.remove()
    Object.defineProperty(window, 'innerHeight', { value: origInnerHeight, configurable: true })
  })

  it('guards useKotoForm async validate() against concurrent field invalidation and removed-rule stale errors', async () => {
    const model = reactive<{ a: string; b: string }>({ a: 'ok', b: 'ok' })
    let resolveB!: (msg?: string) => void
    let resolveStaleA!: (msg?: string) => void

    const rules = ref<Record<string, any>>({
      a: {
        validator: (v: string) => (v === 'ok' ? undefined : 'a invalid'),
      },
      b: {
        validator: () => new Promise<string | void>((r) => { resolveB = r }),
      },
    })
    const form = useKotoForm(model, rules)

    // 1. validate() runs: `a` passes first, `b` still pending -> re-validate `a` to error -> initial validate() must return false
    const pendingValidate = form.validate()
    await flushPromises()
    model.a = 'bad'
    expect(await form.validateField('a')).toBe(false)
    expect(form.errors.a).toBe('a invalid')
    resolveB(undefined)
    expect(await pendingValidate).toBe(false)

    // 2. Removed rule with in-flight async validator must not write stale error after validate() succeeds
    rules.value = {
      a: {
        validator: () => new Promise<string | void>((r) => { resolveStaleA = r }),
      },
      b: { required: true },
    }
    const staleFieldRun = form.validateField('a')
    // Remove `a` before its async validator resolves, then validate form -> passes
    rules.value = { b: { required: true } }
    expect(await form.validate()).toBe(true)
    resolveStaleA('stale async error')
    expect(await staleFieldRun).toBe(false)
    expect(form.errors.a).toBeUndefined()
  })

  it('prevents KotoPopover slot toggle double-firing across microtasks and blocks Teleported Select/Popover inside KotoLoadingOverlay', async () => {
    // 1. KotoPopover #reference="{ toggle }" with both @click="toggle" and @click="() => toggle()"
    const events: string[] = []
    const PopHost = defineComponent({
      components: { KotoPopover, KotoButton },
      setup: () => ({ events }),
      template: `
        <KotoPopover @open="events.push('open')" @close="events.push('close')">
          <template #reference="{ toggle }">
            <KotoButton class="slot-btn-direct" @click="toggle">Direct</KotoButton>
            <KotoButton class="slot-btn-wrap" @click="() => toggle()">Wrapped</KotoButton>
          </template>
          <div class="pop-content">Panel</div>
        </KotoPopover>
      `,
    })
    const pw = mount(PopHost, { attachTo: document.body })
    // Ensure synthetic MouseEvent.timeStamp advances past Vue 3's invoker.attached sub-ms timestamp in happy-dom
    await new Promise((r) => setTimeout(r, 2))
    const btn1 = pw.get('.slot-btn-direct').element as HTMLButtonElement
    btn1.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(events).toEqual(['open'])
    expect(document.body.querySelector('.pop-content')).not.toBeNull()

    const btn2 = pw.get('.slot-btn-wrap').element as HTMLButtonElement
    btn2.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(events).toEqual(['open', 'close'])
    expect(document.body.querySelector('.pop-content')).toBeNull()
    pw.unmount()

    // 2. KotoLoadingOverlay closes open Teleported KotoSelect & KotoPopover and blocks selection while loading
    const loading = ref(false)
    const val = ref<'a' | 'b'>('a')
    const popOpen = ref(false)
    const LoadHost = defineComponent({
      components: { KotoLoadingOverlay, KotoSelect, KotoPopover },
      setup: () => ({
        loading,
        val,
        popOpen,
        opts: [
          { label: 'Option A', value: 'a' as const },
          { label: 'Option B', value: 'b' as const },
        ],
      }),
      template: `
        <KotoLoadingOverlay :loading="loading">
          <KotoSelect v-model="val" :options="opts" class="ov-sel" />
          <KotoPopover v-model:open="popOpen" class="ov-pop">
            <template #reference><button type="button" class="ov-pop-btn">Open</button></template>
            <div class="ov-pop-body">Body</div>
          </KotoPopover>
        </KotoLoadingOverlay>
      `,
    })
    const lw = mount(LoadHost, { attachTo: document.body })
    await lw.get('.ov-sel [role="combobox"]').trigger('click')
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()

    // Turning loading on immediately closes Teleported listbox and blocks reopening
    loading.value = true
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
    await lw.get('.ov-sel [role="combobox"]').trigger('click')
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
    expect(val.value).toBe('a')

    // Popover also blocked while loading
    await lw.get('.ov-pop-btn').trigger('click')
    await nextTick()
    expect(document.body.querySelector('.ov-pop-body')).toBeNull()
    lw.unmount()
  })

  it('clamps floating panel maxHeight in short viewports, keeps SSR Select IDs deterministic, guards IME Escape, and infers T[] on multi-select @change', async () => {
    // 1. Short viewport (230px) clamps Select and Popover maxHeight within viewport
    const origInnerHeight = window.innerHeight
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 230 })
    try {
      const trigger = document.createElement('div')
      const panel = document.createElement('div')
      document.body.append(trigger, panel)
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
        top: 20, bottom: 54, left: 20, right: 160, width: 140, height: 34, x: 20, y: 20, toJSON: () => ({}),
      })
      vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
        top: 0, bottom: 523, left: 0, right: 240, width: 240, height: 523, x: 0, y: 0, toJSON: () => ({}),
      })

      const openRef = ref(true)
      const FpHost = mount(
        defineComponent({
          setup() {
            const pop = useFloatingPosition(ref(trigger), ref(panel), openRef, { placement: 'bottom-start', offset: 6 })
            const sel = useFloatingPosition(ref(trigger), ref(panel), openRef, {
              placement: 'bottom-start',
              offset: 4,
              maxHeight: 'var(--koto-select-max-height, 260px)',
            })
            return { pop, sel }
          },
          template: '<div />',
        }),
      )
      await flushPromises()
      const popMaxH = Number.parseInt(String(FpHost.vm.pop.floatingStyle.value.maxHeight), 10)
      const popTop = Number.parseInt(String(FpHost.vm.pop.floatingStyle.value.top), 10)
      expect(popMaxH).toBeLessThanOrEqual(214)
      expect(popTop + popMaxH).toBeLessThanOrEqual(222)
      expect(String(FpHost.vm.sel.floatingStyle.value.maxHeight)).toContain('min(var(--koto-select-max-height, 260px), ')
      FpHost.unmount()
    } finally {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origInnerHeight })
    }

    // 2. Sequential SSR renders produce identical aria-controls ID (no cross-request counter drift)
    const renderSsrSelect = () =>
      renderToString(
        createSSRApp(
          defineComponent({
            components: { KotoSelect },
            setup: () => ({ opts: [{ label: 'One', value: '1' }] }),
            template: '<KotoSelect :options="opts" />',
          }),
        ),
      )
    const html1 = await renderSsrSelect()
    const html2 = await renderSsrSelect()
    const id1 = html1.match(/aria-controls="([^"]+)"/)?.[1]
    const id2 = html2.match(/aria-controls="([^"]+)"/)?.[1]
    expect(id1).toBeTruthy()
    expect(id1).toBe(id2)

    // 3. IME composing Escape does not close KotoSelect; inferred multi-select @change option is strictly T[]
    const picked = ref<string[]>([])
    const pickedLabels = ref<string[]>([])
    const StrictMultiHost = defineComponent({
      components: { KotoSelect },
      setup() {
        const opts = [
          { label: 'Alpha', value: 'a' },
          { label: 'Beta', value: 'b' },
        ] as const
        return { picked, pickedLabels, opts }
      },
      template: `<KotoSelect v-model="picked" :options="opts" multiple @change="(_v, list) => { pickedLabels = list.map((o) => o.label) }" />`,
    })
    const sw = mount(StrictMultiHost, { attachTo: document.body })
    const combo = sw.get('[role="combobox"]')
    await combo.trigger('click')
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()

    const imeEsc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    Object.defineProperty(imeEsc, 'isComposing', { value: true })
    combo.element.dispatchEvent(imeEsc)
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()

    // Selecting first option emits strictly typed T[]
    ;(document.body.querySelectorAll('[role="option"]')[0] as HTMLElement).click()
    await nextTick()
    expect(pickedLabels.value).toEqual(['Alpha'])

    // Non-composing Escape closes dropdown
    await combo.trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
    sw.unmount()

    // 4. Lazy-mounted panel flips upward when spaceBelow (162px) < naturalHeight (260px) < spaceAbove (548px)
    const origH2 = window.innerHeight
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 })
    try {
      const trig = document.createElement('div')
      document.body.append(trig)
      vi.spyOn(trig, 'getBoundingClientRect').mockReturnValue({
        top: 560, bottom: 594, left: 40, right: 180, width: 140, height: 34, x: 40, y: 560, toJSON: () => ({}),
      })
      const lazyOpen = ref(false)
      const lazyPanelRef = ref<HTMLElement | null>(null)
      const LazyHost = mount(
        defineComponent({
          setup() {
            const fp = useFloatingPosition(ref(trig), lazyPanelRef, lazyOpen, { placement: 'bottom-start', offset: 4 })
            return { fp }
          },
          template: '<div />',
        }),
      )
      // Open while panelRef is still null -> pre-mount maxHeight must NOT pre-clamp to spaceBelow (162px)
      lazyOpen.value = true
      await nextTick()
      expect(Number.parseInt(String(LazyHost.vm.fp.floatingStyle.value.maxHeight), 10)).toBe(752)

      // Mount panel whose height respects inline maxHeight just like a real browser
      const lazyPanel = document.createElement('div')
      document.body.append(lazyPanel)
      vi.spyOn(lazyPanel, 'getBoundingClientRect').mockImplementation(() => {
        const mh = Number.parseInt(String(LazyHost.vm.fp.floatingStyle.value.maxHeight), 10)
        const h = Number.isFinite(mh) ? Math.min(260, mh) : 260
        return { top: 0, bottom: h, left: 0, right: 200, width: 200, height: h, x: 0, y: 0, toJSON: () => ({}) }
      })
      lazyPanelRef.value = lazyPanel
      await flushPromises()
      expect(LazyHost.vm.fp.actualPlacement.value).toBe('top-start')
      LazyHost.unmount()
    } finally {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origH2 })
    }

    // 5. Compile-time verification: KotoSelectChangeOption maps null/undefined to T | null (never T[])
    type Opt = { label: string; value: string }
    const checkNull: KotoSelectChangeOption<Opt, null> = null
    const checkUndef: KotoSelectChangeOption<Opt, undefined> = { label: 'A', value: 'a' }
    const checkNullUndef: KotoSelectChangeOption<Opt, null | undefined> = null
    const checkArr: KotoSelectChangeOption<Opt, string[]> = [{ label: 'A', value: 'a' }]
    expect([checkNull, checkUndef?.label, checkNullUndef, checkArr.length]).toEqual([null, 'A', null, 1])

    // 6. KotoPopover #reference="{ close }" click while already closed does not bubble to open
    const closeBtnHost = mount(
      defineComponent({
        components: { KotoPopover },
        template: `
          <KotoPopover>
            <template #reference="{ close }"><button type="button" class="ref-close-only" @click="close">Close</button></template>
            <div class="should-not-open">Hidden</div>
          </KotoPopover>
        `,
      }),
      { attachTo: document.body },
    )
    await closeBtnHost.get('.ref-close-only').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.should-not-open')).toBeNull()
    closeBtnHost.unmount()
  })

  it('invalidates async useKotoForm validate() on direct model edits, defers IME model updates in Input/Textarea, and infers multiple Select @change without v-model', async () => {
    // 1. Direct model mutation during async validate() must invalidate stale pass result
    const model = reactive({ a: 'filled', b: 'filled' })
    let resolveB!: (msg?: string) => void
    const form = useKotoForm(model, {
      a: { required: true, message: 'a required' },
      b: { validator: () => new Promise<string | void>((r) => { resolveB = r }) },
    })
    const run = form.validate()
    await flushPromises()
    // User clears `a` directly without calling validateField('a') while `b` is still pending
    model.a = ''
    resolveB(undefined)
    expect(await run).toBe(false)

    // 2. KotoInput & KotoTextarea do not emit intermediate pinyin during IME composition; emit once on compositionend
    const inVal = ref('')
    const taVal = ref('')
    const inEmits: string[] = []
    const taEmits: string[] = []
    const ImeHost = mount(
      defineComponent({
        components: { KotoInput, KotoTextarea },
        setup: () => ({
          inVal,
          taVal,
          onIn: (v: string) => { inVal.value = v; inEmits.push(v) },
          onTa: (v: string) => { taVal.value = v; taEmits.push(v) },
        }),
        template: `
          <KotoInput :model-value="inVal" class="ime-in" @update:model-value="onIn" />
          <KotoTextarea :model-value="taVal" class="ime-ta" @update:model-value="onTa" />
        `,
      }),
    )

    const inEl = ImeHost.get('.ime-in input').element as HTMLInputElement
    inEl.dispatchEvent(new CompositionEvent('compositionstart'))
    inEl.value = 'zhong'
    inEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(inVal.value).toBe('')
    expect(inEmits).toEqual([])
    inEl.value = '中'
    inEl.dispatchEvent(new CompositionEvent('compositionend'))
    // Trailing same-value input immediately after compositionend (Safari/WebKit or synthetic tests) must be deduplicated
    inEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(inVal.value).toBe('中')
    expect(inEmits).toEqual(['中'])
    // Subsequent typing with a new value emits normally
    inEl.value = '中a'
    inEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(inEmits).toEqual(['中', '中a'])

    const taEl = ImeHost.get('.ime-ta textarea').element as HTMLTextAreaElement
    taEl.dispatchEvent(new CompositionEvent('compositionstart'))
    taEl.value = 'zhong'
    taEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(taVal.value).toBe('')
    expect(taEmits).toEqual([])
    taEl.value = '中'
    taEl.dispatchEvent(new CompositionEvent('compositionend'))
    await nextTick()
    // Trailing same-value input after microtask (e.g. await trigger('compositionend'); await trigger('input')) is also deduplicated
    taEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(taVal.value).toBe('中')
    expect(taEmits).toEqual(['中'])
    taEl.value = '中b'
    taEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(taEmits).toEqual(['中', '中b'])
    ImeHost.unmount()

    // Clearable KotoInput cleared right after compositionend still accepts re-typing the same text
    const clrEmits: string[] = []
    const clrVal = ref('')
    const ClrHost = mount(
      defineComponent({
        components: { KotoInput },
        setup: () => ({
          clrVal,
          onUp: (v: string) => { clrVal.value = v; clrEmits.push(v) },
        }),
        template: '<KotoInput :model-value="clrVal" clearable @update:model-value="onUp" />',
      }),
    )
    const clrEl = ClrHost.get('input').element as HTMLInputElement
    clrEl.dispatchEvent(new CompositionEvent('compositionstart'))
    clrEl.value = '中'
    clrEl.dispatchEvent(new CompositionEvent('compositionend'))
    await nextTick()
    await ClrHost.get('.koto-input-action').trigger('click')
    clrEl.value = '中'
    clrEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(clrEmits).toEqual(['中', '', '中'])
    ClrHost.unmount()

    // 3. Uncontrolled KotoSelect with `multiple` (no v-model) infers both @change args as arrays (verified by vue-tsc)
    const receivedVals = ref<string[]>([])
    const receivedLabels = ref<string[]>([])
    const UncontrolledMulti = mount(
      defineComponent({
        components: { KotoSelect },
        setup() {
          const opts = [
            { label: 'One', value: '1' },
            { label: 'Two', value: '2' },
          ] as const
          return { opts, receivedVals, receivedLabels }
        },
        template: `
          <KotoSelect
            multiple
            :options="opts"
            @change="(vals, list) => { receivedVals = [...vals]; receivedLabels = list.map((o) => o.label) }"
          />
        `,
      }),
      { attachTo: document.body },
    )
    await UncontrolledMulti.get('[role="combobox"]').trigger('click')
    await nextTick()
    ;(document.body.querySelectorAll('[role="option"]')[0] as HTMLElement).click()
    await nextTick()
    expect(receivedVals.value).toEqual(['1'])
    expect(receivedLabels.value).toEqual(['One'])
    UncontrolledMulti.unmount()

    // 4. Re-rendering KotoInput/KotoTextarea (e.g. toggling `invalid`) mid-IME preserves DOM draft & subsequent typing
    const imeInModel = ref('')
    const imeTaModel = ref('')
    const imeInvalid = ref(false)
    const RerenderImeHost = mount(
      defineComponent({
        components: { KotoInput, KotoTextarea },
        setup: () => ({ imeInModel, imeTaModel, imeInvalid }),
        template: `
          <KotoInput v-model="imeInModel" :invalid="imeInvalid" class="rr-in" />
          <KotoTextarea v-model="imeTaModel" :invalid="imeInvalid" class="rr-ta" />
        `,
      }),
    )
    const rrIn = RerenderImeHost.get('.rr-in input').element as HTMLInputElement
    const rrTa = RerenderImeHost.get('.rr-ta textarea').element as HTMLTextAreaElement

    // Exact Chrome repro: compositionstart while empty (''), DOM changes to 'zhong' (even without recomputing),
    // then async `invalid` flips triggering Vue re-render -> DOM value must NEVER be overwritten to ''
    rrIn.dispatchEvent(new CompositionEvent('compositionstart'))
    rrIn.value = 'zhong'
    rrIn.dispatchEvent(new Event('input', { bubbles: true }))
    rrTa.dispatchEvent(new CompositionEvent('compositionstart'))
    rrTa.value = 'zhong'
    rrTa.dispatchEvent(new Event('input', { bubbles: true }))

    imeInvalid.value = true
    await nextTick()
    expect(rrIn.value).toBe('zhong')
    expect(rrTa.value).toBe('zhong')
    expect(imeInModel.value).toBe('')
    expect(imeTaModel.value).toBe('')

    // Even if DOM updates further during composition without firing an input event before another re-render
    rrIn.value = 'zhongg'
    imeInvalid.value = false
    await nextTick()
    expect(rrIn.value).toBe('zhongg')

    // Commit '中' then type 'x' -> both update cleanly to '中x'
    rrIn.value = '中'
    rrIn.dispatchEvent(new CompositionEvent('compositionend'))
    rrIn.value = '中x'
    rrIn.dispatchEvent(new Event('input', { bubbles: true }))
    expect(imeInModel.value).toBe('中x')

    rrTa.value = '中'
    rrTa.dispatchEvent(new CompositionEvent('compositionend'))
    rrTa.value = '中x'
    rrTa.dispatchEvent(new Event('input', { bubbles: true }))
    expect(imeTaModel.value).toBe('中x')
    RerenderImeHost.unmount()

    // SSR still renders initial value attribute on KotoInput/KotoTextarea
    const ssrInHtml = await renderToString(
      createSSRApp(
        defineComponent({
          components: { KotoInput },
          template: '<KotoInput model-value="ssr-init" />',
        }),
      ),
    )
    expect(ssrInHtml).toContain('value="ssr-init"')

    // 5. useKotoForm invalidates async validate() on nested mutation, new required rule, cross-field edit, and File replacement
    const nestedModel = reactive<{ profile: { city: string }; asyncField: string; phone: string }>({
      profile: { city: 'SH' },
      asyncField: 'ok',
      phone: '',
    })
    let resolveNested!: (msg?: string) => void
    const nestedRules = ref<Record<string, any>>({
      profile: {
        validator: (p: { city: string }) => (p.city ? undefined : 'city required'),
      },
      asyncField: {
        validator: () => new Promise<string | void>((r) => { resolveNested = r }),
      },
    })
    const nestedForm = useKotoForm(nestedModel, nestedRules)
    const nestedRun = nestedForm.validate()
    await flushPromises()
    nestedModel.profile.city = ''
    resolveNested(undefined)
    expect(await nestedRun).toBe(false)

    // Newly added required rule mid-flight invalidates stale validate()
    nestedModel.profile.city = 'BJ'
    let resolveDyn!: (msg?: string) => void
    nestedRules.value = {
      profile: { validator: (p: { city: string }) => (p.city ? undefined : 'city required') },
      asyncField: { validator: () => new Promise<string | void>((r) => { resolveDyn = r }) },
    }
    const dynRun = nestedForm.validate()
    await flushPromises()
    nestedRules.value = {
      ...nestedRules.value,
      phone: { required: true, message: 'phone required' },
    }
    resolveDyn(undefined)
    expect(await dynRun).toBe(false)

    // Cross-field dependency where `startTime` has NO rule of its own (server resolves OK for old snapshot)
    const rangeModel = reactive({ startTime: '09:00', endTime: '10:00' })
    let resolveEnd!: (msg?: string) => void
    const rangeForm = useKotoForm(rangeModel, {
      endTime: {
        validator: () => new Promise<string | void>((r) => { resolveEnd = r }),
      },
    })
    const rangeRun = rangeForm.validate()
    await flushPromises()
    rangeModel.startTime = '11:00' // mutated unruled dependency mid-flight
    resolveEnd(undefined)
    expect(await rangeRun).toBe(false)

    // Native File replacement (Object.keys(file) is empty) must be detected even when old check resolves OK
    const okFile = new File(['ok'], 'ok.txt', { type: 'text/plain' })
    const bigFile = new File(['x'.repeat(200)], 'big.txt', { type: 'text/plain' })
    const fileModel = reactive<{ doc: File | null }>({ doc: okFile })
    let resolveFile!: (msg?: string) => void
    const fileForm = useKotoForm(fileModel, {
      doc: {
        validator: () => new Promise<string | void>((r) => { resolveFile = r }),
      },
    })
    const fileRun = fileForm.validate()
    await flushPromises()
    fileModel.doc = bigFile
    resolveFile(undefined)
    expect(await fileRun).toBe(false)

    // 6. Deferred batch commit in useKotoForm: stale async custom error must NOT be written when unruled field changes,
    //    and 400-field custom-validator validation stays O(n) for both sync and async validators
    const batchCrossModel = reactive({ startTime: '09:00', endTime: '10:00' })
    let resolveCrossErr!: (msg?: string) => void
    const batchCrossForm = useKotoForm(batchCrossModel, {
      endTime: {
        validator: () => new Promise<string | void>((r) => { resolveCrossErr = r }),
      },
    })
    const batchCrossRun = batchCrossForm.validate()
    await flushPromises()
    batchCrossModel.startTime = '08:00'
    resolveCrossErr('stale error for old startTime')
    expect(await batchCrossRun).toBe(false)
    expect(batchCrossForm.errors.endTime).toBeUndefined()

    const bigModelData: Record<string, string> = {}
    const bigSyncRules: Record<string, { validator: (v: string, m: Record<string, string>) => string | void }> = {}
    const bigAsyncRules: Record<string, { validator: (v: string, m: Record<string, string>) => Promise<string | void> }> = {}
    for (let i = 0; i < 400; i += 1) {
      const k = `f${i}`
      bigModelData[k] = `val-${i}`
      bigSyncRules[k] = { validator: (v) => (v ? undefined : 'required') }
      bigAsyncRules[k] = { validator: async (v) => (v ? undefined : 'required') }
    }
    const bigModel = reactive(bigModelData)
    const bigSyncForm = useKotoForm(bigModel, bigSyncRules)
    const bigAsyncForm = useKotoForm(bigModel, bigAsyncRules)
    expect(await bigSyncForm.validate()).toBe(true)
    expect(await bigAsyncForm.validate()).toBe(true)
    bigModel.f399 = ''
    expect(await bigAsyncForm.validate()).toBe(false)
    expect(bigAsyncForm.errors.f399).toBe('required')

    // 7. Empty rule array `[]` & dynamically cancelling required rule to `[]` must pass validate()
    const emptyRuleModel = reactive({ email: '' })
    const emptyRuleSpec = ref<{ email: Array<{ required?: boolean; message?: string }> }>({ email: [] })
    const emptyRuleForm = useKotoForm(emptyRuleModel, emptyRuleSpec)
    expect(await emptyRuleForm.validateField('email')).toBe(true)
    expect(await emptyRuleForm.validate()).toBe(true)
    expect(emptyRuleForm.errors).toEqual({})

    emptyRuleSpec.value = { email: [{ required: true, message: 'email required' }] }
    expect(await emptyRuleForm.validate()).toBe(false)
    expect(emptyRuleForm.errors.email).toBe('email required')
    emptyRuleSpec.value = { email: [] }
    expect(await emptyRuleForm.validate()).toBe(true)
    expect(emptyRuleForm.errors).toEqual({})

    // 8. `validating` must only flip to false AFTER deferred async batch errors are written/cleared
    const valLifeModel = reactive({ name: 'bad' })
    let resolveLife!: (msg?: string) => void
    const valLifeForm = useKotoForm(valLifeModel, {
      name: { validator: () => new Promise<string | void>((r) => { resolveLife = r }) },
    })
    const errorsWhenIdle: Array<string | undefined> = []
    const stopValWatch = watch(
      valLifeForm.validating,
      (isVal) => {
        if (!isVal) errorsWhenIdle.push(valLifeForm.errors.name)
      },
      { flush: 'sync' },
    )
    const runFail = valLifeForm.validate()
    await flushPromises()
    resolveLife('name taken')
    expect(await runFail).toBe(false)
    expect(errorsWhenIdle).toEqual(['name taken'])

    valLifeModel.name = 'good'
    const runPass = valLifeForm.validate()
    await flushPromises()
    resolveLife(undefined)
    expect(await runPass).toBe(true)
    expect(errorsWhenIdle).toEqual(['name taken', undefined])
    stopValWatch()

    // 9. Aborted async field in validate() must NOT wipe existing errors on A -> B -> A revert
    const revertModel = reactive({ a: 'bad', b: 'ok' })
    let resolveRevA!: (msg?: string) => void
    let resolveRevB!: (msg?: string) => void
    const revertForm = useKotoForm(revertModel, {
      a: { validator: () => new Promise<string | void>((r) => { resolveRevA = r }) },
      b: { validator: () => new Promise<string | void>((r) => { resolveRevB = r }) },
    })
    revertForm.errors.a = 'already invalid'
    const revRun = revertForm.validate()
    await flushPromises()
    revertModel.a = 'badx'
    resolveRevA('still invalid')
    await flushPromises()
    revertModel.a = 'bad'
    resolveRevB(undefined)
    expect(await revRun).toBe(false)
    expect(revertForm.errors.a).toBe('already invalid')

    // 10. Removing a rule mid-flight during async validate() clears its stale error consistently (delete / undefined / [])
    const midRemoveModel = reactive({ email: '', name: 'alice' })
    let resolveMidName!: (msg?: string) => void
    const midRemoveRules = ref<Record<string, any>>({
      email: { required: true, message: 'email required' },
      name: { validator: () => new Promise<string | void>((r) => { resolveMidName = r }) },
    })
    const midRemoveForm = useKotoForm(midRemoveModel, midRemoveRules)
    const midRun1 = midRemoveForm.validate()
    await flushPromises()
    expect(midRemoveForm.errors.email).toBe('email required')
    midRemoveRules.value = { name: midRemoveRules.value.name }
    resolveMidName(undefined)
    expect(await midRun1).toBe(true)
    expect(midRemoveForm.errors.email).toBeUndefined()

    // Same for dynamically switching rule mid-flight to []
    midRemoveRules.value = {
      email: [{ required: true, message: 'email required' }],
      name: { validator: () => new Promise<string | void>((r) => { resolveMidName = r }) },
    }
    const midRun2 = midRemoveForm.validate()
    await flushPromises()
    expect(midRemoveForm.errors.email).toBe('email required')
    midRemoveRules.value = { email: [], name: midRemoveRules.value.name }
    resolveMidName(undefined)
    expect(await midRun2).toBe(true)
    expect(midRemoveForm.errors.email).toBeUndefined()

    // 11. Programmatic modelValue reset mid-IME exits composition and syncs DOM; Esc cancel on null/number does not emit
    const progVal = ref<string | number | null>('abc')
    const progTaVal = ref<string | null>(null)
    const progEmits: unknown[] = []
    const progTaEmits: unknown[] = []
    const ProgHost = mount(
      defineComponent({
        components: { KotoInput, KotoTextarea },
        setup: () => ({
          progVal,
          progTaVal,
          onIn: (v: string | number) => { progVal.value = v; progEmits.push(v) },
          onTa: (v: string) => { progTaVal.value = v; progTaEmits.push(v) },
        }),
        template: `
          <KotoInput :model-value="progVal" class="prog-in" @update:model-value="onIn" />
          <KotoTextarea :model-value="progTaVal" class="prog-ta" @update:model-value="onTa" />
        `,
      }),
    )
    const progInEl = ProgHost.get('.prog-in input').element as HTMLInputElement
    const progTaEl = ProgHost.get('.prog-ta textarea').element as HTMLTextAreaElement

    // Programmatic reset mid-composition updates DOM instead of staying stuck on draft
    progInEl.dispatchEvent(new CompositionEvent('compositionstart'))
    progInEl.value = 'abczhong'
    progInEl.dispatchEvent(new Event('input', { bubbles: true }))
    progVal.value = 'preset'
    await nextTick()
    expect(progInEl.value).toBe('preset')

    // Esc cancel on null / number modelValue must NOT emit spurious '' / '123'
    progVal.value = 123
    await nextTick()
    progInEl.dispatchEvent(new CompositionEvent('compositionstart'))
    progInEl.value = '123z'
    progInEl.dispatchEvent(new Event('input', { bubbles: true }))
    progInEl.value = '123'
    progInEl.dispatchEvent(new CompositionEvent('compositionend'))
    expect(progEmits).toEqual([])
    expect(progVal.value).toBe(123)

    progTaEl.dispatchEvent(new CompositionEvent('compositionstart'))
    progTaEl.value = 'z'
    progTaEl.dispatchEvent(new Event('input', { bubbles: true }))
    progTaEl.value = ''
    progTaEl.dispatchEvent(new CompositionEvent('compositionend'))
    expect(progTaEmits).toEqual([])
    expect(progTaVal.value).toBeNull()

    // External programmatic reset on KotoTextarea after compositionend still allows re-typing same value immediately
    progTaEl.dispatchEvent(new CompositionEvent('compositionstart'))
    progTaEl.value = '中'
    progTaEl.dispatchEvent(new CompositionEvent('compositionend'))
    await nextTick()
    progTaVal.value = ''
    await nextTick()
    progTaEl.value = '中'
    progTaEl.dispatchEvent(new Event('input', { bubbles: true }))
    expect(progTaEmits).toEqual(['中', '中'])
    ProgHost.unmount()
  })
})
