/**
 * 纯 TS 异步防乱序竞态守卫（零框架依赖）。
 */

export interface LatestRequestGuard {
  /** 开启新一轮请求并返回单调递增序号 */
  next: () => number
  /** 只读获取当前最新代际序号（不递增） */
  current: () => number
  /** 判断指定序号是否仍为最新有效请求 */
  isLatest: (seq: number) => boolean
  /** 使所有在途请求立即失效 */
  invalidate: () => void
}

export function createLatestRequestGuard(): LatestRequestGuard {
  let currentSeq = 0
  return {
    next() {
      currentSeq += 1
      return currentSeq
    },
    current() {
      return currentSeq
    },
    isLatest(seq: number) {
      return seq > 0 && seq === currentSeq
    },
    invalidate() {
      currentSeq += 1
    },
  }
}

/** 别名：兼容 Vue Composable 命名习惯 */
export const useLatestRequest = createLatestRequestGuard
