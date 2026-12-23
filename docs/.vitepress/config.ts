import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, postcssIsolateStyles } from 'vitepress'

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)))

export default defineConfig({
  lang: 'zh-CN',
  title: 'koto-ui',
  description: '模块化、零样式入侵的 Vue 3 + TypeScript 企业后台、Markdown 与 AI 流式聊天框架',
  base: '/koto-ui/',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['meta', { name: 'theme-color', content: '#3f6ce8' }],
  ],

  themeConfig: {
    siteTitle: 'koto-ui',
    nav: [
      { text: '指南', link: '/guide/getting-started' },
      { text: 'UI 组件', link: '/components/ui' },
      { text: '排版与交互', link: '/components/layout' },
      { text: 'AI 聊天与 Markdown', link: '/components/chat-markdown' },
      { text: '后端协议', link: '/AGENT_STREAM_PROTOCOL' },
      {
        text: 'v0.3.1',
        items: [
          { text: 'npm 包主页', link: 'https://www.npmjs.com/package/koto-ui' },
          { text: 'GitHub Releases', link: 'https://github.com/AlexMeiko/koto-ui/releases' },
        ],
      },
    ],

    sidebar: [
      {
        text: '开始使用',
        items: [
          { text: '快速上手', link: '/guide/getting-started' },
          { text: '零侵入换肤与主题令牌', link: '/guide/theming' },
        ],
      },
      {
        text: '组件与能力',
        items: [
          { text: '核心 UI 组件与升级交互', link: '/components/ui' },
          { text: '响应式排版与表单套件', link: '/components/layout' },
          { text: 'AI 流式聊天与 Markdown', link: '/components/chat-markdown' },
        ],
      },
      {
        text: '后端契约',
        items: [
          { text: 'Agent 流式协议 & Go 参考', link: '/AGENT_STREAM_PROTOCOL' },
        ],
      },
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/AlexMeiko/koto-ui' },
    ],

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: {
            noResultsText: '未找到相关内容',
            resetButtonTitle: '清除查询条件',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },

    outline: {
      label: '本页目录',
      level: [2, 3],
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
    lastUpdatedText: '最后更新于',
    darkModeSwitchLabel: '明暗主题',
    sidebarMenuLabel: '菜单',
    returnToTopLabel: '回到顶部',
    footer: {
      message: 'Released under the Apache-2.0 License.',
      copyright: 'Copyright © 2026-present guwolf (AlexMeiko)',
    },
  },

  vite: {
    css: {
      postcss: {
        plugins: [
          postcssIsolateStyles({
            includeFiles: [/vp-doc\.css/, /base\.css/],
          }),
        ],
      },
    },
    resolve: {
      alias: {
        '@': resolve(rootDir, 'src'),
        'koto-ui/core': resolve(rootDir, 'src/core/index.ts'),
        'koto-ui/theme': resolve(rootDir, 'src/theme/index.ts'),
        'koto-ui/markdown': resolve(rootDir, 'src/markdown/index.ts'),
        'koto-ui/chat': resolve(rootDir, 'src/chat/index.ts'),
        'koto-ui/ui': resolve(rootDir, 'src/ui/index.ts'),
        'koto-ui/resolver': resolve(rootDir, 'src/resolver.ts'),
        'koto-ui': resolve(rootDir, 'src/index.ts'),
      },
    },
  },
})
