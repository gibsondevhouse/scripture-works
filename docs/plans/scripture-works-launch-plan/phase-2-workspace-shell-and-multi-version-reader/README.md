# Phase 2: 3-Pane Workspace Shell, Command Palette & Multi-Version Reader

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
Phase 2 delivers the core daily experience of `scripture.works`: the **3-Pane Solo Workspace** and the **Multi-Version Bible Reader**.

Traditional Bible apps force users to click through slow dropdown menus to change books or compare a verse in another translation. In Phase 2, we build a fast, distraction-free environment modeled after modern professional workspaces (like Linear):
1. **The 3-Pane Frame & Focus Mode (`F`):** A collapsible Left Navigation Rail (`[`), a central reading canvas tuned for comfortable eye movement, and a collapsible Right Inspector Drawer (`]`). Pressing `F` collapses both sidebars instantly for a distraction-free "Cinema Mode".
2. **The `⌘K` Quick Jumper & Search Bar:** Pressing `⌘K` (or `Ctrl+K`) lets the reader type `jn 3:16` or `gen 22:1-14` to jump to any passage in milliseconds, switch translations, or search across the entire Bible.
3. **Side-by-Side Synchronized Reading (1 to 3 Columns):** Readers can open up to three translations side by side (for example, modern English BSB, literal YLT, and original Hebrew WLC). Scrolling one column keeps all three columns locked to the exact same verse.
4. **Quiet Verse Hover Bar & Stacked Diff Drawer (`⇄ Diff`):** While reading, no clunky buttons clutter the page. Hovering over a verse gently reveals a 6-button mini toolbar; clicking `⇄ Diff` opens that single verse stacked across all pinned translations in the Right Drawer, highlighting the exact words where translations differ.

### Subphases in Phase 2
1. **[Subphase 2.1: Collapsible 3-Pane Workspace Shell, Focus Mode & State Persistence](./subphase-2.1-collapsible-3-pane-layout-and-persistence/README.md)**
2. **[Subphase 2.2: Canon Matrix Navigation Tree & `⌘K` Command Palette](./subphase-2.2-canon-matrix-and-cmd-k-command-palette/README.md)**
3. **[Subphase 2.3: Synchronized Multi-Column Reader & Original Language Controls](./subphase-2.3-synchronized-multi-column-reader-and-hebrew-controls/README.md)**
4. **[Subphase 2.4: Quiet Verse Hover Rail & Stacked Verse Diff Drawer (`⇄ Diff`)](./subphase-2.4-quiet-verse-hover-rail-and-stacked-diff-drawer/README.md)**

---

## 2. Phase 2 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 2 to Phase 3, the Project Manager can verify:
- [x] Pressing `[` hides/shows the Left Rail, and switching between **Read** and **Study** mode toggles multi-column + Compare drawer smoothly. Refreshing the browser remembers the exact panel layout and last-read passage (`src/lib/prefs.ts`, `src/routes/(app)/app/+page.svelte`). *(`F` Focus Mode and `]` drawer toggle were added back on 2026-11-30 alongside Read/Study mode and `Esc`.)*
- [x] Pressing `⌘K` (or `Ctrl+K`, or `/`) and typing `gen 22:1-14` or `jn 3:16` jumps immediately to that passage (`src/lib/components/app/GoTo.svelte`, `src/lib/bible.ts`). *(`/api/search` merges full-text and vector results with RRF.)*
- [x] Opening 3 columns (`BSB`, `KJV`, and `Hebrew · WLC`) and scrolling up or down keeps all three columns aligned verse by verse, and clicking the Hebrew vowel-point/cantillation toggles turns *niqqud* and accents on and off (`src/lib/components/reader/Reader.svelte`, `ReaderFlow.svelte`, `src/lib/hebrew.ts`).
- [x] Hovering over any verse reveals the quiet action rail (`⇄`, `⚑`, `✎`, `☍`), and pressing `D` opens the Compare drawer. *(Diverged: four buttons; `✓` is the end-of-chapter mark and `C`/`M`, and `✦` arrives with Phase 5.)*

---

## 3. Build Status (2026-11-27)

**Built (live against PostgreSQL via `/app/[book]/[chapter]`):**
- **2.1 Workspace Shell & Persistence:** `AppWorkspace.svelte`, `BookRail.svelte`, `CompareDrawer.svelte`, `ChapterTurn.svelte`, `src/lib/prefs.ts`. Supports Read mode (1-column flowing USFM layout) vs Study mode (multi-column + Compare drawer), `[` rail collapse, `j`/`k` verse stepping, `ArrowLeft`/`ArrowRight` chapter navigation, `Esc` deselect, mobile bottom sheet, and `localStorage` persistence.
- **2.2 Canon Navigation & `⌘K` Palette:** `BookRail.svelte` (OT/NT divisions + expandable chapter grids) and `GoTo.svelte` (`⌘K`/`Ctrl+K`/`/`, fuzzy book/reference parser `parseReference`, live `/api/search` FTS word search).
- **2.3 Multi-Column Reader & Original Languages:** `Reader.svelte`, `ReaderFlow.svelte`, `src/lib/layout.ts` (BSB USFM headings, poetry indents, stanza breaks, psalm titles from `003_verse_layout.sql`), 1–3 English columns + Hebrew WLC (`niqqud` + cantillation toggles) / Greek TR, aligned via `versification_map` in `src/lib/server/bible.ts`.
- **2.4 Stacked Verse Diff & Echoes:** `CompareDrawer.svelte`, `CompareStack.svelte`, `src/lib/diff.ts` (word-level diff highlighting across translations), and `EchoList.svelte` (live `/api/echoes` cross-references).

**Remaining in Phase 2 (updated 2026-11-30):**
- Done: `A−`/`A+` text size in the reader header (also `-` and `+`), from 80% to 140%, remembered in this browser (2.3).
- Done: workspace commands in the `⌘K` palette (open Reader, Plans, Study queue or Echoes; switch Read/Study; show or hide the sidebar; larger or smaller text; open Settings) (2.2).
- Held: the Apocrypha section in `BookRail.svelte`. The texts that hold those books (KJVA, Douay-Rheims) are kept out of the reader until the PM decides the open Douay-Rheims numbering question in the launch plan's decisions table.
