# scripture.works — Project Progress

**Last updated:** November 30, 2026

A plain-language snapshot of where `scripture.works` stands today: what already works, what is only a preview so far, and what is left before public launch.

---

## Overall Progress at a Glance

| Area | Progress | Status | Plain-Language Summary |
| :--- | :--- | :--- | :--- |
| **1. Front Door & Brand** | `██████████` 100% | **Done** | Official logo, preview cards, self-hosted fonts, and the live home page measuring the whole Bible from its own text. |
| **2. Bible Library & Database** | `██████████` 100% | **Done** | All 10 public-domain translations, Hebrew/English verse alignment, paragraph/poetry formatting, cross-references, and search indexes are loaded. |
| **3. Reading Workspace** | `█████████░` 95% | **Mostly Done** | Live multi-column reader, Hebrew vowel/cantillation toggles, quick jump & hybrid search (`⌘K`), quiet verse hover rail, book progress rings, and live echoes/compare drawer all work. Text-size controls, Go to commands and the Apocrypha section remain. |
| **4. Accounts & Private Notes** | `█████████░` 90% | **Built (Env Pending)** | Better Auth, Google + 6-digit email code sign-in (`/login`), `/account`, `/privacy`, and client-side encrypted vault (`005_encrypted_content.sql`) are built. Live Google OAuth / Resend keys remain for production. |
| **5. Reading Plans & Study Queue** | `██████████` 100% | **Done** | Full multi-plan library (14 plans), custom plan builder, zero-guilt rebalancing, DB persistence (`006_plan_library.sql`), encrypted Study Queue (grouped by priority, status or book, with `tag:#` search) and auto-saving Markdown notes with tags, and reader hotkeys (`C`/`M`, `D`, `E`, `S`, `P`, `N`, `F`, `]`) are live. |
| **6. Scripture Echoes Maps** | `█████░░░░░` 50% | **Partial / Preview** | Live cross-references appear inside the reader's Compare drawer, and the lookup behind the maps (a verse's origins, echoes and their echoes) is built. The standalone timeline is still on sample data, and the family-tree map is not built yet. |
| **7. Optional Gemini AI Helper** | `░░░░░░░░░░` 0% | **Not Started** | Bring-your-own-key Gemini settings, passage-scoped prompts, and note saving have not been started. |
| **8. Security, QA & Launch** | `█████░░░░░` 50% | **In Progress** | Strict browser security rules, rate limiting, calm error pages, and 259 automated checks are in place. Final accessibility testing, demo video, and live hosting setup remain. |

---

## What Works Right Now (Live & Real)

- **The Home Page (`/`):** Shows all 66 books drawn to scale by word count, reading-time estimates, cross-book connection arcs, one verse compared across translations, and counted Bible facts—all pulled from the real database.
- **The Bible Library:** 10 verified public-domain translations (including BSB, WEB, KJV, KJVA, ASV, YLT, Darby, Douay-Rheims, Hebrew WLC, and Greek TR) plus BSB headings, poetry indentation, and stanza breaks.
- **The Reader (`/app`):**
  - Switch smoothly between **Read mode** (clean single-column book layout) and **Study mode** (up to 3 English columns side by side, plus Hebrew or Greek).
  - Toggle Hebrew vowel points (*niqqud*) and cantillation marks on and off.
  - Press `⌘K` (or `/`) to jump straight to any book, chapter, or verse, or search across the Bible.
  - Hover any verse (or step with `j` / `k`) to use the quiet **Verse Hover Rail** or hotkeys (`D` Compare, `S` Status, `P` Priority, `N` Note, `E` Echoes, `C`/`M` Mark Read, `F` Focus Mode, `]` Toggle Drawer).
  - Track book completion at a glance with sidebar **progress rings** across all 66 books.
  - Your layout, chosen translations, and last-read chapter are remembered in your browser.
- **Accounts & Encrypted Vault (`/login`, `/account`, `/privacy`):** Google and 6-digit email OTP sign-in, account deletion, plain-English privacy page, and browser-side passphrase encryption for notes, tags, and custom plan titles.
- **Reading Plans & Study Queue (`/app/plans`):** Multi-plan library (14 curated plans), custom plan builder, zero-guilt rebalancing, DB persistence, an encrypted Study Queue grouped by priority, status or book with `tag:#` search, and auto-saving Markdown notes with encrypted tags.
- **Built-in Privacy & Safety:** All fonts and assets are served from the site itself (no Google Fonts tracking), strict security headers are active, and 259 automated tests pass.

---

## What Is a Preview Right Now (Sample Data Only)

- **Echoes Timeline (`/app/echoes`):** The standalone Echoes view still displays a fixed example (Isaiah 40:3) rather than letting you explore any verse on the full 66-book timeline.

---

## What Is Left Before Launch

```
[1. Full Echoes Maps] ──▶ [2. Optional Gemini AI] ──▶ [3. Final QA & Go Live]
```

1. **Full Scripture Echoes Views (Phase 4):** Wire the full 66-book timeline to live database queries and build the interactive pan-and-zoom Family-Tree map.
2. **Optional Gemini AI (Phase 5):** Let readers who want AI help plug in their own Gemini API key in the browser without affecting anyone who doesn't.
3. **Final Polish & Launch (Phase 6):** Finish the Phase 2 leftovers (reader text-size controls `A-`/`A+`, Go to commands, the Apocrypha section), configure live Google OAuth + Resend credentials, complete keyboard/accessibility testing, resolve open corpus decisions (missing Hebrew Joel 4, Douay-Rheims verse alignment, OpenBible CC BY credit), record the 60-second demo, and deploy to `https://scripture.works`.
