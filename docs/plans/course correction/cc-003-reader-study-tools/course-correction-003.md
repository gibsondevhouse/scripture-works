# Course Correction 003 — Reader Study Tools

**Status:** Executed 2026-11-30 (see Execution Notes at the end)
**Created:** 2026-11-30
**Scope:** The verse hover rail, reader hotkeys, status and priority picker, passage notes, Study Queue and their APIs. This work landed on 2026-11-30 (Phase 2.4 and 3.4), after Course Corrections 001 and 002.
**Baseline at audit:** `npm run check` (0 errors), `npm run lint` (clean), `npm test` (29 files, 186 tests passing). Audited by reading the code and in the browser at 1440×900 and 1024×768, signed in.

---

## What the audit found

The new tools work. The rail, the `S`/`P` picker and the hotkeys save correctly, and the server scopes every row to its owner. What is still weak is the area around them, which was mostly built before this pass:

- the export can drop notes;
- a draft can be saved to the wrong verse;
- a note can be deleted with one click;
- focus is lost in two places.

The 3.4 spec also promises more than is built.

Defects in the 2026-11-30 work itself were fixed during the review. They are listed under "Fixed during the audit" at the end.

| Workstream | Focus | Priority |
| :--- | :--- | :--- |
| **WS-1: Notes integrity** | Export, drafts, deletion, vault states | **P1** |
| **WS-2: Tracking data** | Queue rows that never leave, verse bounds | **P1** |
| **WS-3: Reader focus** | Focus lost on close, rail out of tab order, Focus mode memory | **P1–P2** |
| **WS-4: Spec divergence in 3.4** | Build or record what the notes and queue spec promises | **Decision** |
| **WS-5: Design-system drift** | Type ramp, radii and colours outside DESIGN.md | **P2** |

---

## WS-1: Notes integrity (P1)

- [x] **CC-003-01 — Export Markdown silently drops older notes**
  - **Files:** `src/lib/server/notes.ts:117` (`LIMIT 200`), `src/lib/components/study/StudyQueue.svelte:131-148`
  - **Evidence:** The export is built from `GET /api/notes`, which returns the 200 most recent notes. A reader with 250 notes gets a file without the 50 oldest, and nothing says so. The export is the only plaintext copy of encrypted writing.
  - **Fix:** Page through every note for the export (cursor on `updated_at, id`), or give the export its own route with no limit. Add a test with more than 200 notes.

- [x] **CC-003-02 — A draft follows the reader to another verse**
  - **Files:** `src/lib/components/study/PassageNotes.svelte:30, 46-92, 100-129`
  - **Evidence:** `draft` is never reset when the passage changes. Type on verse 3, choose verse 7, press Save: the note is saved to verse 7. The 3.4 spec asks for a flush on passage change.
  - **Fix:** Keep drafts per passage (a map keyed by book, chapter and verse), or save or clear the draft when the passage changes. Never send a draft to a verse it was not written on.

- [x] **CC-003-03 — One click permanently deletes an encrypted note**
  - **Files:** `src/lib/components/study/PassageNotes.svelte:142-153, 203-210`
  - **Evidence:** "Delete" removes the note at once, with no confirmation or undo. Every button is named only "Delete" (WCAG 2.4.6).
  - **Fix:** Offer undo (keep the ciphertext until a short toast expires), or ask first. Label each button `Delete note on verse {verse}`.

- [x] **CC-003-04 — The Notes section is blank while the vault loads or fails**
  - **Files:** `src/lib/components/study/PassageNotes.svelte:159-215`
  - **Evidence:** There are branches for signed out, `no-key`, `locked` and `unlocked`, but none for `loading` or `error` (the latter added in CC-001-13). The section shows only its heading, and `N` has nothing to focus.
  - **Fix:** Show a loading line, and an error line with a retry that calls `vault.retry()`, matching `VaultGate.svelte`.

---

## WS-2: Tracking data (P1)

- [x] **CC-003-05 — Verses reset to Unread / No priority stay in the Study Queue for good**
  - **Files:** `src/lib/server/notes.ts:231-243` (`listTracking`), `src/routes/api/tracking/+server.ts`
  - **Evidence:** The queue lists every row with `verse_start > 0`. Setting a verse back to Unread and No priority leaves its row in place, so it stays in the queue. Those rows also count toward the silent `LIMIT 250` and can push real items out.
  - **Fix:** When a verse-level row returns to `unread`/`none` with no tags, delete it, or leave it out of the queue query. Tell the reader when the queue is capped instead of truncating silently.

- [x] **CC-003-06 — Verse ranges are checked against a flat limit, not the chapter**
  - **Files:** `src/lib/server/notes.ts:59-74`
  - **Evidence:** `verseStart`/`verseEnd` only have to fall within 0–200, so ranges such as 0–N are accepted. Genesis 1:150 can be stored.
  - **Fix:** Validate against the chapter's real verse count (the reader pool already knows it), and reject ranges that start at 0 and end above it.

---

## WS-3: Reader focus (P1–P2)

- [x] **CC-003-07 — Esc with focus inside Compare drops focus to the page** (WCAG 2.4.3)
  - **Files:** `src/lib/components/app/ReaderPage.svelte:190-194` (`release`), `:273-277`; `CompareDrawer.svelte:115`
  - **Evidence:** In Read mode, press `N`, Tab to Save note, then press Esc. `release()` makes the drawer `inert` while focus is inside it, so focus falls to `<body>`. `CompareDrawer.close()` already hands focus back to the verse; the Esc path does not.
  - **Fix:** In `release()`, if focus is inside the drawer, the sheet or the rail, move it to the verse's number button first.

- [x] **CC-003-08 — The rail beside the chosen verse is out of tab order** (WCAG 2.4.3)
  - **Files:** `src/lib/components/reader/ReaderFlow.svelte` (the `.flow-rail` block before the units)
  - **Evidence:** The rail is the first child of `.flow`. Tab from the chosen verse's number goes to the next verse; the rail is reached only by Shift+Tab from verse 1. Hotkeys cover the same actions, but the rail should still follow its verse.
  - **Fix:** Render the rail after the chosen verse's number in the DOM (still positioned absolutely), or give the number button `aria-controls` and a key to move into the rail.

- [x] **CC-003-09 — Focus mode (`F`) is remembered as a folded sidebar after a reload**
  - **Files:** `src/lib/components/app/ReaderPage.svelte` (`F` handler), `src/lib/stores/workspace.svelte.ts` (`setRail`)
  - **Evidence:** `F` folds the sidebar with `setRail(false)`, which saves the preference. The layout to return to is held only in page memory, so after a reload a second `F` cannot restore the sidebar the reader had.
  - **Fix:** Make Focus mode a page state that does not save `rail`, or save the layout to return to alongside it.

---

## WS-4: Spec divergence in Subphase 3.4 (decision)

- [x] **CC-003-10 — Notes and queue features the 3.4 spec promises but the app lacks**
  - **Files:** `docs/plans/scripture-works-launch-plan/phase-3-*/subphase-3.4-*/README.md`, `PassageNotes.svelte`, `StudyQueue.svelte`
  - **Missing:**
    - autosave of notes;
    - Markdown preview;
    - the "Updated just now" line;
    - tags on notes;
    - Group by in the Study Queue;
    - the `tag:` filter.
  - **Evidence:** An unsaved draft is lost on reload without warning.
  - **Decision needed from the owner:** which of these to build before launch, and which to record as Diverged. Until then the 3.4 README says Done with these gaps pointed here. At minimum, warn before a reload or navigation loses a draft (`beforeNavigate` plus `beforeunload`).

---

## WS-5: Design-system drift (P2)

- [x] **CC-003-11 — 100 sizes, radii and colours sit outside DESIGN.md**
  - **Files:** across `src/lib/components/**` (run `npx impeccable detect src`)
  - **Evidence:** 73 font sizes are off the documented ramp, mostly 0.9375rem (20), 1.0625rem (12), 0.6875rem (10) and 1rem (7). There are also 18 radii (3px, 10px, 12px, 1px) and 9 colours (`#000`, two `rgba(0,0,0,…)` shadows, `#4b525c`). DESIGN.md documents the site's type ramp but not the workspace's denser UI sizes.
  - **Fix:** Decide the workspace ramp and document it in DESIGN.md (`ui-sm` 0.6875, `ui` 0.9375, `ui-lg` 1.0625 or similar). Then fold the strays into it, and into the rounded scale and shadow tokens. Do this as one pass with a before/after computed-style diff, as for the Tailwind removal.

---

## Fixed during the audit (2026-11-30)

These defects were in the 2026-11-30 work and were corrected before this record was written.

- **The Study columns rendered a hidden rail on every verse.** That was 144 invisible tab stops on John 3 and 704 on Psalm 119, and the rail stayed pinned over the chosen verse's text. It now renders only for the hovered verse, on the verse's last line (`Reader.svelte`).
- **The Read rail hid behind the Compare drawer.** At 1024px with the drawer open, three of its four buttons were behind the drawer. Placement is now measured: the rail sits in the margin when there is room, and otherwise shows above the line on hover only. It follows reflow through a `ResizeObserver` (`ReaderFlow.svelte`).
- **The "marked read" toast showed even when the save failed.** `workspace.toggleRead` now resolves whether the server kept the change, and the reader says so when it did not.
- **The status and priority picker could save into the wrong place.** A slow save could land in a chapter since left, or close and overwrite a newer opening. Each opening is now numbered, and rows for another chapter are dropped (`TrackingPopover.svelte`, `ReaderPage.svelte`).
- **Closing the picker could drop focus.** When the rail that opened it was gone, focus fell to the page. It now returns to the verse's number.
- **The picker toast always named the status.** Setting priority to Urgent said "· Unread". It now names the field that changed.
- **`D`, `E`, `N`, `S` and `P` jumped to verse 1 when no verse was chosen.** They now act on the first verse in view (`Reader.firstInView()`).
- **Accessible names were incomplete.** The drawer's tracking buttons now say "Status: …" and "Priority: …". The picker's Status/Priority switch is a pressed-button group, not tabs without panels.
- **The plan docs were out of step with the code.** The launch plan README, Phase 2 and 3 READMEs, Subphases 2.4, 3.2 and 3.4, and `progress.md` were synced. The Reading Workspace is shown at 95%, not 100%: text-size controls, Go to commands and the Apocrypha section remain. The test count was updated.

---

## Execution Notes (2026-11-30)

All eleven items were done. The gate passes:
- `npm run check`: 0 errors, 0 warnings.
- `npm run lint`: clean.
- `npm test`: 30 files, 196 passed, 3 skipped.
- `npm run build`: succeeds.
- `npx impeccable detect src`: no findings.

Each fix was checked in the browser, signed in as a throwaway local account that was deleted afterwards.

- **01:**
  - **Server:** `GET /api/notes` without a chapter returns one page (`NOTES_PAGE`, 200) plus a `next` cursor (`updated_at|id`, keyset, validated by `parseNotesCursor`).
  - **Export:** the Study Queue pages through every note, decrypts it in the browser, sorts in canon order, and writes a line saying how many notes could not be decrypted. "Recent notes" still lists the first page.
  - **Verified:** a browser export with 206 notes picked up all of them and reported the 205 seeded undecryptable ones.
- **02:**
  - **Drafts:** they live in `src/lib/study/drafts.svelte.ts`, keyed by visitor, book, chapter and verse. Each verse keeps its own, and drafts survive the drawer closing and moving within the app.
  - **Privacy:** drafts are plaintext, so they are never written to browser storage. They are cleared when the vault locks or the visitor changes.
- **03:**
  - **Confirmation:** Delete asks first, inline ("Delete this note for good?", Delete / Keep), with focus on Keep. Keep returns focus to the Delete button.
  - **Labels:** each Delete button is named "Delete note on verse N". The ask-first path was chosen over undo: undo would hold a pending delete across unmount and unload, and a lost delete is worse than one extra click.
- **04:**
  - **Loading:** Notes shows a loading line while the vault loads.
  - **Error:** if loading fails, it shows an error line with Try again (`vault.retry()`).
- **05:**
  - **Server cleanup:** a verse-level row saved back to Unread with no priority and no tags is deleted in the same transaction.
  - **Queue query:** it no longer lists such rows, and asks for `QUEUE_LIMIT + 1`. `GET /api/tracking` returns `capped`, and the queue says it is showing the first 250.
- **06:**
  - **Verse counts:** `src/lib/server/verse-bounds.ts` counts each chapter's highest verse across all translations once, from the read-only pool. `upsertNote` and `upsertTracking` both use it.
  - **Ranges:** 0–0 is the whole chapter and 0–N is refused. If the library cannot be reached, 200 stands in, so saving keeps working.
- **07:** `release()` moves focus from Compare, the sheet or the rail to the verse's number before Compare goes inert. Verified: Esc from the Status button lands on "John 3:16".
- **08:**
  - **Tab order:** the Read-mode rail is rendered inside its verse, after the text. Tab goes number → Compare, Status, Note, Echoes → next verse.
  - **Markup:** `VerseHoverRail`'s root became a `<span>`, so it is valid inside a `<p>` and renders from the server without a hydration mismatch.
- **09:** The layout Focus mode returns to is saved as `prefs.focus` (validated in `loadPrefs`, covered by `prefs.spec.ts`). Verified across a reload.
- **10:**
  - **Draft guard:** leaving the page with unsaved writing asks first (`beforeunload` in `WorkspaceShell`); moving within the app keeps it.
  - **Built later the same day, at the owner's request (one living note per verse):**
    - autosave, on a 400ms pause, capped at once a second per note, and flushed on blur and on verse change;
    - a Markdown preview, drawn from a parsed tree with no raw HTML;
    - the "Updated just now" line;
    - encrypted passage tags, as chips in the Compare panel;
    - Study Queue grouping by Priority, Status or Book;
    - `tag:#name` and word search;
    - drawn status icons replacing the Unicode glyphs.
  - **Server:** the note write limit was raised to 120 a minute for autosave.
  - **Tests:** `markdown.spec.ts` and `tags.spec.ts` (tag sealing bound to the passage, and query parsing).
- **11:**
  - **DESIGN.md:** now records the workspace's own type steps (page, chapter, plan and template titles, figure, section title, stat, reading, reading small, UI, UI large, key), the radii `hairline` 1px, `tick` 3px, `card` 10px and `dialog` 12px, and `shadow-ink`. The Typography, Shapes and Shadow sections describe them.
  - **Result:** these were the values the app already shipped, so nothing changed on screen, and the detector went from 100 findings to 0.
  - **Exempt:** the sign-in email's grey is exempted for its file only, since an email is light and styled inline for mail clients (`.impeccable/config.json`, with the reason).

**Found and fixed while verifying:** on the sign-in page, a whole code arriving as one text insertion kept only its last digit. Some autofill and input tools do this. Such input now fills the boxes like a paste (`login/+page.svelte`).

**Tests added:**
- `src/lib/server/study-tools.spec.ts`: verse bounds, a note past the chapter's end refused, notes paging past 200 without repeats, cursor validation, reset rows removed, tagged reset rows kept, the queue asking for one row past its limit.
- A Focus-mode case in `prefs.spec.ts`.

---

## Review pass before commit (2026-11-30)

Before this work was committed, five reviewers read the whole change (server, notes and vault, Markdown, reader focus, Study Queue), and a second reviewer tried to disprove each finding. The ones that held were fixed, each fix was checked by another reviewer, and the result was tried in the browser with a throwaway local account that was deleted afterwards.

**Notes editor (`PassageNotes.svelte`, `drafts.svelte.ts`)**
- A save that finished after the editor moved to another note left the list stale and "Saving…" stuck; opening the note again could then overwrite the newer text. A finished save now updates the list whichever note is open.
- A deleted note could be re-created by the save that followed the delete. Deleted ids are now refused, and the delete waits for any save already on its way.
- Drafts are kept per note, not per verse, so a failed save is no longer lost when another note on the same verse is edited. A draft equal to the saved text is dropped, so the leave-page prompt no longer sticks.
- Focus returns to a sensible place after a failed delete and after deleting from Preview.

**Markdown (`markdown.ts`)**
- A heading line containing a Unicode line separator made the parser loop forever and hang the tab. Every branch of the parser now moves forward, and those characters split lines.
- Long runs of spaces and deep block quotes can no longer freeze or crash the preview.
- Links with brackets earlier on the line, links with parentheses in the address, `[text](not an address)`, and `***bold italic***` now render as written. Only http, https and mailto addresses ever become links.

**Study Queue (`StudyQueue.svelte`)**
- The export keeps its structure when a note has its own headings or an unclosed code fence, counts only the notes it wrote, and says when tags may be missing.
- A row set back to Unread and No priority leaves the list at once.
- Note text is blanked the moment the vault locks.

**Server (`notes.ts`, `/api/notes`)**
- The export pages on the note's creation time (`GET /api/notes?export=1`), so a note edited during an export is no longer skipped.
- A cursor with an impossible date answers 400, not 500.

**Reader (`TrackingPopover.svelte`, `ReaderPage.svelte`, `TagEditor.svelte`)**
- Enter on the picker's Close, Status or Priority button now presses that button; before, it saved the highlighted option.
- `F` with a verse chosen no longer overwrites the layout Focus mode returns to.
- A failed tag save on one verse no longer hides the tag editor on the next, or shows another verse's tags.

**Recorded, not built**
- Subphase 3.2's 14-day pace forecast is not built. The 3.2 README now says so.

**Gate after the fixes:** `npm run check` 0 errors; `npm run lint` clean; `npm test` 33 files, 233 passed, 3 skipped; `npm run build` succeeds.

