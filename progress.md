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
| **6. Scripture Echoes Maps** | `██████████` 100% | **Done** | Any verse can be traced on a 66-book timeline (canon or chronological order) and on a pan-and-zoom family tree of its echoes, with re-rooting and side-by-side comparison. |
| **7. Optional Gemini AI Helper** | `█████████░` 90% | **Built — needs a real-key check** | Readers can add their own Gemini key in Settings, ask about the passage on screen, follow cited verses, and save an answer into their notes. It has been tested against a stand-in for Google, not yet with a real key. |
| **8. Security, QA & Launch** | `████████░░` 80% | **Waiting on owner steps** | 315 automated checks and 25 end-to-end tests pass, 14 of them against the production build. Launch documents, a health check, a hosting blueprint and a demo recording are ready. Hosting, live sign-in credentials, DNS and the Drive upload need the owner. |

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
- **Built-in Privacy & Safety:** All fonts and assets are served from the site itself (no Google Fonts tracking), strict security headers are active, and 315 automated tests pass.

---

## What Is a Preview Right Now (Sample Data Only)

Nothing. Every view now runs on the real library.

---

## What Is Left Before Launch

```
[1. Full Echoes Maps] ──▶ [2. Optional Gemini AI] ──▶ [3. Final QA & Go Live]
```

1. **Full Scripture Echoes Views (Phase 4):** Built. Awaiting PM sign-off.
2. **Optional Gemini AI (Phase 5):** Built. Add a real Gemini key in Settings and run the Phase 5 exit gate before sign-off.
3. **Final Polish & Launch (Phase 6):** Text size and palette commands are built; the automated checks pass; launch documents and hosting files are ready. What remains needs the owner: the open decisions (missing Hebrew Joel 4, Douay-Rheims numbering and the Apocrypha section, an About the texts page, the BSB verse-numbering reseed), a real-key check of Gemini, live Google OAuth and Resend credentials, the hosting account, DNS, and approval to upload the launch documents to Drive.
