# Subphase 0.2: Hero Restructure & Above-the-Fold Interactive Reader Mock

**Phase:** Phase 0 — Pre-Launch Landing Page Hardening & Brand Asset Completion  
**Status:** Superseded (2026-11-27) — The static landing page hero mock was superseded by the live Atlas/measurement home page (`src/routes/(site)/+page.svelte`, `src/lib/components/home/Atlas.svelte`).  
**Prerequisites:** Subphase 0.1  
**Unlocks:** Subphase 0.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
The design critique identified that **the interactive Genesis 1:1 reader preview is the strongest proof on the page, but it sits too far down**. Currently, a visitor reads the main headline, then a 3-part subheadline, and then *two separate paragraphs* that repeat the exact same message before they ever reach the reader box. On a standard laptop screen, the reader box is cut in half at the bottom of the screen; on a mobile phone, it isn't visible at all without scrolling.

Furthermore, inside that reader box:
- The third column is labeled `he_wlc` (a database filename) right next to `KJV` and `WEB`.
- The interactive toggle button just says `Niqqud` in tiny text, so visitors don't realize they can click it to strip or show the Hebrew vowel markings.
- The critique also flagged that the copy mentions a cantillation toggle, even though the Genesis 1:1 Hebrew sample only demonstrates vowel points (*niqqud*).

### What You Will See When It Is Done
- **Tighter, punchier opening:** Beneath the headline (*"A quiet workspace for deep Bible study."*) and the triad (*"Read cover to cover · Compare every line · Trace every echo"*), there is **one** concise, high-impact sentence leading directly with the anti-streak-guilt promise.
- **The Genesis 1:1 Reader Mock is immediately visible above the fold** on desktop and appears right away on mobile.
- **Human-friendly column titles:** The third pane reads `Hebrew · WLC` with sub-label `Westminster Leningrad Codex` (no raw `he_wlc` code in the title).
- **Clear interactive toggle:** The toggle button reads `Vowel points (niqqud)` with an obvious interactive feel and comfortable touch target (`44px` on touch screens).

### PM Acceptance & Sign-Off Checklist
- [ ] Open `index.html` on a standard laptop window (`1440×900`): the entire Genesis 1:1 3-column reader preview is visible on the first screen without scrolling.
- [ ] Look at the third column header in the Genesis 1:1 box: it says `Hebrew · WLC` instead of `he_wlc`.
- [ ] Click the `Vowel points (niqqud)` button: the vowel dots under and inside the Hebrew letters visibly toggle on and off, and the button looks clearly interactive when hovered or clicked.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Critique Reference:** `.impeccable/critique/2026-11-24T10-36-02Z__index-html.md`
  - **`[P1] The hero buries its proof and repeats itself:`** *"Headline, triad and two paragraphs say read/compare/trace three times before the mock. At 1440x900 the mock is cut by the fold; on a phone it is entirely below it. The demo toggle is a 12px, 30px-tall pill with an unexplained label and no cue that it is live. Fix: cut the lede to one sentence led by the anti-guilt hook, move the mock up, relabel the toggle 'Vowel points (niqqud)' with a 'try it' cue and a 44px touch height."*
  - **`[P1] Copy is in the builder's vocabulary:`** *"`he_wlc` as a pane title beside 'KJV'... Fix: use human labels in the mock ('Hebrew · WLC')."*
  - **Minor Observations:**
    - *"Heading order is h1, then three h4 pane labels in the mock, then h2. Use non-heading labels in the mock."*
    - *"`aria-label` on `.mock` is on a role-less `div`/`figure`; ensure proper accessible role/caption."*

### Target Files to Modify
- `/Users/gibdevlite/Desktop/scripture-works/index.html`

### Technical Implementation Details
1. **Hero Spacing & Copy Consolidation (`.hero`):**
   - Reduce `.hero` top padding from `4rem` to `2.25rem` on desktop (`1.75rem` on mobile) so the mock fits completely above the `900px` fold.
   - Replace the two `.lede` paragraphs with a single focused lede paragraph (`max-width: 38rem`):
     ```html
     <p class="lede">Built for serious side-by-side translation study, adaptive reading plans, and cross-biblical lineage mapping—without the pop-ups, ads, or broken-streak guilt of legacy Bible apps.</p>
     ```
2. **Mock Bar & Interactive Niqqud Toggle (`.mock-bar`, `#niqqud`):**
   - Update button markup and label:
     ```html
     <button class="toggle" id="niqqud" type="button" aria-pressed="true" hidden>
       <i aria-hidden="true"></i>
       <span>Vowel points (niqqud)</span>
     </button>
     ```
   - Ensure button minimum height is comfortably tappable (`min-height: 2.25rem` desktop, `2.75rem` / `44px` on coarse pointers) and includes a subtle `"Interactive preview"` or `"Try toggle →"` cue in `.mock-bar`.
3. **Human-Readable Pane Labels (`.pane-label`):**
   - Pane 1: `KJV <small>King James · 1769</small>`
   - Pane 2: `WEB <small>World English Bible</small>`
   - Pane 3: `Hebrew · WLC <small>Westminster Leningrad</small>`
   - Confirm `.pane-label` uses `<p>` or `<div>` (never `<h4>`) so heading order remains strictly `h1` → `h2` → `h3` → `h4`.

### Guardrails & Non-Negotiables
- Preserve progressive enhancement on `#niqqud`: keep `hidden` attribute in static HTML and remove `hidden` in JS so no-JS users never see a dead button.
- Keep `lang="he" dir="rtl"` on the Hebrew verse `<p>` element.

### Agent Verification Commands (DoD)
```bash
# Confirm no raw 'he_wlc' appears in the mock pane label and heading hierarchy has no h1->h4 skip
grep -n "pane-label" /Users/gibdevlite/Desktop/scripture-works/index.html
```
