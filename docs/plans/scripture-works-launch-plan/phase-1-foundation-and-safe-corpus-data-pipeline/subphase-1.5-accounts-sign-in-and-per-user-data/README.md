# Subphase 1.5: Accounts, Sign-In & Per-User Study Data

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Partial (2026-11-27) — Infrastructure started (`db/migrations/002_roles.sql`, `src/lib/server/db-write.ts`, `src/lib/server/email.ts`, `src/lib/server/rate-limit.ts`, and `/login` placeholder page). Note: `003_verse_layout.sql` was added before accounts, so the accounts migration will be `004_accounts.sql`. Better Auth, Google/email OTP sign-in, `/account`, `/privacy`, and user-scoped saving remain to be built.  
**Governing standard:** [Privacy & Security Standard](../../privacy-and-security-standard/README.md) — rules `PS-1` to `PS-31` apply in full  
**Prerequisites:** Subphase 1.1 and Subphase 1.2 (independent of 1.3 and 1.4)  
**Unlocks:** Subphase 1.6 (encryption of visitor writing), Phase 2 (account control in the Left Rail footer), and — together with Subphase 1.6 — Phase 3 (every reading-plan, tracking, and note feature)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
The source specifications describe a *solo* workspace: one person, one database. That works on your own computer. On the public website it would mean **every visitor reads and edits the same reading plan, the same study queue, and the same notes**.

This subphase gives each visitor an account. After signing in, their reading plans, passage tracking, and study notes are private to them and follow them to any device.

### Decisions Recorded in This Subphase

| Topic | Choice | Status |
| :-- | :-- | :-- |
| Do visitors have accounts? | Yes. Plans, tracking, and notes belong to the signed-in visitor. | **Decided by PM, 2026-11-25** |
| How do visitors sign in? | Two ways in v1: "Continue with Google", or by email. Nobody needs a Google account to save their work. | **Decided by PM, 2026-11-25** |
| What form does email sign-in take? | A one-time code. The visitor types their email, receives a 6-digit code, and enters it. There is no account password, so the site stores no passwords and the visitor's only secret to remember is their notes passphrase (Subphase 1.6). A clickable sign-in link was considered and set aside: links are often opened in a different browser from the one the visitor started in, and are sometimes used up by email-scanning software before the visitor clicks. | **Decided by PM, 2026-11-25** |
| What if someone uses Google one day and email the next? | The same email address is the same account, whichever way they sign in, because both ways prove they control that mailbox. | **Decided by PM, 2026-11-25** |
| Who delivers the sign-in emails? | A transactional email service sending as `scripture.works`, with all open and link tracking turned off. It sees visitors' email addresses and the sign-in messages, so it is named on the privacy page. Resend. | **Decided by PM, 2026-11-25** |
| What is the first thing a signed-in visitor can save? | Reading progress: chapters marked read, and one reading plan that follows them across devices. It holds only passage references, dates and status, none of which is typed text, so it does not wait for the encryption work in Subphase 1.6. Notes follow after 1.6. | **Decided by PM, 2026-11-25** |
| What can a signed-out visitor do? | Anyone can visit and use the app: read, compare translations, search, view word diffs, and explore Scripture Echoes. Anything that saves — notes, highlights, reading plans, tracking, tags, and any saved feature added later — is available only after sign-in. | **Decided by PM, 2026-11-25** |
| How much do privacy and security weigh? | As much as presentation and stability. The Privacy & Security Standard is binding on this and every subphase. | **Decided by PM, 2026-11-25** |
| Can the site operator read what visitors write? | No. Notes, tags, and plan titles are encrypted in the visitor's browser with a passphrase only they know. Built in [Subphase 1.6](../subphase-1.6-private-encryption-of-visitor-writing/README.md). Google sign-in proves who the visitor is; the passphrase is a separate secret that unlocks their writing. | **Decided by PM, 2026-11-25** |
| Where does the Gemini key live? | In the visitor's browser only, exactly as in Subphase 5.1. It is not stored in the account, so it is entered once per device. Signing in with Google does not grant AI access. | Unchanged |
| What do we owe visitors now that we hold their data? | A plain-English privacy page and a working "Delete my account" action. | Required |

### What You Will See When It Is Done
- A quiet **Sign in** control in the workspace. It offers two choices: **Continue with Google**, or an email box (`Email me a sign-in code`). Either way the visitor returns to the page they were on.
- With email, a short message arrives containing only a 6-digit code and how long it lasts. Entering the code signs them in. No password is ever asked for.
- When signed in, the control shows the visitor's email with **Sign out** and **Account**.
- When signed out, the reader still works. The Plans, Study Queue, and Notes areas show one calm line (`Sign in to save plans and notes`) — never a pop-up.
- An **Account** page with the visitor's email, a sign-out button, and **Delete my account**.
- A **Privacy** page stating what is stored, what is not, and how to export or delete it.

### What You Must Do Yourself
A coding agent cannot do these steps for you, and secret values must never be pasted into a chat or a document:
- In Google Cloud Console, create an OAuth client for a web application and its consent screen, then copy the client ID and client secret into the hosting provider's environment settings (see Subphase 6.3).
- Create the account with the email-sending service, turn on 2-step verification for it, turn off open tracking and link tracking, and copy its API key into the hosting provider's environment settings.
- Add the DNS records that service gives you in Squarespace, so email sent as `scripture.works` is trusted and not marked as spam (see Subphase 6.3).
- Choose a contact address for privacy and deletion requests (for example `privacy@scripture.works`) that reaches an inbox you read. The privacy page must show it.

### PM Acceptance & Sign-Off Checklist
- [ ] Sign in as account A (Google or email) and write a note. Sign out, sign in as a different account B: the note is not there. Sign back in as A: the note is still there.
- [ ] Sign in as account A on a second device: the same note and reading plan appear.
- [ ] Sign in by email: the message arrives within a minute, contains only the code and its expiry, and has no images or tracked links. The code works once; a second use and a wrong code are both refused calmly.
- [ ] Sign in with Google using an address, sign out, then sign in by email code with the same address: it is the same workspace, not a new empty one.
- [ ] Ask for a code for an address that has never been used: the screen says exactly the same thing as for a known address.
- [ ] Signed out, open a chapter and compare two translations: it works. Press `N` to write a note: one sign-in line appears, with no pop-up.
- [ ] Use **Delete my account**: after confirming, signing in again starts with an empty workspace.
- [ ] Open `/privacy`: a layperson can understand every sentence.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **PM decision, 2026-11-25:** visitors sign in with an account. This supersedes the single-user assumption in `v1 UI/UX Specification (Solo Bible Workspace)` — Section 8 (*Solo Workspace Data Extensions*) for the four workspace tables. The Google Drive specifications have not been updated to reflect it.
- **Local stack reference:** https://svelte.dev/docs/kit/auth — resolve the session in the `handle` hook into `event.locals.user`; prefer checks in `+page.server` / `+server` files over layouts; match on `event.route.id`, not the raw pathname; the Svelte CLI can add Better Auth.
- **Brand Identity — scripture.works** — Pillar 1 (*Silent Frame, Heavy Text*): no pop-ups, no nagging.
- **Subphase 5.1 guardrail:** the Gemini key is never transmitted to or stored by the server.

### Target Files to Create / Modify
- `src/lib/server/auth.ts` (auth instance: PostgreSQL through the existing pool in `src/lib/server/db.ts`; two sign-in methods — Google, and email one-time code; no passwords; database-backed sessions)
- `src/lib/server/email.ts` (server-only sender for the sign-in code, calling the email service's HTTP API; in development and tests it delivers to a local mail catcher instead, so no real email leaves the machine)
- `src/lib/server/email-templates/sign-in-code.ts` (plain-text and minimal HTML versions of the one message the site sends)
- `src/lib/server/email-sign-in.test.ts` (code lifetime, single use, attempt limit, rate limits, identical responses)
- `src/hooks.server.ts` (resolves the session on every request into `event.locals.user`; Subphase 6.3 adds security headers to this same file — compose the two with `sequence` from `@sveltejs/kit/hooks`)
- `src/app.d.ts` (`App.Locals.user: { id: string; email: string; name: string | null } | null`)
- `src/lib/server/require-user.ts` (`requireUser()` — returns the signed-in user or throws `error(401)`; the single entry point every user-data endpoint calls)
- `db/migrations/002_accounts.sql` (account and session tables plus the ownership columns below)
- `src/routes/sign-in/+page.svelte` (a "Continue with Google" button, and an email field that leads to a code-entry step on the same page; honours a validated `?next=` return path)
- `src/routes/account/+page.svelte` & `src/routes/account/+page.server.ts` (email, sign out, delete account)
- `src/routes/privacy/+page.svelte`
- `src/lib/components/account/AccountControl.svelte` (mounted in `src/routes/app/+layout.svelte`; Subphase 2.1 places it in the Left Rail footer)
- `src/lib/components/account/SignInPrompt.svelte` (the single inline sign-in line reused by Plans, Study Queue, and Notes)
- `src/lib/server/ownership.test.ts` (isolation tests described under Verification)
- `.env.example` (auth secret, public base URL, Google client ID, Google client secret, email service API key, sender address — placeholder values only)

### Technical Implementation Details
1. **Auth Library Setup:**
   - Add Better Auth with the Svelte CLI (`npx sv add better-auth`), as the local SvelteKit auth guide recommends. Read the current Better Auth documentation for exact option and environment-variable names before configuring it; do not rely on remembered option names.
   - Enable exactly two sign-in methods: Google, and email one-time code. Leave email-and-password disabled; the site stores no passwords.
   - Request only the `openid`, `email`, and `profile` scopes. Do not request offline access, and do not keep Google refresh tokens (PS-4).
   - Accept a sign-in only when Google reports the email as verified (PS-17).
   - Keep only the provider's subject id, email, and display name. If the library also persists access tokens, ID tokens, IP addresses, or user agents, turn that off where it supports doing so, and list anything that remains on `/privacy` (PS-4).
   - Use database-backed sessions so a session can be revoked immediately. Session cookie: `HttpOnly`, `Secure`, `SameSite=Lax`.
   - Use the redirect flow. Do not load Google's sign-in script or One Tap.
   - **Email one-time code (Privacy & Security Standard, PS-30 and PS-31):**
     - The code is 6 digits, lasts 10 minutes, works once, and is invalidated after 5 wrong attempts. Store only a hash of it.
     - Requesting a code returns the same response and takes the same time whether or not the address already has an account. A first successful code entry creates the account, so there is no separate sign-up form.
     - Where the library supports it, a code is accepted only in the browser that requested it.
     - Rate limit code requests per email address and per IP address, and code attempts per pending sign-in. Exceeding a limit answers `429` and sends nothing.
     - Normalise addresses by trimming and lower-casing only. Do not strip dots or `+tags`.
     - The message contains the site name, the code, its expiry, and one line saying to ignore it if unrequested. No images, no tracked links, no marketing.
   - **One account per email address:** a Google sign-in whose email Google reports as verified and an email-code sign-in for the same address resolve to the same account. Never link on an unverified address. Use the auth library's account-linking setting for this rather than custom code.
2. **Migration `db/migrations/002_accounts.sql`:**
   - Part A — the account, session, and provider-link tables. Generate them with the auth library's own schema generator and commit the resulting SQL; do not hand-write them. Make every statement idempotent.
   - Part B — ownership of the workspace tables. `reading_plan_items` gets no column; it is owned through `plan_id → reading_plans.user_id`.
   ```sql
   -- The user_id type and the referenced table must match the generated auth
   -- schema from Part A (Better Auth default: table "user", TEXT primary key).
   ALTER TABLE reading_plans    ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE;
   ALTER TABLE passage_tracking ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE;
   ALTER TABLE study_notes      ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE;

   -- One active reading plan per visitor (was: one active plan globally).
   CREATE UNIQUE INDEX IF NOT EXISTS uq_reading_plans_one_active_per_user
       ON reading_plans (user_id) WHERE is_active;
   CREATE INDEX IF NOT EXISTS idx_reading_plans_user
       ON reading_plans (user_id);

   -- A passage is tracked once per visitor (was: once globally).
   ALTER TABLE passage_tracking DROP CONSTRAINT IF EXISTS uq_passage_tracking_passage;
   CREATE UNIQUE INDEX IF NOT EXISTS uq_passage_tracking_user_passage
       ON passage_tracking (user_id, book_abbrev, chapter, verse_start, verse_end);

   -- Notes are looked up per visitor.
   DROP INDEX IF EXISTS idx_study_notes_passage;
   CREATE INDEX IF NOT EXISTS idx_study_notes_user_passage
       ON study_notes (user_id, book_abbrev, chapter, verse_start, verse_end);
   ```
   - Apply this migration before any workspace rows exist. If the three workspace tables already contain rows, stop and ask the PM how to assign them; do not invent an owner.
3. **Access Rules:**
   - **Open to everyone:** `/`, `/sign-in`, `/privacy`, the `/app` reader, `/api/search`, `/api/chapter`, `/api/verse-diff`, `/api/echoes`, `/api/health`, and the auth library's own routes.
   - **Signed-in only:** `/account`, `/api/plans` and everything beneath it, `/api/tracking`, `/api/notes`.
   - A signed-out request to a signed-in-only API route returns `401` JSON. A signed-out visit to `/account` redirects (`303`) to `/sign-in?next=/account`.
   - Every query against `reading_plans`, `passage_tracking`, or `study_notes` filters on `user_id`. Every query against `reading_plan_items` joins to its plan and filters on that plan's `user_id`.
   - Endpoints that take a `planId` load the plan with `WHERE id = $1 AND user_id = $2` and return `404` when no row matches.
4. **Account Deletion:**
   - Deleting the user row cascades to that visitor's plans, plan items, tracking, notes, wrapped-key record (Subphase 1.6), sessions, and provider links. Require one explicit confirmation step, then sign the visitor out.
5. **Privacy Page Content (`/privacy`):**
   - What is stored: the visitor's email address (and their name, if they sign in with Google), reading plans, passage tracking, and study notes. Note text, tags, and plan titles are stored only in encrypted form that the site cannot read (Subphase 1.6); the page lists which fields remain readable (PS-29).
   - Who else handles visitor data: Google, when a visitor chooses Google sign-in; and the named email-sending service, which receives the visitor's email address and the sign-in message when they sign in by email. Nobody else.
   - The contact address for privacy and deletion requests.
   - What is not stored: any password (the site has none), the Gemini API key, and no advertising or analytics data.
   - How to take data out (the Markdown export from Subphase 3.4) and how to delete the account.
   - The six honest limits from the Privacy & Security Standard, in plain words: sign-in emails pass through an email company, and anyone who can read a visitor's mailbox can sign in as them (though not read their notes); a lost passphrase cannot be reset by anyone; the site can see that a visitor wrote something but not what; encryption protects stored data, not against the site's own program being changed; text sent to Gemini goes to Google; deleted data remains in backups until they expire, with the retention period stated.
6. **Signed-Out Interface:**
   - Reader, comparison, search, diff, and Echoes render normally.
   - Plans, Study Queue, and Notes render `SignInPrompt` in place of their content. Hotkeys that save (`C`, `S`, `P`, `N`) show the same line and save nothing.

### Guardrails & Non-Negotiables
- **NEVER** take a user id from the request body, query string, or URL. It comes only from `event.locals.user.id`.
- **NEVER** return another visitor's row. Respond `404`, not `403`, so the existence of someone else's plan or note is not revealed.
- **NEVER** store the Gemini API key in an account, a session, a cookie, or any table. Subphase 5.1 stands unchanged.
- **NEVER** request Google scopes beyond `openid`, `email`, and `profile`.
- **NEVER** show a sign-in modal, pop-up, or repeated prompt. One inline line, shown where the saved content would be.
- Validate `?next=` as a same-origin relative path before redirecting.
- Rate limit the sign-in routes and every write route, answering `429` when exceeded (PS-16).
- **NEVER** add a password field, a password table, or a password-reset flow. Email sign-in is by one-time code only (PS-31).
- **NEVER** reveal whether an email address has an account, in a message, a status code, or response timing (PS-31).
- **NEVER** log a sign-in code, and never store one unhashed (PS-5, PS-31).
- **NEVER** send any email other than the sign-in code (and the one launch notification to waitlist addresses). No newsletters, no "we miss you" messages (PS-30).
- Open tracking and link tracking are off at the email service, and the message carries no remote images (PS-30).
- Add no CAPTCHA or other third-party bot check to the sign-in page; it would break PS-7. Abuse is handled by the rate limits.
- Never log an email address, session token, cookie, or auth code (PS-5).
- Any saved feature added after this subphase — highlights included — follows the same sign-in and ownership rules before it merges (PS-1, PS-3).
- Auth secrets live only in environment variables. `.env.example` holds placeholders; nothing real is committed.
- Loading no third-party script keeps the Subphase 6.3 `connect-src` policy and the zero-third-party-script rule intact.

### Agent Verification Commands (DoD)
```bash
npm run db:migrate && npm test -- src/lib/server/ownership.test.ts src/lib/server/email-sign-in.test.ts && npm run check
```
`email-sign-in.test.ts` must prove, using the local mail catcher: a code signs the visitor in once and is refused on reuse; an expired code is refused; the sixth wrong attempt is refused even with the right code; a known and an unknown address receive identical responses; the per-address and per-IP limits answer `429` and send no message; a Google sign-in and an email sign-in for the same verified address reach the same account.

`ownership.test.ts` must prove, against a real test database: visitor B receives `404` or an empty list for every plan, tracking row, and note created by visitor A; a signed-out request to each signed-in-only route receives `401`; deleting visitor A removes A's rows and leaves B's untouched.

---

## 3. Build Plan (2026-11-25)

### For the Project Manager

**In one sentence:** first the groundwork nobody sees, then the sign-in page, then the account and privacy pages, then the first thing worth signing in for: your reading progress following you from device to device.

| Step | What it gives you | What you can check |
| :-- | :-- | :-- |
| 1. Groundwork | A locked-down page policy, a database login that can save visitor data but cannot change the tables, and a pretend inbox on your own computer for testing sign-in emails. | Nothing visible yet. |
| 2. Library check | A short test that the sign-in library can keep every promise in the Privacy & Security Standard. If it cannot, we build sign-in ourselves instead (smaller than it sounds: two tables and two sign-in methods). | A one-page yes/no note. |
| 3. Accounts in the database | The tables that hold accounts and sessions, and a "belongs to" label on every saved table. | Nothing visible yet. |
| 4. The sign-in page | `/login` works: **Continue with Google**, or type your email and enter the 6-digit code. | Sign in both ways on your computer; the code arrives in the pretend inbox. |
| 5. In the reader | Your email and **Sign out** in the reader's side rail; an **Account** page with **Delete my account**; a plain **Privacy** page. | The checklist in Section 1 above. |
| 6. Reading progress | **Mark as read** on each chapter, and a reading plan that remembers where you are on every device. | Mark a chapter on your laptop, see it ticked on your phone. |
| 7. Before it goes public | The real email company (Resend) and Google sign-in set up for `scripture.works`, then the release checks in Subphase 6.1. | A real sign-in email arrives from `scripture.works`. |

**What you need to do, and when.** None of this blocks steps 1 to 6 on your own computer except the Google one.
- **Before step 4:** in Google Cloud Console, create an OAuth client of type "Web application". Add `http://localhost:5173/api/auth/callback/google` as an allowed redirect address (the production address is added in step 7). Put the client ID and secret into your local `.env` file yourself; never paste them into a chat.
- **Before step 5:** choose the privacy contact address (for example `privacy@scripture.works`), because the Privacy page has to show it.
- **Before step 7:** create the Resend account with 2-step verification on, turn off open and click tracking, add its DNS records at Squarespace, and put its API key into the hosting provider's settings.

**What this does not include:** notes, tags, typed plan titles and highlights. Notes wait for the encryption in Subphase 1.6. Highlights are still unscheduled (see the master plan's decisions table).

### For the Coding Agent

#### What changed in the code since Sections 1 and 2 were written
Sections 1 and 2 stay authoritative for behaviour and guardrails. Where they disagree with this list on file paths, this list wins.

- **Site and app are separate route groups.** `src/routes/(site)/` holds the landing page and `/login`, with `src/lib/styles/site.css`. `src/routes/(app)/` holds the reader, with `src/lib/styles/app.css`. Links that cross between them carry `data-sveltekit-reload`. See the project README.
- **The sign-in route is `/login`, not `/sign-in`.** It already exists as a placeholder: `src/routes/(site)/login/+page.svelte` says sign-in is not open yet. Build the real page there, and redirect `/sign-in` to `/login` with `308`.
- **Route placement.** `/login` and `/privacy` live in `(site)`. `/account` lives in `(app)` (`src/routes/(app)/account/`), because it belongs to a signed-in person using the product. `AccountControl` mounts in the reader's side rail, `src/lib/components/app/BookRail.svelte`, beside the existing "No account needed to read" line, and in the compact bar in `AppWorkspace.svelte` on narrow screens. There is no `src/routes/app/+layout.svelte`; use `src/routes/(app)/+layout.svelte` if a layout is needed.
- **The app's database pool is read-only on purpose.** `src/lib/server/db.ts` opens every connection with `default_transaction_read_only=on`. Do not remove that. Add a second, separate pool for writes (see step 1); reading routes keep the read-only one.
- **No Content Security Policy yet.** `src/hooks.server.ts` sets PS-9 headers but not PS-8. Sign-in raises the cost of any script injection, so the CSP lands before sign-in, not after.
- **The rate limiter keeps counts in process memory** (`src/lib/server/rate-limit.ts`). That is correct only while the site runs as one server process. Keep it, and note in Subphase 6.3 that a second instance needs a shared limiter.
- **Migration numbers.** Section 2 calls the accounts migration `002_accounts.sql`. It becomes `004_accounts.sql`: `002_roles.sql` came from step 1, and `003_verse_layout.sql` (the BSB's paragraph and poetry structure) was added on 2026-11-27. Wherever this page says `003_accounts.sql`, read `004_accounts.sql`.
- **The landing page's FAQ says "Accounts, saved notes and saved reading plans are not built yet."** Update that answer, and the closing section's line, in step 6, in the same change that turns sign-in on.

#### Step 1 — Groundwork (no visible change)
**Done, 2026-11-26.** What was built, and where it differs from the list below:
- CSP is configured in `vite.config.ts`. In development SvelteKit adds `'unsafe-inline'` to `style-src` by itself for Vite's live style injection; the production build sends `style-src 'self'` plus one exception: `'unsafe-hashes'` with the exact hash of the inline style on SvelteKit's screen-reader announcer (`src/lib/csp/announcer.ts`). Without it the announcer's hiding style is blocked. `src/lib/csp/csp.spec.ts` fails if a SvelteKit upgrade changes that style, and if `'unsafe-inline'` or `'unsafe-eval'` ever appears. Checked in a production build: no violations on `/`, `/login`, `/app`, a chapter, or an in-app chapter change.
- Writer pool: `src/lib/server/db-write.ts` (`writer()`, `transaction()`); `db-write.spec.ts` enforces the import boundary. In production it refuses to fall back to `DATABASE_URL`.
- Roles: `db/migrations/002_roles.sql` creates `sw_app_read` and `sw_app_write` as non-login group roles; `db-roles.spec.ts` proves what each can and cannot do against the local database. Production needs a role with `CREATEROLE` to run this migration, and one login user per group role (Subphase 6.3).
- Mail: Mailpit `v1.33.1` in `docker-compose.yml` (`npm run db:up` starts it). `src/lib/server/email.ts` sends through Resend when `RESEND_API_KEY` is set, otherwise to Mailpit's HTTP send API, and never to Mailpit in production. `email.spec.ts` delivers one real message to Mailpit and removes it.
- Note for step 4: on the development machine, port 5173 is often held by another process, so the dev server moves to 5174 and beyond. Google only accepts the exact redirect address registered, so either free 5173 before testing Google sign-in or register the port in use.

1. **CSP (PS-8).** Turn on SvelteKit's CSP support with `mode: 'auto'`. This project has no `svelte.config.js`; SvelteKit's options are passed to the `sveltekit()` plugin in `vite.config.ts`, so add `csp` there and the directives in PS-8; leave `connect-src` without Gemini until Phase 5 needs it. Check every page renders with no CSP report in the console, including the inline `style` attributes Svelte emits (`style-src 'self'` may need hashes or a move to classes; record what you changed).
2. **Writer pool.** `src/lib/server/db-write.ts` exports `writer()` and `transaction(fn)`, read from `APP_WRITE_DATABASE_URL` (falling back to `DATABASE_URL` in development only). Only `src/lib/server/auth.ts` and the user-data modules import it. Add a test or lint check that no file under `src/routes/` imports `db-write` directly.
3. **Database roles (PS-20).** Migration `002_roles.sql`, written so it is safe to re-run: a role `sw_app_read` with `SELECT` on corpus tables, and `sw_app_write` with `SELECT, INSERT, UPDATE, DELETE` on the account tables and the four workspace tables only. Neither can create, alter or drop. Document both connection strings in `.env.example` with placeholder values.
4. **Local mail catcher.** Add a `mail` service to `docker-compose.yml` running Mailpit, bound to `127.0.0.1` only (SMTP 1025, web 8025). `src/lib/server/email.ts` sends to it whenever `RESEND_API_KEY` is unset, so no real email can leave a development machine.

#### Step 2 — Library check (half a day, ends in a written go/no-go)
Install `better-auth` (1.7.x at the time of writing) in a throwaway branch and confirm, from its current documentation and by running it against the local database, each item below. Record the answers in `docs/dev/auth-library-check.md`.
- Google sign-in by redirect with only `openid email profile`, and refusal when `email_verified` is false (PS-17).
- An email one-time-code method with: 6 digits, 10-minute life, single use, 5-attempt limit, the code stored hashed (PS-31). If the library stores codes in plain text, that is a no-go unless it can be configured otherwise.
- Account linking for the same verified address across Google and email code, with no linking on unverified addresses.
- Database sessions that can be revoked; cookie flags `HttpOnly`, `Secure`, `SameSite=Lax` (PS-14).
- What it stores by default. In particular: OAuth access, refresh and ID tokens in the account table, and IP address and user agent in the session table. Each must be switchable off, or listed on `/privacy` (PS-4). Refresh tokens must not be stored at all.
- Whether it can run on the existing `pg` pool, and whether its schema can be emitted as plain SQL for `db/migrations/` (the project's migration runner refuses edited files, so the generated SQL is committed once).
- Identical responses and timing for known and unknown addresses when a code is requested (PS-31). If the library differs, wrap its endpoint.
- Binding a code to the browser that asked for it. If the library cannot, add a short-lived `HttpOnly` cookie set when the code is requested and checked when it is entered.

**If any of the first five fails and cannot be configured,** stop and write the hand-built alternative into the same note for PM approval: `oauth` via `fetch` to Google's endpoints (no SDK), tables `account_user`, `account_session`, `account_email_code`, codes hashed with SHA-256 plus a server secret, sessions as random 256-bit ids stored hashed.

#### Step 3 — Migration `004_accounts.sql`
As written in Section 2, item 2, with the library's generated tables as Part A. Two additions:
- `reading_plans.title` becomes nullable and is not written by any endpoint until Subphase 1.6. The plan's name on screen comes from `plan_type` ("Canonical", "Chronological", "Balanced"). This keeps step 6 free of typed text (PS-24).
- `passage_tracking.tags` is not written by any endpoint until Subphase 1.6, for the same reason.
Before running it, check the three workspace tables are empty (`SELECT count(*)`); if not, stop and ask (Section 2 already requires this).

#### Step 4 — The sign-in page and hooks
- `src/hooks.server.ts` becomes `sequence(rateLimit, auth, headers)`. `auth` resolves the session into `event.locals.user` and mounts the library's handler at `/api/auth/*`.
- `src/app.d.ts`: `App.Locals.user`, as Section 2 specifies.
- `src/routes/(site)/login/+page.svelte` and `+page.server.ts`: **Continue with Google** (a plain link or form post to the library's Google route; no Google script), and an email field. After the email is sent, the same page shows the code step: six separate digit boxes that accept a paste, a "Send a new code" link that obeys the rate limit, and a "Use a different email" link. A signed-in visitor who opens `/login` is sent to `next` or `/app`.
- `?next=` accepts only a path that starts with a single `/` and is not `//`; anything else becomes `/app`.
- Design: keep the existing `/login` card and Psalm 119:105. Buttons follow `DESIGN.md` (raised, press down 1px). Errors appear in one line under the field, never as a pop-up.
- `src/lib/server/email.ts` and `src/lib/server/email-templates/sign-in-code.ts`: send through Resend's HTTP API with `fetch` (no SDK), plain text plus minimal HTML, with no images and no links. Subject: `Your scripture.works sign-in code`.
- Tests: `src/lib/server/email-sign-in.spec.ts`, against Mailpit, as Section 2 lists. (The project's test files end in `.spec.ts`.)

#### Step 5 — Account, privacy and the reader
- `AccountControl.svelte`: signed out, the rail line reads "No account needed to read. **Sign in** to keep your place." Signed in, it shows the email with **Account** and **Sign out**. Sign out is a form post.
- `src/routes/(app)/account/`: email, sign out, **Delete my account** with one confirmation step that names what will be deleted. Delete cascades (Section 2, item 4) and ends every session.
- `src/routes/(site)/privacy/+page.svelte`: content as Section 2, item 5, naming Resend and Google, with the contact address the PM chose. Link it from the landing footer and the `/login` card.
- `SignInPrompt.svelte`: the single inline line, used by step 6 for signed-out visitors.
- Tests: `src/lib/server/ownership.spec.ts`, as Section 2 lists.

#### Step 6 — Reading progress, the first saved feature
- **Mark as read.** A quiet control at the end of each chapter in the reader (`Reader.svelte`, beside the next-chapter link) and the `M` key. It writes a `passage_tracking` row for the whole chapter with `status = 'completed'`. Signed out, it shows `SignInPrompt` and saves nothing.
- **One active plan.** From Subphase 3.1, build only the plan generators and the "today's chapters" query; the dashboard is Subphase 3.2. Starting a plan writes `reading_plans` (no title) and its `reading_plan_items`. Marking a chapter read also completes the matching plan item.
- **Endpoints:** `POST /api/progress` (mark or unmark a chapter), `GET /api/progress?book=` (chapters read in a book, for the rail's chapter grid), `POST /api/plans` (start), `GET /api/plans/active`. Each calls `requireUser()`, validates its input (PS-11), is rate limited (PS-16), and uses `writer()` only inside these modules.
- **In the reader:** chapters already read get a small mark in the `BookRail` chapter grid. No streaks, counts of days missed, or red badges (Brand Pillar 1; Subphase 3.3's zero-guilt rule).
- Update the landing FAQ ("Do I need an account?") and the closing line in the same change.
- Add these endpoints to the isolation tests in `ownership.spec.ts`.

#### Step 7 — Production setup
Hand off to Subphase 6.3: the production Google redirect address, Resend's DNS records (SPF, DKIM, DMARC), the two database roles on the host, and `BETTER_AUTH_SECRET` (or the hand-built equivalent) in the host's environment.

#### Definition of done for this build plan
```bash
npm run db:migrate && npm test && npm run check && npm run build
```
Plus: every box in Section 1's PM checklist is ticked in a local run, the browser console shows no CSP violations on `/`, `/login`, `/app/genesis/1`, `/account` and `/privacy`, and `npm audit --omit=dev` reports no high or critical finding (PS-23).
