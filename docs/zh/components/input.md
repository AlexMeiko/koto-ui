# KotoInput & KotoTextarea 输入框

完整受控单行输入框与自动增高多行文本域，内置 `.trim` / `.number` 修饰符、中文输入法组合态保护（`useImeComposition`）、密码显隐切换与字数统计。

## 实时演示

<ClientOnly>
  <InputDemo />
</ClientOnly>

## 基本用法

```vue
<template>
  <KotoInput v-model.trim="username" clearable :maxlength="24" show-count />
  <KotoInput v-model="password" show-password clearable />
  <KotoTextarea v-model="bio" :autosize="{ minRows: 2, maxRows: 6 }" show-count />
</template>
```

## 核心 Props 与暴露方法

### `KotoInput`
- 支持 `v-model`（含 `.trim` / `.number` 修饰符与数字类型值）、`type`、`size`（`xs | sm | md`）、`disabled`、`readonly`、`clearable`、`showPassword`（操作按钮均声明 `type="button"` 不误触提交）、`maxlength` + `showCount`、`invalid`。
- 插槽：`#prefix`、`#suffix`。
- 暴露：`focus()`、`select()`、`inputEl`；`$attrs` 与原生事件透传至 `<input>`。

### `KotoTextarea`
- 支持 `rows`、`autosize: boolean | { minRows?: number; maxRows?: number }`（基于 `scrollHeight` 与 `ResizeObserver` 自动增高，清空立即回缩）、`resize`、`disabled`、`readonly`、`maxlength` + `showCount`、`invalid`。
- 暴露：`focus()`、`select()`、`resize()`、`textareaEl`。

### `KotoSearchInput`
- 轻量搜索图标输入框（`size?: 'xs' | 'sm' | 'md'`、`clearable`、`Esc` 一键清空、回车派发 `@search`），被 `KotoTagMultiSelect` 与 `KotoAppShell` 复用。
