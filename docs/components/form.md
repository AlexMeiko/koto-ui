# Forms & `useKotoForm`

Lightweight declarative form layout, action bar, and zero-dependency validation composable.

## Live Demo

<ClientOnly>
  <FormDemo />
</ClientOnly>

## Usage

```ts
import { reactive } from 'vue'
import { useKotoForm } from 'koto-ui/ui'

const model = reactive({ account: '', secret: '' })
const { errors, validating, validate, validateField, clearValidate } = useKotoForm(model, {
  account: [{ required: true, message: 'Required' }, { min: 3, max: 20 }],
  secret: [{ required: true }, { validator: async (v) => (v.length < 6 ? 'Too short' : undefined) }],
})
```

## Highlights

- **`useKotoForm(model, rules)`**: lives in `koto-ui/ui` (keeping `koto-ui/core` zero-Vue), supports `required`, `min` / `max` (length for strings/arrays, numeric for numbers), `pattern`, and sync/async `validator(value, model)` with $O(n)$ shared snapshots guarding against async race conditions, cross-field edits, and native `File` replacements.
- **`KotoFormField`**: consistent label, required asterisk, hint text, and `:error="errors.field"` display.
- **`KotoFormActions`**: `allowCancelWhileLoading?: boolean` (default `false`) locks Cancel while submitting; supports `dirty`, `hint`, `hintTone`, `shortcutHint`, `sticky`, and `mobileFullWidth`.
