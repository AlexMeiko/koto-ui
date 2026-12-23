import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import 'katex/dist/katex.min.css'
import '../../../src/theme/tokens.css'
import '../../../src/ui/ui.css'
import '../../../src/chat/chat.css'
import '../../../src/markdown/markdown.css'
import './custom.css'

import LayoutShowcaseDemo from './demos/LayoutShowcaseDemo.vue'
import UiShowcaseDemo from './demos/UiShowcaseDemo.vue'
import ChatStreamDemo from './demos/ChatStreamDemo.vue'
import SkinningDemo from './demos/SkinningDemo.vue'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('LayoutShowcaseDemo', LayoutShowcaseDemo)
    app.component('UiShowcaseDemo', UiShowcaseDemo)
    app.component('ChatStreamDemo', ChatStreamDemo)
    app.component('SkinningDemo', SkinningDemo)
  },
} satisfies Theme
