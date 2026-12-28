---
layout: home

hero:
  name: koto-ui
  text: Zero-Invasion Vue 3 UI, Markdown & AI Streaming Toolkit
  tagline: Thin headless TypeScript core + scoped CSS-variable components + Shiki / KaTeX / Mermaid rendering engine. Built for modern Vue 3 apps, SaaS products, and seamless integration into existing Element Plus or Tailwind projects.
  actions:
    - theme: brand
      text: Quick Start
      link: /guide/getting-started
    - theme: alt
      text: Interactive Components
      link: /components/select
    - theme: alt
      text: AI Streaming Demo
      link: /components/chat

features:
  - title: Single Package, Clean Tree-Shaking
    details: Install once via pnpm add koto-ui and import only what you need from koto-ui/core, koto-ui/chat, koto-ui/markdown, koto-ui/ui, koto-ui/theme, or koto-ui/resolver.
  - title: Zero Style Invasion
    details: Flat .koto-* scoped classes driven by --koto-* CSS tokens — zero Tailwind runtime requirement and zero global reset injection. Coexists cleanly with Element Plus and Tailwind CSS v4 layers.
  - title: Desktop & Mobile-First Ergonomics
    details: Backdrop-guarded modals, searchable single/multi selects with optional quick select-all, multi-column sortable tables, responsive filter sheets, non-flicker loading states, and declarative form validation.
  - title: Headless AI Streaming Core & Protocol
    details: Backend-agnostic AgentStreamFrame contract, pure-TS block reducer, WS heartbeat + automatic GET SSE fallback transport, and a complete Go net/http + Redis Stream reference server.
---

## Install in One Line

```bash
pnpm add koto-ui
```

> Every component in this documentation is **live and interactive**. Toggle ☀️ / 🌙 and the `EN / 中` switch in the top-right bar to preview light/dark themes and bilingual content in real time.
