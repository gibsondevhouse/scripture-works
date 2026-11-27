# Subphase 2.1: Collapsible 3-Pane Workspace Shell, Focus Mode & State Persistence

**Phase:** Phase 2 — 3-Pane Workspace Shell, Command Palette & Multi-Version Reader  
**Status:** Done — Diverged UX (2026-11-27). Implemented in `src/lib/components/app/AppWorkspace.svelte`, `BookRail.svelte`, `CompareDrawer.svelte`, `ChapterTurn.svelte`, `src/lib/prefs.ts`, and `src/routes/(app)/app/`. Uses **Read** vs **Study** modes instead of `F` Focus Mode / `]` drawer toggle, and a `Compare` drawer (`CompareStack` + `EchoList`) instead of the 3-tab Gemini/Diff/Notes drawer. `AccountControl` waits on Subphase 1.5.  
**Prerequisites:** Phase 1 Complete  
**Unlocks:** Subphase 2.2, Subphase 2.3, Subphase 2.4

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase builds the physical layout of the `/app` workspace:
- **Top Bar:** Displays the workspace brand lockup, the active passage title, translation/column selectors, the Focus Mode button (`F`), and the Search trigger (`⌘K`).
- **Left Navigation Rail (`240px` wide):** Houses the main sections (*Today's Queue*, *Reading Plans*, *Study Queue*, *Echo Map*, and the *Canon Book List*), plus a footer showing Gemini AI connection status and the Settings button (`⌘,`). Pressing `[` folds this sidebar away.
- **Center Primary Canvas (Fluid width):** The main stage where the Bible Reader, Plan Dashboard, Study Queue, or Echo Map renders. In single-column reading mode, text is constrained to an optimal reading width (`62–68` characters per line) to prevent eye strain.
- **Right Context Drawer (`360px` wide):** A 3-tab inspector panel (*Gemini*, *Diff*, *Notes*). Pressing `]` folds this drawer away.
- **Focus / Cinema Mode (`F`):** Pressing `F` smoothly collapses both sidebars at once and dims surrounding chrome so nothing stands between the reader and the text.
- **Automatic Memory (`localStorage`):** Whenever a user refreshes the page or returns the next day, the app remembers which panels were open, which tabs were active, and which passage and translations they were viewing.

### What You Will See When It Is Done
- A sleek, dark-obsidian 3-panel window frame with razor-sharp `1px` borders, subtle ambient gold lighting at the top of the reading canvas, and snappy (`150ms`) animation when toggling panels with `[`, `]`, or `F`.

### PM Acceptance & Sign-Off Checklist
- [ ] Press `[` on the keyboard: the Left Navigation Rail collapses and expands smoothly.
- [ ] Press `]` on the keyboard: the Right Context Drawer collapses and expands smoothly.
- [ ] Press `F` on the keyboard: both sidebars collapse simultaneously into Focus/Cinema Mode; pressing `F` again restores them.
- [ ] Switch tabs in the Right Drawer (*Gemini*, *Diff*, *Notes*), refresh the browser tab, and confirm the app remembers your exact layout and active tab.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 1 (*Structural Geometry & Cinematic Atmosphere*) and Section 2 (*Global Workspace Architecture — 3-Pane Solo Layout*):
    - **Left Rail:** `240px` fixed width when expanded, collapsible via `[`.
    - **Center Primary Canvas:** Fluid flex/grid container; single-column reading measure bounded between `62ch` and `68ch`.
    - **Right Context Drawer:** `360px` fixed width when expanded, collapsible via `]`, featuring 3 tabs: `[ Gemini ] [ Diff ] [ Notes ]`.
    - **Borders:** `1px` hairline `rgba(255, 255, 255, 0.06)` resting, `rgba(255, 255, 255, 0.14)` active/focused.
    - **Ambient Lighting:** `radial-gradient(600px circle at top, rgba(212, 163, 89, 0.03), transparent 80%)` rendered behind active reading headers.
    - **Motion Physics:** `150ms cubic-bezier(0.16, 1, 0.3, 1)`.
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 6 (*Workspace Shell*):
    - *"Visual configurations, active translation choices, scroll depths, and pane arrangements persist locally in `localStorage`."*

### Target Files to Create / Modify
- `src/lib/stores/workspace.svelte.ts` (Svelte 5 Runes global store managing layout state, active view, active passage, pinned translations, right drawer tab, and `localStorage` sync)
- `src/lib/components/shell/TopBar.svelte`
- `src/lib/components/shell/LeftRail.svelte`
- `src/lib/components/shell/RightDrawer.svelte`
- `src/lib/components/shell/GlobalKeyboardHandler.svelte`
- `src/routes/app/+layout.svelte`

### Technical Implementation Details
1. **Workspace State Store (`workspace.svelte.ts`):**
   ```ts
   export type ActiveCanvasView = 'reader' | 'plans' | 'study-queue' | 'echoes';
   export type RightDrawerTab = 'gemini' | 'diff' | 'notes';

   export class WorkspaceState {
     leftRailOpen = $state(true);
     rightDrawerOpen = $state(true);
     focusMode = $state(false);
     activeView = $state<ActiveCanvasView>('reader');
     rightTab = $state<RightDrawerTab>('diff');
     activeBook = $state('gn');
     activeChapter = $state(1);
     activeVerse = $state<number | null>(1);
     activeColumns = $state<string[]>(['en_bsb']); // 1 to 3 translation codes
     fontSizePx = $state(18); // Dynamic A-/A+ scale (15px..24px)
   }
   ```
2. **Global Hotkey Guard (`GlobalKeyboardHandler.svelte`):**
   - Ignore single-key hotkeys (`[`, `]`, `F`, `C`, `S`, `P`, `N`, `D`, `E`) whenever `document.activeElement` is an `<input>`, `<textarea>`, or `[contenteditable="true"]`.
   - Always intercept `⌘K` / `Ctrl+K` and `⌘,` / `Ctrl+,`.

### Guardrails & Non-Negotiables
- Never trap keyboard focus inside collapsed panels (`inert` or `hidden` attribute must be applied when `leftRailOpen === false` or `rightDrawerOpen === false`).
- Typing `[` or `F` inside a search box or note editor must type the character normally, never toggle panels.
- The Left Rail footer also holds the `AccountControl` from Subphase 1.5 (the visitor's email with **Sign out** and **Account**, or a quiet **Sign in** link), beside the Gemini status pill and the Settings button. The shell and reader must work fully while signed out.

### Agent Verification Commands (DoD)
```bash
npm run check && npm test -- src/lib/stores/workspace.test.ts
```
