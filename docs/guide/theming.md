# Zero-Invasion Theming & Design Tokens

Every color, border radius, shadow, border, and font in `koto-ui` is driven by `--koto-*` CSS custom properties — **no hard-coded colors and no `!important` lock-ins**. Three common dark-mode conventions are detected automatically:

- `html[data-koto-theme="dark"]`
- `html[data-theme="dark"]`
- `html.dark` (Element Plus / Tailwind / VitePress default)

## Live Skinning Playground

Click any preset below to watch buttons, switch rows, and AI reasoning/tool cards adapt instantly by overriding just 6 `--koto-*` variables:

<ClientOnly>
  <SkinningDemo />
</ClientOnly>

---

## Bridging to Element Plus

Create a tiny bridge stylesheet in your host app to inherit Element Plus colors, borders, radii, and light/dark mode automatically:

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

## Three Customization Layers

1. **Token-level skinning (90% of use cases)**: override `--koto-*` custom properties globally or scoped to a container.
2. **Class & slot customization**: all selectors are flat semantic `.koto-*` classes (no `<style scoped>` hash specificity fights), paired with rich slots (`#header`, `#footer`, `#action`, `#loading`, `#error`, `#empty`, `#option`, `#tool`, etc.).
3. **Headless logic mode**: omit `koto-ui/style.css` and use only the pure-TS engines and Vue composables for 100% bespoke UIs.
