# koto-ui Engineering & AI Agent Guidelines

Guidelines for contributors and coding agents working on `koto-ui`.

## 1. Reuse & Public Primitives (Core Principle)

- **Reuse first when responsibilities align**: Compose existing public components, composables, keyframes, and `.koto-*` CSS tokens instead of duplicating markup, styles, or state machines (e.g., dialogs compose `KotoModal` + `KotoFormField` + `KotoInput` + `KotoButton`; overlay layers share `useOverlayStack`; chat views share `createStickToBottomController`).
- **Do not force awkward reuse**: Never wrap one component inside another when their semantics, focus ownership, WAI-ARIA roles, or DOM contracts conflict (for example, `KotoSelect` should not awkwardly wrap `KotoPopover` if doing so compromises `combobox` / `listbox` keyboard & ARIA semantics).
- **Promote to public, never hide as private**: When logic or styling shouldn't be awkwardly reused via component wrapping—yet solves a general problem—extract it as a clean, well-typed **public implementation** (exported composable, pure TS helper, public TypeScript type, or public scoped CSS primitive class in the appropriate subpath) rather than burying private internal copies.
  - Examples of public primitives: `useFloatingPosition`, `useOverlayStack` (+ `setKotoOverlayBaseZIndex` / `getKotoOverlayBaseZIndex`), `useKotoForm`, `createStickToBottomController`, `createLatestRequestGuard`, `.koto-floating-panel`, `.koto-check-item`.

## 2. Subpath & Tree-Shaking Boundaries

Maintain strict one-way dependency boundaries across entry points:

- `src/core/` (`koto-ui/core`): **Pure TypeScript only** — zero Vue imports, zero DOM assumptions unless safely guarded.
- `src/theme/` (`koto-ui/theme`, `tokens.css`): `tokens.css` MUST declare `--koto-*` CSS variables only — no global element resets (resets live strictly in opt-in `reset.css`).
- `src/ui/` (`koto-ui/ui`): Must NEVER import from `src/markdown/` or `src/chat/`. Every new public UI component must be registered in both `src/ui/index.ts` and `src/resolver.ts` (`KotoResolver`), and exported cleanly via `src/index.ts`.
- `src/markdown/` (`koto-ui/markdown`): Incremental streaming renderer must avoid DOM re-parenting of active animated nodes and keep static/streamed output consistent.
- `src/chat/` (`koto-ui/chat`): May compose `core`, `ui`, and `markdown`.

## 3. Zero-Invasion Skinning, A11y & Motion

- Scope all styles under `.koto-*` and drive colors/surfaces/shadows exclusively via `--koto-*` tokens.
- Never assume hosts only have two themes (`light` / `dark`): derive translucent overlays from surface tokens (e.g., `var(--koto-loading-mask, color-mix(in srgb, var(--koto-surface, #ffffff) 76%, transparent))`) so arbitrary custom themes work out of the box.
- Ensure keyboard navigation, WAI-ARIA roles/attributes, IME composition safety (`!ev.isComposing`), stacked `Escape` dismissal, mobile viewport clamping, and `@media (prefers-reduced-motion: reduce)` fallbacks on all interactive and animated components.
- Distinguish scroll-locking overlays (`Modal` / `Drawer` / `ImageLightbox`: `lockScroll: true`) from non-blocking floating layers (`Select` / `Popover`: `lockScroll: false`).

## 4. Repository Hygiene & Verification

- Keep the entire repository 100% domain-agnostic: never commit host-specific business logic, internal URLs/IPs, or proprietary terminology in source, tests, or docs.
- Use granular, single-responsibility English Conventional Commits (`feat`, `fix`, `style`, `refactor`, `test`, `docs`, `chore`).
- Every release MUST update `CHANGELOG.md`, `docs/changelog.md`, and `docs/zh/changelog.md` with clear user-facing notes (including any default behavior changes) before bumping `package.json` and tagging.
- Before committing or tagging a release, verify all checks pass:
  - `pnpm test`
  - `pnpm run build` (`vue-tsc --noEmit && vite build && node scripts/copy-css.mjs`)
  - `pnpm run docs:build`
  - `git diff --check HEAD`
