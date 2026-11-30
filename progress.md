# scripture.works — Project Progress

**Last updated:** November 30, 2026

A plain-language snapshot of where `scripture.works` stands today: what already works, what is only a preview so far, and what is left before public launch.

---

## Overall Progress at a Glance

| Area | Progress | Status | Plain-Language Summary |
| :--- | :--- | :--- | :--- |
| **1. Front Door & Brand** | `██████████` 100% | **Done** | Official logo, preview cards, self-hosted fonts, and the live home page measuring the whole Bible from its own text. |
| **2. Bible Library & Database** | `██████████` 100% | **Done** | All 10 public-domain translations, Hebrew/English verse alignment, paragraph/poetry formatting, cross-references, and search indexes are loaded. |
| **3. Reading Workspace** | `████████░░` 80% | **Mostly Done** | Live multi-column reader, Hebrew vowel/cantillation toggles, quick jump & word search (`⌘K`), word-by-word comparison, and live echoes drawer all work. |
| **4. Accounts & Private Notes** | `█████████░` 90% | **Built (Env Pending)** | Better Auth, Google + 6-digit email code sign-in (`/login`), `/account`, `/privacy`, and client-side encrypted vault (`005_encrypted_content.sql`) are built. Live Google OAuth / Resend keys remain for production. |
| **5. Reading Plans & Study Queue** | `█████████░` 90% | **Mostly Done** | Full multi-plan library (14 plans), custom plan builder, zero-guilt rebalancing, DB persistence (`006_plan_library.sql`), and encrypted Study Queue + Passage Notes are live. Reader hotkeys (`C`, `S`, `P`, `N`) remain. |
| **6. Scripture Echoes Maps** | `████░░░░░░` 40% | **Partial / Preview** | Live cross-references appear inside the reader's Compare drawer. The standalone timeline is still on sample data, and the family-tree map is not built yet. |
| **7. Optional Gemini AI Helper** | `░░░░░░░░░░` 0% | **Not Started** | Bring-your-own-key Gemini settings, passage-scoped prompts, and note saving have not been started. |
| **8. Security, QA & Launch** | `█████░░░░░` 50% | **In Progress** | Strict browser security rules, rate limiting, calm error pages, and 115 automated checks are in place. Final accessibility testing, demo video, and live hosting setup remain. |

---

## What Works Right Now (Live & Real)

- **The Home Page (`/`):** Shows all 66 books drawn to scale by word count, reading-time estimates, cross-book connection arcs, one verse compared across translations, and counted Bible facts—all pulled from the real database.
- **The Bible Library:** 10 verified public-domain translations (including BSB, WEB, KJV, KJVA, ASV, YLT, Darby, Douay-Rheims, Hebrew WLC, and Greek TR) plus BSB headings, poetry indentation, and stanza breaks.
- **The Reader (`/app`):**
  - Switch smoothly between **Read mode** (clean single-column book layout) and **Study mode** (up to 3 English columns side by side, plus Hebrew or Greek).
  - Toggle Hebrew vowel points (*niqqud*) and cantillation marks on and off.
  - Press `⌘K` (or `/`) to jump straight to any book, chapter, or verse, or search for words across the Bible.
  - Click any verse (or step with `j` / `k`) to open the **Compare** panel with word-by-word translation differences and live **Echoes** (earlier and later cross-references).
  - Your layout, chosen translations, and last-read chapter are remembered in your browser.
- **Accounts & Encrypted Vault (`/login`, `/account`, `/privacy`):** Google and 6-digit email OTP sign-in, account deletion, plain-English privacy page, and browser-side passphrase encryption for notes, tags, and custom plan titles.
- **Reading Plans & Study Queue (`/app/plans`):** Multi-plan library (14 curated plans), custom plan builder, zero-guilt rebalancing, DB persistence, and encrypted Study Queue + Passage Notes.
- **Built-in Privacy & Safety:** All fonts and assets are served from the site itself (no Google Fonts tracking), strict security headers are active, and 115 automated tests pass.

---

## What Is a Preview Right Now (Sample Data Only)

- **Echoes Timeline (`/app/echoes`):** The standalone Echoes view still displays a fixed example (Isaiah 40:3) rather than letting you explore any verse on the full 66-book timeline.

---

## What Is Left Before Launch

```
[1. Reader Hotkeys & Hover Rail] ──▶ [2. Full Echoes Maps] ──▶ [3. Optional Gemini AI] ──▶ [4. Final QA & Go Live]
```

1. **Reader Polish & Hotkeys (Phases 2.2, 2.4, 3.2, 3.4):** Add the quiet verse hover toolbar, `D` / `C` / `S` / `P` / `N` hotkeys in the reader, book progress rings, and hybrid vector search.
2. **Full Scripture Echoes Views (Phase 4):** Wire the full 66-book timeline to live database queries and build the interactive pan-and-zoom Family-Tree map.
3. **Optional Gemini AI (Phase 5):** Let readers who want AI help plug in their own Gemini API key in the browser without affecting anyone who doesn't.
4. **Final Polish & Launch (Phase 6):** Configure live Google OAuth + Resend credentials, complete keyboard/accessibility testing, resolve open corpus decisions (missing Hebrew Joel 4, Douay-Rheims verse alignment, OpenBible CC BY credit), record the 60-second demo, and deploy to `https://scripture.works`.
