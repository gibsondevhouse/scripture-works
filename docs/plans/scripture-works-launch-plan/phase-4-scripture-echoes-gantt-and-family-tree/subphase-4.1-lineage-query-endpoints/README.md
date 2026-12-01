# Subphase 4.1: Origin-to-Echo & Multi-Hop Recursive Lineage API Endpoints

**Phase:** Phase 4 — Scripture Echoes — Gantt Timeline & Family-Tree Node Graph  
**Status:** Done — Diverged (2026-11-30). `GET /api/echoes/lineage?b=&c=&v=&depth=&t=` (`getLineage` in `src/lib/server/echoes/lineage-service.ts`) returns a verse's origins, direct echoes and up to three generations. The 1-hop `GET /api/echoes?b=&c=&v=` is unchanged. See Build Notes at the end for where the build differs from this spec.  
**Prerequisites:** Phase 1 (Subphase 1.4) and Phase 2 Complete  
**Unlocks:** Subphase 4.2 and Subphase 4.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Before the Gantt Timeline or Family-Tree Graph can draw connections on screen, the app needs a fast internal lookup engine that takes any verse (say, **Isaiah 40:3**) and retrieves:
1. **Upstream Origins:** Earlier passages that Isaiah 40:3 itself echoes or builds upon.
2. **Direct Downstream Echoes (Children):** Later passages that directly quote, allude to, parallel, or fulfill Isaiah 40:3 (like Malachi 3:1, Matthew 3:3, Mark 1:3, Luke 1:76, Luke 3:4, and John 1:23).
3. **Second-Generation Echoes (Grandchildren):** Passages that echo those child verses, creating a multi-generation family tree of how a theme develops from Genesis to Revelation.
4. **Full Verse Previews:** Each returned connection automatically includes the actual verse text in whatever Bible translation the user currently has open, plus its book division and chronological era.

### What You Will See When It Is Done
- Requesting the echo lineage for any verse returns the complete network of upstream origins, direct echoes, and second-level echoes in under 30 milliseconds, 100% offline.

### PM Acceptance & Sign-Off Checklist
- [ ] Run the test check for Isaiah 40:3 and Genesis 22:1–14: confirm the data engine returns both direct connections and second-generation connections, along with their relationship category (*Direct Quote*, *Allusion*, *Thematic Parallel*, *Fulfillment*) and full verse text.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 4 (*Table 6: `scripture_echoes`*) and Section 7 (*Phase 5: Expose origin-to-echo and recursive lineage API endpoints*).
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 6 (*Core Workflow D — Scripture Echoes*):
    - Relationship types: `direct_quote`, `allusion`, `thematic_parallel`, `fulfillment`.
    - Required metadata per echo node: reference (`book_abbrev`, `chapter`, `verse`), `display_name`, `canonical_order`, `canonical_division`, `chronological_era`, `relationship_type`, `confidence_score`, `ai_summary`, `verse_text` (in active translation), and `child_count`.

### Target Files to Create / Modify
- `src/lib/server/echoes/lineage-service.ts` (recursive PostgreSQL CTE query builder resolving upstream parents, root origin, depth-1 children, and depth-2 grandchildren with cycle prevention)
- `src/routes/api/echoes/+server.ts` (`GET /api/echoes?book=is&chapter=40&verse=3&translation=en_bsb&depth=2`)

### Technical Implementation Details
1. **Recursive Lineage CTE (`lineage-service.ts`):**
   ```sql
   WITH RECURSIVE lineage_tree AS (
     -- Depth 1: Direct echoes where selected verse is origin OR target
     SELECT
       e.id,
       e.origin_book_abbrev, e.origin_chapter, e.origin_verse,
       e.echo_book_abbrev, e.echo_chapter, e.echo_verse,
       e.relationship_type, e.confidence_score, e.ai_summary,
       1 AS depth,
       ARRAY[
         e.origin_book_abbrev || ':' || e.origin_chapter || ':' || e.origin_verse,
         e.echo_book_abbrev || ':' || e.echo_chapter || ':' || e.echo_verse
       ] AS visited_path
     FROM scripture_echoes e
     WHERE (e.origin_book_abbrev = $1 AND e.origin_chapter = $2 AND e.origin_verse = $3)
        OR (e.echo_book_abbrev = $1 AND e.echo_chapter = $2 AND e.echo_verse = $3)

     UNION ALL

     -- Depth 2: Downstream grandchildren
     SELECT
       child.id,
       child.origin_book_abbrev, child.origin_chapter, child.origin_verse,
       child.echo_book_abbrev, child.echo_chapter, child.echo_verse,
       child.relationship_type, child.confidence_score, child.ai_summary,
       parent.depth + 1 AS depth,
       parent.visited_path || (child.echo_book_abbrev || ':' || child.echo_chapter || ':' || child.echo_verse)
     FROM scripture_echoes child
     INNER JOIN lineage_tree parent
       ON child.origin_book_abbrev = parent.echo_book_abbrev
      AND child.origin_chapter = parent.echo_chapter
      AND child.origin_verse = parent.echo_verse
     WHERE parent.depth < $4
       AND NOT ((child.echo_book_abbrev || ':' || child.echo_chapter || ':' || child.echo_verse) = ANY(parent.visited_path))
   )
   SELECT * FROM lineage_tree;
   ```
2. **Verse Text & Child Count Hydration:**
   - Join each distinct node `(book_abbrev, chapter, verse)` against `books` and `verses` (`WHERE translation_code = $5`, falling back to `'en_bsb'` if the active translation is testament-restricted like `he_wlc` on an NT echo node).

### Guardrails & Non-Negotiables
- Always enforce cycle detection via `visited_path` and cap maximum recursion depth at `depth <= 3` (`default = 2`) so dense cross-reference clusters return in `<30ms`.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/server/echoes/lineage-service.test.ts && npm run check
```

---

## 3. Build Notes (2026-11-30)

**What was built**
- `src/lib/server/echoes/lineage-service.ts`: `getLineage(book, chapter, verse, { depth, textId })`.
- `src/routes/api/echoes/lineage/+server.ts`: `GET /api/echoes/lineage?b=is&c=40&v=3&depth=2&t=bsb`.
- Tests: `src/lib/server/echoes/lineage-service.spec.ts` and `src/routes/api/echoes/lineage/lineage.spec.ts`.

**The answer**
- `nodes`: one per verse, with `id` (`is.40.3`), `book`, `chapter`, `verse`, `name`, `order`, `division`, `era`, `generation`, `text`, `textId` and `childCount`.
- `generation`: 0 is the chosen verse, 1 its direct echoes, 2 and 3 theirs, and -1 an earlier passage it draws on.
- `edges`: `from`, `to`, `kind`, `score`, `summary`, always earlier passage first. They hold every stored link between the later passages in the answer, so a link between two verses of the same generation is a cross-link, not a branch.
- `origins`: how many earlier passages the verse draws on in all. `truncated`: true when the cap cut the answer.

**Where the build differs from the spec above**
- **Route and parameters.** A separate `/api/echoes/lineage` route with `b`, `c`, `v`, `depth` and `t`, matching the 1-hop route already live, not `book`/`chapter`/`verse`/`translation` on `/api/echoes`. The two answers have different shapes, and one route per shape keeps each cacheable and typed.
- **Text.** `t` is a reader text id (`bsb`, `web`, `kjv`, `asv`, `darby`, `ylt`, `wlc`, `tr`), not a database code. A verse the text lacks is given in the BSB, and in the KJV for the 16 verses the BSB does not number; `textId` on each node says which.
- **Hebrew numbering.** For `wlc` the verse is found through `versification_map`, as the reader does. Checked against the reader's own query for every Old Testament verse: no differences.
- **Limits.** The walk follows the 40 strongest echoes of the chosen verse and the 8 strongest of each verse below it, and holds at most 360 later passages. `childCount` says how many echoes a verse has in all, so a view can show "N more" and re-root.
- **True generations.** After the walk, one more query adds every stored link between the passages gathered. A direct echo that the walk only reached through another verse is still filed as generation 1 and joined to the chosen verse.
- **Origins.** One step back only, at most 40.
- **Loops.** The data has none (every link runs earlier to later), but the query still carries its path and refuses to revisit a verse. A test runs the real SQL against a looping table to prove it.
- **`ai_summary`.** Returned as `summary`; it is empty for every row until Phase 5.

**Speed** (local, median of 21 runs)
- Depth 2, the default: 4–9 ms, including the most linked verse in the library (Isaiah 9:6, 117 direct echoes).
- Depth 3: 12–17 ms, with a slowest single run of 23 ms. Both are inside the 30 ms target.

**Also changed**
- `src/lib/server/handles.ts`: a response that sets a cookie is never left publicly cacheable, whatever the route asked for. This protects all three public reading routes.

**Found, not fixed here**
- The BSB import renumbers the verses after one the BSB omits, instead of leaving a gap (Matthew 17 has 26 BSB verses; BSB 17:21 holds the text of 17:22). Cross-references use the traditional numbering, so in those chapters an echo can show the next verse's BSB text. The reader and the 1-hop list have the same fault. It needs a corpus fix.
