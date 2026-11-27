-- 005_encrypted_content.sql — Subphase 1.6: client-side encrypted free text & wrapped user keys (PS-24..PS-29).

CREATE TABLE IF NOT EXISTS user_keys (
    user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    kdf_algorithm TEXT NOT NULL,            -- 'PBKDF2-HMAC-SHA-256'
    kdf_iterations INT NOT NULL,
    kdf_salt TEXT NOT NULL,                 -- base64url
    wrapped_key_passphrase TEXT NOT NULL,   -- sw1. envelope
    recovery_salt TEXT NOT NULL,            -- base64url
    wrapped_key_recovery TEXT NOT NULL,     -- sw1. envelope
    key_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON user_keys TO sw_app_write;

-- Free text becomes ciphertext; plain-text columns are removed.
ALTER TABLE study_notes      DROP COLUMN IF EXISTS markdown_body;
ALTER TABLE study_notes      ADD COLUMN IF NOT EXISTS body_enc TEXT NOT NULL;

ALTER TABLE passage_tracking DROP COLUMN IF EXISTS tags;
ALTER TABLE passage_tracking ADD COLUMN IF NOT EXISTS tags_enc TEXT;

ALTER TABLE reading_plans    DROP COLUMN IF EXISTS title;
ALTER TABLE reading_plans    ADD COLUMN IF NOT EXISTS title_enc TEXT;
