# 零侵入换肤与主题令牌

`koto-ui` 的全部颜色、圆角、阴影、边框与字体均通过 `--koto-*` CSS 变量驱动，**没有任何硬编码颜色或 `!important` 锁死样式**。同时内置自动监听三种常见暗色约定：

- `html[data-koto-theme="dark"]`
- `html[data-theme="dark"]`
- `html.dark`（Element Plus / Tailwind / VitePress 默认约定）

## 实时换肤演示

点击下方预设按钮，观察仅修改 6 个 `--koto-*` 变量即可让按钮、开关行与 AI 思考/工具卡片瞬间融入不同宿主设计语言：

<ClientOnly>
  <SkinningDemo />
</ClientOnly>

---

## 对接 Element Plus 宿主（例如 guchat）

在宿主样式中新建一份桥接 CSS，即可完全继承 Element Plus 的主题色与明暗模式：

```css
:root,
html.dark {
  --koto-accent: var(--el-color-primary);
  --koto-accent-hover: var(--el-color-primary-light-3);
  --koto-accent-bg: var(--el-color-primary-light-9);
  --koto-accent-border: var(--el-color-primary-light-7);
  --koto-accent-text: var(--el-color-primary);
  --koto-surface: var(--el-bg-color);
  --koto-canvas: var(--el-bg-color);
  --koto-subtle: var(--el-fill-color-light);
  --koto-soft: var(--el-fill-color-lighter);
  --koto-border: var(--el-border-color);
  --koto-border-soft: var(--el-border-color-lighter);
  --koto-border-strong: var(--el-border-color-darker);
  --koto-ink: var(--el-text-color-primary);
  --koto-text: var(--el-text-color-regular);
  --koto-muted: var(--el-text-color-secondary);
  --koto-radius: var(--el-border-radius-base);
}
```

## 核心自定义层级

1. **变量级换肤（覆盖 90% 场景）**：覆写 `--koto-*` 自定义属性即可全局或按容器局部换肤；
2. **类与插槽级定制**：所有组件类名均为扁平语义类（无 `<style scoped>` 哈希污染），且开放 `#header`、`#footer`、`#action`、`#loading`、`#error`、`#empty`、`#extra` 等插槽；
3. **无头纯逻辑模式**：不引入 `koto-ui/style.css`，只使用纯 TS 引擎和 Composables，视觉由宿主 100% 掌控。
