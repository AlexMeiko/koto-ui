# KotoMarkdownView

Non-blocking incremental streaming Markdown renderer with 4 built-in reveal styles, lazy 39-language dual-theme Shiki, local XSS-safe KaTeX math, and pluggable Mermaid diagrams.

## Live Demo

<ClientOnly>
  <MarkdownDemo />
</ClientOnly>

## Usage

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

## Key Features

- **4 built-in reveal styles + custom CSS extension**:
  - `streamStyle?: 'silk' | 'wash' | 'typewriter' | 'none' | (string & {})` (default `'silk'`):
    - `silk`: synchronized linear opacity + subtle blur reveal (default `2px`);
    - `wash`: non-blocking linear wash sweep;
    - `typewriter`: smooth rAF character-by-character typing (auto-enables caret; override via `:stream-cursor="false"`);
    - `none`: zero reveal animation while retaining prefix freezing and flicker-free sync;
    - Custom extension: pass any custom name and style `[data-koto-stream-style="<name>"] .koto-reveal-span`.
  - **3 speed presets + custom ms**: `streamRevealPreset?: 'fast' | 'elegant' | 'soft'` (`300ms` / `480ms` / `660ms`), or override with `streamRevealMs`, `--koto-stream-reveal-ms`, and `--koto-stream-blur`.
- **Structural streaming stability**:
  - **Incremental prefix freezing**: `scanStableSplitOffset` & `prepareStreamingTail` keep completed blocks untouched;
  - **Tables**: stabilized on first row with cell-by-cell sync;
  - **KaTeX math**: local KaTeX + LRU cache + currency protection (`$100` ignored, `$2\pi r$` rendered), optical cross-dissolve for display `$$...$$`, wave-synced dissolve for inline `$...$`;
  - **Shiki 39-language dual-theme code blocks**: frame-locked with lossless `\n` newlines on copy.
- **Pluggable Mermaid & Lightbox**: configure via `configureMermaid({ loader })` or `{ scriptUrl }`; prose images click open `KotoImageLightbox`.
