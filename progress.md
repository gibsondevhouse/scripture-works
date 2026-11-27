# scripture.works — Project Progress

**Last updated:** November 27, 2026

A plain-language snapshot of where `scripture.works` stands today: what already works, what is only a preview so far, and what is left before public launch.

---

## Overall Progress at a Glance

| Area | Progress | Status | Plain-Language Summary |
| :--- | :--- | :--- | :--- |
| **1. Front Door & Brand** | `██████████` 100% | **Done** | Official logo, preview cards, self-hosted fonts, and the live home page measuring the whole Bible from its own text. |
| **2. Bible Library & Database** | `██████████` 100% | **Done** | All 10 public-domain translations, Hebrew/English verse alignment, paragraph/poetry formatting, cross-references, and search indexes are loaded. |
| **3. Reading Workspace** | `████████░░` 80% | **Mostly Done** | Live multi-column reader, Hebrew vowel/cantillation toggles, quick jump & word search (`⌘K`), word-by-word comparison, and live echoes drawer all work. |
| **4. Accounts & Private Notes** | `██░░░░░░░░` 20% | **Early Start** | Security roles, email sender, and the `/login` placeholder page exist. Google sign-in, email codes, and encrypted personal notes are not built yet. |
| **5. Reading Plans & Study Queue** | `████░░░░░░` 40% | **Preview Only** | The plan dashboard, 66-book progress grid, and zero-guilt "Rebalance plan" button work on sample data, but nothing saves to an account yet. |
| **6. Scripture Echoes Maps** | `████░░░░░░` 40% | **Partial / Preview** | Live cross-references appear inside the reader's Compare drawer. The standalone timeline is still on sample data, and the family-tree map is not built yet. |
| **7. Optional Gemini AI Helper** | `░░░░░░░░░░` 0% | **Not Started** | Bring-your-own-key Gemini settings, passage-scoped prompts, and note saving have not been started. |
| **8. Security, QA & Launch** | `████░░░░░░` 40% | **In Progress** | Strict browser security rules, rate limiting, calm error pages, and 77 automated checks are in place. Final accessibility testing, demo video, and live hosting setup remain. |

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
- **Built-in Privacy & Safety:** All fonts and assets are served from the site itself (no Google Fonts tracking), strict security headers are active, and 77 automated tests pass.

---

## What Is a Preview Right Now (Sample Data Only)

- **Reading Plans:** You can check off chapters in Today's Queue, watch the 66-book progress bars update, and test the one-click **Rebalance plan** button—but it resets on refresh because user accounts and saving aren't wired up yet.
- **Echoes Timeline:** The standalone Echoes view still displays a fixed example (Isaiah 40:3) rather than letting you explore any verse on the full 66-book timeline.

---

## What Is Left Before Launch

```
[1. Accounts & Sign-In] ──▶ [2. Encrypted Notes] ──▶ [3. Real Saved Plans & Study Queue]
         │                                                           │
         └──────────────────▶ [4. Full Echoes Maps & Optional AI] ───┴──▶ [5. Final QA & Go Live]
```

1. **Accounts & Sign-In (Next Big Milestone):** Let visitors sign in with Google or a 6-digit email code, add an Account page (with "Delete my account"), and publish a plain-English Privacy page.
2. **Private Encrypted Notes:** Encrypt everything a visitor writes (notes, tags, custom plan titles) in their own browser with a passphrase so even the site operator cannot read it.
3. **Real Reading Plans & Study Queue:** Connect reading plans to each person's account, add the 4 plan styles (Canonical, Chronological, Balanced OT+NT, Custom), and build the Study Queue (`Status`, `Priority`, tags, and Markdown notes).
4. **Full Scripture Echoes Views:** Wire the full 66-book timeline to live database queries and build the interactive pan-and-zoom Family-Tree map.
5. **Optional Gemini AI (Bring Your Own Key):** Let readers who want AI help plug in their own Gemini API key in the browser without affecting anyone who doesn't.
6. **Final Polish & Launch:** Complete keyboard/accessibility testing, resolve open corpus decisions (missing Hebrew Joel 4, Douay-Rheims verse alignment, OpenBible CC BY credit), record the 60-second demo, and deploy to `https://scripture.works`.
