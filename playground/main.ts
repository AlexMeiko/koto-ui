import { createApp } from 'vue'
import 'katex/dist/katex.min.css'
import '@/theme/tokens.css'
import '@/theme/reset.css'
import '@/ui/ui.css'
import '@/markdown/markdown.css'
import '@/chat/chat.css'
import { createKoto } from '@/index'
import App from './App.vue'

createApp(App).use(createKoto()).mount('#app')
