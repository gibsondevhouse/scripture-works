---
version: 1
slug: "src-routes-page-svelte"
primary_target: "src/routes/+page.svelte"
related_targets: ["src/routes/app/+page.svelte"]
---

# Landing page and reader preview

**Scope:** `src/routes/+page.svelte` (landing page) and `src/routes/app/+page.svelte` (reader preview), built from the app's own components in `src/lib/components/`.
**Visitor mode:** Persuade for the landing page; Operate for the reader preview and the components inside it.

**Audience and job:** serious lay readers, pastors and teachers, and seminary-trained students; everyday readers should feel at home too. They want to judge quickly whether this is a place to read and study Scripture closely.
**Action:** open the reader ("Open the reader").
**Proof on hand:** the real reader with four passages from the public-domain corpus (BSB, KJV, YLT, Hebrew WLC, Greek TR); a working sample reading plan; the Isaiah 40:3 echoes example.
**Constraints:** nothing loaded from other sites; no claim the product cannot keep today (no sign-up, no "works offline", no "we cannot read your notes"); no invented date, price, testimonial or maker.

## Direction contract

THESIS: The page is the product at work. A visitor meets the real reader, the real reading plan and the real Echoes timeline, each usable where it stands. It refuses the feature-list page: headline, bullet columns and a static screenshot.

OWN-WORLD: An obsidian room with hairline-edged surfaces lit from above and one warm gold accent. Scripture in Newsreader with gold italic verse numerals; Hebrew in Frank Ruhl Libre; interface chrome in Inter. Indigo, emerald and slate appear only as Echoes relationship colours. Components: three-pane workspace, synchronized column grid, compare cards with marked words, progress matrix, lane chart.

STORY: The visitor sees a real passage beside its Hebrew, tries it, and understands the three promises by using them: compare every line, read cover to cover without guilt, trace every echo. Then they open the full preview reader.

FIRST VIEWPORT: Sticky bar with the lockup, section links and a gold "Try the reader" button. Centred two-line serif headline with one gold word (upright, not italic: owner decision, 2026-11-25), a one-sentence lede, the gold primary button with a plain note beside it. Beneath, the live workspace, 80rem wide, rising through the fold with a warm glow behind it.

FORM: Product-as-page, after the owner's reference. seed: none (pinned) "i want the landing page to be like the linear app, where they have actual pages and components and stuff actually on the landing page."

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Status

Built, reviewed three times, documented in DESIGN.md, and accepted by the owner as it stands on 2026-11-25. One finish-review item (how the marked words first appear) was corrected after the third verdict and not re-scored. After acceptance the owner chose to set the gold word "deep" in the headline upright instead of italic.

2026-11-25, later: the reader preview at `/app` was replaced by the live reader (`src/routes/app/[book]/[chapter]`, `src/lib/components/app/`), reading all 66 books from PostgreSQL in six English texts beside the Hebrew or Greek, with cross-references for every verse and word search. The landing page's factual copy was corrected to match, its call to action now reads "Open the reader", and Psalm 119:105 closes the page above the last button. The landing workspace in the hero still uses the four sample passages.

2026-11-25, later still: the owner asked for the live reader to be raised from "amateurish and prototyped" to "bond villain polished and meticulously crafted", scoped to the reader; other pages follow in later phases. The reader gained a chapter opening, hanging verse numerals, a ruled selection band, two-weight column names, a scroll-progress line, a one-row phone bar and a book index with chapter counts. The shared `Reader` and `CompareStack` changes also show in the landing page's sample workspace.

## Unresolved

- The early-access sign-up form from the earlier static page has not been ported; it stays held until a first-party endpoint exists.
- The study queue screen is not built (the owner chose reader, reading plan and Echoes to show first).
- Launch date and price are undecided, so the page states neither.
