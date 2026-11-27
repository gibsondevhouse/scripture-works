# Subphase 6.1: End-to-End QA, Keyboard-Only Audit & Accessibility Certification

**Phase:** Phase 6 — Verification, Demo Collateral & Production Launch  
**Status:** Ready for Execution  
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
