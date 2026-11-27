# Subphase 4.2: View 1 — Canonical & Chronological Gantt Timeline Visualizer

**Phase:** Phase 4 — Scripture Echoes — Gantt Timeline & Family-Tree Node Graph  
**Status:** Prototype Built (2026-11-27) — `EchoesTimeline.svelte` renders a 4-lane relationship chart on static sample data (`src/lib/data/echoes.ts`), while `EchoList.svelte` renders live `/api/echoes` in the Compare drawer. Full 66-book Canonical/Chronological Gantt wired to live DB data remains.  
**Prerequisites:** Subphase 4.1  
**Unlocks:** Subphase 4.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase builds the first of the two **Scripture Echoes** visualizers: the **Canonical & Chronological Gantt Timeline** (modeled after a Linear roadmap view).

Here is how a reader uses it:
1. **Top Floating Control Bar:** At the top of the Echo Canvas sits a clean floating bar showing:
   - The view switcher: `[ Gantt Timeline | Family-Tree Graph ]`
   - The active Root Passage pill: e.g., `Origin: Isaiah 40:3` (or `Isaiah 53:5`)
   - Four clickable Relationship Filter Chips: `Direct Quote`, `Allusion`, `Thematic Parallel`, `Fulfillment`.
2. **The Horizontal Biblical Axis (X-Axis):** Spans all 66 books (plus an optional Apocrypha toggle) grouped into major biblical divisions (*Law*, *History*, *Wisdom*, *Prophets*, *Gospels*, *Acts*, *Epistles*, *Revelation*). A header toggle switches the timeline between **Canonical Book Order** and **Chronological Historical Era**.
3. **The Four Color-Coded Swimlanes (Y-Axis):**
   - **Direct Quotation:** Archival Gold (`#D4A359`)
   - **Clear Allusion:** Indigo (`#6E8BFF`)
   - **Thematic Parallel:** Slate (`#8A909E`)
   - **Fulfillment / Typology:** Emerald (`#3ECF8E`)
4. **Hover Previews & Click-to-Compare:** Moving your mouse over any bar on the timeline pops up a crisp preview card showing the verse text. Clicking any bar opens the Right Drawer to compare the Origin verse and the Echo verse side by side.

### What You Will See When It Is Done
- Pressing `E` (or clicking `☍ Trace Echoes` on a verse or **Echo Map** in the Left Rail) opens the obsidian Gantt Timeline grid with hair-thin vertical book dividers, curved connection arcs from the Origin verse, and color-coded markers across the four relationship swimlanes.

### PM Acceptance & Sign-Off Checklist
- [ ] Open the Echo Map on **Isaiah 40:3**: confirm you see the gold Origin marker at Isaiah 40:3 and connected markers across the four swimlanes (*Direct Quotation*, *Clear Allusion*, *Thematic Parallel*, *Fulfillment*).
- [ ] Click the relationship filter chips at the top (e.g., turn off *Thematic Parallel*): confirm those markers filter out smoothly.
- [ ] Switch the X-axis toggle between **Canonical Order** and **Chronological Era**: confirm the horizontal columns reorder accordingly.
- [ ] Hover over any echo marker to see its verse text popover, then click it: confirm the Right Drawer displays the Origin verse and Echo verse side by side for comparison.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 6 (*Core Workflow D — Scripture Echoes: Overview & View 1 — Canonical Gantt Chart*):
  - **Floating Header Control:** Centered segmented control (`Gantt Timeline` | `Family-Tree Graph`), Root Passage pill (`Origin: Isaiah 53:5`), and interactive Relationship Filter chips (`Direct Quote`, `Allusion`, `Thematic Parallel`, `Fulfillment`).
  - **X-Axis Timeline:** Full 66-book canon (+ optional Apocrypha toggle) grouped by division (`Law`, `History`, `Wisdom`, `Prophets`, `Gospels`, `Acts`, `Epistles`, `Revelation`), with toggle between **Canonical Order** and **Chronological Era**.
  - **Y-Axis Swimlanes:** `Direct Quotation`, `Clear Allusion`, `Thematic Parallel`, `Fulfillment / Typology` rendered on `#0B0C0E` with `1px` hairline vertical book markers (`rgba(255, 255, 255, 0.06)`).
  - **Visual Styling:**
    - `direct_quote`: Archival Gold (`#D4A359`)
    - `allusion`: Indigo (`#6E8BFF`)
    - `fulfillment`: Emerald (`#3ECF8E`)
    - `thematic_parallel`: Slate (`#8A909E`)
  - **Interactions:** Hover displays popover previewing echoing verse in active translation; click opens docked side-by-side comparison against origin verse in Right Drawer.

### Target Files to Create / Modify
- `src/lib/components/echoes/EchoesHeaderBar.svelte` (floating segmented mode switcher, root passage pill, canonical/chronological toggle, and 4 relationship filter chips)
- `src/lib/components/echoes/EchoesGanttChart.svelte` (responsive SVG + HTML overlay timeline with 8 division columns, 4 semantic swimlanes, Bezier origin-to-echo curves, hover popovers, and keyboard node traversal)
- `src/lib/components/echoes/EchoComparisonDrawer.svelte` (docked side-by-side origin vs. echo inspector inside the Right Drawer with `"Re-root on this passage"` and `"✦ Trace Lineage with Gemini"` actions)

### Technical Implementation Details
1. **Coordinate Mapping (`EchoesGanttChart.svelte`):**
   - Map each book `1..66` (or `1..80` with Apocrypha) + chapter fraction `(chapter / book.chapter_count)` onto normalized horizontal percentage `xPercent` (`0%..100%`) in Canonical mode, or by `chronological_era` bucket in Chronological mode.
   - Render cubic Bezier paths (`M x0 y0 C x0 yMid, x1 yMid, x1 y1`) from the Origin node in row 0 down to each active echo node in rows 1–4, colored with the target swimlane's semantic token at `0.35` stroke opacity (`0.9` on hover/select).

### Guardrails & Non-Negotiables
- Every SVG node in the Gantt chart must be keyboard focusable (`tabindex="0"`, `role="button"`, `aria-label="[Reference] — [Relationship Type]"`), allowing full exploration without a mouse.

### Agent Verification Commands (DoD)
```bash
npm run check
```
