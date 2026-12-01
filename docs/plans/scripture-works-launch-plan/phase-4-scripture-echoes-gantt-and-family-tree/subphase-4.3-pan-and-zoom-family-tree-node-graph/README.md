# Subphase 4.3: View 2 — Pan-and-Zoom Family-Tree Node Graph & Re-Rooting

**Phase:** Phase 4 — Scripture Echoes — Gantt Timeline & Family-Tree Node Graph  
**Status:** Done — Diverged (2026-11-30). The Family tree view of `/app/echoes` (`?view=tree`). See Build Notes at the end.  
**Prerequisites:** Subphase 4.2  
**Unlocks:** Phase 5 (`"✦ Trace Lineage with Gemini"` Integration)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
While the Gantt Timeline shows *where* echoes fall across the whole Bible from left to right, the **Family-Tree Node Graph** shows *how a specific verse branches out generation by generation*—like a genealogy tree for an idea or prophecy.

Here is how it works:
1. **Infinite Obsidian Dot-Grid Canvas:** You can click-and-drag to pan around the canvas and use your trackpad, mouse wheel, or `+`/`-`/`Reset` buttons to zoom in and out smoothly.
2. **Rich Passage Cards (Nodes):**
   - **The Root Node (Origin Verse):** Sits at the top (or far left) with a warm Archival Gold top border (`#D4A359`), showing the verse reference, a 2-line excerpt of the verse text, and the count of downstream connections.
   - **Child & Grandchild Cards:** Connected by smooth curved lines, each card shows its Bible reference (e.g., `John 1:23` or `1 Peter 2:24`), a color-coded relationship badge (`Direct Quote`, `Alludes`, `Parallel`, `Fulfills`), a 2-line verse excerpt, and how many further branches stem from it.
3. **Layout Switcher:** A toggle lets you flip the tree instantly between **Top-Down Genealogy Tree** (vertical) and **Left-to-Right Lineage Flow** (horizontal).
4. **Interactive Exploration & Re-Rooting:**
   - **Single-click** any card to inspect the side-by-side comparison in the Right Drawer.
   - **Double-click** any card to jump directly to that chapter in the Bible Reader.
   - Click **"Re-root Tree"** on any child card to smoothly re-center the entire family tree around that verse and explore its own connections.
   - Click **"✦ Trace Lineage with Gemini"** to send the selected branch into the AI drawer (connected in Phase 5) for an exegetical summary of how the theme develops across those passages.

### What You Will See When It Is Done
- Switching the top segmented bar to **Family-Tree Graph** renders the pan-and-zoom dot-grid canvas with crisp `#111317` passage cards, smooth Bezier connection curves, Top-Down / Left-to-Right layout switching, and one-click tree re-rooting.

### PM Acceptance & Sign-Off Checklist
- [ ] Switch from **Gantt Timeline** to **Family-Tree Graph**: confirm the Root Card (with gold top accent bar) and connected Child/Grandchild cards appear cleanly without overlapping one another.
- [ ] Toggle between **Top-Down Genealogy Tree** and **Left-to-Right Lineage Flow**: confirm the cards and connecting lines rearrange smoothly.
- [ ] Click-and-drag to pan the canvas and zoom in/out: confirm movement is smooth and responsive.
- [ ] Click **"Re-root Tree"** on a child card (e.g., clicking Matthew 3:3 when rooted on Isaiah 40:3): confirm Matthew 3:3 becomes the new gold-topped Root Card and loads its own connected passages.
- [ ] Double-click any card: confirm it jumps the main Bible Reader straight to that verse.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 6 (*View 2 — Family-Tree Node Graph*):
  - **Canvas & Layout:** Infinite pan-and-zoom dark obsidian dot-grid canvas (`#0B0C0E`) with smooth Bezier connectors tracing how an origin verse (Root Node) branches into direct downstream echoes (Child Nodes) and secondary references (Grandchild Nodes). Includes layout toggle between **Top-Down Genealogy Tree** and **Left-to-Right Lineage Flow**.
  - **Node Card Anatomy:** Elevated `#111317` card with `1px` hairline border (`rgba(255, 255, 255, 0.06)` resting, Archival Gold `#D4A359` top accent bar on Root Node), displaying Reference (`John 1:29`), Relationship Badge (`Alludes`), a 2-line verse excerpt (`line-clamp-2`) from the active translation, and subtle child-count indicator.
  - **Interactions:**
    - Single-click selects a node to inspect the side-by-side diff in the Right Drawer.
    - Double-click jumps to the Reader.
    - `"Re-root Tree"` action centers the genealogy on any child node.
    - `"✦ Trace Lineage with Gemini"` injects the selected branch into the BYOK Gemini drawer.

### Target Files to Create / Modify
- `src/lib/utils/tree-layout.ts` (deterministic hierarchical tree layout calculator computing non-overlapping `(x, y)` coordinates and cubic Bezier connector paths for both `'top-down'` and `'left-to-right'` orientations without heavy external bundle bloat)
- `src/lib/components/echoes/EchoesFamilyTree.svelte` (pan-and-zoom dot-grid viewport with pointer drag, wheel zoom, zoom controls `+`/`-`/`Fit`, SVG Bezier connector layer, and HTML card layer)
- `src/lib/components/echoes/EchoNodeCard.svelte` (`#111317` node card component with Root gold top bar, semantic relationship pill, 2-line excerpt, child count badge, and Re-root / Trace actions)

### Technical Implementation Details
1. **Deterministic Hierarchical Layout (`tree-layout.ts`):**
   - Card dimensions: `260px` width × `128px` height; horizontal sibling gap `36px`, vertical level gap `84px` (transposed in `'left-to-right'` mode: level gap `110px`, vertical sibling gap `28px`).
   - Assign leaf subtree widths bottom-up, then position parent nodes centered over their children's bounding span so edges never cross and cards never overlap.
2. **Obsidian Dot-Grid Background:**
   - CSS `background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px); background-size: 24px 24px;` transformed in sync with the pan/zoom matrix `transform: translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`.

### Guardrails & Non-Negotiables
- Always provide a `[ Fit to Screen ]` button that resets `panX`, `panY`, and `zoom` so users can never get lost on the infinite canvas.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/tree-layout.test.ts && npm run check
```

---

## 3. Build Notes (2026-11-30)

**What was built**
- `src/lib/echoes/tree-layout.ts` (tested in `tree-layout.spec.ts`): card positions and connector curves for both layouts, and the fit, zoom and centre arithmetic.
- `src/lib/components/echoes/EchoesFamilyTree.svelte`: the dot-grid canvas. Drag to pan, wheel or pinch to zoom about the pointer, `−` / `+` / Fit to screen, and arrow keys, `+`, `-` and `0` from the keyboard.
- `EchoNodeCard.svelte`: reference, relationship badge, two-line excerpt, echo count, Re-root and Read.

**Where the build differs from the spec above**
- **File place.** The layout is in `src/lib/echoes/`, beside the timeline's model, not `src/lib/utils/`.
- **What is drawn first.** The chosen verse, its 12 strongest direct echoes ("Show all" lifts the limit) and up to 6 earlier passages in a row before it. A card's count opens that passage's own echoes below it. Drawing every grandchild at once would be up to 360 cards.
- **First view.** The whole tree when it fits at a readable size; otherwise the root and what is near it at 60%. Fit to screen always shows everything.
- **Double-click.** Opens the verse in the reader; each card also has a Read link, so the keyboard can do the same.
- **Trace with Gemini.** Added with Phase 5.
