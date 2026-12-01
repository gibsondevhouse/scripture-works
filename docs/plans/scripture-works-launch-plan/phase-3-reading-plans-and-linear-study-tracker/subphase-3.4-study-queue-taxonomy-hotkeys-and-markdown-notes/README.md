# Subphase 3.4: Study Queue View, Priority/Status Taxonomy, Hotkeys & Markdown Notes

**Phase:** Phase 3 — Cover-to-Cover Reading Plans & Linear-Style Study Tracker  
**Status:** Done (2026-11-30) — `StudyQueue.svelte`, `PassageNotes.svelte`, `TrackingPopover.svelte`, `src/lib/study/taxonomy.ts` (one source for statuses and priorities), `src/lib/server/notes.ts`, `/api/notes`, `/api/tracking` (with `?book=&chapter=` for one chapter's verses), and `/app/plans/study` are implemented with client-side encryption. In the reader, `S` and `P` open the status and priority picker (keys `1`–`5`), `N` opens the verse's notes; signed out, each shows the sign-in prompt and saves nothing. Notes (2026-11-30, completing CC-003-10): one living note per verse that saves itself 400ms after typing stops (at most once a second per note), on leaving the field and on moving to another verse, with a `Write`/`Preview` switch, an "Updated just now" line, older notes listed below with Edit and Delete, and New note to start another. The Markdown preview is drawn from a parsed tree by `Markdown.svelte` (`src/lib/study/markdown.ts`), never as HTML, and links keep only http, https and mailto addresses (PS-12). Tags are edited as chips in the Compare panel (`TagEditor.svelte`), sealed in the browser and bound to their passage (`src/lib/study/tags.ts`). The Study Queue groups by Priority, Status or Book and searches words and `tag:#name` in the browser; while notes are locked, grouping still works and tag search says to unlock. Status marks are drawn (`StatusIcon.svelte`). Diverged: tags are set in the Compare panel, not the `S`/`P` picker; the export is one file with each passage's tags under its heading, not per-note YAML frontmatter.  
**Prerequisites:** Subphase 3.3  
**Unlocks:** Phase 4 and Phase 5 (AI Note Saving Bridge)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Serious Bible students, teachers, and pastors don't just read chapters sequentially—they actively research specific passages, prepare sermons, track doctrinal themes, and jot down insights to revisit later.

Borrowing the ultra-fast task workflow of **Linear**, this subphase gives the reader a structured study tracking system and a Markdown note editor:
1. **Five Study Statuses (Hotkey `S`):**
   - `○ Unread` (Dashed slate circle)
   - `◐ Reading` (Half-filled amber circle)
   - `● Studying` (Solid indigo dot — active deep dive)
   - `⟳ Revisit` (Amber loop icon — flagged to return to or memorize)
   - `✓ Completed` (Muted emerald check)
2. **Five Priority Levels (Hotkey `P`):**
   - `(!) Urgent / Core` (Immediate sermon prep or core doctrinal focus)
   - `High`, `Medium`, `Low` (Signal bar indicators)
   - `No Priority` (Default)
3. **Custom Tags (`#covenant`, `#hebrew-syntax`, `#sermon-prep`) & The Study Queue Screen:**
   - Clicking **Study Queue** in the Left Rail opens a dedicated dashboard showing every passage you've tagged or prioritized. You can group the list by **Priority**, **Status**, or **Book**, and filter by any `#tag` or search term.
4. **Verse-Anchored Markdown Study Notes (Hotkey `N`):**
   - Pressing `N` (or clicking `✎ Note` on a verse) focuses the **Notes** tab in the Right Drawer, letting you write clean Markdown notes attached directly to that verse or passage, with automatic saving and one-click `.md` file export. Notes and tags are encrypted in the reader's own browser before they are saved, so nobody else — including the people who run the site — can read them.

### What You Will See When It Is Done
- Pressing `S` or `P` while viewing any passage opens a crisp keyboard-navigable selector popover to assign Status, Priority, and `#tags`.
- Pressing `N` focuses the Right Drawer **Notes** editor where notes auto-save as you type.
- Clicking **Study Queue** in the Left Rail displays all tracked passages grouped by Priority, Status, or Book with instant `#tag` filtering.

### PM Acceptance & Sign-Off Checklist
- [ ] In the Bible Reader, select Genesis 15:1–6, press `S` and mark it **Studying**, press `P` and mark it **Urgent**, and add the tag `#covenant`.
- [ ] Press `N` and type a few sentences of study notes in Markdown: confirm the note auto-saves and displays an `"Updated just now"` indicator.
- [ ] Click **Study Queue** in the Left Navigation Rail: confirm Genesis 15:1–6 appears under `[! URGENT]` with the `● Studying` icon and `#covenant` tag, and clicking it jumps right back to Genesis 15 with your note open.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 5 (*Core Workflow C — Priority, Status & Study Progress*) and Section 8 (*Tables 3 & 4: `passage_tracking` & `study_notes`*):
  - **Status Taxonomy:**
    - `unread` (`○` Dashed slate circle `#8A909E`)
    - `reading` (`◐` Half-filled amber circle `#D4A359`)
    - `studying` (`●` Solid indigo dot `#6E8BFF`)
    - `revisit` (`⟳` Amber loop icon `#E5A93C`)
    - `completed` (`✓` Muted emerald check `#3ECF8E`)
  - **Priority Taxonomy:**
    - `urgent` (`(!)` Red/Coral accent exclamation)
    - `high` (3 signal bars), `medium` (2 signal bars), `low` (1 signal bar), `none` (Empty/None)
  - **Keyboard-First Command Map:**
    - `⌘K`: Open Command Palette
    - `C`: Toggle completion status for active chapter
    - `S`: Open status selector for active verse/passage
    - `P`: Open priority assignment popover
    - `N`: Create or focus passage study note
    - `D`: Open stacked verse translation diff drawer
    - `F`: Toggle Focus / Cinema Mode
    - `[`: Toggle Left Navigation Rail
    - `]`: Toggle Right Context Drawer
    - `E`: Open Scripture Echoes (Gantt / Family-Tree view) for active verse

### Target Files to Create / Modify
- `src/routes/api/tracking/+server.ts` (`GET` filterable study queue items; `POST`/`PUT` upsert status, priority, and the encrypted `tags_enc` envelope in `passage_tracking` — the server stores tags as ciphertext and cannot filter by them; see Subphase 1.6)
- `src/routes/api/notes/+server.ts` (`GET` notes for chapter/verse; `POST`/`PUT` save the encrypted `body_enc` envelope and optional `source_ai_model` in `study_notes` — the note text is encrypted in the browser and the server never sees it; see Subphase 1.6)
- `src/lib/components/tracking/StatusPriorityPopover.svelte` (keyboard-driven popover triggered by `S`, `P`, or `⚑`)
- `src/lib/components/tracking/StudyQueueView.svelte` (Center Canvas view supporting `Group by: Priority | Status | Book` and `tag:#...` search bar)
- `src/lib/components/drawer/PassageNotesTab.svelte` (Right Drawer `Notes` tab with debounced auto-save, Markdown preview toggle, tag pill editor, and `.md` export button)

### Technical Implementation Details
1. **Study Queue Grouping & Tag Search (`StudyQueueView.svelte`):**
   - Parse `tag:#([a-z0-9-_]+)` tokens out of the queue search input and filter **in the browser**: the view loads the visitor's tracking rows, decrypts each `tags_enc`, and matches tags locally. The server-side `tags @> ARRAY[$tag]` filter and the `idx_passage_tracking_tags` index from the source specification are not used, because tags are stored encrypted (Subphase 1.6, PS-24). While the notes are locked, tags show `LockedPlaceholder` and tag filtering is unavailable; grouping by priority, status, and book still works.
   - Support dynamic grouping by `priority` (`urgent` → `high` → `medium` → `low` → `none`), `status` (`studying` → `revisit` → `reading` → `completed` → `unread`), or canonical `book_abbrev` order.
2. **Auto-Save & Markdown Note Export (`PassageNotesTab.svelte`):**
   - Auto-save on a `400ms` debounce after typing stops, plus immediate flush on blur or passage change. Each save encrypts the Markdown in the browser and sends only the `body_enc` envelope (Subphase 1.6).
   - The export is produced entirely in the browser from decrypted text; the server has no export route for notes (PS-28).
   - Include a quiet `[ ↓ Export .md ]` action that downloads the note (or all study notes) as a clean local Markdown file with YAML frontmatter (`reference`, `status`, `priority`, `tags`, `updated_at`).

### Guardrails & Non-Negotiables
- Every hotkey (`C`, `S`, `P`, `N`, `D`, `F`, `[`, `]`, `E`) must work globally from the keyboard without requiring a mouse click first.
- **Per-visitor data (Subphase 1.5):** `/api/tracking` and `/api/notes` call `requireUser()` first and filter every read and write on the visitor's `user_id`, including the grouped queue. Upserts into `passage_tracking` conflict on `(user_id, book_abbrev, chapter, verse_start, verse_end)`. The `.md` export contains only the signed-in visitor's notes. `tracking.test.ts` must include a case proving one visitor cannot read or change another visitor's tracking rows or notes.
- **Privacy & Security Standard:** the Markdown preview is sanitised before display with no raw HTML passthrough (PS-12); `/api/notes` and `/api/tracking` validate input, accept only well-formed encrypted envelopes for note text and tags, and cap their ciphertext length (PS-11); note text never reaches the server, so it cannot appear in logs (PS-5, PS-28).
- **Encryption (Subphase 1.6):** note text and tags are encrypted in the browser before every save and decrypted after every load. Row ids are generated in the browser so each envelope is bound to its row. When the visitor has no key yet, the first save shows the inline passphrase setup; when locked, the Notes tab shows the inline unlock panel.
- When signed out, the Study Queue and the Notes tab show the inline `SignInPrompt`, and the saving hotkeys (`C`, `S`, `P`, `N`) show that same line and save nothing.

### Agent Verification Commands (DoD)
```bash
npm test -- src/routes/api/tracking/tracking.test.ts && npm run check
```
