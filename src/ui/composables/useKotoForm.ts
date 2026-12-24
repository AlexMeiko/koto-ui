import { reactive, ref, unref, type MaybeRef, type Ref } from 'vue'

export interface KotoFormRule<T extends Record<string, any> = Record<string, any>, V = any> {
  required?: boolean
  min?: number
  max?: number
  pattern?: RegExp
  message?: string
  validator?: (value: V, model: T) => string | void | Promise<string | void>
}

export type KotoFormRules<T extends Record<string, any>> = {
  [K in keyof T]?: KotoFormRule<T, T[K]> | Array<KotoFormRule<T, T[K]>>
}

export type KotoFormErrors<T extends Record<string, any>> = Partial<Record<keyof T, string>>

export interface UseKotoFormReturn<T extends Record<string, any>> {
  errors: KotoFormErrors<T>
  validating: Readonly<Ref<boolean>>
  validate: () => Promise<boolean>
  validateField: <K extends keyof T>(key: K) => Promise<boolean>
  clearValidate: (key?: keyof T) => void
}

function isEmpty(val: unknown): boolean {
  if (val === null || val === undefined) return true
  if (typeof val === 'string') return val.trim() === ''
  if (Array.isArray(val)) return val.length === 0
  return typeof val === 'number' && Number.isNaN(val)
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  if (val === null || typeof val !== 'object') return false
  const proto = Object.getPrototypeOf(val)
  return proto === Object.prototype || proto === null
}

function isFileList(val: unknown): val is FileList {
  return typeof FileList !== 'undefined' && val instanceof FileList
}

/**
 * 结构化快照：递归克隆数组、普通对象、Date、RegExp、Set、Map 与 FileList；
 * 对 File / Blob / 自定义类实例等非普通对象直接保留引用，确保替换检测严格可靠。
 */
function snapshotValue(val: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (val === null || typeof val !== 'object') return val
  if (val instanceof Date) return new Date(val.getTime())
  if (val instanceof RegExp) return new RegExp(val.source, val.flags)
  if (isFileList(val)) return Array.from(val)
  if (seen.has(val)) return seen.get(val)
  if (Array.isArray(val)) {
    const arr: unknown[] = []
    seen.set(val, arr)
    for (let i = 0; i < val.length; i += 1) arr[i] = snapshotValue(val[i], seen)
    return arr
  }
  if (val instanceof Set) {
    const s = new Set<unknown>()
    seen.set(val, s)
    val.forEach((item) => s.add(snapshotValue(item, seen)))
    return s
  }
  if (val instanceof Map) {
    const m = new Map<unknown, unknown>()
    seen.set(val, m)
    val.forEach((v, k) => m.set(k, snapshotValue(v, seen)))
    return m
  }
  if (!isPlainObject(val)) return val
  const out: Record<string, unknown> = {}
  seen.set(val, out)
  for (const key of Object.keys(val)) {
    out[key] = snapshotValue(val[key], seen)
  }
  return out
}

function isSameSnapshot(
  current: unknown,
  snap: unknown,
  seen = new WeakMap<object, Set<object>>(),
): boolean {
  if (Object.is(current, snap)) return true
  if (isFileList(current) && Array.isArray(snap)) {
    return current.length === snap.length && Array.from(current).every((f, i) => Object.is(f, snap[i]))
  }
  if (current === null || snap === null || typeof current !== 'object' || typeof snap !== 'object') {
    return false
  }
  if (current instanceof Date && snap instanceof Date) return Object.is(current.getTime(), snap.getTime())
  if (current instanceof RegExp && snap instanceof RegExp) {
    return current.source === snap.source && current.flags === snap.flags
  }

  let paired = seen.get(current)
  if (paired?.has(snap)) return true
  if (!paired) {
    paired = new Set<object>()
    seen.set(current, paired)
  }
  paired.add(snap)

  if (Array.isArray(current) && Array.isArray(snap)) {
    return current.length === snap.length && current.every((item, i) => isSameSnapshot(item, snap[i], seen))
  }
  if (current instanceof Set && snap instanceof Set) {
    if (current.size !== snap.size) return false
    const a = Array.from(current)
    const b = Array.from(snap)
    return a.every((item, i) => isSameSnapshot(item, b[i], seen))
  }
  if (current instanceof Map && snap instanceof Map) {
    if (current.size !== snap.size) return false
    for (const [k, v] of current.entries()) {
      if (!snap.has(k) || !isSameSnapshot(v, snap.get(k), seen)) return false
    }
    return true
  }
  if (!isPlainObject(current) || !isPlainObject(snap)) return false
  const aKeys = Object.keys(current)
  const bKeys = Object.keys(snap)
  if (aKeys.length !== bKeys.length) return false
  return aKeys.every(
    (k) => Object.prototype.hasOwnProperty.call(snap, k) && isSameSnapshot(current[k], snap[k], seen),
  )
}

function toRuleList<T extends Record<string, any>, V>(
  spec: KotoFormRule<T, V> | Array<KotoFormRule<T, V>> | undefined,
): Array<KotoFormRule<T, V>> {
  if (!spec) return []
  return Array.isArray(spec) ? spec : [spec]
}

function isPromiseLike<T>(val: unknown): val is PromiseLike<T> {
  return val !== null && (typeof val === 'object' || typeof val === 'function') && typeof (val as { then?: unknown }).then === 'function'
}

function runRule<T extends Record<string, any>, V>(
  rule: KotoFormRule<T, V>,
  value: V,
  model: T,
): string | null | Promise<string | null> {
  const empty = isEmpty(value)
  if (rule.required && empty) return rule.message || '此项为必填项'
  if (!empty) {
    const metric =
      typeof value === 'number'
        ? value
        : typeof value === 'string' || Array.isArray(value)
          ? value.length
          : null
    if (metric !== null) {
      if (rule.min !== undefined && metric < rule.min) {
        return (
          rule.message
          || (typeof value === 'number'
            ? `不能小于 ${rule.min}`
            : Array.isArray(value)
              ? `至少选择 ${rule.min} 项`
              : `长度不能少于 ${rule.min}`)
        )
      }
      if (rule.max !== undefined && metric > rule.max) {
        return (
          rule.message
          || (typeof value === 'number'
            ? `不能大于 ${rule.max}`
            : Array.isArray(value)
              ? `最多选择 ${rule.max} 项`
              : `长度不能超过 ${rule.max}`)
        )
      }
    }
    if (rule.pattern) {
      if (rule.pattern.global || rule.pattern.sticky) rule.pattern.lastIndex = 0
      if (!rule.pattern.test(String(value))) return rule.message || '格式不正确'
    }
  }
  if (rule.validator) {
    const res = rule.validator(value, model)
    if (isPromiseLike<string | void>(res)) {
      return Promise.resolve(res).then((msg) => (typeof msg === 'string' && msg.length > 0 ? msg : null))
    }
    if (typeof res === 'string' && res.length > 0) return res
  }
  return null
}

interface FieldValidationResult<K> {
  key: K
  ok: boolean
  errorMsg: string | null
  committed: boolean
  seq: number
  fieldValSnap: unknown
  ruleSnap: unknown
  usesFullModel: boolean
}

/**
 * 轻量声明式表单校验组合式函数（零外部依赖，直接配合 <KotoFormField :error="errors.field"> 使用）。
 */
export function useKotoForm<T extends Record<string, any>>(
  model: MaybeRef<T>,
  rules: MaybeRef<KotoFormRules<T>>,
): UseKotoFormReturn<T> {
  const errors = reactive<Record<string, string | undefined>>({}) as KotoFormErrors<T>
  const validating = ref(false)
  const fieldSeq = new Map<keyof T, number>()
  let activeCount = 0

  const bump = (key: keyof T) => {
    const next = (fieldSeq.get(key) ?? 0) + 1
    fieldSeq.set(key, next)
    return next
  }

  async function validateFieldInternal<K extends keyof T>(
    key: K,
    batch?: { sharedModelSnap?: unknown },
  ): Promise<FieldValidationResult<K>> {
    const seq = bump(key)
    const curModel = unref(model)
    const spec = unref(rules)[key]
    const list = toRuleList(spec)
    const inBatch = Boolean(batch)
    const sharedModelSnap = batch?.sharedModelSnap
    const fieldValSnap =
      sharedModelSnap !== undefined
      && isPlainObject(sharedModelSnap)
      && Object.prototype.hasOwnProperty.call(sharedModelSnap, key)
        ? sharedModelSnap[key as string]
        : snapshotValue(curModel[key])
    const ruleSnap = snapshotValue(spec)
    if (list.length === 0) {
      delete errors[key]
      return {
        key,
        ok: true,
        errorMsg: null,
        committed: true,
        seq,
        fieldValSnap,
        ruleSnap,
        usesFullModel: false,
      }
    }

    const usesFullModel = list.some((r) => Boolean(r.validator))
    const fullModelSnap = !inBatch && usesFullModel ? snapshotValue(curModel) : undefined

    // 单字段直接校验时校验整表快照；validate() 批处理内每字段仅做 O(1) 局部新鲜度检查，
    // 整表跨字段快照比对由 validate() 汇总阶段统一执行一次（O(n)）。
    const isLocalFresh = () =>
      fieldSeq.get(key) === seq
      && (inBatch || !usesFullModel
        ? isSameSnapshot(unref(model)[key], fieldValSnap)
        : isSameSnapshot(unref(model), fullModelSnap))
      && isSameSnapshot(unref(rules)[key], ruleSnap)

    let didAwait = false
    activeCount += 1
    validating.value = true
    try {
      for (const rule of list) {
        const raw = runRule(rule, curModel[key], curModel)
        let msg: string | null
        if (isPromiseLike<string | null>(raw)) {
          didAwait = true
          msg = await raw
          if (!isLocalFresh()) {
            return { key, ok: false, errorMsg: null, committed: true, seq, fieldValSnap, ruleSnap, usesFullModel }
          }
        } else {
          msg = raw
        }
        if (msg) {
          if (fieldSeq.get(key) !== seq) {
            return { key, ok: false, errorMsg: null, committed: true, seq, fieldValSnap, ruleSnap, usesFullModel }
          }
          const deferCommit = inBatch && usesFullModel && didAwait
          if (!deferCommit) errors[key] = msg
          return { key, ok: false, errorMsg: msg, committed: !deferCommit, seq, fieldValSnap, ruleSnap, usesFullModel }
        }
      }
      if (fieldSeq.get(key) !== seq) {
        return { key, ok: false, errorMsg: null, committed: true, seq, fieldValSnap, ruleSnap, usesFullModel }
      }
      const deferCommit = inBatch && usesFullModel && didAwait
      if (!deferCommit) delete errors[key]
      return { key, ok: true, errorMsg: null, committed: !deferCommit, seq, fieldValSnap, ruleSnap, usesFullModel }
    } finally {
      activeCount = Math.max(0, activeCount - 1)
      validating.value = activeCount > 0
    }
  }

  async function validateField<K extends keyof T>(key: K): Promise<boolean> {
    return (await validateFieldInternal(key)).ok
  }

  async function validate(): Promise<boolean> {
    activeCount += 1
    validating.value = true
    try {
      const startRules = unref(rules)
      const keys = Object.keys(startRules) as Array<keyof T>
      const activeSet = new Set<keyof T>(keys)
      // 取消并清理所有已移除规则的遗留错误与在途异步校验
      for (const staleKey of new Set([...(Object.keys(errors) as Array<keyof T>), ...fieldSeq.keys()])) {
        if (!activeSet.has(staleKey)) {
          bump(staleKey)
          delete errors[staleKey]
        }
      }
      const hasCustomValidator = keys.some((k) => toRuleList(startRules[k]).some((r) => Boolean(r.validator)))
      const sharedModelSnap = hasCustomValidator ? snapshotValue(unref(model)) : undefined
      const batch = { sharedModelSnap }
      const results = await Promise.all(keys.map((k) => validateFieldInternal(k, batch)))

      const latestModel = unref(model)
      const latestRules = unref(rules)
      const modelFresh = !hasCustomValidator || isSameSnapshot(latestModel, sharedModelSnap)

      // 统一提交批处理期间延迟的异步自定义校验结果（整表快照仅比对这一次）
      let allFreshAndValid = modelFresh
      for (const r of results) {
        const latestSpec = latestRules[r.key]
        const seqMatch = fieldSeq.get(r.key) === r.seq
        const ruleMatch = isSameSnapshot(latestSpec, r.ruleSnap)
        const valueMatch = r.usesFullModel
          ? modelFresh
          : isSameSnapshot(latestModel[r.key], r.fieldValSnap)
        const entryFresh = seqMatch && ruleMatch && valueMatch

        if (!r.committed && entryFresh) {
          if (r.errorMsg) {
            errors[r.key] = r.errorMsg
          } else if (r.ok) {
            delete errors[r.key]
          }
        }

        if (toRuleList(latestSpec).length === 0) {
          if (seqMatch) delete errors[r.key]
          continue
        }
        if (!r.ok || !entryFresh || Boolean(errors[r.key])) {
          allFreshAndValid = false
        }
      }

      if (!allFreshAndValid) return false
      for (const latestKey of Object.keys(latestRules) as Array<keyof T>) {
        if (toRuleList(latestRules[latestKey]).length > 0 && !activeSet.has(latestKey)) return false
      }
      return true
    } finally {
      activeCount = Math.max(0, activeCount - 1)
      validating.value = activeCount > 0
    }
  }

  function clearValidate(key?: keyof T): void {
    if (key !== undefined) {
      bump(key)
      delete errors[key]
      return
    }
    for (const k of new Set([...(Object.keys(errors) as Array<keyof T>), ...fieldSeq.keys()])) {
      bump(k)
      delete errors[k]
    }
  }

  return { errors, validating, validate, validateField, clearValidate }
}
