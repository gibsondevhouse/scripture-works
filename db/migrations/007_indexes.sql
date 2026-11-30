-- 007_indexes.sql — indexes for the queries the app actually runs (CC-001-34). Safe to run again.

-- listNotes(): a visitor's most recently changed notes.
CREATE INDEX IF NOT EXISTS idx_study_notes_user_updated
    ON study_notes (user_id, updated_at DESC);

-- rebalancePlan() / reschedulePlan(): a plan's unread items in plan order.
CREATE INDEX IF NOT EXISTS idx_reading_plan_items_unread
    ON reading_plan_items (plan_id, position)
    WHERE completed_at IS NULL;

-- getPlanSchedule(), Today and Upcoming: a plan's items by day, in plan order. Covers every
-- lookup the older (plan_id, scheduled_date) index served, so that one goes.
CREATE INDEX IF NOT EXISTS idx_reading_plan_items_plan_date_position
    ON reading_plan_items (plan_id, scheduled_date, position);
DROP INDEX IF EXISTS idx_reading_plan_items_schedule;

-- getAllBookProgressCounts() / getBookProgress(): chapters a visitor has marked read.
CREATE INDEX IF NOT EXISTS idx_passage_tracking_chapters_read
    ON passage_tracking (user_id, book_abbrev, chapter)
    WHERE verse_start = 0 AND verse_end = 0 AND status = 'completed';

-- (user_id) is the leading column of idx_reading_plans_user_status (006), so this adds nothing.
DROP INDEX IF EXISTS idx_reading_plans_user;

-- verse_embeddings keeps its one HNSW index for now: every stored vector is en_bsb with a single
-- model, so the (translation_code, embedding_model) filter discards nothing. When a second
-- translation or model is embedded, add a partial HNSW index per pair searched.
