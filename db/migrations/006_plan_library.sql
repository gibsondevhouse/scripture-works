-- 006_plan_library.sql — Phase 3: a reader can keep several reading plans, from the library or
-- built by hand, and choose which days of the week each one is read.
--
-- * status replaces is_active: 'active' plans appear under Today; 'paused' ones wait. A plan is
--   finished when every item is complete, so that is computed, not stored.
-- * template_id names the library plan it was started from (src/lib/plans/catalog.ts);
--   NULL means the reader built it. plan_type stays the chapter order.
-- * read_days is a weekday bitmask, Sunday = 1 … Saturday = 64; 127 is every day.
-- Plan titles stay encrypted in title_enc (Subphase 1.6).

ALTER TABLE reading_plans
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'paused'));

-- Only while is_active still exists, so the file can run again after it has been dropped.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = current_schema()
                  AND table_name = 'reading_plans'
                  AND column_name = 'is_active') THEN
        UPDATE reading_plans SET status = CASE WHEN is_active THEN 'active' ELSE 'paused' END;
    END IF;
END
$$;

DROP INDEX IF EXISTS uq_reading_plans_one_active_per_user;
ALTER TABLE reading_plans DROP COLUMN IF EXISTS is_active;

ALTER TABLE reading_plans
    ADD COLUMN IF NOT EXISTS template_id TEXT
        CHECK (template_id IS NULL OR template_id ~ '^[a-z0-9-]{1,48}$');

ALTER TABLE reading_plans
    ADD COLUMN IF NOT EXISTS read_days SMALLINT NOT NULL DEFAULT 127
        CHECK (read_days BETWEEN 1 AND 127);

CREATE INDEX IF NOT EXISTS idx_reading_plans_user_status
    ON reading_plans (user_id, status);

-- An item's place in its plan, so a day's chapters read in plan order (ids are random).
ALTER TABLE reading_plan_items ADD COLUMN IF NOT EXISTS position INT;

UPDATE reading_plan_items i
   SET position = n.rn
  FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY plan_id ORDER BY scheduled_date, id) - 1 AS rn
          FROM reading_plan_items) n
 WHERE n.id = i.id AND i.position IS NULL;

ALTER TABLE reading_plan_items ALTER COLUMN position SET NOT NULL;
