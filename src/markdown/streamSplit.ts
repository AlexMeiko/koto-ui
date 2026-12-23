/**
 * 兼容聚合出口：转发纯 TS 增量扫描器（`streamScanner.ts`）与活动尾部前瞻闭合（`streamTail.ts`）。
 * 纯零依赖，不引入 Vue、DOM 或 KaTeX。
 */
export {
  createStreamScanState,
  findStableSplitOffset,
  scanStableSplitOffset,
  type StreamScanSnapshot,
  type StreamScanState,
} from './streamScanner'
export { prepareStreamingTail } from './streamTail'
