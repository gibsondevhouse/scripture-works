-- 003_verse_layout.sql — how the Berean Standard Bible is set on the page in Read mode.
--
-- One row for each BSB verse at which some structure starts: a paragraph, a poetry or list line,
-- a blank line between stanzas, a section heading, or a psalm's title. Verses that simply run on
-- have no row. Seeded by scripts/seed-layout.ts from the publisher's USFM (pinned by SHA-256 in
-- src/lib/server/corpus-allowlist.ts). The verse text itself stays in `verses`, unchanged: a verse
-- set over several lines is cut at character offsets into that text (`breaks`).

CREATE TABLE IF NOT EXISTS verse_layout (
    translation_code VARCHAR(16) NOT NULL REFERENCES translations(code) ON DELETE CASCADE,
    book_abbrev VARCHAR(8) NOT NULL REFERENCES books(abbrev) ON DELETE CASCADE,
    chapter INT NOT NULL,
    verse INT NOT NULL,
    -- The block this verse opens, or NULL when the verse continues the block before it:
    --   p paragraph · m paragraph without first-line indent · pc centred line
    --   q poetry line · qr poetry line set to the right · li list line · d psalm title
    block VARCHAR(2) CHECK (block IN ('p', 'm', 'pc', 'q', 'qr', 'li', 'd')),
    -- Indent level of a poetry or list line (USFM \q1/\q2, \li1/\li2).
    indent SMALLINT CHECK (indent IN (1, 2)),
    -- A blank line before this verse's block, as between the stanzas of a psalm (USFM \b).
    stanza_break BOOLEAN NOT NULL DEFAULT FALSE,
    -- Section headings set above this verse, in order (USFM \ms, \s1, \s2, and the acrostic letters \qa).
    headings TEXT[],
    -- The psalm's title (USFM \d), which opens verse 1 in English numbering; then block = 'd'.
    psalm_title TEXT,
    -- Blocks that start later inside this verse: [{"at": <character offset into verses.text>,
    -- "block": ..., "indent"?: 1|2, "stanza"?: true, "headings"?: [...]}], in order.
    breaks JSONB,
    PRIMARY KEY (translation_code, book_abbrev, chapter, verse),
    CONSTRAINT verse_layout_indent_only_on_lines CHECK (indent IS NULL OR block IN ('q', 'li')),
    CONSTRAINT verse_layout_title_opens_verse CHECK ((psalm_title IS NOT NULL) = (block IS NOT DISTINCT FROM 'd')),
    CONSTRAINT verse_layout_breaks_is_list CHECK (breaks IS NULL OR jsonb_typeof(breaks) = 'array')
);

-- Public Bible data: readable by both app roles, writable by neither (see 002_roles.sql).
GRANT SELECT ON verse_layout TO sw_app_read, sw_app_write;
