# 表单与 `useKotoForm`

轻量声明式表单布局、防竞态操作底栏与零外部依赖的表单校验组合式函数。

## 实时演示

<ClientOnly>
  <FormDemo />
</ClientOnly>

## 基本用法

```ts
import { reactive } from 'vue'
import { useKotoForm } from 'koto-ui/ui'

const model = reactive({ account: '', secret: '' })
const { errors, validating, validate, validateField, clearValidate } = useKotoForm(model, {
  account: [{ required: true, message: '请输入账号' }, { min: 3, max: 20 }],
  secret: [{ required: true }, { validator: async (v) => (v.length < 6 ? '至少 6 位' : undefined) }],
})
```

## 核心特性

- **`useKotoForm(model, rules)`**：归属 `koto-ui/ui`（保持 `koto-ui/core` 零 Vue 依赖），支持 `required`、`min` / `max`（字符串/数组按长度、数字按数值）、`pattern` 以及同步/异步 `validator(value, model)`，内置 $O(n)$ 共享快照防御异步竞态、跨字段修改与原生 `File` 替换。
- **`KotoFormField`**：统一的标签、必填星标、说明文案与 `:error="errors.field"` 错误展示。
- **`KotoFormActions`**：`allowCancelWhileLoading?: boolean`（默认 `false`）提交中自动锁定取消按钮防误关；支持 `dirty`、`hint`、`hintTone`、`shortcutHint`、`sticky` 与 `mobileFullWidth`。
