# KotoFilterBar & KotoPagination

Responsive list filter toolbar with mobile drawer/collapse/scroll adaptation and compact page-jump pagination.

## Live Demo

<ClientOnly>
  <FilterPaginationDemo />
</ClientOnly>

## Component Highlights

### `KotoFilterBar`
- `clearable?: boolean` (default `true`) with clear button and `Esc` instant reset; `activeCount?: number` reveals the `Reset (N)` button and mobile filter badge.
- `mobileMode?: 'sheet' | 'collapse' | 'scroll' | 'wrap'` (default `'sheet'`):
  - `sheet`: compact search + `Filter (N)` opening a bottom sheet on narrow screens;
  - `collapse`: inline expand/collapse without backdrop;
  - `scroll`: horizontal single-line scroll strip;
  - Mounts `<slot />` exactly once so nested filter components (like `KotoSelect`) keep their state across viewport resizes.

### `KotoPagination`
- `showPages?: boolean` (default `true`): automatically collapses large page counts (`1 … 4 5 6 … 24`).
- `showJump?: boolean` (auto-enabled when total pages `>= 5`): enter a page number and press `Enter` or click `GO`.
