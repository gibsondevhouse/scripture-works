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
- [ ] Pressing `[` hides/shows the Left Rail, pressing `]` hides/shows the Right Drawer, and pressing `F` toggles Focus/Cinema Mode smoothly. Refreshing the browser remembers the exact panel layout and last-read passage.
- [ ] Pressing `⌘K` (or `Ctrl+K`) and typing `gen 22:1-14` jumps immediately to Genesis 22 and highlights verses 1–14.
- [ ] Opening 3 columns (`BSB`, `KJV`, and `Hebrew · WLC`) and scrolling up or down keeps all three columns aligned verse by verse, and clicking the Hebrew vowel-point toggle turns *niqqud* and cantillation marks on and off.
- [ ] Hovering over any verse reveals the quiet action bar, and clicking `⇄ Diff` (or pressing `D`) opens the word-by-word translation comparison in the Right Drawer.
