# Subphase 2.3: Synchronized Multi-Column Reader & Original Language Controls

**Phase:** Phase 2 — 3-Pane Workspace Shell, Command Palette & Multi-Version Reader  
**Status:** Done (2026-11-27) — Implemented in `Reader.svelte`, `ReaderFlow.svelte`, `src/lib/layout.ts`, `src/lib/hebrew.ts`, and `src/lib/server/bible.ts` (including USFM-driven Read mode layout and `versification_map` alignment). Only `A-`/`A+` font-size buttons remain if desired.  
**Prerequisites:** Subphase 2.1, Subphase 2.2  
**Unlocks:** Subphase 2.4

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase builds the centerpiece of `scripture.works`: the **Multi-Version Synchronized Bible Reader**.

It supports two seamless reading modes:
1. **Single-Column Cinema Mode:** A clean, book-like single column (`64` characters wide) with customizable text size (`A-` / `A+`) and zero visual noise—ideal for daily cover-to-cover reading.
2. **Split-Pane Compare Mode (2 or 3 Columns):** The user can open up to three translations side by side (for example: `BSB` | `YLT` | `Hebrew · WLC`).
   - **Locked Verse Scrolling:** As you scroll down the chapter, Verse 12 in English stays lined up next to Verse 12 in Hebrew or Greek, even when one language takes up more lines than the other.
   - **Original Hebrew Controls (`he_wlc`):** When viewing the Hebrew Old Testament, it displays right-to-left in a clear Hebrew serif font at a comfortable larger size (`21px–23px`), with a header button to toggle **Vowel Points (*niqqud*)** and **Cantillation Marks** on or off.
   - **Graceful Testament Boundaries:** Because the Hebrew WLC only covers the Old Testament and the Greek Textus Receptus only covers the New Testament, opening John Chapter 1 while a Hebrew column is open shows a calm, helpful notice inside that column (*"Westminster Leningrad Codex contains Hebrew Old Testament text only. Switch to Greek TR or an English translation."*) instead of a blank screen or error.

### What You Will See When It Is Done
- A top toolbar selector letting you pick **1-Pane**, **2-Pane**, or **3-Pane** mode and choose any of the 10 translations for each column.
- Smooth, synchronized verse-by-verse alignment across columns, `A-` / `A+` font size controls, and live Hebrew vowel/cantillation switches.

### PM Acceptance & Sign-Off Checklist
- [ ] Switch from 1-Pane to 3-Pane mode and select `BSB`, `KJV`, and `Hebrew · WLC` on Genesis 1: confirm all three columns render side by side and stay aligned verse-for-verse as you scroll.
- [ ] Click the `A-` and `A+` typography controls: confirm the scripture text scales smoothly while keeping comfortable line spacing.
- [ ] Toggle the Hebrew *Niqqud* and *Cantillation* controls: confirm the vowel dots and accent marks disappear and reappear instantaneously.
- [ ] Navigate to Matthew 1 while `Hebrew · WLC` is in Column 3: confirm Column 3 displays the calm explanation message and a one-click button to switch that column to `Greek · TR`.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 1 (*Typography System*) and Section 3 (*Core Workflow A — Bible Study & Multi-Version Reader*):
    - **Single-Column Mode:** Centers text measure (`64ch`, bounded `62ch–68ch`), dynamic size (`A-`/`A+`).
    - **Split-Pane Compare Mode:** 2 to 3 synchronized reading columns (`BSB | YLT | he_wlc`).
    - **Typography Metrics:**
      - English Scripture (`Newsreader`, `Literata`): `17px–19px` default, `1.75` line-height.
      - Hebrew (`SBL Hebrew`, `Frank Ruhl Libre`): `21px–23px` default, `2.0` line-height, RTL (`dir="rtl" lang="he"`).
      - Greek (`Gentium Plus`): `18px–20px` default, `1.8` line-height, LTR (`lang="grc"`).
    - **Hebrew Script Controls (`he_wlc`):**
      - Header segmented pill toggles vowel points (*niqqud*) and cantillation accents client-side.
      - Partial-Testament Empty State copy: *"Westminster Leningrad Codex contains Hebrew Old Testament text only. Switch to Greek TR or an English translation."* (and analogous notice for `grc_grctr` on OT books).
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 3 (*Structural Edge Cases*):
    - Use `versification_map` to synchronize passage lookups across split-pane views (e.g., Malachi 3/4 and Psalms superscriptions).

### Target Files to Create / Modify
- `src/routes/api/chapter/+server.ts` (fetches a chapter across 1–3 requested translation codes, resolving `versification_map` offsets so each verse row is keyed by canonical verse number)
- `src/lib/utils/hebrew-marks.ts` (pure Unicode strippers for cantillation `U+0591–U+05AF` and niqqud `U+05B0–U+05BC, U+05BF–U+05C7`, preserving maqaf `U+05BE` and sof pasuq `U+05C3`)
- `src/lib/components/reader/ReaderCanvas.svelte` (main 1–3 pane reader container with row-aligned CSS Grid in multi-pane mode and DOM index scroll-anchor tracking)
- `src/lib/components/reader/ColumnHeader.svelte` (translation selector dropdown, philosophy badge, and Hebrew `niqqud` / `cantillation` segmented pills)
- `src/lib/components/reader/TestamentBoundaryState.svelte` (quiet inline empty state with one-click swap to `grc_grctr` or `he_wlc`)

### Technical Implementation Details
1. **Row-Locked Multi-Column Alignment (`ReaderCanvas.svelte`):**
   - To eliminate vertical height drift between Hebrew (`22px / 2.0`) and English (`18px / 1.75`), render multi-column mode using a unified verse-row CSS Grid where each verse `v` occupies a subgrid/row across active panes (`grid-template-columns: repeat(var(--pane-count), minmax(0, 1fr))`), while keeping a sticky per-column header row at the top. This guarantees zero scroll lag and pixel-accurate horizontal alignment across every verse in the chapter.
2. **Unicode Hebrew Stripping (`hebrew-marks.ts`):**
   - Cantillation range regex: `/[\u0591-\u05AF]/g`
   - Niqqud range regex: `/[\u05B0-\u05BC\u05BF-\u05C2\u05C4-\u05C7]/g` (preserves `\u05BE` maqaf and `\u05C3` sof pasuq).

### Guardrails & Non-Negotiables
- Never allow an out-of-scope testament column (`he_wlc` on NT, `grc_grctr` on OT, or non-`en_kjva` on Apocrypha) to crash or misalign the remaining active columns.
- Always set explicit `lang="he" dir="rtl"` on Hebrew verse containers and `lang="grc" dir="ltr"` on Greek verse containers.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/hebrew-marks.test.ts && npm run check
```
