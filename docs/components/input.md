# KotoInput & KotoTextarea

Controlled text input and auto-resizing textarea components with full modifier support, CJK IME composition safety (`useImeComposition`), password toggle, and character counters.

## Live Demo

<ClientOnly>
  <InputDemo />
</ClientOnly>

## Usage

```vue
<template>
  <KotoInput v-model.trim="username" clearable :maxlength="24" show-count />
  <KotoInput v-model="password" show-password clearable />
  <KotoTextarea v-model="bio" :autosize="{ minRows: 2, maxRows: 6 }" show-count />
</template>
```

## Key Props & Expose

### `KotoInput`
- `v-model` (supports `.trim` / `.number` modifiers and numeric values), `type`, `size` (`xs | sm | md`), `disabled`, `readonly`, `clearable`, `showPassword` (all action buttons declare `type="button"`), `maxlength` + `showCount`, `invalid`.
- Slots: `#prefix`, `#suffix`.
- Exposes: `focus()`, `select()`, `inputEl`. Forwards `$attrs` and native events directly to `<input>`.

### `KotoTextarea`
- `rows`, `autosize: boolean | { minRows?: number; maxRows?: number }` (driven by `scrollHeight` + `ResizeObserver`, shrinks immediately on clear), `resize`, `disabled`, `readonly`, `maxlength` + `showCount`, `invalid`.
- Exposes: `focus()`, `select()`, `resize()`, `textareaEl`.

### `KotoSearchInput`
- Lightweight search-icon input (`size?: 'xs' | 'sm' | 'md'`, `clearable`, `Esc` instant clear, `@search` on Enter) reused internally by `KotoTagMultiSelect` and `KotoAppShell`.
