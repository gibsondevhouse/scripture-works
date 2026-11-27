# Subphase 1.3: Deterministic 10-File Safe Corpus Seeder & Versification Map

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Done (2026-11-27) — `scripts/fetch-data.ts`, `scripts/seed-bible.ts`, `scripts/seed-layout.ts`, `src/lib/server/corpus-allowlist.ts`, `corpus-text.ts`, `usfm.ts`, and `versification.ts` are implemented and tested.  
**Prerequisites:** Subphase 1.2  
**Unlocks:** Subphase 1.4 and Phase 2 Multi-Version Reader

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase builds the automated importer (`scripts/seed-bible.ts`) that loads our **10 legally approved Bible translations** into the database—and strictly blocks any unapproved or copyrighted file from ever sneaking in.

Why is this strict guard so important?
- **100% Commercial & Legal Safety:** Many Bible translations (like NIV, ESV, NLT, or NASB) are strictly copyrighted and cannot be self-hosted or processed by AI without expensive commercial contracts. Our script enforces a hard allowlist of **only** the 10 verified public-domain and open-license datasets from `thiagobodruk/bible`.
- **Automatic Data Cleaning:** Several raw Bible data files have hidden formatting characters (UTF-8 Byte Order Marks) or slightly different book labels. Our script cleans those automatically.
- **Hebrew-to-English Verse Alignment (`versification_map`):** In the Hebrew Old Testament (`he_wlc`), the book of Malachi has 3 chapters instead of 4 (English Chapter 4 is part of Chapter 3 in Hebrew), and many Psalms count the musical title as Verse 1. Our importer populates the mapping table so when a reader opens English and Hebrew side by side, the verses line up accurately.

### What You Will See When It Is Done
- Running `npm run db:seed:corpus` downloads/reads the 10 approved JSON files, validates every book and chapter count, inserts over 260,000 verses into PostgreSQL in under 10 seconds, and prints a clean verification summary table.

### PM Acceptance & Sign-Off Checklist
- [ ] Review the output of the seeding command: confirm **exactly 10 translations** are listed (`BSB`, `WEB`, `KJV`, `KJVA`, `ASV`, `YLT`, `DARBY`, `DRA`, `he_wlc`, `grc_grctr`).
- [ ] Verify the safety check: if an extra unapproved file (e.g., `en_niv.json`) is placed in the data folder, the script logs that it was rejected/skipped and does not ingest it.
- [ ] Check book counts: full English Bibles show 66 books, `KJVA` shows 80 books (66 + 14 Apocrypha), `he_wlc` shows 39 Old Testament books, and `grc_grctr` shows 27 New Testament books.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 Product & Data Architecture (Safe Corpus)` — Sections 2, 3, and 5:
  - **Strict 10-File Allowlist:**
    1. `en_bsb.json` — Berean Standard Bible (`BSB`, 66 books, LTR, `balanced`, `FULL`, `is_default_rag_anchor = true`)
    2. `en_web.json` — World English Bible (`WEB`, 66 books, LTR, `readable`, `FULL`)
    3. `en_kjv.json` — King James Version (`KJV`, 66 books, LTR, `literal`, `FULL`)
    4. `en_kjva.json` — KJV with Apocrypha (`KJVA`, 80 books, LTR, `literal`, `FULL_APOCRYPHA`)
    5. `en_asv.json` — American Standard Version (`ASV`, 66 books, LTR, `literal`, `FULL`)
    6. `en_ylt98.json` — Young's Literal Translation (`YLT`, 66 books, LTR, `literal`, `FULL`)
    7. `en_darby.json` — Darby Bible Translation (`DARBY`, 66 books, LTR, `literal`, `FULL`)
    8. `en_dra.json` — Douay-Rheims American 1899 (`DRA`, 66 books, LTR, `literal`, `FULL`)
    9. `he_wlc.json` — Westminster Leningrad Codex (`he_wlc`, 39 books, RTL, `original`, `OT`)
    10. `grc_grctr.json` — Textus Receptus (`grc_grctr`, 27 books, LTR, `original`, `NT`)
  - **Parser Safeguards:**
    1. Strip leading UTF-8 BOM (`raw.replace(/^\uFEFF/, '')`) prior to `JSON.parse()`.
    2. Resolve book display name via `book.name ?? book.book` and normalize `book.abbrev.toLowerCase()`.
    3. Validate expected book counts per file (`66`, `80`, `39`, `27`) before committing transaction.
    4. Batch parameterized upserts (`INSERT ... ON CONFLICT DO UPDATE`) chunked at `1,000` rows per batch (<10s total runtime).

### Target Files to Create
- `scripts/seed-bible.ts` (deterministic corpus ingestion and `versification_map` builder)
- `src/lib/server/corpus-allowlist.ts` (exported constant & validator for the 10 approved translation descriptors and 80 canonical/apocryphal book definitions)

### Technical Implementation Details
1. **Canonical Book Registry (`80` Books):**
   - Books `1..39`: `canon_section = 'OT'`, mapped to divisions (`Law`, `History`, `Wisdom`, `Major Prophets`, `Minor Prophets`).
   - Books `40..66`: `canon_section = 'NT'`, mapped to divisions (`Gospels`, `Church History`, `Epistles`, `Apocalypse`).
   - Books `67..80` (from `en_kjva.json`): `canon_section = 'APOCRYPHA'`, `canonical_division = 'Apocrypha'`.
2. **Versification Map Population (`versification_map`):**
   - Explicitly map `he_wlc` Malachi Chapter 3:19–24 to English Malachi Chapter 4:1–6 (and reverse lookup), plus Psalms superscription offsets where `he_wlc` chapter verse count exceeds `en_bsb` by 1.

### Guardrails & Non-Negotiables
- **NEVER** ingest any file not present in `ALLOWED_FILES`. Throw or explicitly skip and log a warning if unauthorized files exist in the corpus directory.
- Do not strip Hebrew vowel points (*niqqud*) or cantillation marks during ingestion—store the full pointed Unicode text in `verses.text` so client-side CSS/JS toggles can dynamically show or hide them.

### Agent Verification Commands (DoD)
```bash
npm run db:seed:corpus
psql "$DATABASE_URL" -c "SELECT code, short_code, testament_scope, (SELECT COUNT(*) FROM verses v WHERE v.translation_code = t.code) AS verse_count FROM translations t ORDER BY code;"
```
