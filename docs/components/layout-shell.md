# Details, State Containers & Page Layout

Structured key-value grids, unified loading/error/empty state containers, and responsive application shell primitives.

## Live Demo

<ClientOnly>
  <DetailLayoutDemo />
</ClientOnly>

## Component Highlights

### `KotoDescriptionGrid` & `KotoDescriptionItem`
- `variant?: 'default' | 'card' | 'inline'` propagated from parent via `provide/inject`.
- Supports `columns` (`1 | 2 | 3 | 4 | 6`), `span` (`1 | 2 | 3 | 4`), `dense`, muted `emptyText` (default `'—'`), and opt-in `copyable` + `copyValue`.

### `KotoDetailState` & `KotoEmptyState`
- `KotoDetailState` renders by priority `loading > error > empty > default` with `loadingMode?: 'skeleton' | 'spinner'` (default `'skeleton'`), distinct error banner styling, and `#empty-action` slot.
- `KotoEmptyState` provides a standalone empty placeholder with optional icon, description, and action slot.

### `KotoAppShell`, `KotoPageHeader` & `useSplitPane`
- **`KotoAppShell`**: collapsible grouped sidebar (`KotoNavItem[]`), optional `searchable` nav filter, `immersive` mode, and `#brand` / `#sidebar-footer` / `#topbar-left` / `#topbar-right` slots.
- **`KotoPageHeader`**: consistent page `title`, `subtitle`, and `#actions` bar.
- **`useSplitPane()`**: persistent drag-resizable split-pane width composable.
