# Subphase 1.4: Cross-Reference (`scripture_echoes`) & Vector RAG Embedding Pipeline

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Done (2026-11-27) — `scripts/seed-echoes.ts`, `scripts/seed-embeddings.ts`, `src/lib/server/crossrefs.ts`, and `embeddings.ts` are implemented and tested.  
**Prerequisites:** Subphase 1.3  
**Unlocks:** Phase 2 (`⌘K` Hybrid Search), Phase 4 (Scripture Echoes), and Phase 5 (Grounded RAG AI)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Now that the 10 Bible translations are stored in the database, we need to populate two specialized datasets that power our signature features:
1. **The Cross-Reference Echo Network (`scripture_echoes`):** We import public-domain biblical cross-references (such as the Treasury of Scripture Knowledge / OpenBible dataset) and categorize how passages connect across the Old and New Testaments (*Direct Quote*, *Allusion*, *Thematic Parallel*, or *Fulfillment*). Because this data is loaded right into the local database, the **Scripture Echoes** timeline and family-tree charts work **100% offline** without needing an AI API key.
2. **The 5-Verse Meaning Chunks (`verse_embeddings`):** To let users search the Bible by *meaning* (e.g., searching *"comfort in grief"* or *"Abrahamic covenant promises"* even when those exact words don't appear in a verse), our pipeline groups the primary modern anchor translation (**Berean Standard Bible — `en_bsb`**) into overlapping 5-verse windows and prepares them for semantic vector search.

### What You Will See When It Is Done
- Running `npm run db:seed:echoes` populates the `scripture_echoes` table with thousands of verified cross-references (including the signature Isaiah 40:3 and Isaiah 53:5 lineage chains) classified across all four relationship types.
- Running `npm run db:seed:embeddings` chunks `en_bsb` into 5-verse sliding windows with 1-verse overlap (bounded by chapter limits) and indexes them in `verse_embeddings`.

### PM Acceptance & Sign-Off Checklist
- [ ] Run the verification check for Isaiah 40:3 and Isaiah 53:5: confirm the database immediately returns their downstream New Testament quotes (Matthew 3:3, Mark 1:3, Luke 3:4, John 1:23, 1 Peter 2:24, Acts 8:32–35, etc.) and Old Testament parallels (Malachi 3:1) with relationship types assigned.
- [ ] Confirm that the cross-reference network works with zero internet connection and no Gemini API key configured.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 Product & Data Architecture (Safe Corpus)` — Section 5: *Ingestion & Seeding Pipeline* (Steps 5 & 6):
  - **Step 5 (RAG Context Embedding Build):** *"The script processes the primary anchor translation (`en_bsb`) using a 5-verse sliding window with a 1-verse overlap (bound to chapter limits). Generated text chunks are processed through the vector embedding model and saved to `verse_embeddings` for HNSW similarity searches."*
  - **Step 6 (Cross-Reference & Echo Graph Seeding):** *"Ingest open public-domain cross-reference datasets (e.g., Treasury of Scripture Knowledge / OpenBible cross-references), normalize book abbreviations to match the `books` table from the 10-file safe corpus, and batch-upsert into `scripture_echoes`. Keeps the Echo Map 100% functional offline; optional Gemini BYOK enrichment can later classify `relationship_type` and cache concise `ai_summary` annotations locally."*

### Target Files to Create
- `scripts/seed-echoes.ts` (ingests and normalizes public-domain cross-references + curated high-precision canonical quote/fulfillment classifications into `scripture_echoes`)
- `scripts/seed-embeddings.ts` (generates 5-verse sliding window chunks with 1-verse overlap across `en_bsb` and populates `verse_embeddings`, supporting offline deterministic fallback vectors when no embedding API key is present and live `gemini-embedding-2` 1536-dim vectors when configured)

### Technical Implementation Details
1. **Book Abbreviation Normalizer (`normalizeAbbrev`):**
   - Map standard OSIS / TSK / OpenBible abbreviations (`Gen`, `Exod`, `Isa`, `Matt`, `1Pet`, etc.) onto the exact 2–4 character lowercase primary keys in `books.abbrev` (`gn`, `ex`, `is`, `mt`, `1pe`, etc.) from `thiagobodruk/bible`.
2. **Heuristic & Curated Relationship Classifier (`relationship_type`):**
   - Ensure the four canonical relationship types (`direct_quote`, `allusion`, `thematic_parallel`, `fulfillment`) are represented in baseline offline seeding (e.g., OT-to-NT explicit quotation pairs classified as `direct_quote`, messianic/prophetic completion passages classified as `fulfillment`, high-vote secondary links as `allusion`, and intra-testament motifs as `thematic_parallel`).
3. **5-Verse Sliding Window Chunking (`en_bsb`):**
   - For each book and chapter in `en_bsb`:
     - Window size = `5` verses, step size = `4` verses (1-verse overlap: verses `1..5`, `5..9`, `9..13`, etc., clamped at chapter end).
     - Format `chunk_text` as `"[Book Chapter:Start-End (BSB)] VerseText..."` and upsert into `verse_embeddings`.

### Guardrails & Non-Negotiables
- Never allow cross-chapter chunks in `verse_embeddings` (spec: *"bound to chapter limits"*).
- Ensure `ON CONFLICT (origin_book_abbrev, origin_chapter, origin_verse, echo_book_abbrev, echo_chapter, echo_verse) DO UPDATE` so re-running the seeder never duplicates edges.

### Agent Verification Commands (DoD)
```bash
npm run db:seed:echoes && npm run db:seed:embeddings
psql "$DATABASE_URL" -c "SELECT relationship_type, COUNT(*) FROM scripture_echoes GROUP BY relationship_type;"
psql "$DATABASE_URL" -c "SELECT COUNT(*) AS chunk_count FROM verse_embeddings WHERE translation_code = 'en_bsb';"
```
