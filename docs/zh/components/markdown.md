# KotoMarkdownView 渲染

非阻塞增量流式 Markdown 渲染器，内置 4 种流式渐显效果、Shiki 39 语按需双主题高亮、本地安全 KaTeX 数学公式与可插拔 Mermaid。

## 实时演示

<ClientOnly>
  <MarkdownDemo />
</ClientOnly>

## 基本用法

```vue
<template>
  <KotoMarkdownView
    :content="markdownText"
    :streaming="isStreaming"
    stream-style="silk"
    stream-reveal-preset="elegant"
  />
</template>
```

## 核心特性

- **4 种内置流式效果 + 自定义 CSS 扩展**：
  - `streamStyle?: 'silk' | 'wash' | 'typewriter' | 'none' | (string & {})`（默认 `'silk'`）：
    - `silk`：模糊与透明度同步纯 `linear` 线性渐显（默认 `2px` 模糊）；
    - `wash`：非阻塞线性扫光；
    - `typewriter`：平滑 rAF 逐字打字机（默认开启光标，可传 `:stream-cursor="false"` 关闭）；
    - `none`：无渐显动效、零延迟直出，保留前缀冻结与零闪烁同步；
    - 自定义扩展：传入任意名称并在宿主 CSS 编写 `[data-koto-stream-style="<name>"] .koto-reveal-span`。
  - **三档时长预设 + 自定义毫秒**：`streamRevealPreset?: 'fast' | 'elegant' | 'soft'`（`300ms` / `480ms` / `660ms`），或用 `streamRevealMs`、`--koto-stream-reveal-ms`、`--koto-stream-blur` 精确覆写。
- **专项结构稳定策略**：
  - **增量前缀冻结**：`scanStableSplitOffset` 与 `prepareStreamingTail` 保持已完成块不动，仅动画渲染活动尾段；
  - **表格**：首行建表不坍缩、逐格增量同步；
  - **KaTeX 公式**：本地 KaTeX + 真 LRU 缓存 + 货币保护（`$100` 不误判，支持 `$2\pi r$`），块级 `$$...$$` 原地光学交叉溶解，行内 `$...$` 同波渐显并原子冻结；
  - **Shiki 39 语双主题代码块**：外框锁定，严格保留行间 `\n` 确保复制无损。
- **可插拔 Mermaid & 大图灯箱**：通过 `configureMermaid({ loader })` 或 `{ scriptUrl }` 注入，点击正文图片直开 `KotoImageLightbox`。
