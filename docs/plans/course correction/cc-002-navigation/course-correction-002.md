
# Course Correction 002 — Navigation Polish

**Status:** Executed 2026-11-30 (see Execution Notes at the end)
**Created:** 2026-11-30
**Scope:** Every way a visitor moves around scripture.works: the workspace sidebar, the bar that stands in for it, the account entry point, and the headers of the public pages.
**Owner's brief:** "I need my site's navigation to be just as polished as its frontend."
**Baseline at audit:** after Course Correction 001. Audited in the browser at 1440×900 and 390×844, signed in and signed out.

---

## What the audit found

The reader, plans and Echoes are finished to a high standard. The way between them is not. Navigation was built piece by piece: each page carries its own copy of the "show sidebar" key, each public page has its own header, and the account links are styled differently from everything around them.

The most serious finding is about first visits. The reader opens as a page with the sidebar folded (the Page First Rule, 2026-11-27). On a screen wider than 62rem that leaves **no visible way to Plans, Echoes, Go to, the home page or sign-in**: only a 30px panel icon in the corner. The compact bar that carries all of these appears only on narrower screens.

| Workstream | Focus | Priority |
| :--- | :--- | :--- |
| **WS-1: Wayfinding blockers** | Places a visitor cannot reach, and layout that breaks while moving | **P0** |
| **WS-2: One workspace frame** | One top bar, one account menu, one source for labels | **P1** |
| **WS-3: One site header** | The public pages and Account share one header that knows who is signed in | **P1** |
| **WS-4: Details** | Scrolling, skip links, focus, naming | **P2** |

---

## WS-1: Wayfinding blockers (P0)

- [x] **CC-002-01 — Desktop with the sidebar folded has no navigation**
  - **Files:** `src/lib/components/app/WorkspaceShell.svelte`, `ShowRail.svelte`, `ReaderPage.svelte`, `PlansWorkspace.svelte`, `EchoesTimeline.svelte`
  - **Evidence:** `.compact` is `display: none` above 62rem, and `prefs.rail` defaults to `false`. A first visit to `/app/john/1` at 1440px shows the reader with a panel icon, two chevrons and "Study". Plans, Echoes, Go to (except by ⌘K), home and sign-in cannot be seen.
  - **Fix:** The compact bar becomes the workspace **top bar**, shown whenever the sidebar is not: folded on a wide screen, or no room for it. On wide screens it shows the sidebar key, the full lockup, the view switch centred, the sunken "Go to" field with its shortcut, and the account menu. It still steps aside while the reader reads down the page, so the page stays first. The three per-page copies of the sidebar key go away; the key lives once, in the bar.

- [x] **CC-002-02 — The sidebar slides open on every page load, and the page paints over it while it does**
  - **Files:** `src/lib/components/app/WorkspaceShell.svelte`, `src/lib/stores/workspace.svelte.ts`
  - **Evidence:** `workspace.init()` loads `rail: true` and sets `ready` in the same update. The `.ready` class turns the grid transition on in the same style change that widens the track, so the browser animates it: every load of `/app/plans` with the sidebar open shows a 0.38s slide, with the plans heading drawn on top of the sidebar's lockup. DESIGN.md says saved layouts "apply without sliding".
  - **Fix:** Turn transitions on two frames after the saved layout is applied. Keep the sidebar mounted, clipped by its track, at its full width while the track opens, so it slides in whole (as the Compare drawer does) and slides back out when folded instead of vanishing.

---

## WS-2: One workspace frame (P1)

- [x] **CC-002-03 — Account entry is a block of gold links, and differs between sidebar and bar**
  - **Files:** `src/lib/components/account/AccountControl.svelte`, `WorkspaceShell.svelte`, `BookRail.svelte`
  - **Evidence:** The sidebar footer shows the email over two gold underlined links ("Account", "Sign out"). Gold is reserved for the chosen thing, progress and the main action (the One Lamp Rule). The compact bar reuses the same block inside an unpositioned popover. Signing out from the sidebar does not lock the notes key first, unlike `/account`.
  - **Fix:** One `AccountMenu` component. In the sidebar it is a row (initial, email, "Account"); in the bar it is a key. Both open the same menu, placed against its trigger: the signed-in email, Account, Privacy, Sign out. Signed out, the sidebar row reads "Sign in · No account needed to read" and goes straight to sign-in. Sign out locks the notes key before the form is sent, as `/account` does.

- [x] **CC-002-04 — The same places carry different names**
  - **Files:** `BookRail.svelte`, `PlansWorkspace.svelte`, `WorkspaceShell.svelte`, `src/lib/plans/nav.ts`
  - **Evidence:** "Echoes timeline" in the sidebar, "Echoes" in the bar. "Create a plan" in the sidebar, "Create" in the Plans tabs. The Plans sections are listed twice in two files.
  - **Fix:** The view names and the Plans sections are defined once in `nav.ts` and read by the sidebar, the bar and the tabs: Reader, Plans, Echoes; Your plans, Discover, Create a plan, Study queue.

- [x] **CC-002-05 — Go to looks different in each place it appears**
  - **Files:** `BookRail.svelte`, `WorkspaceShell.svelte`
  - **Fix:** One `GoToField` component: the sunken field with its ⌘K/Ctrl K keycap (in the code font, as DESIGN.md asks for keycaps), or a raised search key where there is no room.

---

## WS-3: One site header (P1)

- [x] **CC-002-06 — Four hand-built headers on the public pages and Account**
  - **Files:** `src/routes/(site)/+page.svelte`, `src/routes/(site)/privacy/+page.svelte`, `src/routes/(app)/account/+page.svelte`
  - **Evidence:** Home has a sticky 3.5rem header with section links; Privacy has a smaller lockup and "← Home"; Account's lockup links to `/app` (the lockup means home everywhere else) beside "← Back to reader". From Privacy there is no way into the reader.
  - **Fix:** One `SiteHeader` component used by all three, same height, lockup and right-hand doors everywhere. Home passes its section links into it. The sign-in page and the error page keep their own centred, single-purpose layouts on purpose.

- [x] **CC-002-07 — The public pages say "Sign in" to someone who is signed in**
  - **Files:** new `src/routes/(site)/+layout.server.ts`
  - **Evidence:** Home's header always shows "Sign in"; the public pages are not told whether anyone is signed in.
  - **Fix:** The public layout passes one boolean, `signedIn` (never the email or id). Signed in, the header door reads "Account". Responses to a signed-in visitor are already `private, no-store` (CC-001-05). On phones the door stays visible instead of being hidden.

---

## WS-4: Details (P2)

- [x] **CC-002-08 — The current book scrolls in under its division label**
  - **Files:** `BookRail.svelte`
  - **Evidence:** The sidebar scrolls the current book to 44px from the top, under the sticky division label, so the book above it shows through the label's fade ("Luke" under "Gospels" when reading John).
  - **Fix:** Scroll to the division's label when the book is near the start of its division, otherwise put the book a third of the way down the list.

- [x] **CC-002-09 — No skip link inside the workspace**
  - **Fix:** "Skip to content" as the first focusable element of the workspace, to the page's `#main`.

- [x] **CC-002-10 — Folding or opening the sidebar can drop keyboard focus**
  - **Files:** `src/lib/stores/workspace.svelte.ts`
  - **Evidence:** `setRail` moves focus only when it has already fallen to `<body>`. A key that is hidden by a transition keeps focus until it disappears.
  - **Fix:** When the key that was pressed is one of the two sidebar keys, focus always moves to the other one.

- [x] **CC-002-11 — Echoes filters overlap the list on phones** (found during verification)
  - **Files:** `src/lib/components/echoes/EchoesTimeline.svelte`
  - **Evidence:** The Echoes page is a flex column of fixed height that scrolls. Its header was allowed to shrink, so on a phone the wrapped filter chips (2.75rem tall on touch) were drawn over the first rows of the list.
  - **Fix:** No part of the page shrinks to fit; the page scrolls as a whole.

---

## Not changed, deliberately

- **The sign-in page and the error page** keep their centred layouts: each has one job, a lockup that goes home, and a way into the reader.
- **The reader's own top bar** (chapter steps, title, Study) is unchanged; the workspace bar sits above it and steps aside while reading.
- **Opening the reader at `/app`** still waits for the browser to name the last place read, since that lives only in this browser (PS-1).

---

## Verification Gate

- `npm run check`, `npm run lint`, `npm test` pass.
- In the browser at 1440×900, 900×800 and 390×844, signed in and signed out: every view, Go to, account menu, home, privacy and account reachable from every workspace page; sidebar folds and opens with a slide and no overlap; reloading with the sidebar open does not slide; keyboard focus visible and kept on fold/open.

---

## Execution Notes (2026-11-30)

**Gate:** `npm run check` 0 errors / 0 warnings · `npm run lint` clean · `npm test` 28 files, 180 passed, 3 skipped. Checked in the browser at 1440×900, 900×800, 820×900, 390×844, 375×812 and 360×740, signed in and signed out.

**New:** `src/lib/components/SiteHeader.svelte`, `src/lib/components/account/AccountMenu.svelte`, `src/lib/components/app/GoToField.svelte`, `src/routes/(site)/+layout.server.ts`. **Removed:** `src/lib/components/account/AccountControl.svelte` (replaced by AccountMenu).

**Decisions made while executing**

- The top bar is the old compact bar, extended to wide screens, rather than a new element: one bar, one set of rules, and it already stepped aside while reading. Its appearance on a wide screen is the main visible change of this correction.
- `app.html` now also marks a sidebar left open (`data-rail="open"`), as it already marked Study, so the first paint matches the saved layout. Same key, same storage, nothing sent (PS-1).
- The sidebar stays mounted while folded (`inert`, hidden once its column has closed), so folding slides it out instead of cutting it.
- The public pages learn only `signedIn: boolean`. The email and id are not sent to them.
- The Go to keycap now uses the code font (`--mono`), as DESIGN.md asks for keyboard keys.
- DESIGN.md's Navigation and Layout sections are updated to describe the top bar, the account menu and the site header.

**Not checked:** signing out from the new menu was not pressed in the browser (it would end the test session in use); the form posts to the same `/account?/signOut` action as before, after locking the notes key.
