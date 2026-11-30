# Course Correction 001 — Post-Study Plans Hardening, Remediation & Cleanup

**Status:** Executed 2026-11-30 (see Execution Notes at the end)  
**Created:** 2026-11-30  
**Scope:** Milestone hardening / stabilization, security & privacy remediation, accessibility & operational readiness, tech-debt paydown, and test/repo hygiene following Phase 1.5–1.6 (Accounts & Vault) and Phase 3 (Reading Plans & Study Queue).  
**Baseline at Audit:** `npm run check` (0 errors), `npm run lint` (clean), `npm test` (17 files, 115 tests passing).

---

## Executive Summary & Priority Mapping

Aligned with the launch plan's **Four Equal Priorities** (**Privacy**, **Security**, **Presentation**, **Stability**), findings are organized into six actionable workstreams so they can be executed and verified in clean passes:

| Workstream | Focus | Priority |
| :--- | :--- | :--- |
| **WS-1: Critical & High-Impact Fixes** | Broken user flows, auth/redirect/security bugs, privacy leaks | **P0 — Blockers** |
| **WS-2: Data Integrity & API Hardening** | DB collisions, validation gaps, transactions, rate limiting, caching | **P1 — High** |
| **WS-3: Client Stability & Async Races** | Store/component races, silent failures, SSR hydration, script safety | **P1 — High** |
| **WS-4: Accessibility & Keyboard UX** | Focus management, ARIA compliance, mobile chrome, contrast | **P1 — High** |
| **WS-5: DB Performance & Production Readiness** | Pool sizing, missing indexes, reverse-proxy config, `robots.txt` | **P2 — Pre-Launch** |
| **WS-6: Test Reliability, Pruneable Code & AI Slop** | Test isolation/coverage, dead code removal, deduplication, slop cleanup | **P2 — Cleanup** |

---

## WS-1: Critical & High-Impact Fixes (P0)

### Security & Privacy Blockers

- [x] **CC-001-01 — Open redirect bypass in `_sanitizeNext` via ASCII tab (`\t`)**
  - **Files:** `src/routes/(site)/login/+page.server.ts:16-22` (used at `:49-51, 64-73, 131, 172`)
  - **Evidence:** `_sanitizeNext` checks `!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')`, but `/%09/evil.com` decodes to `/\t/evil.com`. HTAB is valid in `Location` headers and stripped by browsers per WHATWG URL parsing, redirecting to `//evil.com`.
  - **Fix:** Reject ASCII control characters (`[\x00-\x1f\x7f]`) and backslashes, and validate with `new URL(raw, 'https://invalid.local').origin === 'https://invalid.local'`.

- [x] **CC-001-02 — Same-browser OTP cookie binding bypass & unthrottled OTP verification route**
  - **Files:** `src/hooks.server.ts:35-55, 84`, `src/routes/(site)/login/+page.server.ts:140-147`, `src/lib/server/auth.ts:140-156`
  - **Evidence:** `sw_otp_pending` cookie binding is enforced only in `/login?/verifyCode`, not on Better Auth's direct `POST /api/auth/sign-in/email-otp`. Better Auth also exposes `POST /api/auth/email-otp/check-verification-otp`, which is not covered by `otp-verify-ip` (falling into the 120/min generic API bucket).
  - **Fix:** Block direct external access to `/api/auth/sign-in/email-otp` and `/api/auth/email-otp/*` (or enforce `sw_otp_pending` + `otp-verify-ip` uniformly in `hooks.server.ts`).

- [x] **CC-001-03 — Security headers bypassed on `/api/auth/*` and `429` rate-limit responses**
  - **Files:** `src/hooks.server.ts:30-62, 64-99`
  - **Evidence:** `sequence(rateLimit, authHook, securityHeaders)` places `securityHeaders` last. Both `rateLimit` (on 429) and `svelteKitHandler` inside `authHook` (on all `/api/auth/*` routes) return responses directly without calling `resolve(event)`, omitting `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS`.
  - **Fix:** Place `securityHeaders` first: `sequence(securityHeaders, rateLimit, authHook)`.

- [x] **CC-001-04 — Public caching of `(app)` `__data.json` containing user PII**
  - **Files:** `src/routes/(app)/app/(workspace)/[book]/[chapter]/+page.server.ts:26`, `src/routes/(app)/+layout.server.ts`
  - **Evidence:** Sets `cache-control: public, max-age=300` whenever `isDataRequest` is true. Navigating from `/` into `/app/[book]/[chapter]` bundles `(app)/+layout.server.ts` (`{ user: { id, email, name } }`) into the same `__data.json` response, marking user PII as publicly cacheable without `Vary: Cookie`.
  - **Fix:** Remove `public` caching on `(app)` data requests (or set `private, no-store` whenever a session/cookie is present, and never cache responses that include `(app)/+layout.server.ts` user data).

- [x] **CC-001-05 — Missing `Cache-Control: no-store` on all private authenticated API endpoints**
  - **Files:** `src/routes/api/{vault,notes,tracking,progress,plans,plans/[id],plans/[id]/schedule}/+server.ts`, `src/hooks.server.ts`
  - **Evidence:** Public endpoints set `public, max-age=3600`, while authenticated endpoints (including `/api/vault` wrapped keys and `/api/notes` encrypted notes) set no `Cache-Control` header at all.
  - **Fix:** Default `/api/auth/*` and authenticated `/api/*` responses to `Cache-Control: private, no-store` in `hooks.server.ts` unless explicitly marked `public`.

- [x] **CC-001-06 — Hardcoded HMAC fallback secret & missing `BETTER_AUTH_URL` production guard**
  - **Files:** `src/routes/(site)/login/+page.server.ts:24-26`, `src/lib/server/auth.ts:43-46`
  - **Evidence:** `bindingSecret()` falls back to `'dev-only-insecure-secret-...'` even in production if `BETTER_AUTH_SECRET` is unset. `auth.ts` makes `BETTER_AUTH_URL` optional and omits `trustedOrigins`, causing Better Auth to infer `baseURL`/`trustedOrigins` dynamically from incoming `Host` headers.
  - **Fix:** Throw in production if `BETTER_AUTH_SECRET` or `BETTER_AUTH_URL` is missing, and pin `trustedOrigins: [new URL(baseURL).origin]`.

- [x] **CC-001-07 — Incomplete account deletion (`verification` email PII retained & unawaited IndexedDB wipe)**
  - **Files:** `src/lib/server/auth.ts:34-36, 71-75`, `src/routes/(app)/account/+page.svelte:86, 184`
  - **Evidence:** `deleteUserAccount` deletes from `"user"` only; the unlinked `verification` table retains `sign-in-otp-<email>` rows indefinitely. `user.deleteUser.enabled = true` also exposes `POST /api/auth/delete-user` directly without cleaning `verification`. On the client, `onsubmit={() => void clearDeviceKey()}` fires an async IDB delete during a synchronous form submit that redirects to `/` (which never runs `vault.sync(null)`), risking leaving the `CryptoKey` in IndexedDB on shared devices.
  - **Fix:** Delete matching `verification` rows for the user's email inside the `deleteUserAccount` transaction, disable unused `/api/auth/delete-user` (or hook `beforeDelete`), and `await clearDeviceKey()` before submitting sign-out/delete forms.

### Broken User-Facing Flows

- [x] **CC-001-08 — Vault recovery code screen is immediately unmounted during setup**
  - **Files:** `src/lib/components/vault/SetPassphrasePanel.svelte:26-28, 45-93`, `src/lib/stores/vault.svelte.ts:55-71`, `src/lib/components/study/PassageNotes.svelte:129-140`, `src/routes/(app)/account/+page.svelte:96-102`, `src/lib/components/plans/VaultGate.svelte:21-38`
  - **Evidence:** `vault.setup()` sets `this.status = 'unlocked'` before returning `bundle.recoveryCode`. All callers unmount `<SetPassphrasePanel>` as soon as `status !== 'no-key'`, so the user never sees their one-time recovery code and `oncomplete` never runs.
  - **Fix:** Hold transition to `'unlocked'` until the user acknowledges the recovery code (e.g., introduce a `'recovery-pending'` status or explicit `vault.completeSetup()` called by `finish()`).

- [x] **CC-001-09 — Undefined CSS tokens (`--gold`, `--mono`, `--text-muted`) break `/login` button contrast, focus rings & `/privacy` links**
  - **Files:** `src/lib/styles/foundation.css:66-110`, `src/routes/(site)/login/+page.svelte:261-310`, `src/routes/(site)/privacy/+page.svelte:194-197`, `src/lib/components/app/ChapterTurn.svelte:122-124`, `src/lib/components/vault/SetPassphrasePanel.svelte:147`
  - **Evidence:** `--gold`, `--mono`, and `--text-muted` do not exist in `foundation.css`. On `/login`, `.button.primary` renders dark `#14120e` text on a transparent background over a dark `#111317` card. Meanwhile `static/fonts/jetbrains-mono-latin.woff2` is shipped in `static/` without a `@font-face` or `--mono` token.
  - **Fix:** Replace `--gold` with `--accent-gold` and `--text-muted` with `--text-secondary`; either wire `@font-face` + `--mono` for JetBrains Mono (if used for codes/shortcuts) or remove the unused font binary and use system monospace.

- [x] **CC-001-10 — `/login` form actions strip `?next=`, break SSR step state, leak stale errors, and corrupt OTP box input**
  - **Files:** `src/routes/(site)/login/+page.svelte:7-61, 78-138`, `src/routes/(site)/login/+page.server.ts:48-64, 131`
  - **Evidence:**
    - Relative `action="?/..."` drops `?next=` from the URL; `data.next` is never forwarded.
    - `step` initializes to `'email'` and only updates in `$effect` (not during SSR), breaking progressive enhancement and flashing on POST.
    - `useDifferentEmail()` leaves `form?.error` rendered on the email form.
    - OTP inputs have `maxlength={6}`; typing into a filled box yields `clean.length === 2`, triggering the paste handler and overwriting `digits[0..5]` from index 0.
  - **Fix:** Pass `next` via hidden input (or preserve query param in action URL), derive initial `step` from `form?.step ?? 'email'`, track dismissed error state, and handle single-box replacement vs multi-digit paste properly (using `onpaste` + single-char input).

- [x] **CC-001-11 — Uncaught `RangeError` when clearing start date in `TemplatePage`**
  - **Files:** `src/lib/components/plans/TemplatePage.svelte:27, 37-39, 144`
  - **Evidence:** `buildSchedule()` is called unconditionally when `startDate === ''`, throwing `RangeError: Invalid time value` in `addDays()`.
  - **Fix:** Guard `startDate` as in `PlanBuilder.svelte:102` and `ScheduleEditor.svelte:53`.

- [x] **CC-001-12 — Permanent `"Loading plan…"` hang on non-404 errors in `PlanView`**
  - **Files:** `src/lib/components/plans/PlanView.svelte:40-51, 204-208`
  - **Evidence:** `load()` ignores network errors (`res === null`) and non-404 HTTP errors (`401`/`403`/`500`/`503`), leaving `!missing && !plan` forever.
  - **Fix:** Set an explicit error/failure state with retry button on any `!res?.ok` (and redirect or show sign-in prompt on `401`).

- [x] **CC-001-13 — Vault `sync()` traps users in broken `'locked'` (`record === null`) or permanent `'loading'` state**
  - **Files:** `src/lib/stores/vault.svelte.ts:26-46`, `src/lib/crypto/key-store.ts:13-24, 41-61`
  - **Evidence:** On `/api/vault` failure, `status` becomes `'locked'` with `record === null`, causing unlock/recover to throw `'No key record found.'`. On IndexedDB open/read rejection (e.g. private browsing), `sync()` rejects uncaught and leaves `status = 'loading'` forever; `setup()`/`unlock()`/`recover()`/`changePassphrase()` throw *after* the server write succeeded if `saveDeviceKey()` rejects.
  - **Fix:** Add an `'error'` vault status (with retry) on fetch failure, wrap `key-store.ts` IDB open/read/write gracefully (treating blocked IDB as memory-only fallback rather than crashing), and attach `tx.onabort` to every IDB transaction.

---

## WS-2: Data Integrity & API Hardening (P1)

- [x] **CC-001-14 — Shared `(book_abbrev, chapter, 0, 0)` key collision between reading progress and passage tracking**
  - **Files:** `src/lib/server/progress.ts:57-83`, `src/lib/server/notes.ts:52-67, 245-296`
  - **Evidence:** `setChapterRead(..., false)` deletes the `verse_start = 0, verse_end = 0` row from `passage_tracking`, wiping any chapter-level `priority`, `tags_enc`, or `'studying'`/`'revisit'` status. Conversely, `upsertTracking` can overwrite `status = 'completed'` without updating `reading_plan_items`.
  - **Fix:** Decide and enforce a clean separation: either preserve non-progress fields (reset `status = 'unread'` instead of `DELETE` when `priority`/`tags_enc` exist) and synchronize `reading_plan_items` when chapter-level status changes, or disallow `(0, 0)` in `upsertTracking` if chapter completion is owned by `progress.ts`.

- [x] **CC-001-15 — Impossible to clear encrypted tags in `upsertTracking` & PK collision / UUID oracle**
  - **Files:** `src/lib/server/notes.ts:258-296`, `src/routes/api/tracking/+server.ts:44-53`
  - **Evidence:**
    - `tags_enc = COALESCE(EXCLUDED.tags_enc, passage_tracking.tags_enc)` prevents clearing tags via `tagsEnc: null`.
    - Client-supplied `id` with `ON CONFLICT (user_id, book_abbrev, chapter, verse_start, verse_end)` throws unhandled PG `23505` (500) if that UUID already exists on another row (cross-user oracle).
    - Non-string `id`/`tagsEnc` are silently coerced instead of returning 400.
  - **Fix:** Distinguish omitted vs explicit `null` for `tagsEnc`, stop accepting arbitrary client `id` on `passage_tracking` (or validate ownership and handle conflicts cleanly), and reject malformed optional fields with 400.

- [x] **CC-001-16 — Unreachable 404 swallowed into 503 in `GET /api/book-verse`**
  - **Files:** `src/routes/api/book-verse/+server.ts:16-24`
  - **Evidence:** `if (!verse) error(404, ...)` is inside `try { ... } catch { error(503, ...) }`, turning 404 into 503.
  - **Fix:** Move `if (!verse) error(404, ...)` outside the `try/catch` (or rethrow `isHttpError(err)`).

- [x] **CC-001-17 — Non-transactional partial writes on 400 in `PATCH /api/plans/[id]`**
  - **Files:** `src/routes/api/plans/[id]/+server.ts:46-72`
  - **Evidence:** Commits `setPlanStatus` and `rebalancePlan` before validating `titleEnc` and `schedule`, returning 400 after mutating DB.
  - **Fix:** Validate the entire request payload up front before executing any DB writes, and wrap multi-step updates in a single `transaction()`.

- [x] **CC-001-18 — `reschedulePlan` returns mismatched `targetEndDate` when all items are read**
  - **Files:** `src/lib/server/plans.ts:462-469`
  - **Evidence:** When `unread.rows.length === 0`, `target_end_date` is not updated in Postgres, yet returns `{ rescheduled: 0, targetEndDate: change.endDate }`.
  - **Fix:** Return the actual persisted `target_end_date` (or update it consistently).

- [x] **CC-001-19 — Conflicting rate-limit buckets & unbounded in-memory `Map`**
  - **Files:** `src/lib/server/rate-limit.ts:9-25`, `src/routes/api/plans/+server.ts:16`, `src/routes/api/plans/[id]/+server.ts:34, 80`
  - **Evidence:** `POST /api/plans` (10/min) and `PATCH`/`DELETE /api/plans/[id]` (30/min) share key `plan-write:${user.id}`. `rate-limit.ts` has no max-size cap and shares one `lastSweep` across different `windowMs` callers.
  - **Fix:** Separate bucket keys (`plan-create:` vs `plan-edit:`), add a max-entry cap / LRU eviction and per-window sweep in `rate-limit.ts`.

- [x] **CC-001-20 — Missing input bounds & filter validation on `/api/vault`, `/api/notes`, `/api/plans`**
  - **Files:** `src/lib/server/vault.ts:14-25`, `src/routes/api/notes/+server.ts:10-24, 57-69`, `src/lib/server/plans.ts:155-221, 335-343`
  - **Evidence:**
    - `kdfIterations` and `keyVersion` lack upper bounds (PG int32 overflow throws 500; extreme iterations freeze browser).
    - `sourceAiModel` has no max length / format check (allows arbitrary plaintext up to 512 KB in an encrypted-text table).
    - `GET /api/notes?book=gn` (without `chapter`) silently ignores the filter and returns 200 unfiltered notes instead of 400.
    - `createPlan` has no per-user plan cap and `listPlans` / chapter-filtered `listNotes` have no `LIMIT`.
  - **Fix:** Cap `kdfIterations` (e.g. `<= 5_000_000`) and `keyVersion` (`<= 1_000_000`), validate `sourceAiModel` (`^[a-z0-9._-]{1,64}$`), return 400 on partial `book`/`chapter` query params, and enforce reasonable caps/LIMITs on plans and notes.

- [x] **CC-001-21 — Inconsistent production DB fallback & `.env` loading; non-idempotent migration `006`**
  - **Files:** `src/lib/server/db.ts:12-17`, `src/lib/server/db-write.ts:18-26`, `db/migrations/006_plan_library.sql:15, 18`
  - **Evidence:** `db.ts` falls back to migration-owner `DATABASE_URL` in production when `APP_DATABASE_URL` is unset (unlike `db-write.ts`). Neither guards `process.loadEnvFile('.env')` with `NODE_ENV !== 'production'`. Migration `006` unconditionally references `is_active` before dropping it, failing on re-run.
  - **Fix:** Centralize `.env` loading (non-prod only), block `DATABASE_URL` fallback in production for `db.ts`, and guard `006_plan_library.sql` `UPDATE` with a `DO $$ IF EXISTS (SELECT 1 FROM information_schema.columns ...)` check.

- [x] **CC-001-22 — Crash on empty corpus in `getAtlas()` & AAD binding on wrapped vault keys**
  - **Files:** `src/lib/server/atlas.ts:225-227`, `src/lib/crypto/keys.ts:90-119`
  - **Evidence:** `all.reduce(...)` in `getAtlas()` throws `TypeError` on an empty `verses` table. `wrapDataKey`/`unwrapDataKey` omit AES-GCM `additionalData` (unlike `envelope.ts`).
  - **Fix:** Guard empty `all` in `getAtlas()`. Add AAD binding on wrapped keys on the next key version (`keyVersion: 2`) if/when migrating vault format.
  - **Outcome:** Empty-corpus guard done. AAD on wrapped keys deferred to `keyVersion: 2` by design (comment in `keys.ts`); vault format unchanged.

---

## WS-3: Client Stability, Async Races & Scripts (P1)

- [x] **CC-001-23 — Async race conditions & cross-session leaks in stores**
  - **Files:** `src/lib/stores/vault.svelte.ts:20-53`, `src/lib/stores/plans.svelte.ts:52-79, 144-156, 179-197`, `src/lib/stores/workspace.svelte.ts:56-77`
  - **Evidence:**
    - `vault.sync()` and `plans.refresh()`/`decryptTitles()`/`loadReadCounts()` lack `AbortController` / generation checks, so in-flight responses can overwrite signed-out state or clobber newer mutations.
    - `workspace.toggleRead()` skips `bookProgress` rollback if the user navigated away during the request, and rapid double-toggles race `POST /api/progress`.
  - **Fix:** Add request-generation / `AbortController` guards in `vault.svelte.ts` and `plans.svelte.ts`, re-check `this.userId` after every `await`, and serialize or roll back `bookProgress` by `book.abbrev` in `workspace.toggleRead()`.

- [x] **CC-001-24 — Async race conditions, silent failures & stale state in UI components**
  - **Files:** `src/lib/components/study/PassageNotes.svelte:34-121`, `src/lib/components/study/StudyQueue.svelte:73-97`, `src/lib/components/plans/FullSchedule.svelte:13-51`, `src/lib/components/plans/PlanView.svelte:40-51, 149-176`, `src/routes/(app)/account/+page.svelte:48-53`, `src/routes/(app)/app/(workspace)/plans/discover/[template]/+page.svelte:19`, `src/lib/home-view.svelte.ts:69-71`, `src/lib/components/app/WorkspaceShell.svelte:72, 90`
  - **Evidence:**
    - `PassageNotes.saveNote` can prepend a saved note into a newly selected verse; `removeNote` has no error handling; load effect lacks `AbortController`.
    - `StudyQueue` swallows load failures (showing "No tracked passages") and doesn't check `res.ok` or roll back `updateItem`.
    - `FullSchedule` lacks abort/generation guard, unguarded `res.json()`, and never resets `placed` when `planId` changes.
    - `PlanView.saveTitle` has no `busy` guard or `encryptField` error handling.
    - `account/+page.svelte` `onEraseVault()` has no `try/catch` or `busy` state.
    - `discover/[template]/+page.svelte` does not wrap `<TemplatePage>` in `{#key template.id}`, leaking form state across templates.
    - `homeView.setView()` calls `goto().finally(...)` without `.catch()`.
  - **Fix:** Add `AbortController`/generation checks, `try/catch` + user-visible error states + `busy` guards, `{#key template.id}`, and `.catch(() => {})` on `goto()`.

- [x] **CC-001-25 — Client logic & validation edge cases**
  - **Files:** `src/lib/components/plans/YourPlans.svelte:31-38`, `src/lib/plans/schedule.ts:140-156, 193-195`, `src/lib/prefs.ts:27-53`, `src/lib/components/study/StudyQueue.svelte:126-132`, `src/lib/components/app/ReaderPage.svelte:178-182`, `src/lib/atlas-tags.ts:22-27, 73`
  - **Evidence:**
    - `YourPlans` header undercounts due/left chapters by omitting `p.todayMore`.
    - `buildSchedule()` turns `pace.perDay === 0` into `Infinity` → 1 ch/day instead of `null`; `readingDates()` spins 7,700 iterations when `readDays === 0`.
    - `loadPrefs()` doesn't floor fractional `last.chapter`, allows `Infinity` for `last.verse`, and shares a mutable `defaultPrefs.columns` array reference.
    - `StudyQueue` filter omits `'unread'`; `ReaderPage` sign-in prompt doesn't reset across chapters in the same book; `atlas-tags.ts` calls `getComputedStyle(document.body)` inside a tight loop.
  - **Fix:** Include `todayMore`, guard `pace.perDay <= 0` and `(readDays & EVERY_DAY) === 0`, floor/finite-check/copy in `prefs.ts`, add `'unread'` filter option, reset on `place` in `ReaderPage`, and hoist `getComputedStyle` out of the loop.

- [x] **CC-001-26 — SSR / hydration mismatches & discarded server errors**
  - **Files:** `src/lib/components/app/BookRail.svelte:41`, `src/lib/components/app/GoTo.svelte:55`, `src/lib/components/home/ReadingTime.svelte:63`, `src/hooks.server.ts:71-82`, `src/routes/(app)/app/(workspace)/[book]/[chapter]/+page.server.ts:36-39`
  - **Evidence:** `navigator.platform` and `matchMedia` are read at module/component init, causing SSR/hydration mismatches. `hooks.server.ts` and `[book]/[chapter]/+page.server.ts` discard caught error objects instead of logging them safely.
  - **Fix:** Read browser-only globals in `$effect`/`onMount` (with reactive `matchMedia` listener in `ReadingTime`), and log sanitized error codes/messages in server `catch` blocks.

- [x] **CC-001-27 — Seeding & migration script reliability**
  - **Files:** `scripts/seed-embeddings.ts:29-59, 125-173`, `scripts/fetch-data.ts:23`, `scripts/derive-chronology.ts:89`, `scripts/migrate.ts:68`, `scripts/seed-bible.ts:139, 189-198`, `scripts/seed-echoes.ts:61-75, 193`, `scripts/seed-layout.ts:179`, `scripts/lib/zip.ts:13-39`
  - **Evidence:**
    - `seed-embeddings.ts` holds a single DB transaction open across all Gemini HTTP calls and sleeps 32s after the final failed retry.
    - No fetch script sets `AbortSignal.timeout`.
    - All 5 DB scripts run unguarded `ROLLBACK` in `catch` (masking original errors on dropped connections).
    - `seed-bible.ts` `summariseRefs()` misformats non-contiguous verse lists as `first-last`.
    - `zip.ts` lacks buffer bounds and local-header signature checks; `seed-echoes.ts` splits only on `\n` (breaks on CRLF).
  - **Fix:** Extract `withTransaction()` (with guarded `ROLLBACK`) into `scripts/lib/db.ts`, commit embeddings per batch outside network retries, add `AbortSignal.timeout`, fix `summariseRefs()`, validate ZIP bounds/signatures, and split TSV on `/\r?\n/`.

---

## WS-4: Accessibility & Keyboard UX (P1)

- [x] **CC-001-28 — Unreachable account controls on mobile & unreachable sidebar toggle on Plans/Echoes**
  - **Files:** `src/lib/components/app/WorkspaceShell.svelte:177-197, 333-336`, `src/lib/components/plans/PlansWorkspace.svelte`, `src/routes/(app)/app/(workspace)/echoes/+page.svelte`
  - **Evidence:** Below `62rem`, `.rail` (containing `<AccountControl>`) is hidden and `.compact` omits `<AccountControl>`, leaving mobile/tablet users with no sign-in/sign-out/account entry point. When the sidebar is collapsed (`rail === false`), neither `PlansWorkspace` nor `echoes/+page.svelte` renders a "Show sidebar" button (unlike `ReaderPage`).
  - **Fix:** Include `<AccountControl>` in `.compact` header and render a consistent "Show sidebar" button across all workspace views when collapsed.

- [x] **CC-001-29 — Global `ArrowLeft`/`ArrowRight` shortcut collision & `GoTo` Backspace gap**
  - **Files:** `src/lib/components/app/ReaderPage.svelte:205-233`, `src/lib/components/app/GoTo.svelte:151-167, 308`
  - **Evidence:** `ReaderPage` intercepts `ArrowLeft`/`ArrowRight` globally on `window`, navigating away from the chapter even when focused inside toolbar buttons or `CompareDrawer`. `GoTo` advertises `Backspace all books` in the footer, but only listens on `<input>`, not when focus is on chapter `.key` buttons.
  - **Fix:** Restrict arrow-key chapter turning when focus is inside interactive controls/drawers (or require no focused button/drawer), and handle `Backspace` at the `GoTo` dialog container level when a book is selected.

- [x] **CC-001-30 — Focus loss on interactive toggles & missing `Escape` on `ScheduleEditor`**
  - **Files:** `src/lib/components/plans/PlanView.svelte:213-232, 388-390`, `src/lib/components/plans/ScheduleEditor.svelte:45-49, 91-135`, `src/lib/components/app/CompareDrawer.svelte:62, 69, 102, 116`, `src/lib/components/app/WorkspaceShell.svelte:161-174`
  - **Evidence:** Clicking `Rename` in `PlanView`, closing `CompareDrawer`, closing `ScheduleEditor`, or collapsing `BookRail` drops focus to `document.body`. `ScheduleEditor` has no `Escape` handler.
  - **Fix:** Move focus to the rename input on open, restore focus to trigger buttons on close/collapse, and handle `Escape` in `ScheduleEditor`.

- [x] **CC-001-31 — ARIA compliance, contrast & heading hierarchy fixes**
  - **Files:** `src/lib/components/plans/PlanBuilder.svelte:178-185, 216-259`, `src/lib/components/app/BookRail.svelte:223, 259-260`, `src/lib/components/app/GoTo.svelte:207-226`, `src/lib/components/study/StudyQueue.svelte:156-186`, `src/lib/components/study/PassageNotes.svelte:125`, `src/lib/components/plans/ReadDaysPicker.svelte:65-68`
  - **Evidence:**
    - `PlanBuilder` `role="radiogroup"` lacks arrow-key navigation and roving `tabindex`; division toggle buttons use `aria-pressed={state === 'all'}` instead of `'mixed'` for partial selection.
    - `BookRail` sets `aria-controls="chapters-{b.slug}"` on 60+ collapsed buttons whose target DOM nodes aren't mounted; `GoTo` sets `aria-controls="goto-results"` when the list isn't mounted.
    - `StudyQueue` row `<select>` elements share identical `aria-label="Status"`/`"Priority"` without the passage reference.
    - `StudyQueue` and `PassageNotes` jump directly to `<h4>` skipping `<h2>`/`<h3>`.
    - `ReadDaysPicker` uses `--metadata` (`2.8:1` contrast, rules/separators only) for weekday button labels.
  - **Fix:** Add roving `tabindex` + arrow-key handling to `PlanBuilder` radios and `'mixed'` to division toggles; conditionally bind `aria-controls` only when the controlled element is rendered; include passage reference in `StudyQueue` select labels; fix heading levels; switch `ReadDaysPicker` unselected labels to `--text-secondary`.

---

## WS-5: DB Performance & Production Readiness (P2)

- [x] **CC-001-32 — Undersized `writer()` DB pool shared with Better Auth session checks**
  - **Files:** `src/lib/server/db-write.ts:34`, `src/lib/server/auth.ts:44, 66-70`, `src/hooks.server.ts:72`, `src/lib/server/plans.ts:355-378`
  - **Evidence:** `writer()` has `max: 4` (4s timeout) and is shared by Better Auth (`cookieCache.enabled: false`, querying on every request) plus `getPlan()` (3 parallel queries) and write transactions. Two concurrent signed-in plan loads exhaust the pool.
  - **Fix:** Raise `writer()` pool `max` (configurable via env, e.g. default `10`–`15`) and consider enabling short-lived Better Auth `cookieCache` or verifying DB connection budget against Render PostgreSQL limits.
  - **Outcome:** Writer pool defaults to 12 (`APP_WRITE_POOL_MAX`). Better Auth `cookieCache` deliberately left **off**: a cached session would outlive sign-out elsewhere and account deletion.

- [x] **CC-001-33 — Parallelize FTS + Vector search in `searchWords()`**
  - **Files:** `src/lib/server/bible.ts:208-241`
  - **Evidence:** Awaits `ftsRows` sequentially before starting `vecRows`, doubling search latency.
  - **Fix:** Run both queries concurrently via `Promise.all`.

- [x] **CC-001-34 — Add missing DB indexes & remove redundant index (new migration `007`)**
  - **Files:** `db/migrations/001_init_schema.sql:92-93, 140-144`, `db/migrations/004_accounts.sql:76-87`, `db/migrations/006_plan_library.sql:28-29`
  - **Evidence:**
    - `study_notes`: needs `(user_id, updated_at DESC)` for `listNotes()`.
    - `reading_plan_items`: needs partial index `(plan_id, position) WHERE completed_at IS NULL` and `(plan_id, scheduled_date, position)`.
    - `passage_tracking`: needs partial index `(user_id, book_abbrev, chapter) WHERE verse_start = 0 AND verse_end = 0 AND status = 'completed'` for `getAllBookProgressCounts()`.
    - `reading_plans`: `idx_reading_plans_user (user_id)` is redundant with `idx_reading_plans_user_status (user_id, status)`.
    - `verse_embeddings`: unfiltered HNSW index post-filters `(translation_code, embedding_model)`.
  - **Fix:** Add idempotent migration `007_indexes.sql` creating the missing indexes and dropping redundant `idx_reading_plans_user`. Also push `TODAY_LIMIT` truncation into SQL (`ROW_NUMBER()` / `LIMIT`) in `plans.ts:todayItems`.
  - **Outcome:** Migration `007_indexes.sql` added; `TODAY_LIMIT` pushed into SQL. Filtered HNSW index not added: every stored vector is `en_bsb` with one model, so the filter discards nothing yet (comment in 007).

- [x] **CC-001-35 — Document `@sveltejs/adapter-node` proxy env vars & tighten `static/robots.txt`**
  - **Files:** `.env.example`, `static/robots.txt:1-3`
  - **Evidence:** `.env.example` omits `ORIGIN`, `ADDRESS_HEADER`, `XFF_DEPTH`, `HOST`, `PORT`—omitting `ORIGIN` breaks CSRF on form POSTs behind Render's proxy, and omitting `ADDRESS_HEADER` causes site-wide 429 rate limits on the proxy IP. `static/robots.txt` has a blank `Disallow:`, allowing crawlers on `/api/*`, `/account`, `/login`, `/sign-in`.
  - **Fix:** Document proxy env vars in `.env.example` and disallow `/api/`, `/account`, `/login`, `/sign-in` in `static/robots.txt`.

---

## WS-6: Test Reliability, Pruneable Code & AI Slop (P2)

### Test Suite Reliability & Coverage

- [x] **CC-001-36 — Fix broken & sequentially coupled tests**
  - **Files:** `src/lib/server/email-sign-in.spec.ts:52-65, 127-138`, `src/lib/server/ownership.spec.ts:38-227`, `src/lib/server/db-roles.spec.ts:15-25, 56`
  - **Evidence:**
    - `email-sign-in.spec.ts:127-138` registers `unknownEmail` and queries unregistered `knownEmail` (testing two unknown addresses), and its `afterAll` loop can leak rows if a Mailpit delete throws mid-loop.
    - `ownership.spec.ts` mutates `userA`/`userB` across 4 ordered tests—Test 2 deletes `userA`, so Test 4 verifies isolation against an already-deleted user ID.
    - `db-roles.spec.ts` and `email-sign-in.spec.ts` silently `skipIf` when Postgres/Mailpit are unreachable or `RESEND_API_KEY` is set (dangerous in CI).
  - **Fix:** Fix the known/unknown email assertion, make `afterAll` cleanup `try/finally` + batched SQL, give each `ownership.spec.ts` test independent fixtures (and close `writer()` pool in `afterAll`), and fail (rather than silently skip) when `CI=true`.

- [x] **CC-001-37 — Add targeted tests for untested critical modules & routes**
  - **Files:** `src/hooks.server.ts`, `src/lib/server/rate-limit.ts`, `src/routes/api/**/+server.ts`, `src/routes/(site)/login/+page.server.ts`, `src/lib/bible.ts`, `src/lib/prefs.ts`, `vite.config.ts:41-51`, `package.json:29`
  - **Evidence:** Zero tests cover any of the 11 API routes, `hooks.server.ts`, `rate-limit.ts`, `prefs.ts`, `bible.ts` reference parsing, or any Svelte 5 runes store (`vite.config.ts:48` excludes `*.svelte.spec.ts`). `npm run lint` does not include `npm run check`.
  - **Fix:** Add unit/integration tests for all P0/P1 fixes (`_sanitizeNext`, `hooks.server.ts` headers/rate-limit/cache-control, `rate-limit.ts`, `api/book-verse`, `api/plans`, `api/tracking`, `api/notes`, `prefs.ts`, `bible.ts` ref parser) and consider adding a `verify` script combining `check`, `lint`, and `test`.

### Pruneable Code & Dead Assets

- [x] **CC-001-38 — Remove dead config, dead data, dead functions & unused static assets**
  - **Files:**
    - `package.json:7`: broken `"#lib": "./src/lib/index.js"` mapping (file doesn't exist).
    - `src/lib/data/passages.ts:25-190`: unused 166-line / ~13 KB `passages` array.
    - `src/lib/atlas.ts:175-182`: unused `columnCentre()` and `arcPath()` (only in `atlas.spec.ts`).
    - `src/lib/diff.ts:53-57`: unused `difference()` (only in `diff.spec.ts`).
    - `src/lib/data/texts.ts:28-30` (`isEnglish`), `src/lib/data/canon.ts:104-116` (`NT_CHAPTERS`, `divisions`), `src/lib/server/corpus-allowlist.ts:202-238` (`translationForFile`, `ERAS`), plus ~25 internal-only exports across `src/lib/`.
    - `static/brand/logo-mark.svg`, `static/brand/wordmark-dark.svg` (0 references in `src/`); `static/fonts/jetbrains-mono-latin.woff2` (unused unless wired in CC-001-09).
    - **Decision needed:** `tailwindcss` / `@tailwindcss/vite` (`foundation.css:1`, `vite.config.ts:2`, `package.json:36, 47`) has zero utility classes in `src/` (only Preflight reset is used). Keep if planned for upcoming phases, or replace with a small CSS reset and drop the dependency.
  - **Outcome:** Removed the `#lib` mapping, `passages` array, `columnCentre`/`arcPath`, `difference`, `isEnglish`, `NT_CHAPTERS`/`OT_CHAPTERS`, `divisions`, `translationForFile`; JetBrains Mono wired as `--mono`. **Kept:** `ERAS` (key to the seeded `books.era` column), `static/brand/*.svg` (brand source files, not code), type/constant exports used in signatures. **Tailwind:** removed 2026-11-30 at the owner's decision; Preflight replaced by a layered reset in `foundation.css`. Computed styles on 9 pages (~3,200 elements) were identical before and after.

- [x] **CC-001-39 — Prune unused UI props/CSS and deduplicate repeated code**
  - **Files:**
    - `src/lib/components/reader/Reader.svelte:21-44, 133-136` (unused `detail` snippet + unreachable `block === 'start'`).
    - `src/lib/components/reader/CompareStack.svelte:12-64` (unused `heading` prop + duplicate `diffWords()` call per row).
    - `src/lib/styles/app.css` (only `.app { display: contents; }`) and `src/lib/styles/foundation.css:109` (unused `--radius`).
    - Dead selectors/props: `.chapter:hover::after` (`ReaderPage.svelte:586`), `class:nt` (`EchoesTimeline.svelte:53`), `class:one` (`Facts.svelte:411`), `resent: false` (`login/+page.server.ts:124`).
    - Deduplicate: `.sr-only` (3 Plans components vs global `foundation.css`), `.back`/`.failure` (Plans components), auth/vault form CSS (`SetPassphrasePanel`, `UnlockPanel`, `account/+page.svelte`), OG/Twitter tags (`(site)/+page.svelte` vs `ShareMeta.svelte`), `UUID_RE`, `.env` loader, `sha256` (`derive-chronology.ts` vs `scripts/lib/corpus.ts`), `VaultStore.recover`/`changePassphrase`, and redundant `SELECT user_id` before `ON CONFLICT` in `notes.ts:144-150`.
  - **Outcome:** Done, except `app.css` is kept: it is the (app) route group's own stylesheet and now also holds the shared `.vault-form` rules.

### AI Slop Cleanup

- [x] **CC-001-40 — Clean up remaining AI slop**
  - **Files:**
    - `src/routes/(site)/login/+page.svelte:261-310` & `src/routes/(app)/account/+page.svelte:359-364`: remove `!important` hacks and hardcoded hex colors in favor of `foundation.css` tokens.
    - `src/routes/api/tracking/+server.ts:50-51`: replace `status as never` / `priority as never` with `isValidStatus` / `isValidPriority` from `notes.ts`.
    - `src/lib/server/bible.ts:78-84`: remove impossible `row.verse > verses` guard and check `row.verse < 1`.
    - `src/lib/server/notes.ts:222-231`: remove redundant `.filter((r) => bookByAbbrev(r.book_abbrev))` after `INNER JOIN books`.
    - `src/lib/components/app/BookRail.svelte:10, 40` (`type View = WorkspaceView`, `const shown = $derived(open)`), `src/lib/components/home/Atlas.svelte:109, 194` (`TAG_H`, `type Row`), `src/routes/(site)/+page.svelte:15` (`const year = 2026`), and stale `"preview reader / planned corpus"` comments in `passages.ts` / `texts.ts`.

---

## Verification Gate

Every remediation pass must leave the repository green on:

```bash
npm run check
npm run lint
npm test
npm run build
```

And before marking **CC-001** complete:
1. Manually verify `/login` (Google + Email OTP + `?next=` redirect + contrast/focus rings), `/account` (sign-out + delete account + vault setup recovery code visibility), `/app/[book]/[chapter]` (mobile header + keyboard nav + compare drawer), and `/app/plans` (template date clear + rename + schedule editor + rebalance).
2. Confirm `curl -I` on `/api/auth/get-session`, `/api/vault`, and a 429 response all include full security headers and `Cache-Control: private, no-store`.

---

## Execution Notes (2026-11-30)

**Gate:** `npm run check` 0 errors / 0 warnings · `npm run lint` clean · `npm test` 28 files, 180 passed, 3 skipped (run only with `CI=true`) · `npm run build` OK. A production build (`NODE_ENV=production node build`) returned full security headers and `Cache-Control: private, no-store` on `/api/vault`, a 429, and closed `/api/auth/*` paths.

**Decisions made while executing**
- CC-001-02: Better Auth is reachable over HTTP only at `GET|POST /api/auth/callback/google` and `GET /api/auth/get-session` (`src/lib/server/auth-http.ts`); every other `/api/auth/*` path returns 404. Email sign-in runs only through `/login` actions.
- CC-001-03: hooks moved to `src/lib/server/handles.ts` (testable); `src/hooks.server.ts` is `sequence(securityHeaders, rateLimit, authHook)`.
- CC-001-04: chapter data is `public, max-age=300` + `Vary: cookie` only for signed-out visitors; signed-in data is `private, no-store`.
- CC-001-06: production needs `BETTER_AUTH_URL` **or** `ORIGIN` (adapter-node's setting); `trustedOrigins` is pinned to that origin.
- CC-001-08: `vault.setup()` keeps status `no-key` until `vault.completeSetup()` (called after the recovery code is acknowledged). New `error` status with `vault.retry()`.
- CC-001-14: “preserve and sync”: marking unread deletes the chapter row only when it holds nothing else; whole-chapter changes via `/api/tracking` update plan items in the same transaction.
- CC-001-15: tracking rows always get a server id; a client `id` must be a UUID and is ignored. A future client that saves encrypted tags must create the row first and encrypt against the returned id.

**Migration note:** `006_plan_library.sql` was edited to be re-runnable, so its stored checksum changed. The local database's `schema_migrations` row was updated to match; any other database that already applied 006 needs the same one-row update before `npm run db:migrate` will run. The local database also lists a `007_repeated_plan_chapters.sql` (and `idx_reading_plan_items_chapter`) that no longer exists in `db/migrations`; harmless, left in place.

**Still open:** manual browser pass of the Google sign-in flow (needs Google credentials).
