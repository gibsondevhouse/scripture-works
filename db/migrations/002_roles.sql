-- 002_roles.sql — least-privilege roles for the running web app (PS-20; Subphase 1.5, Build Plan step 1).
--
-- Two group roles that cannot log in by themselves. At deploy time (Subphase 6.3) each gets one
-- login user, and the app is given those two addresses:
--
--   sw_app_read   APP_DATABASE_URL         the reader: SELECT on the public Bible tables only
--   sw_app_write  APP_WRITE_DATABASE_URL   sign-in and saved visitor data: read and write rows
--
-- Neither role can create, alter or drop anything. Migrations keep running as the owner role.
-- A later migration that adds a table grants on it in the same file that creates it.
-- Safe to re-run.

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sw_app_read') THEN
        CREATE ROLE sw_app_read NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sw_app_write') THEN
        CREATE ROLE sw_app_write NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
    END IF;
END
$$;

-- Nobody but the owner creates objects in the schema (already the default from PostgreSQL 15).
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO sw_app_read, sw_app_write;

-- The public Bible: readable by both, writable by neither.
GRANT SELECT ON translations, books, verses, versification_map, verse_embeddings, scripture_echoes
    TO sw_app_read, sw_app_write;

-- Visitors' saved data: rows only, and only for the writer.
-- No endpoint writes these until Subphase 1.5 adds ownership columns in 003_accounts.sql.
GRANT SELECT, INSERT, UPDATE, DELETE ON reading_plans, reading_plan_items, passage_tracking, study_notes
    TO sw_app_write;

-- The migration ledger stays out of reach of both.
REVOKE ALL ON schema_migrations FROM sw_app_read, sw_app_write;
