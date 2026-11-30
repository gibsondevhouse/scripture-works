# Phase 1: Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
Phase 1 builds the engine room of `scripture.works`. Before we can build the 3-pane reading screen, reading plans, or Scripture Echoes charts, the application needs two foundational layers:
1. **The Web Application Framework (SvelteKit 5 + CSS design tokens):** This transforms the project from a single static HTML file into a real, high-speed web application loaded with our official colors, fonts, and layout system.
2. **The Self-Hosted Bible Database (PostgreSQL 16 + Safe 10-Translation Corpus):** Most Bible apps rely on third-party Bible APIs that charge fees, impose strict rate limits, forbid offline caching, and restrict how verses can be compared. Our architecture eliminates all external dependencies by loading **10 verified public-domain and open-license Bible texts** (including the modern Berean Standard Bible, World English Bible, King James Version + Apocrypha, Young's Literal Translation, Hebrew Westminster Leningrad Codex, and Greek Textus Receptus) plus public-domain cross-references directly into our own PostgreSQL database.

### Subphases in Phase 1
1. **[Subphase 1.1: SvelteKit 5 (Runes), TypeScript & Design Token Scaffold](./subphase-1.1-sveltekit-5-and-tailwind-scaffold/README.md)**
2. **[Subphase 1.2: PostgreSQL 16 + `pgvector` Full 10-Table Schema Migration](./subphase-1.2-postgresql-16-and-pgvector-schema/README.md)**
3. **[Subphase 1.3: Deterministic 10-File Safe Corpus Seeder & Versification Map](./subphase-1.3-deterministic-corpus-seeder/README.md)**
4. **[Subphase 1.4: Cross-Reference (`scripture_echoes`) & Vector RAG Embedding Pipeline](./subphase-1.4-cross-reference-and-vector-seeding/README.md)**
5. **[Subphase 1.5: Accounts, Sign-In & Per-User Study Data](./subphase-1.5-accounts-sign-in-and-per-user-data/README.md)** — added after the PM decision of 2026-11-25 that visitors sign in; keeps each visitor's plans, tracking, and notes private to them.
6. **[Subphase 1.6: Private Encryption of Everything a Visitor Writes](./subphase-1.6-private-encryption-of-visitor-writing/README.md)** — added after the PM decision of 2026-11-25 that the site operator must not be able to read visitors' notes; encrypts notes, tags, and plan titles in the visitor's browser.

---

## 2. Phase 1 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 1 to Phase 2, the Project Manager can verify:
- [x] The application starts up cleanly on a local development URL (`http://localhost:5173`) and serves the Atlas home page at `/` while exposing the live `/app` workspace route.
- [x] The database seeding command finishes in under 10 seconds and reports that **all 10 approved Bible translations** (and zero unauthorized files) are loaded.
- [x] A quick test query returns Genesis 1:1 and John 3:16 across English, Hebrew, and Greek, confirms that Hebrew chapter/verse differences (like Malachi 3 vs. 4) are mapped accurately, and shows thousands of cross-reference echoes ready for visualization.
- [ ] Signing in works both with Google and with an emailed one-time code; two different accounts show two separate, empty workspaces, and the account isolation tests from Subphase 1.5 pass.
- [ ] A test value encrypted in the browser and saved cannot be found by searching the raw database, unlocks with the passphrase on a second device, and the encryption tests from Subphase 1.6 pass.

---

## 3. Build Status (2026-11-25)

The app project now exists. It was started ahead of the database work because the PM asked for a landing page made of real app screens.

**Built**
- **1.1 Scaffold:** SvelteKit 3 with Svelte 5 runes, TypeScript, the Node adapter, and Vitest, at the project root (Tailwind CSS 4 was part of the scaffold until 2026-11-30, see Subphase 1.1). Brand tokens are in `src/lib/styles/foundation.css`; all five brand typefaces (Inter, Newsreader, Frank Ruhl Libre, Gentium Plus, JetBrains Mono) are self-hosted from `static/fonts/` with their licences (Privacy & Security Standard, PS-7).
- **Screens, built early from Phases 2–4, running on sample data:** the three-pane workspace (`src/lib/components/workspace/`), the synchronized multi-column reader with Hebrew vowel-point and cantillation controls and the verse comparison cards (`src/lib/components/reader/`), the reading plan dashboard with a working rebalance (`src/lib/components/plans/`), and the Scripture Echoes timeline (`src/lib/components/echoes/`).
- **Routes:** `/` is the landing page, composed from those components; `/app` is the reader preview.
- **Design record and reviews:** `DESIGN.md` and `.impeccable/design.json` record the system as built. An independent finish review ran three times and a motion review twice. Seven of the finish review's eight fixes were scored resolved. The eighth (how the marked words first appear) was still open at its third verdict; it has since been corrected the way that verdict asked (the words rest marked, and draw in only when a verse is chosen) and checked against new captures, but not re-scored. The motion review's verdict was ship. **The PM accepted the page as it stands on 2026-11-25**, without a fourth review pass.
- **Logic with unit tests:** word-level verse comparison (`src/lib/diff.ts`), Hebrew mark stripping (`src/lib/hebrew.ts`), and the reading-plan schedule and rebalance (`src/lib/plan.ts`). `npm run check` and `npm test` pass.
- **Sample passages** (`src/lib/data/passages.ts`): Genesis 1:1–5, Psalm 23, Isaiah 40:3–8 and John 1:1–5 in BSB, KJV, YLT, Hebrew WLC and Greek TR, extracted from the corpus source named in Subphase 1.3.

**Built later the same day: the database and data pipeline (1.2–1.4)**
- **1.2 Database:** `docker-compose.yml` runs PostgreSQL 16 with `pgvector` 0.8.7 on `127.0.0.1:5433` (5433 because a Homebrew PostgreSQL already uses 5432 on the development Mac). `db/migrations/001_init_schema.sql` is the specification's DDL with two marked additions: an `embedding_model` column on `verse_embeddings`, so vectors from different models are never compared, and a reverse-lookup index on `versification_map`. `scripts/migrate.ts` applies migrations in order, records a checksum for each, and refuses to re-run an edited one.
- **1.3 Corpus:** `npm run data:fetch` downloads the ten approved files from one pinned commit of `thiagobodruk/bible` and checks each against a SHA-256 digest (`src/lib/server/corpus-allowlist.ts`). `npm run db:seed:corpus` rejects any other file unread (tested with a planted `en_niv.json`), validates book and chapter counts, cleans conversion damage without changing wording (`src/lib/server/corpus-text.ts`), and loads 285,775 verses in about 8 seconds. Hebrew text is stored exactly as supplied, marks and mark order included.
- **Verse alignment:** `src/lib/server/versification.ts` maps 1,947 Hebrew verses to English numbering: the 62 psalm titles, Malachi 3:19–24, and 36 other chapter-boundary shifts (Genesis 32, Exodus 8, Joel 3, and so on). The seeder checks every Hebrew verse lands on a real English verse before writing.
- **1.4 Echoes:** `npm run db:seed:echoes` loads the OpenBible.info cross-references with at least 5 reader votes, stores each link earliest passage first, and classifies it: 550 direct quotes, 633 fulfillments, 5,567 allusions, 135,651 thematic parallels. 74 curated, well-known New Testament uses of the Old Testament always win (`src/lib/server/crossrefs.ts`). Isaiah 40:3 returns Matthew 3:3, Mark 1:3, Luke 3:4 and John 1:23 as quotes; Isaiah 53:5 returns 1 Peter 2:24.
- **1.4 Search vectors:** `npm run db:seed:embeddings` builds 7,923 five-verse BSB windows (1-verse overlap, none crossing a chapter). Without a key it uses an offline word-match vector (`hash-bow-v1`, `src/lib/server/embeddings.ts`); with `GEMINI_API_KEY` it uses Gemini at 1,536 dimensions.
- **Checks:** 21 new unit tests; `npm test`, `npm run check` (now also covering `scripts/`), `npm run build` and `npm audit --omit=dev` pass. The Definition-of-Done queries in 1.2, 1.3 and 1.4 return the expected results.

**To run it locally:** `colima start` (Docker), then `npm run db:up && npm run data:fetch && npm run db:migrate && npm run db:seed`. Copy `.env.example` to `.env` first.

**Not built**
- Accounts (1.5) and encryption (1.6). The screens still run on the four sample passages and one sample plan, and nothing is saved; no page reads the database yet.
- The command palette, the study queue screen, the family-tree view, notes, and the assistant (later phases).
- The production security headers (Subphase 6.3). `src/app.html` and the components avoid inline styles so a strict policy needs no exceptions.
- The held early-access form from the static page has not been ported.

**Findings from Subphases 1.3 and 1.4**
- *Resolved:* `en_web.json` carries 39 footnote fragments (`God " (Elohim).`) and spaces before nearly every punctuation mark; `en_bsb.json` has 59 stray `[’’]` marks; KJV, ASV, YLT and Darby have stray spaces. The seeder removes all of these. The words supplied in brackets in YLT (`[is]`) are part of that translation and are kept.
- **Open — the Hebrew text is missing Joel chapter 4.** `he_wlc.json` stops at Hebrew Joel 3 (21 verses short of the standard Westminster Leningrad Codex count of 23,213). In the reader, English Joel 3 will have no Hebrew beside it. The seeder reports the gap on every run. Fixing it needs a second public-domain WLC source for that chapter. *PM to decide whether to source it before launch.*
- **Open — the Douay-Rheims uses different numbering.** It follows the Latin Vulgate: its Psalm 22 is everyone else's Psalm 23, and 214 chapters have different verse counts. Side by side with other translations it will be misaligned until a Vulgate-to-English map is built (not in any subphase). *PM to decide: build the map, or leave DRA out of side-by-side reading in v1.*
- **Open — the cross-references need a credit line.** The OpenBible.info dataset is licensed CC BY, so the site must credit it (for example on an "About the texts" or credits page). The plan called these references public domain; they are not. The same page must also credit Theographic Bible Metadata (Robert Rouse, CC BY-SA 4.0), the source of the Chronological reading plan's order (Subphase 3.1), naming the chronologies it follows (Floyd Nolen Jones; Ussher, via Torrey's Treasury of Scripture Knowledge).
- *Note:* the 1.4 checklist lists Acts 8:32–35 under Isaiah 53:5. Acts 8:32–33 quotes Isaiah 53:7–8, so those edges are stored on 53:7 and 53:8.
- *Note for Phase 2:* if Gemini vectors are used for search, every visitor's search words would have to be sent to Google to be compared. The offline vectors keep search on `scripture.works` (PS-7). The choice should be made before the `⌘K` search is built.
