# Phase 4: Scripture Echoes — Gantt Timeline & Family-Tree Node Graph

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
The Bible is deeply interconnected—Old Testament prophecies, covenants, and psalms are quoted, alluded to, and fulfilled hundreds of times across the New Testament. In traditional Bibles, those connections are hidden in tiny margin footnotes (`cf. Isa 40:3; Matt 3:3`) that require flipping back and forth through pages.

**Scripture Echoes** turns those cross-references into two interactive visual maps that work **100% offline**:
1. **View 1 — The Canonical / Chronological Gantt Timeline:** Plots every passage that quotes, alludes to, parallels, or fulfills your selected verse across a full 66-book horizontal timeline divided into four color-coded rows (*Direct Quotation* in Gold, *Clear Allusion* in Indigo, *Thematic Parallel* in Slate, and *Fulfillment / Typology* in Emerald). Hovering any bar previews the verse; clicking it compares the two passages side by side in the Right Drawer.
2. **View 2 — The Family-Tree Node Graph:** An infinite pan-and-zoom map that shows your selected verse as the "Root Card" and draws smooth curved lines to its downstream "Child" and "Grandchild" echoes across Scripture. Clicking `"Re-root Tree"` on any card re-centers the family tree around that new passage.

### Subphases in Phase 4
1. **[Subphase 4.1: Origin-to-Echo & Multi-Hop Recursive Lineage API Endpoints](./subphase-4.1-lineage-query-endpoints/README.md)**
2. **[Subphase 4.2: View 1 — Canonical & Chronological Gantt Timeline Visualizer](./subphase-4.2-canonical-and-chronological-gantt-chart/README.md)**
3. **[Subphase 4.3: View 2 — Pan-and-Zoom Family-Tree Node Graph & Re-Rooting](./subphase-4.3-pan-and-zoom-family-tree-node-graph/README.md)**

---

## 2. Phase 4 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 4 to Phase 5, the Project Manager can verify:
- [ ] Hovering over any verse (such as Isaiah 40:3 or Isaiah 53:5) and clicking `☍ Trace Echoes` (or pressing `E`) opens the **Scripture Echoes** canvas rooted on that verse.
- [ ] The top floating toolbar lets you switch smoothly between **Gantt Timeline** and **Family-Tree Graph**, and toggle the four relationship filter chips (*Direct Quote*, *Allusion*, *Thematic Parallel*, *Fulfillment*).
- [ ] In the **Gantt Timeline**, toggling between **Canonical Order** and **Chronological Era** rearranges the horizontal timeline, hovering a bar previews the verse text, and clicking a bar opens a side-by-side comparison against the origin verse in the Right Drawer.
- [ ] In the **Family-Tree Node Graph**, you can pan and zoom smoothly, switch between **Top-Down** and **Left-to-Right** layouts, and click **"Re-root Tree"** on any connected card to make it the new center of the tree.

---

## 3. Build Status (2026-11-30)

**Built:**
- **4.1 Lineage API (Done — Diverged, 2026-11-30):** `GET /api/echoes/lineage?b=&c=&v=&depth=&t=` (`getLineage` in `src/lib/server/echoes/lineage-service.ts`) returns a verse's origins, direct echoes and up to three generations, with verse text, book division, era, relationship and child counts. The 1-hop `GET /api/echoes?b=&c=&v=` (`getEchoes` in `src/lib/server/bible.ts`) still feeds `EchoList.svelte` in the Compare drawer. See the [4.1 Build Notes](./subphase-4.1-lineage-query-endpoints/README.md).
- **4.2 Timeline (Done — Diverged, 2026-11-30):** `/app/echoes` draws any verse's direct connections across all 66 books, in canon or chronological order, in four relationship lanes, with previews and a docked comparison. See the [4.2 Build Notes](./subphase-4.2-canonical-and-chronological-gantt-chart/README.md).
- **4.3 Family tree (Done — Diverged, 2026-11-30):** `/app/echoes?view=tree` is a pan-and-zoom tree of the verse, its echoes and theirs, in two layouts, with re-rooting. See the [4.3 Build Notes](./subphase-4.3-pan-and-zoom-family-tree-node-graph/README.md).

**Remaining in Phase 4:**
- PM sign-off on the exit gate above. `E` in the reader opens the Echoes list, which links to the map; the "Trace Lineage with Gemini" action arrives with Phase 5.
