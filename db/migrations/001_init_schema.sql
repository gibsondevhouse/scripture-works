-- 001_init_schema.sql — Subphase 1.2: the ten-table schema.
-- Taken verbatim from the Subphase 1.2 specification, with two additions marked "Added":
--   * verse_embeddings.embedding_model, so vectors from different models are never compared
--     with each other (the seeder builds offline vectors without a key, Gemini vectors with one).
--   * idx_versification_target, for English-to-Hebrew (reverse) verse alignment lookups.
-- Idempotent: safe to run more than once. Per-visitor ownership arrives in 002 (Subphase 1.5)
-- and encrypted free text in 003 (Subphase 1.6); no endpoint may touch tables 7-10 before then.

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

-- Added: reverse lookup (English reference -> Hebrew reference).
CREATE INDEX IF NOT EXISTS idx_versification_target
    ON versification_map (source_translation, target_book, target_chapter, target_verse);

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
    -- Added: which model produced the vector ('hash-bow-v1' offline fallback, or a Gemini model id).
    embedding_model VARCHAR(64) NOT NULL DEFAULT 'hash-bow-v1',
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
