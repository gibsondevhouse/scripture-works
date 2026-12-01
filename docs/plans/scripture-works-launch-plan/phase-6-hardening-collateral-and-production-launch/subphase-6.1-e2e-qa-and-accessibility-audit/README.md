# Subphase 6.1: End-to-End QA, Keyboard-Only Audit & Accessibility Certification

**Phase:** Phase 6 — Verification, Demo Collateral & Production Launch  
**Status:** Automated checks built and passing (2026-11-30); the manual items in Build Notes remain for the PM.  
**Prerequisites:** Phases 0–5 Complete  
**Unlocks:** Subphase 6.2 and Subphase 6.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Because `scripture.works` promises **"Tool-Grade Rigor"** and **"Typography tuned for long reading sessions"**, we cannot launch with tiny unreadable text, broken keyboard shortcuts, or mobile layout glitches.

This subphase runs a complete quality certification across four dimensions. Privacy and security are release gates of equal weight to presentation and stability (PM decision, 2026-11-25):
1. **The Keyboard-Only Challenge:** A tester (and automated Playwright test) completes an entire study session without clicking a mouse once—using `⌘K` to jump to a verse, `[` and `]` to toggle sidebars, `F` for Focus Mode, `D` for verse diffs, `C` to mark a chapter read, `S` and `P` to set study status and priority, `N` to write a note, `E` to trace Scripture Echoes, and `⌘,` to open Settings.
2. **Visual Contrast & Typography Certification:** Verifies that every single text label across the landing page and the 3-pane workspace passes accessibility contrast rules (`≥ 4.5:1`), that Hebrew right-to-left and Greek left-to-right scripts align cleanly, and that `.impeccable` design audits score ≥ 21/24 with zero P0 or P1 issues.
3. **100% Offline-First Stress Test:** Disconnects network access / removes the Gemini API key and verifies that reading, 3-column comparison, word diffing, reading plans, study tracking, notes, and Scripture Echoes all operate with zero errors.
4. **Privacy & Security Certification:** Proves every rule in the [Privacy & Security Standard](../../privacy-and-security-standard/README.md) holds on the finished product: no visitor can reach another visitor's saved data, a signed-out visitor can read everything and save nothing, what a visitor writes is stored only in encrypted form that the site itself cannot read, the browser contacts no outside address beyond Google sign-in and Gemini, the protective headers are present, and no known high-severity flaw exists in the software the app depends on.

### What You Will See When It Is Done
- An automated end-to-end test report showing all user journeys passing across desktop (`1440×900`, `1920×1080`), tablet (`768×1024`), and mobile (`390×844`, `320×568`) viewports.

### PM Acceptance & Sign-Off Checklist
- [ ] Walk through the 10 keyboard shortcuts (`⌘K`, `[`, `]`, `F`, `C`, `S`, `P`, `N`, `D`, `E`) inside `/app`: confirm every shortcut responds instantaneously and shows a visible gold focus ring (`2px solid #D4A359`).
- [ ] Turn off Wi-Fi (or block external network requests in browser DevTools) while `/app` is open: confirm you can still jump between chapters, compare translations, view word diffs, mark plan chapters complete, and explore the Echoes Gantt and Family-Tree charts.
- [ ] Sign in with two different accounts (one by Google, one by email code) in two separate browser windows: confirm each window shows only its own reading plan, study queue, and notes.
- [ ] Write a note with an unusual phrase, then have the raw database searched for it: the phrase is not found. On a second device the note stays locked until the passphrase is entered.
- [ ] Complete the release-gate checklist in the Privacy & Security Standard, including the network report showing no outside addresses contacted and the rehearsed backup restore.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 5 (*Keyboard-First Command Map*) & Section 7 (*100% offline without an API key*).
  - `.impeccable/critique/2026-11-24T10-36-02Z__index-html.md` — Heuristic & Accessibility Standards (4.5:1 minimum text contrast, 2px focus ring, valid heading hierarchy, responsive viewports `1920`, `1440`, `768`, `390`, `320`).

### Target Files to Create / Modify
- `tests/e2e/landing-page.spec.ts` (Playwright E2E tests verifying Phase 0 landing page CTA, interactive Genesis 1:1 niqqud toggle, 4-lane Echoes SVG, OG meta tags, and zero horizontal overflow at `320px`)
- `tests/e2e/keyboard-workflows.spec.ts` (Playwright E2E tests exercising `⌘K`, `[`, `]`, `F`, `C`, `S`, `P`, `N`, `D`, `E`, `⌘,`)
- `tests/e2e/offline-first.spec.ts` (verifies full Reader, Diff, Plan Rebalance, Study Queue, and Echoes functionality with zero Gemini key and blocked external network requests; the plan, queue, and note steps run with a pre-seeded signed-in test session, because Google's sign-in page is itself an external request)
- `tests/e2e/account-isolation.spec.ts` (two test accounts: neither can see or change the other's plans, progress, tracking, or notes through the interface or by calling the API routes directly with the other account's ids; a signed-out visitor can read, compare, search, and view Echoes, and sees the inline sign-in line — never a pop-up — where saved content would be; deleting an account removes its data)
- `tests/e2e/privacy-network.spec.ts` (records every request while a signed-out visitor with no Gemini key uses the landing page and the reader; fails on any request to another origin — PS-7)
- `tests/e2e/email-sign-in.spec.ts` (using the local mail catcher: a visitor requests a code, receives a message with no images or tracked links, and signs in; the code cannot be reused; a known and an unknown address see the same screen; the request limit answers `429`; signing in by Google and by email with the same address reaches the same workspace — PS-30, PS-31)
- `tests/e2e/encryption.spec.ts` (saves a note, a tag, and a plan title containing unique marker strings, then asserts no marker appears in any request body or any database column; a second browser profile shows the content locked until the passphrase is entered; a wrong passphrase reveals nothing; the recovery code restores access; the passphrase and recovery code never appear in any request — PS-24, PS-25, PS-27)
- `tests/e2e/security-headers.spec.ts` (asserts the Content Security Policy and other headers from PS-8 and PS-9 on `/`, `/app`, and an API route, and a `429` response once a rate limit is exceeded — PS-16)

### Technical Implementation Details
1. **Automated Contrast & Landmark Assertions:**
   - Assert every interactive control has an accessible name, focus-visible outline (`2px solid #D4A359`), and zero console errors or unhandled promise rejections.
2. **Performance Budgets:**
   - Chapter switch / multi-pane load `< 50ms` local response time.
   - `⌘K` reference jump `< 30ms`.

### Guardrails & Non-Negotiables
- Zero P0 or P1 findings allowed in final `.impeccable` critique scan.
- `account-isolation.spec.ts` must pass before launch. A single case where one visitor can read or change another visitor's data blocks the release.
- `encryption.spec.ts` and the crypto unit tests (`src/lib/crypto`) must pass before launch. Any path that stores or transmits a visitor's writing in readable form blocks the release.
- Every rule `PS-1` to `PS-31` in the Privacy & Security Standard is checked and recorded as passed. A failed rule blocks the release exactly as a P0 design finding does.
- `npm audit --omit=dev --audit-level=high` reports nothing (PS-23).

### Agent Verification Commands (DoD)
```bash
npm run check && npm test && npx playwright test
```

---

## 3. Build Notes (2026-11-30)

**How to run:** `npm run db:up`, then `npm run test:e2e`. The suite starts its own dev server on port 5183 and takes under a minute. It needs the seeded library and the local mail catcher.

**The suite (`tests/e2e/`, 22 tests, all passing)**
- `keyboard-workflows.spec.ts`: `⌘K` jump, `j`/`k`, `D`, `E`, `S`, `N`, `C`, `+`/`-`, `Esc`, `[`, `F`, `⌘,`, arrow keys to turn the chapter; 25 Tab stops each with a name and a visible focus ring; the Echoes timeline and tree by keyboard, including re-rooting.
- `offline-first.spec.ts`: every outside address blocked and no Gemini key. Reading, Study mode with Hebrew, Compare, word search, the Echo list, timeline and tree, and Plans all work; nothing tried to leave the site.
- `privacy-network.spec.ts` (PS-7): a signed-out visit to the home page, privacy, sign-in, reader, Echoes and Plans makes no request to another origin.
- `security-headers.spec.ts` (PS-8, PS-9): the headers and each Content Security Policy directive on a page, the workspace and an API route; saved-data routes answer 401 signed out; public data is cacheable and sets no cookie.
- `email-sign-in.spec.ts` (PS-30, PS-31): sign-in by emailed code; the message has no images or outside links; a superseded code and a wrong code are refused; a known and an unknown address see the same screen.
- `account-isolation.spec.ts` (PS-1, PS-2): two accounts each see only their own notes, tracking and queue, on the page and through the API; one cannot overwrite or delete the other's rows by id; a signed-out visitor can save nothing; deleting an account removes its rows.
- `encryption.spec.ts` (PS-24, PS-25, PS-27): a note and a tag with marker strings never appear in any request, any API answer or any database row of that account; a second device shows the note locked, a wrong passphrase reveals nothing, the right one opens it.
- `zz-request-limits.spec.ts` (PS-16): asking for too many sign-in codes is refused on the same page.
- `landing-page.spec.ts`: share tags, one `h1`, a way into the reader, and no sideways scrolling at 320, 390 and 768 px on five pages.

**Found and fixed while writing the suite**
- The home page went from `h1` straight to `h3`; the atlas detail heading is now an `h2`.
- Privacy page lines ran to about 90 characters; the column is now narrower.
- Turning the chapter twice in quick succession left an unhandled "navigation aborted" error in the console.
- The tree's root card drew its gold bar as a border that clashed with the rounded corners.

**Other gates**
- `npm run check`: 0 errors. `npm run lint`: clean. `npm test`: 39 files, 312 passed, 3 skipped. `npm run build`: succeeds.
- `npm audit --omit=dev --audit-level=high` (PS-23): 0 vulnerabilities.
- `npx impeccable detect` on the running home page, reader, Echoes views, sign-in and privacy page: one kind of finding remains, the gold glow on the primary button (home, sign-in, privacy). It is the brand's raised-key treatment from Phase 0 and was left as designed.

**Where the build differs from the spec above**
- **Request limits.** The site allows one address 120 API calls a minute, which the suite exceeds. The dev server (never a production build) reads `SW_DEV_API_LIMIT`, and the suite sets it. The 429 answer itself is covered by `handles.spec.ts` and `rate-limit.spec.ts`, and for sign-in codes by `zz-request-limits.spec.ts`.
- **Sign-in codes.** Ten per address per ten minutes, so the tests share accounts where they can, and the second device in the encryption test carries the sign-in cookies only.
- **Plan steps offline.** Plans are browsed signed out; marking plan chapters and Zero-Guilt Rebalance are covered by the unit tests, not this suite.
- **Viewports.** The overflow check runs at 320, 390 and 768 px; the workflows run at 1440×900. 1920×1080 was not run.

**Second pass, the same day**
- **Production build.** `npm run test:e2e:prod` builds the site and runs the specs that need no sign-in against it: headers, outside requests, the home page and speed (14 tests, all passing). Sign-in specs cannot run that way on a laptop, because a production build refuses the local mail catcher by design.
- **A production-only fault, found and fixed.** The server wrote two inline `style` attributes into the reader page (the text-size variable, and the hover rail's position when a verse is chosen). The content policy blocks inline styles, so in production they were refused and logged. Both are now set by the page's own script only, and `security-headers.spec.ts` fails if any page arrives with an inline style.
- **Speed budgets, on the production build, this machine.** A chapter page answers in 4.7 ms (budget 50). A key press turns the page in 41 ms. A typed reference is recognised in 8 ms (budget 30). `performance.spec.ts` asserts these.
- **Screen sizes.** The main shortcuts and the tree are also run at 1920×1080 and 768×1024. The suite is now 25 tests in the normal run.
- **Backup and restore, rehearsed locally.** `pg_dump` of the local database (21 MB, 2 seconds) restored into a scratch database in 20 seconds. Texts, verses, cross-references, vectors, accounts, notes, migrations, roles and the vector extension all matched the live copy; word search worked; a note in the restored copy was still ciphertext. The scratch database and the rehearsal account were removed. This proves the procedure, not the host's backups: repeat it once with a real backup from the production host (PS-22).

**Not done here: needs a person**
- Sign in with Google in one window and by email in another, and confirm each sees only its own data. Google's sign-in page cannot be driven by the suite, and live Google credentials are not set up yet (Subphase 6.3).
- The Phase 5 exit gate with a real Gemini key.
- One restore from the production host's own backup, and the line-by-line release checklist in the Privacy & Security Standard.
- The sign-in, isolation and encryption specs against the deployed site.
- The full `.impeccable` critique score (target 21/24).
