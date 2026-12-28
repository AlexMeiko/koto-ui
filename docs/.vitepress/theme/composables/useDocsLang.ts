import { computed, type ComputedRef } from 'vue'
import { useData } from 'vitepress'

/** 返回当前 VitePress 页面是否为中文语境，供导航开关与全部交互演示组件复用 */
export function useDocsLang(): ComputedRef<boolean> {
  const { lang } = useData()
  return computed(() => lang.value.toLowerCase().startsWith('zh'))
}
