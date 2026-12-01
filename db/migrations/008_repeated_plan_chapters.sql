-- 008_repeated_plan_chapters.sql — a plan may read the same chapter more than once.
--
-- Fixed library calendars such as M'Cheyne's (src/lib/data/mcheyne.ts) read the New Testament
-- and the Psalms twice in a year, so a plan can hold two items for one chapter. Items are told
-- apart by position; marking a chapter read completes the first unread reading of it in each plan
-- (src/lib/server/progress.ts).

ALTER TABLE reading_plan_items
    DROP CONSTRAINT IF EXISTS reading_plan_items_plan_id_book_abbrev_chapter_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_reading_plan_items_position
    ON reading_plan_items (plan_id, position);

CREATE INDEX IF NOT EXISTS idx_reading_plan_items_chapter
    ON reading_plan_items (plan_id, book_abbrev, chapter);
