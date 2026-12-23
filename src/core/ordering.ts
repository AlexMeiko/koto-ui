/**
 * 纯 TS 表格排序序列化与通用比较工具（零 Vue 依赖，兼容 DRF / Go REST ordering 查询参数）：
 * - `toOrderingParam` / `parseOrderingParam`：URL `?ordering=-priority,due_date` 双向无损转换；
 * - `compareSortValues`：数字、日期、自然文本与中文排序，空值（null/undefined/''/NaN）升降序始终沉底（NULLS LAST）。
 */

export type KotoSortOrder = 'asc' | 'desc'

export interface KotoTableSort {
  /** 排序字段标识，优先取 column.sortKey，缺省回退 column.key */
  key: string
  order: KotoSortOrder
}

export function normalizeSortList(
  sort: KotoTableSort | KotoTableSort[] | null | undefined,
): KotoTableSort[] {
  if (!sort) return []
  const raw = Array.isArray(sort) ? sort : [sort]
  const seen = new Set<string>()
  const out: KotoTableSort[] = []
  for (const item of raw) {
    if (!item) continue
    const key = String(item.key || '').trim()
    if (!key || seen.has(key)) continue
    const order: KotoSortOrder = item.order === 'desc' ? 'desc' : 'asc'
    seen.add(key)
    out.push({ key, order })
  }
  return out
}

/**
 * 将排序状态序列化为 DRF / Go 通用 ordering 参数：
 * `[{ key: 'priority', order: 'desc' }, { key: 'due_date', order: 'asc' }]` -> `"-priority,due_date"`
 */
export function toOrderingParam(
  sort: KotoTableSort | KotoTableSort[] | null | undefined,
): string | undefined {
  const list = normalizeSortList(sort)
  if (list.length === 0) return undefined
  return list.map((item) => (item.order === 'desc' ? `-${item.key}` : item.key)).join(',')
}

/**
 * 从 URL query 的 ordering 字符串还原表格排序数组（与 `toOrderingParam` 互逆）。
 */
export function parseOrderingParam(raw?: string | null): KotoTableSort[] {
  if (!raw) return []
  const seen = new Set<string>()
  const out: KotoTableSort[] = []
  for (const part of String(raw).split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    let order: KotoSortOrder = 'asc'
    let key = trimmed
    if (trimmed.startsWith('-')) {
      order = 'desc'
      key = trimmed.slice(1).trim()
    } else if (trimmed.startsWith('+')) {
      key = trimmed.slice(1).trim()
    }
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push({ key, order })
  }
  return out
}

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/
const INTEGER_STRING_RE = /^[+-]?\d+$/
const NUMERIC_STRING_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

function isEmptySortValue(v: unknown): boolean {
  return v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v))
}

function tryParseDateMs(v: unknown): number | null {
  if (v instanceof Date) {
    const ms = v.getTime()
    return Number.isNaN(ms) ? null : ms
  }
  if (typeof v === 'string') {
    const s = v.trim()
    // Parse date-only YYYY-MM-DD as local midnight to stay consistent with YYYY-MM-DD HH:mm:ss
    const dateOnly = DATE_ONLY_RE.exec(s)
    if (dateOnly) {
      const ms = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])).getTime()
      if (!Number.isNaN(ms)) return ms
    }
    if (ISO_DATETIME_RE.test(s)) {
      const normalized = s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s
      const ms = Date.parse(normalized)
      if (!Number.isNaN(ms)) return ms
    }
  }
  return null
}

type CanonicalSortKey =
  | { rank: 0; num: number; bigInt: null; str: '' }
  | { rank: 1; num: number; bigInt: bigint | null; str: '' }
  | { rank: 2; num: number; bigInt: null; str: '' }
  | { rank: 3; num: 0; bigInt: null; str: string }

/**
 * 一元规范排序键映射：
 * - 任意整数（含超出 2^53 的 64 位长整型 ID 字符串）用精确 BigInt 表示，杜绝 IEEE-754 精度丢失（修复 R8）；
 * - IEEE-754 中 |x| >= 2^53 的有限双精度数必为精确整数，亦可无损转 BigInt，与小数及长整型字符串共享严格实数全序（保持 T1 传递性）。
 */
function classifySortValue(v: unknown): CanonicalSortKey {
  if (typeof v === 'boolean') {
    return { rank: 0, num: v ? 1 : 0, bigInt: null, str: '' }
  }
  if (typeof v === 'number') {
    if (Number.isFinite(v) && Number.isInteger(v)) {
      return { rank: 1, num: v, bigInt: BigInt(v), str: '' }
    }
    return { rank: 1, num: v, bigInt: null, str: '' }
  }
  if (typeof v === 'string') {
    const trimmed = v.trim()
    if (trimmed) {
      if (INTEGER_STRING_RE.test(trimmed)) {
        try {
          return { rank: 1, num: Number(trimmed), bigInt: BigInt(trimmed), str: '' }
        } catch {
          // fall through
        }
      }
      if (NUMERIC_STRING_RE.test(trimmed)) {
        const num = Number(trimmed)
        if (Number.isFinite(num)) {
          return {
            rank: 1,
            num,
            bigInt: Number.isInteger(num) ? BigInt(num) : null,
            str: '',
          }
        }
      }
    }
  }
  const dateMs = tryParseDateMs(v)
  if (dateMs !== null) {
    return { rank: 2, num: dateMs, bigInt: null, str: '' }
  }
  return { rank: 3, num: 0, bigInt: null, str: String(v) }
}

function compareExactNumericKeys(
  ka: Extract<CanonicalSortKey, { rank: 1 }>,
  kb: Extract<CanonicalSortKey, { rank: 1 }>,
): number {
  // 纯 JS ±Infinity（bigInt === null 且 !Number.isFinite）位于所有有限实数两端
  const aInf = ka.bigInt === null && !Number.isFinite(ka.num)
  const bInf = kb.bigInt === null && !Number.isFinite(kb.num)
  if (aInf || bInf) {
    if (aInf && bInf) return ka.num === kb.num ? 0 : ka.num < kb.num ? -1 : 1
    if (aInf) return ka.num < 0 ? -1 : 1
    return kb.num < 0 ? 1 : -1
  }

  if (ka.bigInt !== null && kb.bigInt !== null) {
    return ka.bigInt === kb.bigInt ? 0 : ka.bigInt < kb.bigInt ? -1 : 1
  }
  if (ka.bigInt !== null) {
    // kb.num 必为有限非整数（|kb.num| < 2^53）
    const floorB = BigInt(Math.floor(kb.num))
    return ka.bigInt <= floorB ? -1 : 1
  }
  if (kb.bigInt !== null) {
    const floorA = BigInt(Math.floor(ka.num))
    return floorA < kb.bigInt ? -1 : 1
  }
  return ka.num === kb.num ? 0 : ka.num < kb.num ? -1 : 1
}

/**
 * 通用本地比较器（严格 NULLS LAST：空值在 asc 与 desc 下均沉底；跨类型与超长整型满足严格实数全序与传递性）。
 */
export function compareSortValues(a: unknown, b: unknown, order: KotoSortOrder = 'asc'): number {
  const aEmpty = isEmptySortValue(a)
  const bEmpty = isEmptySortValue(b)
  if (aEmpty && bEmpty) return 0
  if (aEmpty) return 1
  if (bEmpty) return -1

  const ka = classifySortValue(a)
  const kb = classifySortValue(b)

  let cmp = 0
  if (ka.rank !== kb.rank) {
    cmp = ka.rank - kb.rank
  } else if (ka.rank === 1 && kb.rank === 1) {
    cmp = compareExactNumericKeys(ka, kb)
  } else if (ka.rank === 3 && kb.rank === 3) {
    cmp = ka.str.localeCompare(kb.str, undefined, { numeric: true, sensitivity: 'base' })
  } else {
    cmp = ka.num === kb.num ? 0 : ka.num < kb.num ? -1 : 1
  }

  return order === 'desc' ? -cmp : cmp
}

export interface KotoSortCycleOptions {
  defaultSortOrder?: KotoSortOrder
  sortDirections?: Array<KotoSortOrder | null>
}

/**
 * 按当前排序方向与列配置推导下一次点击后的排序方向。
 * 统一按当前值在方向序列中的索引步进，支持 `[null, 'asc', 'desc']` 等任意起点配置。
 */
export function getNextSortOrder(
  currentOrder: KotoSortOrder | null,
  options?: KotoSortCycleOptions,
): KotoSortOrder | null {
  const defaultOrder: KotoSortOrder = options?.defaultSortOrder ?? 'asc'
  const opposite: KotoSortOrder = defaultOrder === 'asc' ? 'desc' : 'asc'
  const dirs: Array<KotoSortOrder | null> =
    options?.sortDirections && options.sortDirections.length > 0
      ? options.sortDirections
      : [defaultOrder, opposite, null]

  const idx = dirs.indexOf(currentOrder)
  if (idx === -1) return dirs[0] ?? null
  return dirs[(idx + 1) % dirs.length] ?? null
}

/**
 * 基于当前排序数组生成单列/多列点击后的新排序列表（纯函数，不修改入参）。
 */
export function toggleSortState(
  current: KotoTableSort[],
  key: string,
  nextOrder: KotoSortOrder | null,
  multiple: boolean,
): KotoTableSort[] {
  if (!multiple) {
    return nextOrder === null ? [] : [{ key, order: nextOrder }]
  }
  const nextList = current.map((s) => ({ ...s }))
  const idx = nextList.findIndex((s) => s.key === key)
  if (nextOrder === null) {
    if (idx !== -1) nextList.splice(idx, 1)
  } else if (idx !== -1) {
    nextList[idx] = { key, order: nextOrder }
  } else {
    nextList.push({ key, order: nextOrder })
  }
  return nextList
}

export interface KotoSortStateEntry {
  order: KotoSortOrder
  rank: number
}

/**
 * 构造排序字段到方向及优先级序号的 O(1) 查找表，供表头渲染复用。
 */
export function buildSortStateMap(sorts: KotoTableSort[]): Map<string, KotoSortStateEntry> {
  const map = new Map<string, KotoSortStateEntry>()
  for (let i = 0; i < sorts.length; i += 1) {
    const item = sorts[i]
    map.set(item.key, { order: item.order, rank: i + 1 })
  }
  return map
}
