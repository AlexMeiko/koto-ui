import { ref } from 'vue'
import { normalizePaginated, type Paginated } from '../../core/http'
import { createLatestRequestGuard } from '../../core/requestGuard'
import { useKotoUi } from './useKotoUi'

/**
 * 统一分页列表状态机（自动兼容 DRF / Go REST / 纯数组，并内置防竞态覆盖）。
 */
export function usePagedTable<T = Record<string, unknown>>(
  fetcher: (page: number) => Promise<Paginated<T> | Record<string, unknown> | T[]>,
  opts?: { errorMessage?: string; silentError?: boolean },
) {
  const ui = useKotoUi()
  const guard = createLatestRequestGuard()
  const rows = ref<T[]>([])
  const total = ref(0)
  const page = ref(1)
  const loading = ref(false)
  const error = ref('')

  async function load(targetPage?: number) {
    if (targetPage !== undefined) page.value = targetPage
    const seq = guard.next()
    loading.value = true
    error.value = ''
    try {
      const raw = await fetcher(page.value)
      if (!guard.isLatest(seq)) return
      const norm = normalizePaginated<T>(raw)
      rows.value = norm.items as T[]
      total.value = norm.total
    } catch (err) {
      if (!guard.isLatest(seq)) return
      const msg = err instanceof Error ? err.message : (opts?.errorMessage || '加载数据失败')
      error.value = msg
      if (!opts?.silentError) ui.toast.error(msg)
    } finally {
      if (guard.isLatest(seq)) loading.value = false
    }
  }

  function resetAndLoad() {
    return load(1)
  }

  return { rows, total, page, loading, error, load, resetAndLoad }
}
