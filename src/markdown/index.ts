import './markdown.css'
import KotoMarkdownView from './KotoMarkdownView.vue'

export { KotoMarkdownView }
export type { MarkdownTocHeading, MarkdownFileRef } from './KotoMarkdownView.vue'
export {
  normalizeShikiLang,
  isShikiLangSupported,
  onShikiLanguageLoaded,
  ensureShikiLanguage,
  highlightCodeInnerSync,
  highlightCodeInnerAsync,
  hydrateShikiHtmlSync,
  highlightPendingCodeBlocks,
  createMdEditorHighlightShim,
} from './shiki'
export {
  markdownItMathPlugin,
  renderKatexString,
  hydrateKatexHtml,
  looksLikePendingInlineMath,
} from './math'
export {
  MERMAID_SOURCE_RE,
  configureMermaid,
  renderMermaidInContainer,
  isMermaidSource,
  loadMermaid,
  resetMermaidLoaderForTest,
  type MermaidConfig,
  type MermaidLike,
  type MermaidRenderResult,
} from './mermaid'
export {
  KotoStreamingMarkdownEngine,
  KOTO_STREAM_REVEAL_PRESETS,
  resolveStreamRevealMs,
  type KotoStreamRevealPreset,
  type KotoStreamRevealStyle,
  type StreamingEngineOptions,
} from './streamEngine'
export {
  createStreamScanState,
  findStableSplitOffset,
  scanStableSplitOffset,
  prepareStreamingTail,
  type StreamScanSnapshot,
  type StreamScanState,
} from './streamSplit'
