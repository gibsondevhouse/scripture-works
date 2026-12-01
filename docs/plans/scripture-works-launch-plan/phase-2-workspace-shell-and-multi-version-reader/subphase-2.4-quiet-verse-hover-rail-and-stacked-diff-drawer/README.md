# Subphase 2.4: Quiet Verse Hover Rail & Stacked Verse Diff Drawer (`⇄ Diff`)

**Phase:** Phase 2 — 3-Pane Workspace Shell, Command Palette & Multi-Version Reader  
**Status:** Done — Diverged (2026-11-30). `CompareDrawer.svelte`, `CompareStack.svelte`, `src/lib/diff.ts` (word-level diffs), and `EchoList.svelte` (`/api/echoes`) open on verse click, `j`/`k`, or `D`/`E`. `VerseHoverRail.svelte` has four buttons (`⇄` Compare, `⚑` Status & priority, `✎` Note, `☍` Echoes). Diverged: `✓` is the end-of-chapter mark button and `C`/`M`, since a chapter is marked from its end; `✦` arrives with Phase 5. In Read the rail sits in the margin beside the verse (and stays by the chosen verse when there is room); in Study it shows only under the mouse, on the verse's last line, so it never covers the text being studied. Hidden on touch screens.  
**Prerequisites:** Subphase 2.3  
**Unlocks:** Phase 3 (Study Actions), Phase 4 (Echo Trigger), and Phase 5 (Ask Gemini Trigger)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
To honor our first Brand Pillar (**"Silent Frame, Heavy Text"**), the Bible reading page never shows rows of icons or toolbars next to every verse while you are simply reading. Instead, this subphase introduces two signature interactions:
1. **The Quiet Verse Hover Rail:** When you move your mouse over a verse (or tap/select a verse with the keyboard), a subtle, quiet 6-icon micro-toolbar fades in along the right margin of that verse:
   - `✓` **Mark Read:** Marks the chapter/passage complete.
   - `⚑` **Priority:** Flags the verse with a priority or study status.
   - `⇄` **Diff Stack:** Opens the word-by-word translation difference analyzer for that verse.
   - `✎` **Note:** Opens your Markdown study note for that verse.
   - `✦` **Ask Gemini:** Sends that specific verse into the AI assistant drawer.
   - `☍` **Trace Echoes:** Opens the Scripture Echoes timeline/family-tree rooted on that verse.
2. **The Stacked Verse Diff View (`⇄ Diff` or hotkey `D`):** Clicking `⇄ Diff` opens the Right Context Drawer on the **Diff** tab and stacks the selected verse across your pinned translations (plus all available English translations on toggle). Words that differ from the baseline translation are highlighted with calm, low-glare color tints:
   - **Muted Archival Amber:** Shows where one translation chose a different word or phrasing.
   - **Muted Emerald:** Shows added words or structural clarifications.

### What You Will See When It Is Done
- Hovering over any verse smoothly fades in the 6-button micro-toolbar without shifting or jumping the text layout.
- Clicking `⇄` (or pressing `D` while a verse is selected) slides open the Right Drawer **Diff** tab showing the stacked translation cards with subtle amber and emerald word-level difference highlights.

### PM Acceptance & Sign-Off Checklist
- [ ] Read a chapter without touching the mouse: confirm the page is completely clean of inline action buttons.
- [ ] Hover over Genesis 1:1 or John 3:16: confirm the 6-icon bar fades in quietly on the right edge without causing the text lines to jump.
- [ ] Click `⇄ Diff` (or press `D`): confirm the Right Drawer opens the Stacked Verse Diff view and highlights word differences (such as *"heaven"* in KJV vs. *"heavens"* in BSB/WEB, or *"only begotten Son"* vs. *"one and only Son"*) in muted amber and emerald tints.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 3 (*Quiet Verse Hover Rail* & *Stacked Verse Diff View*):
    - **Quiet Verse Hover Rail Actions:**
      1. `✓` **Mark Read:** Updates chapter completion vector.
      2. `⚑` **Priority:** Opens quick popover to tag passage priority/status.
      3. `⇄` **Diff Stack:** Opens stacked comparative drawer for the target verse.
      4. `✎` **Note:** Opens passage notes tab focused on verse target.
      5. `✦` **Ask Gemini:** Injects verse reference directly into the AI prompt scope.
      6. `☍` **Trace Echoes:** Opens the Scripture Echoes canvas rooted on the hovered verse.
    - **Stacked Verse Diff View Highlights:**
      - Muted Amber (`rgba(212, 163, 89, 0.12)`): Lexical substitution / variation.
      - Muted Emerald (`rgba(62, 207, 142, 0.12)`): Additional structural clarity.
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 6 (*Verse Differential Drawer*):
    - *"Selecting a verse opens a slide-over panel displaying that verse across all configured English translations with inline word-level diffing."*

### Target Files to Create / Modify
- `src/lib/utils/word-diff.ts` (token-level Longest Common Subsequence / Myers word diff algorithm comparing baseline anchor translation against target translations, returning segments tagged as `'unchanged' | 'substituted' | 'added'`)
- `src/routes/api/verse-diff/+server.ts` (fetches a single verse across all 10 translations with `versification_map` normalization)
- `src/lib/components/reader/VerseHoverRail.svelte` (6-action micro-toolbar positioned absolutely/grid-aligned inside verse row container with `opacity: 0` at rest and `150ms` transition on hover/focus-within)
- `src/lib/components/drawer/VerseDiffStack.svelte` (Right Drawer `Diff` tab rendering the baseline anchor card, pinned comparison cards, and an expandable `"All 10 Corpus Texts"` stack with inline amber/emerald `<mark>` tokens)

### Technical Implementation Details
1. **Word-Level Diff Algorithm (`word-diff.ts`):**
   - Tokenize verse strings by word while preserving punctuation attachment for clean rendering.
   - Perform case-insensitive stem/word alignment against the user's primary anchor translation (default `en_bsb`), marking replaced tokens as `substituted` (`background: rgba(212, 163, 89, 0.12); color: #F0D9A8; border-bottom: 1px solid rgba(212, 163, 89, 0.32)`) and inserted tokens without a counterpart as `added` (`background: rgba(62, 207, 142, 0.12); color: #A7F3D0; border-bottom: 1px solid rgba(62, 207, 142, 0.32)`).
   - For original-language cards (`he_wlc`, `grc_grctr`) in the stack, render the full original script without running English word-diff tokens, paired with a quick action button `"✦ Explain Original Language Alignment in Gemini"`.

### Guardrails & Non-Negotiables
- `VerseHoverRail` must **never** alter document flow or trigger layout reflows when appearing/disappearing (`position: absolute` or reserved margin rail).
- Every button in `VerseHoverRail` must have an explicit `aria-label` and `title` tooltip with its corresponding keyboard shortcut (`C`, `P`, `D`, `N`, `✦`, `E`).

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/word-diff.test.ts && npm run check
```
