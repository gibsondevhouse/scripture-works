# Subphase 1.2: PostgreSQL 16 + `pgvector` Full 10-Table Schema Migration

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Done (2026-11-27) — `db/migrations/001_init_schema.sql`, `002_roles.sql`, and `003_verse_layout.sql` are implemented and verified.  
**Prerequisites:** Subphase 1.1  
**Unlocks:** Subphase 1.3, Subphase 1.4, and Subphase 1.5

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase creates the ten structured storage tables inside our PostgreSQL database that hold every piece of data in `scripture.works`. You can think of these ten tables as two groups of filing cabinets:

**Group A — The Bible & Cross-Reference Library (6 Tables):**
1. **`translations`**: Metadata for each of the 10 Bible versions (name, language, reading direction left-to-right vs. right-to-left, and license info).
2. **`books`**: All 66 canonical books plus the 14 Apocrypha books, their order, and chapter counts.
3. **`verses`**: Every single verse across all 10 translations, indexed for instant word search.
4. **`versification_map`**: A smart translation bridge that aligns chapter and verse numbering differences between the Hebrew Bible and English Bibles (such as Malachi Chapter 3/4 and Psalm headings).
5. **`verse_embeddings`**: Mathematical meaning maps ("vectors") of 5-verse passages so users can search by *concept or theme*, not just exact words.
6. **`scripture_echoes`**: The network of cross-references connecting Old and New Testament passages by Direct Quote, Allusion, Thematic Parallel, or Fulfillment.

**Group B — Each Visitor's Study Workspace (4 Tables):**
7. **`reading_plans`**: The user's active reading schedule (Canonical, Chronological, Balanced OT+NT, or Custom).
8. **`reading_plan_items`**: Each day's assigned chapters and when they were completed.
9. **`passage_tracking`**: Passages flagged by the user with a status (*Studying*, *Revisit*, *Completed*), a priority (*Urgent*, *High*, *Medium*, *Low*), and custom tags (`#covenant`, `#sermon-prep`).
10. **`study_notes`**: The user's personal Markdown notes anchored to any verse or passage.

> **Accounts update (PM decision, 2026-11-25):** Visitors sign in, so the four Group B tables are private to each signed-in visitor rather than shared by one solo user. This subphase still creates all ten tables exactly as written below. [Subphase 1.5](../subphase-1.5-accounts-sign-in-and-per-user-data/README.md) then adds the account tables and the `user_id` ownership columns in a second migration (`002_accounts.sql`).
>
> **Encryption update (PM decision, 2026-11-25):** Everything a visitor types is encrypted in their browser so the site operator cannot read it. [Subphase 1.6](../subphase-1.6-private-encryption-of-visitor-writing/README.md) replaces the plain-text `study_notes.markdown_body`, `passage_tracking.tags`, and `reading_plans.title` columns with encrypted ones in a third migration (`003_encrypted_content.sql`). The `idx_passage_tracking_tags` index below is removed by that migration.

### What You Will See When It Is Done
- A repeatable database setup script (`npm run db:migrate`) and a Docker Compose file (`docker-compose.yml`) so PostgreSQL 16 with `pgvector` can be started with a single command on any machine.
- All 10 tables and their high-speed lookup indexes created and verified in the database.

### PM Acceptance & Sign-Off Checklist
- [ ] Run the database status check: confirm all 10 tables exist and the `vector` and full-text search extensions report active.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 4: *PostgreSQL + pgvector Schema* (Tables 1–6: `translations`, `books`, `verses`, `versification_map`, `verse_embeddings`, `scripture_echoes`).
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 8: *Solo Workspace Data Extensions (UI-Driven Entities)* (Tables 7–10: `reading_plans`, `reading_plan_items`, `passage_tracking`, `study_notes`).

### Target Files to Create
- `docker-compose.yml` (`pgvector/pgvector:pg16` container with persistent volume and healthcheck)
- `db/migrations/001_init_schema.sql` (complete idempotent DDL for all 10 tables and indexes)
- `scripts/migrate.ts` (migration runner executing `db/migrations/*.sql` in transaction order)

### Exact Production SQL DDL (`db/migrations/001_init_schema.sql`)

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. TRANSLATIONS TABLE
CREATE TABLE IF NOT EXISTS translations (
    code VARCHAR(16) PRIMARY KEY, -- e.g., 'en_bsb', 'he_wlc'
    display_name VARCHAR(64) NOT NULL,
    short_code VARCHAR(8) NOT NULL,
    language_code VARCHAR(8) NOT NULL, -- 'en', 'he', 'grc'
    text_direction VARCHAR(3) NOT NULL DEFAULT 'ltr' CHECK (text_direction IN ('ltr', 'rtl')),
    philosophy VARCHAR(32) NOT NULL, -- 'literal', 'balanced', 'readable', 'original'
    testament_scope VARCHAR(16) NOT NULL DEFAULT 'FULL' CHECK (testament_scope IN ('FULL', 'FULL_APOCRYPHA', 'OT', 'NT')),
    license_note TEXT NOT NULL,
    is_default_rag_anchor BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. CANONICAL BOOKS TABLE
CREATE TABLE IF NOT EXISTS books (
    abbrev VARCHAR(8) PRIMARY KEY, -- e.g., 'gn', 'mt'
    display_name VARCHAR(32) NOT NULL,
    canon_section VARCHAR(12) NOT NULL CHECK (canon_section IN ('OT', 'NT', 'APOCRYPHA')),
    canonical_order INT NOT NULL,
    canonical_division VARCHAR(24) NOT NULL DEFAULT 'Law', -- Law, History, Wisdom, Major Prophets, Minor Prophets, Gospels, Church History, Epistles, Apocalypse, Apocrypha
    chronological_era INT NOT NULL DEFAULT 1,
    chapter_count INT NOT NULL
);

-- 3. VERSES TABLE (Relational Text + Full-Text Search)
CREATE TABLE IF NOT EXISTS verses (
    id BIGSERIAL PRIMARY KEY,
    translation_code VARCHAR(16) NOT NULL REFERENCES translations(code) ON DELETE CASCADE,
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    chapter INT NOT NULL,
    verse INT NOT NULL,
    text TEXT NOT NULL,
    search_vector TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', text)) STORED,
    CONSTRAINT unique_verse_per_translation UNIQUE (translation_code, book_abbrev, chapter, verse)
);

CREATE INDEX IF NOT EXISTS idx_verses_lookup
    ON verses (book_abbrev, chapter, verse, translation_code);

CREATE INDEX IF NOT EXISTS idx_verses_fts
    ON verses USING GIN (search_vector);

-- 4. VERSIFICATION MAP TABLE (Cross-Translation Structural Offsets)
CREATE TABLE IF NOT EXISTS versification_map (
    id SERIAL PRIMARY KEY,
    source_translation VARCHAR(16) NOT NULL REFERENCES translations(code) ON DELETE CASCADE,
    source_book VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    source_chapter INT NOT NULL,
    source_verse INT NOT NULL,
    target_book VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    target_chapter INT NOT NULL,
    target_verse INT NOT NULL,
    CONSTRAINT unique_versification_offset UNIQUE (source_translation, source_book, source_chapter, source_verse)
);

CREATE INDEX IF NOT EXISTS idx_versification_lookup
    ON versification_map (source_translation, source_book, source_chapter, source_verse);

-- 5. VERSE EMBEDDINGS TABLE (Vector RAG Storage)
CREATE TABLE IF NOT EXISTS verse_embeddings (
    id BIGSERIAL PRIMARY KEY,
    translation_code VARCHAR(16) NOT NULL REFERENCES translations(code) ON DELETE CASCADE,
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    start_chapter INT NOT NULL,
    start_verse INT NOT NULL,
    end_chapter INT NOT NULL,
    end_verse INT NOT NULL,
    chunk_text TEXT NOT NULL,
    embedding VECTOR(1536) NOT NULL,
    CONSTRAINT unique_embedding_chunk UNIQUE (translation_code, book_abbrev, start_chapter, start_verse, end_chapter, end_verse)
);

CREATE INDEX IF NOT EXISTS idx_verse_embeddings_hnsw
    ON verse_embeddings USING hnsw (embedding vector_cosine_ops);

-- 6. SCRIPTURE ECHOES TABLE (Cross-Reference & Lineage Graph)
CREATE TABLE IF NOT EXISTS scripture_echoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origin_book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    origin_chapter INT NOT NULL,
    origin_verse INT NOT NULL,
    echo_book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    echo_chapter INT NOT NULL,
    echo_verse INT NOT NULL,
    relationship_type VARCHAR(24) NOT NULL DEFAULT 'thematic_parallel'
        CHECK (relationship_type IN ('direct_quote', 'allusion', 'thematic_parallel', 'fulfillment')),
    confidence_score REAL NOT NULL DEFAULT 1.0,
    ai_summary TEXT,
    source VARCHAR(32) NOT NULL DEFAULT 'tsk_public_domain',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(origin_book_abbrev, origin_chapter, origin_verse, echo_book_abbrev, echo_chapter, echo_verse)
);

CREATE INDEX IF NOT EXISTS idx_scripture_echoes_origin
    ON scripture_echoes (origin_book_abbrev, origin_chapter, origin_verse);

CREATE INDEX IF NOT EXISTS idx_scripture_echoes_target
    ON scripture_echoes (echo_book_abbrev, echo_chapter, echo_verse);

-- 7. READING PLANS ENGINE
CREATE TABLE IF NOT EXISTS reading_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    plan_type TEXT NOT NULL CHECK (plan_type IN ('canonical', 'chronological', 'balanced', 'custom')),
    start_date DATE NOT NULL,
    target_end_date DATE NOT NULL,
    daily_chapter_target INT NOT NULL DEFAULT 3,
    include_apocrypha BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. DAILY PLAN ITEM TRACKING
CREATE TABLE IF NOT EXISTS reading_plan_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES reading_plans(id) ON DELETE CASCADE,
    scheduled_date DATE NOT NULL,
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    chapter INT NOT NULL,
    completed_at TIMESTAMPTZ,
    UNIQUE(plan_id, book_abbrev, chapter)
);

CREATE INDEX IF NOT EXISTS idx_reading_plan_items_schedule
    ON reading_plan_items (plan_id, scheduled_date);

-- 9. PASSAGE STATUS & PRIORITY TRACKING (Linear Issue Paradigm)
CREATE TABLE IF NOT EXISTS passage_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    chapter INT NOT NULL,
    verse_start INT NOT NULL,
    verse_end INT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'reading', 'studying', 'revisit', 'completed')),
    priority TEXT NOT NULL DEFAULT 'none' CHECK (priority IN ('urgent', 'high', 'medium', 'low', 'none')),
    tags TEXT[] DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Named so Subphase 1.5 can replace it with a per-visitor uniqueness rule.
    CONSTRAINT uq_passage_tracking_passage UNIQUE(book_abbrev, chapter, verse_start, verse_end)
);

CREATE INDEX IF NOT EXISTS idx_passage_tracking_tags
    ON passage_tracking USING GIN (tags);

-- 10. USER PASSAGE NOTES & AI INSIGHTS
CREATE TABLE IF NOT EXISTS study_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    chapter INT NOT NULL,
    verse_start INT NOT NULL,
    verse_end INT NOT NULL,
    markdown_body TEXT NOT NULL DEFAULT '',
    source_ai_model TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_notes_passage
    ON study_notes (book_abbrev, chapter, verse_start, verse_end);
```

### Guardrails & Non-Negotiables
- Foreign keys between `reading_plan_items`, `passage_tracking`, `study_notes`, `scripture_echoes`, and `books(abbrev)` must enforce referential integrity.
- Migrations must be idempotent (`IF NOT EXISTS`) so running `npm run db:migrate` multiple times never fails or drops data.
- Do not build any endpoint that reads or writes `reading_plans`, `reading_plan_items`, `passage_tracking`, or `study_notes` until Subphase 1.5 has added ownership to them and Subphase 1.6 has replaced their free-text columns with encrypted ones. Without the first, every visitor would share the same rows; without the second, visitors' writing would be stored in readable form.

### Agent Verification Commands (DoD)
```bash
npm run db:migrate && psql "$DATABASE_URL" -c "\dt"
```
