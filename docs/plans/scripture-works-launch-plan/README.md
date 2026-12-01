# scripture.works — Master Phased Launch Plan

**Status:** Active Execution Blueprint  
**Created:** 2026-11-25  
**Target Domain:** `https://scripture.works`  
**Authoritative Source Specifications (Google Drive — `Scripture Workspace`):**
1. **v1 Product & Data Architecture (Safe Corpus)** (`02 - Architecture & Data` · Doc ID: `15FLRukohvK2tla2u9KCXGFTcb6PL1A1uDOqhHeRMruA`)
2. **Brand Identity — scripture.works** (`03 - UI & Design` · Doc ID: `1DrLvnFlYaTb_bmR-e0c1e4e-cwApLyLQwwHswpAqeSc`)
3. **v1 UI/UX Specification (Solo Bible Workspace)** (`03 - UI & Design` · Doc ID: `1EhvWaG_FEL1w0ZILCYjKr70fGFP4zdoIDxIKrdEmhBw`)
4. **Local Design Audit:** `.impeccable/critique/2026-11-24T10-36-02Z__index-html.md`

---

## How to Use This Plan (Dual-Audience Guide)

Every Phase and Subphase folder in this plan is written for **two audiences working side by side**:

1. **For the Project Manager (No Dev Experience Required):**
   - **What We Are Building & Why It Matters:** Plain-English explanation of the user problem and product value without technical jargon.
   - **What You Will See (Visual & Interactive Outcome):** Concrete description of what appears on screen when the step is finished.
   - **PM Acceptance & Sign-Off Checklist:** Simple, non-technical verification steps you can test in a browser or ask to see demonstrated before marking the subphase complete.
   - **Dependencies & Blockers:** What must be finished before starting, and what this step unlocks next.

2. **For the Coding Agent (Specification-Driven Engineering):**
   - **Authoritative Spec Citations:** Exact rules, tokens, schemas, and behaviors extracted from the three Google Drive specifications and the `.impeccable` critique.
   - **Target Files, Routes & Database Objects:** Exact file paths, SvelteKit 5 routes, component names, and PostgreSQL tables touched.
   - **Technical Implementation Blueprint:** Concrete code architecture (Svelte 5 Runes, SQL DDL, regexes, CSS tokens, algorithms, API payloads).
   - **Non-Negotiable Guardrails & Agent Verification Commands:** Strict boundaries (e.g., 10-file safe corpus allowlist, 4.5:1 contrast floor, zero streak-guilt copy, client-only BYOK key storage) and exact CLI commands to verify completion.

---

## Four Equal Priorities

By PM decision (2026-11-25), four qualities carry equal weight in every phase. A subphase is finished only when it meets all four:

1. **Privacy** — visitors' saved study data and their Gemini key are protected, and the product collects the minimum.
2. **Security** — no visitor can reach another's data, and the site resists the common attacks.
3. **Presentation** — the design, typography, and accessibility bar set by the brand and the design critique.
4. **Stability** — the site stays up, fails calmly, and can be restored from backup.

Privacy and security are specified in the **[Privacy & Security Standard](./privacy-and-security-standard/README.md)** (rules `PS-1` to `PS-31`). It binds every phase and subphase, including ones that do not mention it. A failed rule blocks a release exactly as a P0 design finding does.

**The access rule:** anyone can visit and use the app. Anything that saves — notes, highlights, reading plans, tracking, tags — is available only after sign-in.

**The encryption rule:** everything a visitor types is encrypted in their own browser before it is saved, with a passphrase only they know. The people who run the site cannot read it, and cannot reset a lost passphrase.

---

## Decisions Made After the Source Specifications

The three Google Drive specifications describe a solo, single-user workspace and have not been updated since these decisions. Where they conflict with this table, the table wins.

| Date | Decision | Where it lands in this plan | Status |
| :-- | :-- | :-- | :-- |
| 2026-11-25 | Visitors sign in with an account. Reading plans, tracking, and notes are private to each visitor. | New [Subphase 1.5](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.5-accounts-sign-in-and-per-user-data/README.md); ownership rules in Subphases 3.1–3.4; isolation tests in 6.1; launch steps in 6.3; revised notes answer in 0.3 | **Decided by PM** |
| 2026-11-25 | Visitors can sign in two ways: with Google, or by email. | Subphase 1.5; Privacy & Security Standard PS-30 and PS-31; email setup and DNS records in Subphase 6.3; tests in 6.1 | **Decided by PM** |
| 2026-11-25 | Email sign-in uses a one-time 6-digit code, not a password. The site stores no passwords. | Subphase 1.5 | **Decided by PM** |
| 2026-11-25 | The same email address is one account, whether reached by Google or by email code. | Subphase 1.5 | **Decided by PM** |
| 2026-11-25 | Sign-in emails are sent through Resend with all tracking off. | Subphases 1.5 and 6.3 | **Decided by PM** |
| 2026-11-25 | The first thing a signed-in visitor can save is reading progress (chapters marked read, and one reading plan). It contains no typed text, so it ships right after sign-in without waiting for encryption; notes follow Subphase 1.6. | Subphase 1.5, Build Plan step 6; the plan generators from Subphase 3.1 are pulled forward | **Decided by PM** |
| 2026-11-25 | The landing site and the reader are kept apart: separate route groups, layouts and stylesheets, full page loads between them, product shots on the landing page, and a `/login` door. | Project README; Subphase 1.5, Build Plan | **Decided by PM** |
| 2026-11-25 | Anyone can visit and use the app. Notes, highlights, and everything else that saves are available only after sign-in. | Subphase 1.5; Privacy & Security Standard, PS-1 | **Decided by PM** |
| 2026-11-25 | Privacy and security are paramount, equal in weight to presentation and stability. | [Privacy & Security Standard](./privacy-and-security-standard/README.md); release gates in Subphases 6.1 and 6.3; self-hosted fonts in Subphase 1.1 and the Phase 0 exit gate | **Decided by PM** |
| 2026-11-25 | Visitors' notes are encrypted so that even the site operator cannot read them. | New [Subphase 1.6](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.6-private-encryption-of-visitor-writing/README.md); Privacy & Security Standard PS-24 to PS-29; Subphases 3.1, 3.4, 5.2, 5.3; tests in 6.1; revised notes answer in 0.3 | **Decided by PM** |
| 2026-11-25 | Encryption covers every free-text field a visitor types (note text, tags, plan titles). Passage references, status, priority, dates, and plan schedules stay readable so the app can compute with them. | Subphase 1.6 | Default — awaiting PM confirmation |
| 2026-11-25 | The key is protected by a passphrase the visitor chooses plus a one-time recovery code. Losing both loses the encrypted writing permanently. | Subphase 1.6 | Default — awaiting PM confirmation |
| 2026-11-25 | "Semantic search over personal notes" (listed in Subphase 5.2) cannot run on the server once notes are encrypted. | Subphase 5.2 guardrail | Open — PM to decide: browser-only, or leave out of v1 |
| 2026-11-25 | Saved highlights are named in the access rule but are not yet a feature in any phase. | Not scheduled | Open — PM to decide whether to add them to v1 |
| 2026-11-25 | Hosting is Render (Node web service plus PostgreSQL 16 with `pgvector`). The domain stays registered at Squarespace. | Subphase 6.3 | Recommended default — awaiting PM confirmation |
| 2026-11-25 | The landing page's early-access email form is built but held until the site's own sign-up endpoint exists. | Phase 0 build status; `assets/site.js` | **Decided by PM** |
| 2026-11-25 | Fonts are downloaded once and served from the site; the landing page uses the Brand Identity typefaces. | Phase 0 build status; `assets/fonts/` | **Decided by PM** |
| 2026-11-25 | The landing page shows the real product, the way Linear's does: actual app screens as working components, not descriptions. The app itself is being built now and the landing page is made from its components. Screens chosen: reader workspace, reading plan dashboard, Scripture Echoes. | `PRODUCT.md`; `src/`; Phase 1 build status. The static page from Phase 0 is superseded (see the first commit in git history). | **Decided by PM** |
| 2026-11-25 | The Hebrew source file is missing Joel chapter 4 (English Joel 3). Source a second public-domain copy of that chapter, or launch with the gap. | Phase 1 build status | Open — PM to decide |
| 2026-11-25 | The Douay-Rheims follows Latin (Vulgate) numbering, so it misaligns side by side. Build a numbering map, or keep DRA out of side-by-side reading in v1. | Phase 1 build status | Open — PM to decide |
| 2026-11-25 | The cross-references come from OpenBible.info under CC BY, not the public domain, so the site credits them. | Phase 1 build status; credits page to be added before launch | Required by the licence |
| 2026-11-25 | Search vectors are built offline on the server, so visitors' search words never go to Google. Gemini vectors remain available at seeding time but would require sending search words to Google. | Subphase 1.4; Phase 2 search | Recommended default — awaiting PM confirmation |
| 2026-11-27 | The product-shot landing page is scrapped. `/` becomes a home page that measures the Bible from its own text (books to scale, reading time, links between books, one verse across translations, counted facts), written for readers and the curious. | `src/routes/(site)/+page.svelte`, `src/lib/server/atlas.ts`; the old page is in the first commit in git history | **Decided by PM** |
| 2026-11-27 | The Chronological plan's chapter order is derived from Theographic Bible Metadata (CC BY-SA 4.0), whose dates follow Floyd Nolen Jones and Ussher. The derived order file shares that licence and the site credits it; no other code is affected. No openly licensed ready-made chronological plan exists; the well-known ones (Blue Letter Bible, BibleGateway/Sanford, Guthrie) are copyrighted. | Subphase 3.1; `scripts/derive-chronology.ts`, `src/lib/data/chronological-order.ts`; credits page before launch | Required by the licence |
| 2026-11-27 | Reading plans follow bible.com's layout: a library of plans, a page for each plan, the reader's own plans, and a builder for custom plans. Several plans can run at once, each with its own reading days. | Phase 3 build status; migration 006 | Requested by PM |
| — | The Gemini key stays in the visitor's browser and is never stored in an account. | Subphase 5.1 | Unchanged |

### Open Question: "Works Offline"
The specifications, the landing page (`Works offline first`), and Subphase 6.1 (a test with Wi-Fi turned off) say the product works "100% offline". As planned, `scripture.works` is a hosted website: every chapter, search, and saved note is fetched from the server, and sign-in goes through Google. Nothing in this plan stores the texts on the visitor's device. The product therefore works **without an AI key**, but not **without an internet connection**.

This must be settled before the Phase 0 copy and Subphase 6.1 are signed off. Either the wording becomes "works without an AI key", or true offline use (texts cached on the device, with notes synced later) is added as new scope. **Undecided — PM to choose.** In the meantime the built landing page makes no offline claim and says "No AI key required" instead; the Drive specifications and the Wi-Fi-off test in Subphase 6.1 still carry the original wording.

---

## End-to-End Architecture Overview

```mermaid
flowchart TD
    subgraph Ingestion["Phase 1: Deterministic Data Pipeline (scripts/seed-bible.ts)"]
        Corpus["10 Public-Domain JSON Texts (thiagobodruk/bible)"] --> Parser["BOM Strip + Schema Normalizer"]
        TSK["Public-Domain Cross-References (TSK / OpenBible)"] --> EchoSeeder["Echo Normalizer & Classifier"]
        Parser --> BatchUpsert["Batch Parameterized Upsert (1,000 rows/tx)"]
        BatchUpsert --> Embedder["5-Verse Sliding Window Chunking (en_bsb)"]
    end

    subgraph Database["Phase 1: PostgreSQL 16 + pgvector"]
        CoreTables[("translations, books, verses (GIN FTS), versification_map")]
        VectorTable[("verse_embeddings (VECTOR 1536, HNSW)")]
        EchoTable[("scripture_echoes (Origin/Target Indexed)")]
        UserTables[("Per visitor: reading_plans, reading_plan_items, passage_tracking, study_notes, plus account, session and wrapped-key tables. Free text is stored encrypted")]
    end

    BatchUpsert --> CoreTables
    Embedder --> VectorTable
    EchoSeeder --> EchoTable

    subgraph App["Phases 0, 2, 3, 4, 5: SvelteKit 5 (Runes) + CSS design tokens"]
        Landing["Phase 0: Hardened Landing Page & Brand Assets"]
        LeftRail["Phase 2: Left Rail (240px) — Today, Plans, Study Queue, Echo Map, Canon Tree"]
        CenterCanvas["Phases 2–4: Center Canvas — 1-3 Pane Synced Reader / Plan Matrix / Gantt & Family-Tree"]
        RightDrawer["Phases 2–5: Right Drawer (360px) — Gemini BYOK / Stacked Verse Diff / Markdown Notes"]
        CmdPalette["Phase 2: ⌘K Command Palette (Ref Parser + Hybrid FTS/Vector Search)"]
    end

    CoreTables <--> CenterCanvas
    CoreTables <--> CmdPalette
    VectorTable <--> CmdPalette
    EchoTable <--> CenterCanvas
    UserTables <--> LeftRail
    UserTables <--> RightDrawer

    RightDrawer <-->|"Phase 5: Direct Client-Side HTTPS (BYOK Key in Browser Storage)"| GeminiAPI["Google Gemini API"]
```

---

## Complete Directory of Phases & Subphases

### [Privacy & Security Standard (Applies to Every Phase)](./privacy-and-security-standard/README.md)
*The promises made to visitors about their data, the numbered rules that keep them true, and the release-gate checklist.*

### [Phase 0: Pre-Launch Landing Page Hardening & Brand Asset Completion](./phase-0-landing-page-and-brand-assets/README.md) — **Done / Superseded (2026-11-27)**
*Brand assets (`static/brand/`) and self-hosted fonts (`static/fonts/`) are complete. The static landing page was superseded on 2026-11-27 by the Atlas home page (`src/routes/(site)/+page.svelte`).*
- **[Subphase 0.1: Brand SVG Marks, Favicons & Social Preview Cards](./phase-0-landing-page-and-brand-assets/subphase-0.1-brand-svg-and-meta-assets/README.md)** — **Done**
- **[Subphase 0.2: Hero Restructure & Above-the-Fold Interactive Reader Mock](./phase-0-landing-page-and-brand-assets/subphase-0.2-hero-restructure-and-live-mock/README.md)** — **Superseded**
- **[Subphase 0.3: Actionable Visitor CTA & Plain-English Trust FAQ](./phase-0-landing-page-and-brand-assets/subphase-0.3-actionable-cta-and-trust-faq/README.md)** — **Superseded**
- **[Subphase 0.4: Echoes 4-Lane Figure Upgrade & Brand Token Alignment](./phase-0-landing-page-and-brand-assets/subphase-0.4-echoes-figure-and-token-alignment/README.md)** — **Superseded**

### [Phase 1: Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline](./phase-1-foundation-and-safe-corpus-data-pipeline/README.md) — **1.1–1.4 & 1.6 Done · 1.5 Built (Live Env Pending)**
*Builds the web application foundation, loads the 10 legally safe, public-domain Bible translations and cross-references into the database, gives each visitor a private account, and encrypts what they write so that only they can read it.*
- **[Subphase 1.1: SvelteKit 5 (Runes), TypeScript & Design Token Scaffold](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.1-sveltekit-5-and-tailwind-scaffold/README.md)** — **Done**
- **[Subphase 1.2: PostgreSQL 16 + `pgvector` Full 10-Table Schema Migration](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.2-postgresql-16-and-pgvector-schema/README.md)** — **Done** (`001`–`003` migrations)
- **[Subphase 1.3: Deterministic 10-File Safe Corpus Seeder & Versification Map](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.3-deterministic-corpus-seeder/README.md)** — **Done** (includes BSB USFM layout)
- **[Subphase 1.4: Cross-Reference (`scripture_echoes`) & Vector RAG Embedding Pipeline](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.4-cross-reference-and-vector-seeding/README.md)** — **Done**
- **[Subphase 1.5: Accounts, Sign-In & Per-User Study Data](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.5-accounts-sign-in-and-per-user-data/README.md)** — **Built (Live Env Pending)** (`004_accounts.sql`, Better Auth, Google + Email OTP `/login`, `/account`, `/privacy`, ownership tests; awaiting live Google OAuth / Resend credentials & PM sign-off)
- **[Subphase 1.6: Private Encryption of Everything a Visitor Writes](./phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.6-private-encryption-of-visitor-writing/README.md)** — **Done** (`005_encrypted_content.sql`, `src/lib/crypto/*`, `vault.svelte.ts`, `/api/vault`, passphrase & recovery panels)

### [Phase 2: 3-Pane Workspace Shell, Command Palette & Multi-Version Reader](./phase-2-workspace-shell-and-multi-version-reader/README.md) — **2.1, 2.3 & 2.4 Done · 2.2 Mostly Done**
*Creates the core reading experience: the 3-panel workspace, instant `⌘K` verse jumper, side-by-side translation comparison, Hebrew/Greek display, and word-by-word verse difference inspector.*
- **[Subphase 2.1: Collapsible 3-Pane Workspace Shell, Focus Mode & State Persistence](./phase-2-workspace-shell-and-multi-version-reader/subphase-2.1-collapsible-3-pane-layout-and-persistence/README.md)** — **Done (Diverged UX: Read/Study modes)**
- **[Subphase 2.2: Canon Matrix Navigation Tree & `⌘K` Command Palette](./phase-2-workspace-shell-and-multi-version-reader/subphase-2.2-canon-matrix-and-cmd-k-command-palette/README.md)** — **Done, Apocrypha held** (palette commands added 2026-11-30; the Apocrypha section waits on the Douay-Rheims decision)
- **[Subphase 2.3: Synchronized Multi-Column Reader & Original Language Controls](./phase-2-workspace-shell-and-multi-version-reader/subphase-2.3-synchronized-multi-column-reader-and-hebrew-controls/README.md)** — **Done**
- **[Subphase 2.4: Quiet Verse Hover Rail & Stacked Verse Diff Drawer (`⇄ Diff`)](./phase-2-workspace-shell-and-multi-version-reader/subphase-2.4-quiet-verse-hover-rail-and-stacked-diff-drawer/README.md)** — **Done** (`CompareDrawer`, `CompareStack`, `EchoList`, 4-button `VerseHoverRail`, `D`/`E` hotkeys; the `✦` Ask button arrives with Phase 5)

### [Phase 3: Cover-to-Cover Reading Plans & Linear-Style Study Tracker](./phase-3-reading-plans-and-linear-study-tracker/README.md) — **Done**
*Delivers flexible daily reading schedules, a 66-book progress grid, one-click "Zero-Guilt Rebalancing" when a reader falls behind, and an organized study queue with passage notes.*
- **[Subphase 3.1: Reading Plan Engine & 4 Schedule Track Generators](./phase-3-reading-plans-and-linear-study-tracker/subphase-3.1-reading-plan-engine-and-4-track-generators/README.md)** — **Done (Expanded to Plans Library)** (`006_plan_library.sql`, `src/lib/plans/schedule.ts`, `catalog.ts`, `PlanBuilder.svelte`, `/api/plans`)
- **[Subphase 3.2: Plan Dashboard, Hero Progress Strip, Today's Queue & 66-Book Matrix](./phase-3-reading-plans-and-linear-study-tracker/subphase-3.2-plan-dashboard-todays-queue-and-66-book-matrix/README.md)** — **Done** (`PlansWorkspace`, `YourPlans`, `PlanView`, `Discover`, `TemplatePage`; chapters marked read from the reader's end-of-chapter button or `C`/`M`)
- **[Subphase 3.3: Zero-Guilt Rebalance ("Shift Schedule") Algorithm & UX](./phase-3-reading-plans-and-linear-study-tracker/subphase-3.3-zero-guilt-rebalance-shift-schedule/README.md)** — **Done** (`rebalanceDates` + `POST /api/plans/[id]/rebalance` + `ScheduleEditor`)
- **[Subphase 3.4: Study Queue View, Priority/Status Taxonomy, Hotkeys & Markdown Notes](./phase-3-reading-plans-and-linear-study-tracker/subphase-3.4-study-queue-taxonomy-hotkeys-and-markdown-notes/README.md)** — **Done** (`StudyQueue.svelte`, `PassageNotes.svelte`, `TrackingPopover.svelte`, `src/lib/study/taxonomy.ts`, `/api/notes`, `/api/tracking`, `/app/plans/study`; reader `S`/`P`/`N` hotkeys)

### [Phase 4: Scripture Echoes — Gantt Timeline & Family-Tree Node Graph](./phase-4-scripture-echoes-gantt-and-family-tree/README.md) — **4.1–4.2 Partial/Prototype · 4.3 Not Started**
*Visualizes how any Bible verse is quoted, alluded to, or fulfilled across the rest of Scripture using a timeline view and an interactive family-tree map.*
- **[Subphase 4.1: Origin-to-Echo & Multi-Hop Recursive Lineage API Endpoints](./phase-4-scripture-echoes-gantt-and-family-tree/subphase-4.1-lineage-query-endpoints/README.md)** — **Done — Diverged** (`GET /api/echoes/lineage` returns origins, echoes and up to three generations; `GET /api/echoes` 1-hop unchanged)
- **[Subphase 4.2: View 1 — Canonical & Chronological Gantt Timeline Visualizer](./phase-4-scripture-echoes-gantt-and-family-tree/subphase-4.2-canonical-and-chronological-gantt-chart/README.md)** — **Done — Diverged** (`/app/echoes` timeline on live data for any verse)
- **[Subphase 4.3: View 2 — Pan-and-Zoom Family-Tree Node Graph & Re-Rooting](./phase-4-scripture-echoes-gantt-and-family-tree/subphase-4.3-pan-and-zoom-family-tree-node-graph/README.md)** — **Done — Diverged** (`/app/echoes?view=tree`, pan and zoom, two layouts, re-rooting)

### [Phase 5: Google Gemini API (BYOK) Exegetical Engine](./phase-5-gemini-byok-exegetical-engine/README.md) — **Built — awaiting a check with a real key**
*Allows users who want AI research help to plug in their own personal Google Gemini key to analyze translation differences and original languages—while keeping the app 100% functional offline for everyone else.*
- **[Subphase 5.1: BYOK Settings Modal, Local Key Storage & Connection Verification](./phase-5-gemini-byok-exegetical-engine/subphase-5.1-byok-settings-modal-and-key-verification/README.md)** — **Built** (see the Phase 5 README build notes)
- **[Subphase 5.2: Model Selector, Thinking Depth, Active Context Bar & Quick Chips](./phase-5-gemini-byok-exegetical-engine/subphase-5.2-model-selector-thinking-depth-and-context-scope/README.md)** — **Built** (see the Phase 5 README build notes)
- **[Subphase 5.3: Streaming Citation Pills, Passage Note Bridge & Cost Telemetry](./phase-5-gemini-byok-exegetical-engine/subphase-5.3-streaming-citation-pills-note-bridge-and-telemetry/README.md)** — **Built** (see the Phase 5 README build notes)

### [Phase 6: Verification, Demo Collateral & Production Launch](./phase-6-hardening-collateral-and-production-launch/README.md) — **Partial Security/Lint Hardening · Launch Pending**
*Conducts final quality and accessibility testing, records the 60-second showcase demo, fills the remaining Google Drive strategy/outreach folders, and launches live on `https://scripture.works`.*
- **[Subphase 6.1: End-to-End QA, Keyboard-Only Audit & Accessibility Certification](./phase-6-hardening-collateral-and-production-launch/subphase-6.1-e2e-qa-and-accessibility-audit/README.md)** — **Automated checks passing** (25 end-to-end tests, 14 against the production build, 315 unit tests, audit clean; manual sign-off items remain)
- **[Subphase 6.2: 60-Second Operational Demo Capture & Google Drive Collateral Population](./phase-6-hardening-collateral-and-production-launch/subphase-6.2-operational-demo-and-drive-collateral/README.md)** — **Drafted** (documents in `docs/collateral/`, three of five demo shots recorded; Drive upload awaits PM approval)
- **[Subphase 6.3: Production Infrastructure, Database Seeding, DNS & SSL Cutover](./phase-6-hardening-collateral-and-production-launch/subphase-6.3-production-infrastructure-dns-and-ssl-cutover/README.md)** — **Prepared** (health check, Dockerfile, Render blueprint, runbook; launch awaits the PM-only steps)
