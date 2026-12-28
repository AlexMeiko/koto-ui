import { defineComponent, h, onMounted, ref } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import 'katex/dist/katex.min.css'
import '../../../src/theme/tokens.css'
import '../../../src/ui/ui.css'
import '../../../src/chat/chat.css'
import '../../../src/markdown/markdown.css'
import './custom.css'

import { KotoConfirmDialog, KotoToastContainer } from '../../../src/ui'
import LangSwitch from './components/LangSwitch.vue'
import ChatStreamDemo from './demos/ChatStreamDemo.vue'
import DataTableDemo from './demos/DataTableDemo.vue'
import DetailLayoutDemo from './demos/DetailLayoutDemo.vue'
import FeedbackDemo from './demos/FeedbackDemo.vue'
import FilterPaginationDemo from './demos/FilterPaginationDemo.vue'
import FormDemo from './demos/FormDemo.vue'
import InputDemo from './demos/InputDemo.vue'
import MarkdownDemo from './demos/MarkdownDemo.vue'
import ModalDrawerDemo from './demos/ModalDrawerDemo.vue'
import PopoverLightboxDemo from './demos/PopoverLightboxDemo.vue'
import PrimitivesDemo from './demos/PrimitivesDemo.vue'
import SelectDemo from './demos/SelectDemo.vue'
import SelectionDemo from './demos/SelectionDemo.vue'
import SkinningDemo from './demos/SkinningDemo.vue'

const GlobalUiOverlays = defineComponent({
  name: 'KotoDocsGlobalOverlays',
  setup() {
    const mounted = ref(false)
    onMounted(() => {
      mounted.value = true
    })
    return () => (mounted.value ? [h(KotoConfirmDialog), h(KotoToastContainer)] : null)
  },
})

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => h(LangSwitch),
      'nav-screen-content-after': () => h(LangSwitch, { block: true }),
      'layout-bottom': () => h(GlobalUiOverlays),
    })
  },
  enhanceApp({ app }) {
    if (typeof window !== 'undefined') {
      try {
        if (!window.localStorage.getItem('koto-docs:search-detail-v1')) {
          window.localStorage.setItem('vitepress:local-search-detailed-list', 'true')
          window.localStorage.setItem('koto-docs:search-detail-v1', '1')
        }
      } catch {
        // Ignore restricted storage environments.
      }
    }
    app.component('ChatStreamDemo', ChatStreamDemo)
    app.component('DataTableDemo', DataTableDemo)
    app.component('DetailLayoutDemo', DetailLayoutDemo)
    app.component('FeedbackDemo', FeedbackDemo)
    app.component('FilterPaginationDemo', FilterPaginationDemo)
    app.component('FormDemo', FormDemo)
    app.component('InputDemo', InputDemo)
    app.component('MarkdownDemo', MarkdownDemo)
    app.component('ModalDrawerDemo', ModalDrawerDemo)
    app.component('PopoverLightboxDemo', PopoverLightboxDemo)
    app.component('PrimitivesDemo', PrimitivesDemo)
    app.component('SelectDemo', SelectDemo)
    app.component('SelectionDemo', SelectionDemo)
    app.component('SkinningDemo', SkinningDemo)
  },
} satisfies Theme
