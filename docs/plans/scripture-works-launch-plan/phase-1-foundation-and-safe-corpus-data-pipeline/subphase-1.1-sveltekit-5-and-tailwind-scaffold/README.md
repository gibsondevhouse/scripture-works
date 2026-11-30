# Subphase 1.1: SvelteKit 5 (Runes), TypeScript & Design Token Scaffold

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Done (2026-11-27) — SvelteKit, Svelte 5 runes, TypeScript, Node adapter, Vitest, Prettier, ESLint, self-hosted fonts (`static/fonts/`), and token stylesheets (`src/lib/styles/foundation.css`, `site.css`, `app.css`) are in place.  
**Prerequisites:** Phase 0 Complete  
**Unlocks:** Subphase 1.2 and Phase 2 Workspace Shell

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Up to now, the workspace only had a single static web page (`index.html`). To build an application with instant keyboard shortcuts, side-by-side scrolling panels, reading plans, and interactive charts, we need to set up the official software framework defined in our architecture docs: **SvelteKit 5** with **TypeScript** and **Tailwind CSS**.

> **Update (2026-11-30):** Tailwind CSS was removed on 2026-11-30 (Course Correction 001, CC-001-38): no component used its utility classes, so its reset was replaced by a small layered one in `src/lib/styles/foundation.css`, and styling is scoped component CSS over the shared design tokens.

Think of this subphase as pouring the concrete foundation and wiring the electrical panel of a building:
- We configure the official color palette ("Obsidian Canvas", "Archival Gold", "Parchment Ink") and the five official fonts (UI, English Scripture, Hebrew, Greek, and Monospace) once in a central theme file so every future screen automatically uses the right styling.
- We preserve the hardened landing page from Phase 0 at the main address (`/`) while preparing the workspace route (`/app`) for the 3-pane Bible study tool.

### What You Will See When It Is Done
- Running the app starts a live local server where `/` shows the polished landing page and `/app` loads the dark-mode obsidian application shell with all five font families and color tokens active.
- Automated code quality and type checks pass with zero errors.

### PM Acceptance & Sign-Off Checklist
- [ ] Open the running local site in the browser: confirm the landing page still looks and works identically to Phase 0.
- [ ] Navigate to `/app`: confirm the dark obsidian canvas (`#0B0C0E`), archival gold accents (`#D4A359`), and crisp English/Hebrew/Greek typography render properly.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 Product & Data Architecture (Safe Corpus)` (Section 1: Target Stack — *Frontend: SvelteKit (Svelte 5 Runes) + TypeScript + Tailwind CSS; API Layer: Node.js (TypeScript) / SvelteKit Endpoints*)
  - `v1 UI/UX Specification (Solo Bible Workspace)` (Section 1: Color Token System & Typography System; Section 9: Phase 1 Checklist)
  - `Brand Identity — scripture.works` (Sections 4 & 5: Color Architecture & Typography System)

### Exact Design Tokens & Typography Mandated by Specs

#### CSS Custom Properties (`src/app.css`)
```css
:root {
  color-scheme: dark;

  /* Core Surfaces */
  --bg-canvas: #0B0C0E;
  --bg-surface: #111317;
  --bg-hover: #191C22;
  --bg-input: #0E1014;

  /* Structural Borders */
  --border-subtle: rgba(255, 255, 255, 0.06);
  --border-active: rgba(255, 255, 255, 0.14);

  /* Ink & Hierarchy */
  --text-primary: #ECEEF2;
  --text-secondary: #8A909E;
  --text-muted: #525866;

  /* Brand & Semantic Accents */
  --accent-gold: #D4A359;
  --status-done: #3ECF8E;
  --status-study: #6E8BFF;
  --status-revisit: #E5A93C;

  /* Typography Stacks */
  --font-ui: 'Inter', 'Geist', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-scripture: 'Newsreader', 'Literata', Georgia, serif;
  --font-hebrew: 'SBL Hebrew', 'Frank Ruhl Libre', 'Noto Serif Hebrew', serif;
  --font-greek: 'Gentium Plus', Georgia, serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* Motion Physics */
  --ease-out-archival: cubic-bezier(0.16, 1, 0.3, 1);
}
```

### Target Files & Directory Structure to Create
- `package.json` (SvelteKit 5, Svelte 5, TypeScript, `pg`, `tsx`, `vitest`; Tailwind CSS removed 2026-11-30)
- `svelte.config.js`, `vite.config.ts`, `tsconfig.json`
- `src/app.html` (brand favicons/meta; **no** Google Fonts `<link>` — see the next line)
- `static/fonts/` (self-hosted `.woff2` files and their licence files for `Inter`, `Newsreader`, `Frank Ruhl Libre`, `Gentium Plus`, and `JetBrains Mono`, declared with `@font-face` in `src/app.css`. Loading fonts from Google would send every visitor's address to a third party on every page view, which the Privacy & Security Standard forbids — PS-7)
- `src/app.css` (global tokens, recessed input shadow utility, ambient radial gold glow utility, `.hide-niqqud` and `.hide-cantillation` helpers)
- `src/routes/+page.svelte` (ports the hardened Phase 0 landing page into the root SvelteKit route while keeping standalone `index.html` build output capability)
- `src/routes/app/+layout.svelte` & `src/routes/app/+page.svelte` (base 3-pane workspace mount point)
- `src/lib/server/db.ts` (typed PostgreSQL connection pool using `pg` + environment config `.env.example`)

### Guardrails & Non-Negotiables
- Use **Svelte 5 Runes** (`$state`, `$derived`, `$effect`, `$props`) exclusively—do not use legacy Svelte 3/4 `export let` or `$:` reactive statements.
- Enforce strict TypeScript (`"strict": true` in `tsconfig.json`).
- The [Privacy & Security Standard](../../privacy-and-security-standard/README.md) applies from the first commit: no request from the visitor's browser to any other origin (PS-7), `.env` git-ignored with placeholders only in `.env.example` (PS-21), and the lockfile committed (PS-23).

### Agent Verification Commands (DoD)
```bash
npm run check && npm run build
```
