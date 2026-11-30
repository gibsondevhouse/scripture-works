# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

SvelteKit (Svelte 5 runes) with TypeScript and scoped component CSS over shared design tokens, served by a Node server, with PostgreSQL 16 and pgvector for the corpus. Stated in the owner's architecture and UI/UX specifications and confirmed by the owner on 2026-11-25 ("Build the real app"). The specifications named Tailwind CSS; the owner dropped it on 2026-11-30 in favour of plain CSS tokens (Course Correction 001).

## Users

- **Primary:** serious lay Bible readers, pastors and teachers preparing sermons and lessons, and seminary-trained students.
- **Also at home here:** everyday readers working through the Bible cover to cover. Confirmed by the owner on 2026-11-25: "everyday readers should feel at home as well."
- **Not the audience:** software developers. The owner rejected an earlier landing page as "way too devcentric".

## Product Purpose

scripture.works is a quiet workspace for deep Bible study at `https://scripture.works`. A reader can read cover to cover, compare translations line by line beside the original Hebrew and Greek, and trace how one passage echoes through the rest of Scripture.

## Positioning

Translations are treated as versions of one text instead of separate books. That makes side-by-side reading, verse-level differences, and original-language inspection native to the reader, without ads, pop-ups, or streak pressure.

## Operating Context

- Long reading sessions; sermon and lesson preparation; daily cover-to-cover reading.
- Anyone can visit and use the reader without an account. Notes, highlights, reading plans, and tracking require sign-in (owner decision, 2026-11-25).
- An optional AI assistant runs on a Google Gemini key the visitor supplies. Everything else works without it.

## Capabilities and Constraints

- **Texts at launch:** ten public-domain or openly licensed texts only — BSB, WEB, KJV, KJV with Apocrypha, ASV, YLT, Darby, Douay-Rheims, the Westminster Leningrad Codex (Hebrew), and the Textus Receptus (Greek). No copyrighted translations (NIV, ESV, NLT and others).
- **Core workflows:** a three-pane workspace with a synchronized multi-version reader and verse differences; cover-to-cover reading plans with one-click rebalancing and no streak penalties; a study queue with status, priority, tags, and passage notes; Scripture Echoes as a timeline and a family tree; the optional Gemini assistant.
- **Privacy and security carry the same weight as presentation and stability** (owner decision, 2026-11-25). The rules are in `docs/plans/scripture-works-launch-plan/privacy-and-security-standard/README.md`. In particular: no third-party requests from the visitor's browser, self-hosted fonts, no trackers or analytics, the Gemini key stays in the browser, and everything a visitor types is to be encrypted in their browser before it is saved.
- **Sign-in:** Google, or a one-time code by email. No passwords.
- **The full plan** is in `docs/plans/scripture-works-launch-plan/README.md`.
- **Undecided:** launch date; price; whether saved highlights are in the first version; whether "works offline" stays as a claim (a hosted site cannot honour it as written); the hosting provider.

## Brand Commitments

- **Name:** `scripture.works` in interface and lockups; "Scripture Works" in prose.
- **Taglines:** "A quiet workspace for deep Bible study." and "Read cover to cover. Compare every line. Trace every echo."
- **Voice:** sparse, literal, calm, tool-grade. No gamification, no streak anxiety, no devotional fluff. Example: "Behind by 2 days · Rebalance Plan", never "Oh no! You broke your streak!"
- **Identity documents:** the owner's Brand Identity specification and v1 UI/UX specification (Google Drive, "Scripture Workspace" folder), which name the direction "Linear × Cinematic Archival".
- **Home page (owner decision, 2026-11-27):** the landing page is replaced by a home page that views the Bible through data presentation and information architecture, for readers and the curious: the 66 books drawn to scale, reading time, cross-reference links between books, one verse across translations, and counted facts. Every figure is counted from the corpus. This supersedes the product-shot landing page below.
- **Superseded — binding reference from the owner (2026-11-25):** the landing page should work like Linear's (`linear.app`): actual pages and components of the product shown on the page, not descriptions of them. The owner chose three screens to show: the reader workspace, the reading plan dashboard, and Scripture Echoes.
- **Logo:** the open-codex mark with parallel columns and a gold ribbon; files in `static/brand/`.

## Evidence on Hand

- Real Scripture text from the ten public-domain texts.
- A correct worked example for Scripture Echoes: Isaiah 40:3 and its echoes (Malachi 3:1; Matthew 3:3; Mark 1:3; Luke 3:4; John 1:23; Luke 1:76; Matthew 3:1–3).
- Brand assets in `static/brand/` and self-hosted fonts with licences in `static/fonts/`.
- Design critiques in `.impeccable/critique/` (local only, not in git).
- **Absent, and not to be invented:** testimonials, customer names, usage numbers, press, pricing, a launch date, and any statement about who makes the product or from what tradition.

## Product Principles

1. **Show the product, don't describe it.** A real screen with real Scripture persuades; a feature list does not.
2. **The text comes first.** Interface recedes so Scripture and the reader's own thinking carry the page.
3. **Claim only what is true today.** No fake sign-ups, no promises the product cannot yet keep.
4. **No guilt.** Missed days are rebalanced, never punished.
5. **Private by construction.** The product collects the minimum and proves it.

## Accessibility & Inclusion

- All text at 4.5:1 contrast or better on its real background; visible keyboard focus; 44px touch targets; reduced-motion and higher-contrast preferences respected.
- Hebrew is set right to left with room for vowel points; Greek with room for diacritics.
- Wording a non-technical reader understands without software vocabulary.
