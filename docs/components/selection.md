# Switch, Segmented Tabs & Tag Multi-Select

Ergonomic controls for toggles, view/channel switching, and searchable inline tag multi-selection.

## Live Demo

<ClientOnly>
  <SelectionDemo />
</ClientOnly>

## Component Highlights

### `KotoSwitch` & `KotoSwitchField`
- `clickableRow?: boolean` (default `true`): click anywhere on the card row to toggle while inline `<a>`/`<button>` elements stop propagation automatically; set `false` for destructive toggles requiring a direct click on the switch.
- `bordered?: boolean` (default `true`) and `activeHighlight?: boolean` (default `true`).

### `KotoSegmentedTabs`
- Supports both single-select `v-model="string"` (`role="tablist"` / `role="tab"` / `aria-selected`) and multi-select `multiple?: boolean` with `minSelected?: number` (`role="group"` + `aria-pressed`).

### `KotoTagMultiSelect`
- Inline searchable tag-chip picker: typing filters via multi-token matching (`label` + `searchText`), pressing **`Enter`** toggles the top match, and `showSelectedBar` (default `true`) lists removable selected pills.
