# KotoSelect 选择器

泛型单选与多选下拉选择器，支持按需开启关键字搜索、服务端远程检索、批量全选/清空快捷栏、完整 WAI-ARIA 键盘导航与零闪烁浮层定位。

## 实时演示

<ClientOnly>
  <SelectDemo />
</ClientOnly>

## 基本用法

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { KotoSelect } from 'koto-ui/ui'

const selected = ref<string[]>(['modal'])
const options = [
  { label: '弹窗容器 Modal', value: 'modal', searchText: 'tanchuang dialog' },
  { label: '数据表格 DataTable', value: 'table', searchText: 'biaoge sort' },
] as const
</script>

<template>
  <KotoSelect
    v-model="selected"
    multiple
    searchable
    show-select-all
    clearable
    :options="options"
    placeholder="请选择模块"
  />
</template>
```

## 核心 Props 与事件

| 属性 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `modelValue` | `V` | `undefined` | 绑定值（单值或数组 `v-model`，完整保留泛型推导） |
| `options` | `readonly T[]` | 必填 | 选项列表，支持 `{ label, value, disabled?, group?, searchText? }` |
| `multiple` | `boolean` | `false` | 开启多选模式（点选保持弹层展开，触发器折叠显示 `+N`） |
| `minSelected` | `number` | `0` | 多选模式下最少保留项数（快捷栏同步遵守） |
| `maxTagCount` | `number` | `1` | 触发器直显标签数（设为 `0` 时显示「已选 N 项」） |
| `checkStyle` | `'none' \| 'check' \| 'check-muted' \| 'checkbox'` | 多选 `'check'` / 单选 `'none'` | 选中指示器预设（右侧固定 16px 占位槽防长文本抖动） |
| `dropdownWidth` | `'match' \| 'auto'` | `'match'` | `'match'` 严格等宽；`'auto'` 允许窄触发器按内容适度撑宽 |
| `searchable` | `boolean` | `false` | 开启顶部无内框一体搜索栏（内置 `useImeComposition` 中文输入法保护） |
| `searchPlaceholder` | `string` | `'搜索选项…'` | 搜索框占位文案 |
| `noMatchText` | `string` | `'无匹配选项'` | 搜索无匹配时的空态文案 |
| `filterOption` | `(opt: T, q: string) => boolean` | — | 自定义本地过滤（缺省按空格分词匹配 `label`/`searchText`/`group`） |
| `remote` | `boolean` | `false` | 关闭本地过滤，通过 `@search` 驱动远程加载，自动缓存已选项标签 |
| `highlightMatch` | `boolean` | `true` | 安全纯文本高亮默认文案中的命中关键词（零 `v-html`） |
| `showSelectAll` | `boolean` | `false` | 多选模式开启「全选当前 / 已选数 / 清空」快捷栏（自动跳过禁用项） |
| `selectAllPlacement` | `'top' \| 'bottom'` | `'top'` | 快捷栏显示在搜索框下方或面板底部 |
| `clearable` | `boolean` | `false` | 触发器清空按钮（单选回 `null`，多选回 `[]`） |

- **事件**：`update:modelValue`、`change(value, optionOrOptions)`、`search(query)`、`clear`。
- **插槽**：`#option="{ option, selected, active }"`、`#selected="{ option, options }"`、`#empty`。
- **CSS 定制**：覆写 `--koto-select-option-gap`（默认 `2px`）、`--koto-select-max-height`（`260px`）、`--koto-select-max-width`（`360px`）或 `.koto-select-search` / `.koto-select-search-box` 即可无痛换皮。
