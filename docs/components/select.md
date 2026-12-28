# KotoSelect

Generic single-select and multi-select dropdown with opt-in searchable keyword filtering, remote search, batch select-all actions, full WAI-ARIA keyboard navigation, and zero-flicker floating positioning.

## Live Demo

<ClientOnly>
  <SelectDemo />
</ClientOnly>

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { KotoSelect } from 'koto-ui/ui'

const selected = ref<string[]>(['modal'])
const options = [
  { label: 'Modal Dialog', value: 'modal', searchText: 'overlay sheet' },
  { label: 'Data Table', value: 'table', searchText: 'grid sort' },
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
    placeholder="Select modules"
  />
</template>
```

## Key Props & Events

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `modelValue` | `V` | `undefined` | Single value or value array (`v-model`) with full generic inference |
| `options` | `readonly T[]` | required | Items supporting `{ label, value, disabled?, group?, searchText? }` |
| `multiple` | `boolean` | `false` | Enables multi-select (stays open while toggling, `+N` tag overflow) |
| `minSelected` | `number` | `0` | Minimum selected count enforced in multi-select and quick actions |
| `maxTagCount` | `number` | `1` | Max visible tags in trigger (`0` renders a summary count) |
| `checkStyle` | `'none' \| 'check' \| 'check-muted' \| 'checkbox'` | multi `'check'` / single `'none'` | Selection indicator style (fixed 16px right slot prevents jitter) |
| `dropdownWidth` | `'match' \| 'auto'` | `'match'` | `'match'` equals trigger width; `'auto'` expands for narrow triggers |
| `searchable` | `boolean` | `false` | Renders integrated borderless top search bar (`useImeComposition` protected) |
| `searchPlaceholder` | `string` | `'搜索选项…'` | Search input placeholder |
| `noMatchText` | `string` | `'无匹配选项'` | Empty state text when search yields no matches |
| `filterOption` | `(opt: T, q: string) => boolean` | — | Custom local filter (defaults to multi-token match on `label`/`searchText`/`group`) |
| `remote` | `boolean` | `false` | Disables local filtering, emits `@search`, retains selected option labels across updates |
| `highlightMatch` | `boolean` | `true` | XSS-safe pure-text match highlighting in default option labels |
| `showSelectAll` | `boolean` | `false` | Multi-select quick bar (Select All / Count / Clear; skips disabled items) |
| `selectAllPlacement` | `'top' \| 'bottom'` | `'top'` | Position of the quick actions bar inside the floating panel |
| `clearable` | `boolean` | `false` | Shows trigger clear button (resets to `null` or `[]`) |

- **Events**: `update:modelValue`, `change(value, optionOrOptions)`, `search(query)`, `clear`.
- **Slots**: `#option="{ option, selected, active }"`, `#selected="{ option, options }"`, `#empty`.
- **CSS customization**: override `--koto-select-option-gap` (default `2px`), `--koto-select-max-height` (`260px`), `--koto-select-max-width` (`360px`), or `.koto-select-search` / `.koto-select-search-box`.
