# Subphase 2.2: Canon Matrix Navigation Tree & `⌘K` Command Palette

**Phase:** Phase 2 — 3-Pane Workspace Shell, Command Palette & Multi-Version Reader  
**Status:** Mostly Done (2026-11-27) — `BookRail.svelte`, `GoTo.svelte` (`⌘K` / `Ctrl+K` / `/`), `parseReference` (`src/lib/bible.ts`), and `/api/search` (PostgreSQL FTS) are live. Remaining: vector RRF hybrid search in `/api/search`, workspace command actions in `GoTo.svelte`, Apocrypha section, and progress rings in `BookRail.svelte` (blocked on user reading progress).  
**Prerequisites:** Subphase 2.1  
**Unlocks:** Subphase 2.3 and Phase 3 Plan Navigation

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Finding a Bible passage should take less than a second, whether the reader prefers clicking with a mouse or typing on a keyboard. This subphase builds both navigation paths:
1. **The Left Rail Canon Tree:** A collapsible list of all 66 books divided into *Old Testament* and *New Testament*, plus an optional *Apocrypha (KJVA)* section. Next to every book name is a tiny circular progress ring showing how much of that book the user has read. Clicking a book expands its chapter numbers so the user can jump straight to any chapter.
2. **The `⌘K` (or `Ctrl+K`) Command Palette:** Pressing `⌘K` pops open a centered quick-jump bar (just like Spotlight on a Mac or the command bar in Linear). From this single bar, a user can:
   - **Jump directly to any reference** using shorthand (`jn 3:16`, `gen 22:1-14`, `1 cor 13`, `ps 23`).
   - **Search words or concepts** across the Bible (combining exact word search with meaning-based vector search).
   - **Run workspace commands** (like *"Switch to 2-Pane Compare"*, *"Add Hebrew WLC column"*, or *"Toggle Focus Mode"*).

### What You Will See When It Is Done
- The Left Navigation Rail shows collapsible *Old Testament*, *New Testament*, and *Apocrypha* book trees with micro progress rings.
- Pressing `⌘K` opens a dark, glowing modal overlay where typing `rom 8:28` or `"living water"` immediately previews matching verses and jumps the reader on `Enter`.

### PM Acceptance & Sign-Off Checklist
- [ ] In the Left Rail, expand *Old Testament* → *Genesis* → click *Chapter 22*: confirm the main reader jumps immediately to Genesis 22.
- [ ] Press `⌘K` (or `Ctrl+K`), type `jn 3:16`, and press `Enter`: confirm the modal closes and the reader opens John Chapter 3 centered on Verse 16.
- [ ] Press `⌘K`, type a phrase like `prepare the way of the lord`, and confirm matching verses (like Isaiah 40:3 and Matthew 3:3) appear with clickable previews.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 6 (*Workspace Shell*):
    - **Navigation Tree:** *"A sidebar providing access to canonical divisions: Old Testament, New Testament, and optional Apocrypha."*
    - **`⌘K` Keyboard Jumper:** *"A quick-jump modal supporting direct reference navigation (e.g., `jn 3:16`, `gen 22:1-14`) and instant full-text search."*
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 2.1 (*Left Navigation Rail*) and Section 5 (*Keyboard-First Command Map*):
    - *"Canon Tree: Collapsible sections (`Old Testament`, `New Testament`, `Apocrypha (KJVA)`). Each book includes a subtle micro progress ring indicating percentage of chapters completed."*
    - *"`⌘ K`: Open Command Palette (Jump to verse e.g., `rom 8:28`, run search, change translation)."*

### Target Files to Create / Modify
- `src/lib/utils/reference-parser.ts` (deterministic parser converting human Bible reference strings like `jn 3:16`, `1jn 1:9`, `gen 22:1-14`, `song 2:1` into `{ bookAbbrev, chapter, verseStart?, verseEnd? }`)
- `src/routes/api/search/+server.ts` (hybrid search endpoint combining direct reference resolution, PostgreSQL `TSVECTOR` GIN full-text search, and `pgvector` HNSW cosine similarity search)
- `src/lib/components/navigation/CanonTree.svelte` (collapsible OT/NT/Apocrypha book & chapter tree with SVG micro progress rings)
- `src/lib/components/navigation/CommandPalette.svelte` (`⌘K` overlay modal with keyboard arrow navigation, reference jump, hybrid search results, and quick actions)

### Technical Implementation Details
1. **Fuzzy Reference Parser (`reference-parser.ts`):**
   - Support full names (`genesis`, `matthew`, `1 corinthians`), standard abbreviations (`gen`, `matt`, `1cor`, `jn`, `rom`, `ps`, `isa`, `rev`), and canonical `abbrev` codes (`gn`, `mt`, `1co`, `jo`, `rm`, `sl`, `is`, `ap`).
   - Parse patterns `^([1-3]?\s*[a-zA-Z.]+)\s*(\d+)?(?::(\d+)(?:[-–](\d+))?)?$`.
2. **Hybrid Search Endpoint (`GET /api/search?q=...&translation=en_bsb`):**
   - Step 1: Run `parseReference(q)`. If it matches a valid book/chapter/verse, return it as the top priority `"direct_reference"` result with immediate verse text from `verses`.
   - Step 2: Run PostgreSQL FTS query (`websearch_to_tsquery('english', $1)`) ordered by `ts_rank_cd(search_vector, query) DESC LIMIT 15`.
   - Step 3: If vector embeddings are populated for query/chunks, merge top semantic chunks from `verse_embeddings` using Reciprocal Rank Fusion (RRF).
3. **Micro Progress Ring (`CanonTree.svelte`):**
   - `14×14px` inline SVG `<circle>` with `stroke-dasharray` proportional to `completedChapters / book.chapter_count`, colored in `--status-done` (`#3ECF8E`) when `100%` and `--accent-gold` (`#D4A359`) when in progress.

### Guardrails & Non-Negotiables
- `⌘K` search queries must debounce at `120ms` and cancel in-flight requests via `AbortController` to guarantee zero UI lag.
- Pressing `Escape` inside `CommandPalette.svelte` must immediately close the modal and return focus to the reader canvas.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/reference-parser.test.ts && npm run check
```
