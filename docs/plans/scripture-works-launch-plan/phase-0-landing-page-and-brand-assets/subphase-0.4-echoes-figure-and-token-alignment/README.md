# Subphase 0.4: Echoes 4-Lane Figure Upgrade & Brand Token Alignment

**Phase:** Phase 0 — Pre-Launch Landing Page Hardening & Brand Asset Completion  
**Status:** Superseded (2026-11-27) — Brand tokens are live in `src/lib/styles/foundation.css`; the static Echoes figure was superseded by the live Atlas (`Atlas.svelte`) and `EchoesTimeline.svelte`.  
**Prerequisites:** Subphases 0.1, 0.2, 0.3  
**Unlocks:** Phase 0 Exit Gate & Phase 1

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Two subtle inconsistencies remain on the landing page:
1. **The Scripture Echoes chart is missing its 4th row:** The text right above the chart promises four types of biblical connections—*Direct Quote*, *Allusion*, *Thematic Parallel*, and *Fulfillment*—but the chart itself only draws three rows (*Direct Quote*, *Allusion*, *Thematic Parallel*). Careful readers immediately notice the mismatch.
2. **Color and Font Alignment with the Official Brand Guide:** The Google Drive *Brand Identity* and *UI/UX Specification* establish a unified color and font system across the whole product (using **Inter** for UI controls, **Newsreader** for English Scripture, **SBL Hebrew / Frank Ruhl Libre** for Hebrew, **Gentium Plus** for Greek, **JetBrains Mono** for hotkeys, `#ECEEF2` Parchment Ink, and semantic colors for the Echoes swimlanes). Aligning `index.html` with the official design tokens ensures a seamless transition from the landing page into the web application.

### What You Will See When It Is Done
- **A Complete 4-Lane Echoes Diagram:** Both the desktop SVG chart and the mobile list view for Isaiah 40:3 display all four relationship types (`DIRECT QUOTE`, `ALLUSION`, `THEMATIC PARALLEL`, and `FULFILLMENT`), color-coded with the subtle archival accents from the Brand Guide.
- **Cross-Platform Keyboard Labels & Clean Copy-Paste:** Keyboard shortcuts show `⌘K / Ctrl+K` instead of Mac-only `⌘K`, and palette cards show meaningful reader benefits rather than developer hex-code tropes.
- **Official Brand Colors & Typography:** Crisp `#ECEEF2` Parchment Ink on `#0B0C0E` Obsidian Canvas with all contrast ratios passing accessibility standards (>4.5:1).

### PM Acceptance & Sign-Off Checklist
- [ ] Look at the Scripture Echoes illustration under Feature `iv.`: confirm it displays all 4 lanes (**Origin**, **Direct Quote**, **Allusion**, **Thematic Parallel**, and **Fulfillment**) on desktop and in the mobile view.
- [ ] Resize the browser window from wide desktop (`1440px`) down to a small phone screen (`320px`): confirm no text overflows, no headings wrap awkwardly onto single-word orphan lines, and the Echoes chart switches cleanly to its mobile list view.
- [ ] Review the updated `.impeccable` critique score: confirm zero P0 or P1 findings remain.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Brand Identity & UI/UX Spec (`03 - UI & Design`):**
  - **Color Tokens:**
    - `--bg-canvas`: `#0B0C0E`
    - `--bg-surface`: `#111317`
    - `--bg-hover`: `#191C22`
    - `--bg-input`: `#0E1014`
    - `--text-primary` (Parchment Ink): `#ECEEF2`
    - `--text-secondary` (Slate Secondary): `#8A909E`
    - `--accent-gold` (Archival Gold): `#D4A359`
    - `--status-done` (Completed / Fulfillment): `#3ECF8E`
    - `--status-study` (Studying / Allusion): `#6E8BFF`
    - `--status-revisit` (Revisit Accent): `#E5A93C`
  - **Echoes Swimlane Semantics (`v1 UI/UX Specification` Section 6 — View 1):**
    - Y-Axis Swimlanes: `Direct Quotation` (`#D4A359` Archival Gold), `Clear Allusion` (`#6E8BFF` Indigo), `Thematic Parallel` (`#8A909E` Slate), `Fulfillment / Typology` (`#3ECF8E` Emerald).
- **Critique Reference (`.impeccable/critique/2026-11-24T10-36-02Z__index-html.md`):**
  - *"The copy lists four relationship types; the figure has three lanes."*
  - *"The second swatch (#111317) is the colour of the card it sits on."*
  - *"`⌘K` is Mac-only."*

### Target Files to Modify
- `/Users/gibdevlite/Desktop/scripture-works/index.html`

### Technical Implementation Details
1. **4-Lane Echoes SVG & Mobile List (`.plate`):**
   - Expand the SVG `viewBox` height from `232` to `276` to accommodate the 4th lane (`FULFILLMENT`) below `THEMATIC PARALLEL` (or order as `ORIGIN`, `DIRECT QUOTE`, `ALLUSION`, `THEMATIC PARALLEL`, `FULFILLMENT`).
   - Include canonical Isaiah 40:3 fulfillment/ministry inauguration node (e.g., `Matt 3:1–3` / `Luke 3:4–6` or `Mark 1:2–4` fulfillment marker) in both `.echoes-wide svg` and `.echoes-list` so the visual matches the copy 1:1.
2. **Token & Accessibility Refinement:**
   - Update `:root` tokens in `index.html` to include the official Brand Identity semantic variables while ensuring every text color clears `4.5:1` WCAG AA contrast against both `#0B0C0E` and `#111317`.
   - Update `<kbd>⌘K</kbd>` to `<kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd>` and fix the `#111317` swatch border visibility so it contrasts distinctly against the surface container.

### Guardrails & Non-Negotiables
- All text elements at `12px–14px` must maintain a contrast ratio ≥ `4.5:1` on their actual rendered background (`#0B0C0E`, `#111317`, or `#16191E`).
- Respect `@media (prefers-reduced-motion: reduce)` and `@media (prefers-contrast: more)`.

### Agent Verification Commands (DoD)
```bash
# Verify all 4 relationship lanes exist in both SVG and mobile fallback list
grep -ni "fulfillment" /Users/gibdevlite/Desktop/scripture-works/index.html
```
