# Subphase 0.1: Brand SVG Marks, Favicons & Social Preview Cards

**Phase:** Phase 0 — Pre-Launch Landing Page Hardening & Brand Asset Completion  
**Status:** Done (2026-11-27) — Brand SVGs, PNG icons (`apple-touch-icon.png`, `og-image.png`), and OG/Twitter meta tags are live under `static/brand/` and `src/routes/(site)/+page.svelte`.  
**Prerequisites:** None (can start immediately)  
**Unlocks:** Subphase 0.2, Subphase 0.4, and Phase 1 Brand Shell

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Every polished software product needs three foundational visual files before people start sharing links:
1. **The Official Logo Files (`logo-mark.svg` and `wordmark-dark.svg`):** The geometric symbol combining an open book (codex), parallel comparison columns, and a gold bookmark ribbon, paired with the `scripture.works` name.
2. **Browser & Phone Home-Screen Icons (`favicon.svg` and `apple-touch-icon.png`):** The small icon that shows up in browser tabs and when someone saves `scripture.works` to their iPhone or iPad home screen.
3. **The Social Share Preview Card (`og-image.png`):** A 1200×630 image that automatically displays whenever someone pastes `https://scripture.works` into iMessage, Slack, Discord, X, or LinkedIn. Without it, shared links look blank and unfinished.

### What You Will See When It Is Done
- A dedicated assets folder (`public/brand/` or `assets/brand/`) containing all five official brand files.
- The top-left corner of `index.html` displaying the geometric Open Codex icon alongside `scripture.works`.
- Full social preview tags in the page header pointing to `og-image.png` and `apple-touch-icon.png`.

### PM Acceptance & Sign-Off Checklist
- [ ] Open `logo-mark.svg` and `wordmark-dark.svg` in a browser window: the icon is sharp, symmetrical, uses the dark obsidian background (`#0B0C0E`), parchment white lines (`#ECEEF2`), and gold ribbon (`#D4A359`), with no blurry edges or drop shadows.
- [ ] Open `og-image.png`: it measures 1200×630 pixels, features the centered `scripture.works` lockup and tagline on a deep obsidian canvas with a subtle gold glow, and is easy to read at thumbnail size.
- [ ] Open `index.html` in a browser: the browser tab icon (favicon) appears cleanly, and the header lockup shows the new geometric icon next to `scripture.works`.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `Brand Identity — scripture.works` (Sections 3, 4, 5, and 6 — Launch Checklist)
- **Critique Reference:** `.impeccable/critique/2026-11-24T10-36-02Z__index-html.md` (`[P0] ... no og:image, so a shared link previews bare`)
- **Mandated Specifications from Brand Identity Doc:**
  - **Primary Horizontal Wordmark Lockup (`wordmark-dark.svg`):** Pairs the geometric Open Codex mark on the left with lowercase `scripture.works` set in `Inter` / `Geist` Medium (`500`, `-0.02em` tracking) with `12px` optical spacing. `scripture` renders in Parchment Ink (`#ECEEF2`) and `.works` renders in Archival Gold (`#D4A359`). Minimum width: `120px`.
  - **Standalone Logomark (`logo-mark.svg` & `favicon.svg`):** Symmetrical geometric emblem fusing:
    1. *The Open Codex:* Architectural folio silhouette without church clip-art clichés.
    2. *Parallel Columns:* Vertical hairline strokes representing side-by-side multi-version comparison.
    3. *The Gold Ribbon:* Warm `#D4A359` center/bookmark accent.
    - Must scale cleanly down to `16×16px` (favicon) and `20×20px` (sidebar rail).
    - App Icon / squircle framing: center standalone mark on `#0B0C0E` with a `1px` `rgba(255, 255, 255, 0.08)` inner rim light.
    - Monochrome rule: never apply drop shadows, outer glows, bevels, or gradients to the mark itself.
  - **Social / Open Graph Card (`og-image.png`, `1200×630`):** Solid `#0B0C0E` canvas with subtle top radial gold glow (`rgba(212, 163, 89, 0.04)`), centered horizontal wordmark lockup, and single-line tagline *"A quiet workspace for deep Bible study."* (plus optional compact Genesis 1:1 3-column preview motif) in `Newsreader` (`#8A909E`).
  - **Apple Touch Icon (`apple-touch-icon.png`, `180×180`):** Rendered PNG of the squircle app icon (`#0B0C0E` background, inner rim light, geometric Open Codex + Gold Ribbon mark).

### Target Files to Create / Modify
- `assets/brand/logo-mark.svg` (create)
- `assets/brand/wordmark-dark.svg` (create)
- `assets/brand/favicon.svg` (create)
- `assets/brand/apple-touch-icon.png` (create — 180×180 PNG)
- `assets/brand/og-image.png` (create — 1200×630 PNG)
- `index.html` (update `<head>` metadata tags and `.wordmark` header lockup)

### Technical Implementation Details
1. **SVG Geometry (`logo-mark.svg` & `favicon.svg`):**
   - Use a crisp `32×32` or `24×24` viewBox placed on a pixel grid so 1.5px/1.6px strokes render without subpixel blurring at `16×16` and `20×20`.
   - Outer codex folio frame in `#ECEEF2`, parallel column lines in `#8A909E` / `#ECEEF2`, and central spine + bookmark ribbon overhang in `#D4A359`.
2. **PNG Generation (`og-image.png` & `apple-touch-icon.png`):**
   - Generate via deterministic script or headless SVG-to-PNG conversion (`sips` / `rsvg-convert` / Python Pillow / Canvas) at exact dimensions (`1200×630` and `180×180`).
3. **HTML Head Tags (`index.html`):**
   ```html
   <meta property="og:title" content="scripture.works — A quiet workspace for deep Bible study">
   <meta property="og:description" content="Read cover to cover. Compare every line. Trace every echo.">
   <meta property="og:type" content="website">
   <meta property="og:url" content="https://scripture.works">
   <meta property="og:image" content="https://scripture.works/assets/brand/og-image.png">
   <meta property="og:image:width" content="1200">
   <meta property="og:image:height" content="630">
   <meta name="twitter:card" content="summary_large_image">
   <meta name="twitter:title" content="scripture.works — A quiet workspace for deep Bible study">
   <meta name="twitter:description" content="Scripture, structured for serious study.">
   <meta name="twitter:image" content="https://scripture.works/assets/brand/og-image.png">
   <link rel="icon" type="image/svg+xml" href="./assets/brand/favicon.svg">
   <link rel="apple-touch-icon" sizes="180x180" href="./assets/brand/apple-touch-icon.png">
   ```

### Guardrails & Non-Negotiables
- **DO NOT** use gradients, bevels, or drop shadows on the SVG mark strokes.
- **DO NOT** use church clip-art clichés (crosses, doves, stained glass); adhere strictly to the architectural Open Codex + Parallel Columns + Gold Ribbon specification.

### Agent Verification Commands (DoD)
```bash
# Verify all 5 files exist and check PNG dimensions
ls -lh /Users/gibdevlite/Desktop/scripture-works/assets/brand/
sips -g pixelWidth -g pixelHeight /Users/gibdevlite/Desktop/scripture-works/assets/brand/og-image.png /Users/gibdevlite/Desktop/scripture-works/assets/brand/apple-touch-icon.png
```
