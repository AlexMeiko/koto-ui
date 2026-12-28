import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, postcssIsolateStyles, type DefaultTheme } from 'vitepress'

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const docsDir = resolve(rootDir, 'docs')

const enSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: 'Guide',
    items: [
      { text: 'Quick Start', link: '/guide/getting-started' },
      { text: 'Theming & Tokens', link: '/guide/theming' },
    ],
  },
  {
    text: 'General',
    items: [
      { text: 'Button, Badge & Primitives', link: '/components/primitives' },
    ],
  },
  {
    text: 'Form & Input',
    items: [
      { text: 'Select', link: '/components/select' },
      { text: 'Input & Textarea', link: '/components/input' },
      { text: 'Switch, Tabs & Tags', link: '/components/selection' },
      { text: 'Form & Validation', link: '/components/form' },
    ],
  },
  {
    text: 'Data & Layout',
    items: [
      { text: 'Data Table', link: '/components/data-table' },
      { text: 'Filter Bar & Pagination', link: '/components/filter-pagination' },
      { text: 'Description & Layout', link: '/components/layout-shell' },
    ],
  },
  {
    text: 'Overlay & Feedback',
    items: [
      { text: 'Modal & Drawer', link: '/components/modal-drawer' },
      { text: 'Popover & Lightbox', link: '/components/popover-lightbox' },
      { text: 'Toast, Dialog & Loading', link: '/components/feedback' },
    ],
  },
  {
    text: 'AI & Streaming',
    items: [
      { text: 'Streaming Markdown', link: '/components/markdown' },
      { text: 'AI Chat Suite', link: '/components/chat' },
      { text: 'Stream Protocol', link: '/AGENT_STREAM_PROTOCOL' },
    ],
  },
]

const zhSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: '指南',
    items: [
      { text: '快速上手', link: '/zh/guide/getting-started' },
      { text: '主题与换肤', link: '/zh/guide/theming' },
    ],
  },
  {
    text: '通用基础',
    items: [
      { text: 'Button 按钮与原语', link: '/zh/components/primitives' },
    ],
  },
  {
    text: '表单与选择',
    items: [
      { text: 'Select 选择器', link: '/zh/components/select' },
      { text: 'Input 输入框', link: '/zh/components/input' },
      { text: 'Switch 开关与标签', link: '/zh/components/selection' },
      { text: 'Form 表单与校验', link: '/zh/components/form' },
    ],
  },
  {
    text: '数据展示',
    items: [
      { text: 'DataTable 数据表格', link: '/zh/components/data-table' },
      { text: 'FilterBar 筛选与分页', link: '/zh/components/filter-pagination' },
      { text: 'Description 详情与布局', link: '/zh/components/layout-shell' },
    ],
  },
  {
    text: '浮层与反馈',
    items: [
      { text: 'Modal 弹窗与抽屉', link: '/zh/components/modal-drawer' },
      { text: 'Popover 气泡与灯箱', link: '/zh/components/popover-lightbox' },
      { text: 'Toast 通知与加载', link: '/zh/components/feedback' },
    ],
  },
  {
    text: 'AI 与流式',
    items: [
      { text: 'Markdown 流式渲染', link: '/zh/components/markdown' },
      { text: 'Chat AI 流式对话', link: '/zh/components/chat' },
      { text: 'Protocol 流式协议', link: '/zh/AGENT_STREAM_PROTOCOL' },
    ],
  },
]

const sidebarTrailByRoute = new Map<string, string[]>()
for (const group of [...enSidebar, ...zhSidebar]) {
  for (const item of group.items ?? []) {
    if (item.link && item.text) {
      sidebarTrailByRoute.set(
        item.link,
        group.text ? [group.text, item.text] : [item.text],
      )
    }
  }
}

export default defineConfig({
  title: 'koto-ui',
  base: '/koto-ui/',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['meta', { name: 'theme-color', content: '#3f6ce8' }],
  ],

  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      description: 'A modular, zero-invasion Vue 3 + TypeScript UI, Streaming Markdown & AI Chat toolkit',
      themeConfig: {
        nav: [
          { text: 'Guide', link: '/guide/getting-started' },
          { text: 'Components', link: '/components/select' },
          { text: 'AI & Streaming', link: '/components/chat' },
          { text: 'Protocol', link: '/AGENT_STREAM_PROTOCOL' },
          {
            text: 'v0.5.0',
            items: [
              { text: 'Changelog', link: '/changelog' },
              { text: 'npm Package', link: 'https://www.npmjs.com/package/koto-ui' },
              { text: 'GitHub Releases', link: 'https://github.com/AlexMeiko/koto-ui/releases' },
            ],
          },
        ],
        sidebar: enSidebar,
        outline: { label: 'On this page', level: [2, 3] },
        docFooter: { prev: 'Previous', next: 'Next' },
        footer: {
          message: 'Released under the Apache-2.0 License.',
          copyright: 'Copyright © 2026 guwolf (AlexMeiko)',
        },
      },
    },
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/zh/',
      description: '模块化、零样式入侵的 Vue 3 + TypeScript 通用组件、流式 Markdown 与 AI 对话套件',
      themeConfig: {
        nav: [
          { text: '指南', link: '/zh/guide/getting-started' },
          { text: '组件库', link: '/zh/components/select' },
          { text: 'AI 与流式', link: '/zh/components/chat' },
          { text: '后端协议', link: '/zh/AGENT_STREAM_PROTOCOL' },
          {
            text: 'v0.5.0',
            items: [
              { text: '更新日志', link: '/zh/changelog' },
              { text: 'npm 包主页', link: 'https://www.npmjs.com/package/koto-ui' },
              { text: 'GitHub Releases', link: 'https://github.com/AlexMeiko/koto-ui/releases' },
            ],
          },
        ],
        sidebar: zhSidebar,
        outline: { label: '本页目录', level: [2, 3] },
        docFooter: { prev: '上一页', next: '下一页' },
        returnToTopLabel: '回到顶部',
        darkModeSwitchLabel: '外观',
        sidebarMenuLabel: '菜单',
        footer: {
          message: '基于 Apache-2.0 协议开源 · 零 Tailwind 运行时依赖',
          copyright: 'Copyright © 2026 guwolf (AlexMeiko)',
        },
      },
    },
  },

  themeConfig: {
    siteTitle: 'koto-ui',
    socialLinks: [
      { icon: 'github', link: 'https://github.com/AlexMeiko/koto-ui' },
    ],
    search: {
      provider: 'local',
      options: {
        detailedView: true,
        miniSearch: {
          _splitIntoSections(file, html) {
            const rel = relative(docsDir, file).replace(/\\/g, '/')
            const route = '/' + rel.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
            const sidebarTrail = sidebarTrailByRoute.get(route)
            const headingRegex = /<h(\d*).*?>(.*?<a.*? href="#.*?".*?>.*?<\/a>)<\/h\1>/gi
            const headingContentRegex = /(.*?)<a.*? href="#(.*?)".*?>.*?<\/a>/i
            const clearHtmlTags = (str: string) => str.replace(/<[^>]*>/g, '')

            const result = html.split(headingRegex)
            result.shift()
            let parentTitles: string[] = []
            const sections: Array<{ anchor: string; titles: string[]; text: string }> = []

            for (let i = 0; i < result.length; i += 3) {
              const level = Number.parseInt(result[i], 10) - 1
              const heading = result[i + 1]
              const headingResult = headingContentRegex.exec(heading)
              const title = clearHtmlTags(headingResult?.[1] ?? '').trim()
              const anchor = headingResult?.[2] ?? ''
              const content = result[i + 2] ?? ''
              if (!title) continue

              const rawTitles = parentTitles.slice(0, level)
              rawTitles[level] = title
              const cleanRawTitles = rawTitles.filter(Boolean)

              if (level === 0) {
                parentTitles = [title]
              } else {
                parentTitles = parentTitles.slice(0, level)
                parentTitles[level] = title
              }

              const plainText = clearHtmlTags(content)
              if (!plainText.trim()) continue

              const titles = sidebarTrail
                ? [...sidebarTrail, ...cleanRawTitles.slice(1)]
                : cleanRawTitles
              const extraH1 =
                sidebarTrail && level === 0 && title !== sidebarTrail[sidebarTrail.length - 1]
                  ? `${title} `
                  : ''

              sections.push({
                anchor,
                titles,
                text: extraH1 + plainText,
              })
            }
            return sections
          },
          options: {
            tokenize: (text: string) => {
              const tokens: string[] = []
              const re = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+|[vV]?\d+(?:\.\d+)+|[A-Za-z0-9]+/g
              let match: RegExpExecArray | null
              while ((match = re.exec(text)) !== null) {
                const seg = match[0]
                if (seg.charCodeAt(0) >= 0x3400) {
                  for (let i = 0; i < seg.length; i++) {
                    tokens.push(seg[i])
                    if (i + 1 < seg.length) tokens.push(seg.slice(i, i + 2))
                  }
                } else {
                  const lower = seg.toLowerCase()
                  tokens.push(lower)
                  if (/^v\d+\./.test(lower)) {
                    tokens.push(lower.slice(1))
                  } else {
                    const parts = seg
                      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
                      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
                      .split(' ')
                    if (parts.length > 1) {
                      for (let i = 0; i < parts.length; i++) {
                        const part = parts[i].toLowerCase()
                        if (part && part !== lower) tokens.push(part)
                      }
                    }
                  }
                }
              }
              return tokens
            },
          },
          searchOptions: {
            tokenize: (text: string) => {
              const tokens: string[] = []
              const re = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+|[vV]?\d+(?:\.\d+)+|[A-Za-z0-9]+/g
              let match: RegExpExecArray | null
              while ((match = re.exec(text)) !== null) {
                const seg = match[0]
                if (seg.charCodeAt(0) >= 0x3400) {
                  if (seg.length === 1) {
                    tokens.push(seg)
                  } else {
                    for (let i = 0; i + 1 < seg.length; i++) {
                      tokens.push(seg.slice(i, i + 2))
                    }
                  }
                } else {
                  tokens.push(seg.toLowerCase())
                }
              }
              return tokens
            },
            prefix: (term: string) => term.charCodeAt(0) < 0x3400,
            fuzzy: (term: string) => (term.charCodeAt(0) < 0x3400 ? 0.2 : false),
          },
        },
        locales: {
          zh: {
            translations: {
              button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
              modal: {
                displayDetails: '显示详细列表',
                noResultsText: '未找到相关内容',
                resetButtonTitle: '清除查询条件',
                backButtonTitle: '关闭搜索',
                footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
              },
            },
          },
        },
      },
    },
  },

  vite: {
    resolve: {
      alias: {
        '@': resolve(rootDir, 'src'),
      },
    },
    css: {
      postcss: {
        plugins: [
          postcssIsolateStyles({
            includeFiles: [/vp-doc\.css/],
          }),
        ],
      },
    },
    ssr: {
      noExternal: ['lucide-vue-next'],
    },
  },
})
