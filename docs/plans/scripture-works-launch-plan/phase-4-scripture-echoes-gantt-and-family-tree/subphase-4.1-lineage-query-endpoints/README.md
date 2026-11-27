# Subphase 4.1: Origin-to-Echo & Multi-Hop Recursive Lineage API Endpoints

**Phase:** Phase 4 — Scripture Echoes — Gantt Timeline & Family-Tree Node Graph  
**Status:** Partial (2026-11-27) — `GET /api/echoes?b=&c=&v=` (`getEchoes` in `src/lib/server/bible.ts`) is live for 1-hop `earlier`/`later` echoes. Multi-hop recursive lineage endpoint (`depth > 1`) remains.  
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
