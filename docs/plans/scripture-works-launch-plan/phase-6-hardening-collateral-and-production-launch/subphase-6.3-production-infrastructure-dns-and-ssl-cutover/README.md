# Subphase 6.3: Production Infrastructure, Database Seeding, DNS & SSL Cutover

**Phase:** Phase 6 — Verification, Demo Collateral & Production Launch  
**Status:** Prepared (2026-11-30); the launch itself waits on the PM-only steps. See Build Notes at the end.  
**Prerequisites:** Subphase 6.1 and Subphase 6.2  
**Unlocks:** Public v1 Launch at `https://scripture.works`

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This final subphase takes `scripture.works` from a finished local application to a live, secure public website at `https://scripture.works`, completing the official **Launch Checklist** from the *Brand Identity* document:
- [x] Trace final geometric mark into clean, hand-tuned SVG (`logo-mark.svg`, `wordmark-dark.svg`, `favicon.svg`) *(Completed in Subphase 0.1)*
- [x] Generate `apple-touch-icon.png` (180×180) and `og-image.png` (1200×630) *(Completed in Subphase 0.1)*
- [ ] Provision production PostgreSQL 16 (`pgvector`) database and run the deterministic 10-translation & cross-reference seeder.
- [ ] Deploy the SvelteKit production build with strict security headers (ensuring any user's BYOK Gemini key stays 100% browser-local).
- [ ] Create the production Google sign-in credentials and enter them in the host's environment settings (accounts were added by the PM decision of 2026-11-25 — see Subphase 1.5).
- [ ] Set up the email-sending service for sign-in codes and add its DNS records, so messages sent as `scripture.works` are delivered and trusted.
- [ ] Point `scripture.works` DNS and configure SSL (HTTPS) for live traffic.

### Where It Runs (Hosting)
`scripture.works` is a web application with a server and a database, so it cannot be uploaded to a simple static-file host. It needs four things:
1. **An application host** that keeps the SvelteKit Node server running.
2. **A PostgreSQL 16 database with `pgvector`** holding the translations, cross-references, accounts, and each visitor's study data.
3. **An email-sending service** that delivers the one-time sign-in codes. Recommended default (not yet confirmed by the PM): Resend, with Postmark as an equivalent alternative. Confirm current pricing before signing up.
4. **The domain**, which stays registered at Squarespace. Only its DNS records change: one set points the website at the application host, and a second set lets the email service send as `scripture.works`.

**Recommended default (not yet confirmed by the PM): Render.** One account runs both the Node application and the PostgreSQL 16 database, and it issues the HTTPS certificate for a custom domain automatically. Any provider that runs a long-lived Node process and offers PostgreSQL 16 with `pgvector` satisfies this subphase equally well. Unlike static hosting this has a monthly cost; confirm current pricing, and confirm `pgvector` is available on the chosen database plan, before paying.

### What You Must Do Yourself
These steps involve payment, passwords, or secrets, so the PM performs them personally. Secret values go straight into the hosting provider's settings and are never pasted into a chat or a document.
- Create the hosting account and choose the plans.
- In Google Cloud Console, create the production OAuth client and consent screen for sign-in, then enter the client ID and client secret in the host's environment settings.
- In Squarespace (Domains → `scripture.works` → DNS Settings), delete the "Squarespace Defaults" records and add the records the host displays. Leave any email (`MX`, `TXT`) records in place.
- Create the account with the email-sending service, add `scripture.works` as a sending domain there, and enter its API key in the host's environment settings. Turn off open tracking and link tracking, and choose the shortest message-history retention offered.
- In the same Squarespace DNS screen, add the email records that service displays (they are separate from the website records and can be added days before launch). If the domain already has a record beginning `v=spf1`, extend that one record instead of adding a second; two of them stop email being trusted.
- Turn on 2-step verification for Squarespace, the hosting provider, Google Cloud, the email-sending service, and the code repository, and keep the domain on auto-renew with transfer lock on. Whoever controls any one of these accounts controls the site.
- Turn on automated daily database backups at the host and note the retention period, which the privacy page must state.

### What You Will See When It Is Done
- Typing `https://scripture.works` into any browser on desktop or mobile loads the live site over a secure SSL connection (`https://` lock icon).
- Sharing `https://scripture.works` in iMessage, Slack, or X displays the official 1200×630 dark-and-gold Open Graph preview card.
- Every translation, search query, reading plan, study note, and Scripture Echoes chart runs live in production.
- Visitors can sign in on `https://scripture.works` with Google or with a one-time code sent to their email, and each visitor sees only their own plans and notes.

### PM Acceptance & Sign-Off Checklist
- [ ] Open `https://scripture.works` in a fresh browser window: confirm the padlock/HTTPS certificate is valid and the page loads in under 1 second.
- [ ] Open `https://scripture.works/app`: confirm all 10 translations (`BSB`, `WEB`, `KJV`, `KJVA`, `ASV`, `YLT`, `DARBY`, `DRA`, `Hebrew · WLC`, `Greek · TR`) and the Scripture Echoes charts load immediately.
- [ ] Paste `https://scripture.works` into a link preview tester (or Slack/iMessage draft): confirm the 1200×630 `og-image.png` social preview card and title (*"scripture.works — A quiet workspace for deep Bible study"*) render accurately.
- [ ] On `https://scripture.works`, sign in with Google, write a note, sign out, and sign back in: the note is still there. Sign in with a second Google account: the note is not visible.
- [ ] On `https://scripture.works`, sign in by email with an address at two different mail providers (for example Gmail and Outlook): each code arrives in the inbox, not the spam folder, within a minute, and shows `scripture.works` as the sender.
- [ ] Open both `https://scripture.works` and `https://www.scripture.works`: both load securely and end up at the same address.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `Brand Identity — scripture.works` — Section 6 (*Product & Web Application Touchpoints — Launch Checklist*):
    - Trace final geometric mark into clean, hand-tuned SVG (`logo-mark.svg`, `wordmark-dark.svg`, `favicon.svg`)
    - Generate `apple-touch-icon.png` (180×180) and `og-image.png` (1200×630)
    - Point `scripture.works` DNS and configure SSL for the landing page / app deployment
  - `v1 Product & Data Architecture (Safe Corpus)` — Section 1 (*Target Stack & Zero API Dependencies*).

### Target Files to Create / Modify
- `Dockerfile` & `docker-compose.prod.yml` (or Node adapter configuration in `svelte.config.js` using `@sveltejs/adapter-node`)
- `src/hooks.server.ts` (already created in Subphase 1.5 for session handling — add the header logic alongside it with `sequence`, do not replace it; strict Content Security Policy headers, HSTS, `X-Content-Type-Options: nosniff`, allowing direct client HTTPS connections only to `https://generativelanguage.googleapis.com` for BYOK Gemini calls)
- `src/routes/api/health/+server.ts` (production readiness healthcheck verifying PostgreSQL connection, `pgvector` extension, and `translations` count === `10`)

### Technical Implementation Details
1. **Security & Privacy Headers (`src/hooks.server.ts`):**
   - Configure `Content-Security-Policy` so `connect-src 'self' https://generativelanguage.googleapis.com;` guarantees no third-party telemetry or analytics script can ever exfiltrate a user's local BYOK Gemini key or private study notes.
   - Ship the complete header set from the [Privacy & Security Standard](../../privacy-and-security-standard/README.md): the full Content Security Policy in PS-8 (not `connect-src` alone) and the headers in PS-9.
   - Sign-in (Subphase 1.5) uses the redirect flow and loads no Google script, so `connect-src` stays exactly as above. If a `form-action` directive is set and sign-in is started by a form post, it must also allow `https://accounts.google.com`.
2. **Health Check Endpoint (`GET /api/health`):**
   - Return `{ status: 'ok', corpusTranslations: 10, echoesSeeded: true, vectorExtension: true }` with HTTP 200 when database checks pass.
3. **Hosting Shape:**
   - Build with `@sveltejs/adapter-node` and run it as one long-lived web service (`node build`), with a managed PostgreSQL 16 database that has the `vector` extension available. Recommended default: Render (web service + Render Postgres); see the PM guide above.
   - Require SSL on the database connection and use the host's private connection address where one exists (PS-19).
   - The running application connects with a database role that cannot create, alter, or drop tables; migrations and seeding run with a separate role at deploy time (PS-20).
   - Automated daily backups are on, and one restore into a scratch database has been rehearsed before DNS is switched (PS-22).
   - Rate limiting is active in production for search, sign-in, and every write route (PS-16).
4. **Production Environment Variables (set in the host, never committed):**
   - `DATABASE_URL` — the production database connection string.
   - `ORIGIN=https://scripture.works` — required by `adapter-node` so request URLs and sign-in callbacks use the public address (https://svelte.dev/docs/kit/adapter-node).
   - The auth secret, the auth public base URL, and the Google client ID and client secret, using the variable names from `.env.example` (Subphase 1.5).
   - The email service API key and the sender address (for example `signin@scripture.works`), using the variable names from `.env.example`.
5. **Google Sign-In Production Setup:**
   - Authorized redirect URI: `https://scripture.works` followed by the auth library's Google callback path (Better Auth default: `/api/auth/callback/google` — confirm against the running app).
   - Consent screen: published, limited to the `openid`, `email`, and `profile` scopes, with `https://scripture.works` as the home page and `https://scripture.works/privacy` as the privacy policy.
6. **Email Sign-In Production Setup (Privacy & Security Standard, PS-30 and PS-31):**
   - Add the sending-domain records exactly as the email service displays them: SPF, DKIM, and a DMARC record. Wait until the service reports the domain as verified before relying on it.
   - Never create a second SPF record on a hostname that already has one; merge into the existing record. Leave every existing `MX` and `TXT` record in place.
   - Open tracking and link tracking are off at the service, and the production message matches the template from Subphase 1.5: no images, no tracked links.
   - Production must use the real service; the development mail catcher must be unreachable in production.
7. **Production Cutover Sequence:**
   - Run `npm run db:migrate && npm run db:seed:corpus && npm run db:seed:echoes && npm run db:seed:embeddings` against the production PostgreSQL 16 instance. `db:migrate` applies `001_init_schema.sql`, `002_accounts.sql`, and `003_encrypted_content.sql`.
   - Deploy the service and verify `/api/health` returns HTTP 200 on the host's temporary address.
   - Add the temporary address as a second authorized redirect URI and confirm Google sign-in works there.
   - Confirm email sign-in works on the temporary address too: the code arrives, signs in once, and the email service shows the sending domain as verified.
   - Add `scripture.works` and `www.scripture.works` as custom domains at the host, with `www` redirecting to the bare domain.
   - Only then switch the `scripture.works` DNS `A` / `CNAME` records at Squarespace (delete the "Squarespace Defaults" preset first; leave `MX` and `TXT` records) and verify TLS certificate issuance.
   - Confirm both Google sign-in and email sign-in on `https://scripture.works`, then remove the temporary redirect URI.

### Guardrails & Non-Negotiables
- Zero third-party ad networks, tracking pixels, or analytics scripts permitted in production (strictly aligns with the landing page promise: *"removes the pop-ups, ads, and streak guilt common in legacy Bible apps"*).
- Do not switch DNS until `/api/health` passes and sign-in works on the host's temporary address, so the domain never points at a site that is not working.
- Production secrets (database URL, auth secret, Google client secret) exist only in the host's environment settings. Never commit them, log them, or echo them in a terminal transcript.
- After the production database is seeded and one test note has been saved through the live site, search the production database and one backup for that note's text: it must not be found (Subphase 1.6, PS-24). Delete the test account afterwards.
- Do not launch until `tests/e2e/account-isolation.spec.ts`, `tests/e2e/encryption.spec.ts`, `tests/e2e/privacy-network.spec.ts`, and `tests/e2e/security-headers.spec.ts` (Subphase 6.1) pass against the production build, and the release-gate checklist in the Privacy & Security Standard is complete.

### Agent Verification Commands (DoD)
```bash
npm run build && curl -fsSL https://scripture.works/api/health
```

---

## 3. Build Notes (2026-11-30)

**Prepared in the repository**
- `src/routes/api/health/+server.ts` (tested in `health.spec.ts`): `200` with `{ status: 'ok', corpusTranslations: 10, echoesSeeded: true, vectorExtension: true }` when the library is whole, `503` otherwise, with no detail when the database cannot be reached.
- `Dockerfile` and `.dockerignore`: a two-stage Node 26 image that runs `node build` as a non-root user, with a health check. No secret is baked in.
- `render.yaml`: a Render blueprint for the web service and PostgreSQL 16, with the health check path and every environment variable named. Secrets are marked to be typed into Render's dashboard. Nothing is created by committing it. **Check its plan names against Render's current list before applying.**
- The security headers and Content Security Policy were already in place and are asserted by `tests/e2e/security-headers.spec.ts`.
- The launch runbook is Part 3 of `docs/collateral/01-product-strategy-and-launch-runbook.md`.

**Checked locally against the production build**
- `npm run build`, then `node build` with `NODE_ENV=production` against the local database: `/api/health` answers `200`; the reader page carries the full header set including `Strict-Transport-Security`; a chapter page answers in 5–30 ms and the Echoes lineage in under 100 ms on first call.
- The dev-only request-limit setting used by the test suite is compiled out of the production build.

**Not done: only the PM can**
- Everything under "What You Must Do Yourself" above: the hosting account and payment, the production Google OAuth client, the email service account and its DNS records, the Squarespace DNS switch, 2-step verification, and backups.
- Running migrations and seeding against the production database, the sign-in checks on the temporary address, the note-text search of the production database and a backup, and the backup-restore rehearsal.
- Running the end-to-end suite against the deployed build. It currently starts a dev server; pointing it at another address is a small change to `playwright.config.ts`.

**Before seeding production**
- Decide the BSB verse-numbering fix first (see the 4.1 build notes): it changes the import, so it should land before the production database is seeded, not after.
