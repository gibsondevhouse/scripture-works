# Privacy & Security Standard (Applies to Every Phase)

**Status:** Binding on every phase and subphase — PM decision, 2026-11-25  
**Priority:** Privacy and security carry the same weight as presentation and stability. A subphase that looks finished but breaks a rule here is not finished.  
**How to cite:** Rules are numbered `PS-1` to `PS-31` so any subphase can point at the exact rule it must satisfy.

---

## 1. Project Manager Guide (No-Code Overview)

### What This Is & Why It Matters
People will write private study notes here. This page lists the promises `scripture.works` makes to visitors and the engineering rules that keep those promises true. Nothing may ship that makes one of these promises false.

### The Promises to Visitors
1. **Anyone can read and study without an account.** Reading, comparing translations, searching, word diffs, and Scripture Echoes are open to every visitor.
2. **Anything you save is yours alone.** Notes, highlights, reading plans, tracking, and tags require sign-in, and no other visitor can see or change them.
3. **We cannot read what you write.** Your notes, tags, and plan titles are encrypted in your browser with a key only you hold, before they are saved. *(PM decision, 2026-11-25 — built in Subphase 1.6.)*
4. **We keep the minimum.** Your email address (and your name, if you sign in with Google), and what you choose to save. Nothing else. There are no passwords: you sign in with Google or with a one-time code sent to your email.
5. **No ads, trackers, or analytics.** Your browser talks only to `scripture.works`, to Google's sign-in page when you choose to sign in, and to Google Gemini when you add your own key.
6. **Your Gemini key stays in your browser.** It goes only to Google, never to `scripture.works`.
7. **You can leave with your data.** You can export your notes and delete your account and everything in it.
8. **The connection is always encrypted.**

### Honest Limits (the Privacy Page Must State These Plainly)
- **Sign-in emails pass through an email company.** When a visitor signs in by email, the named email-sending service sees their address and the sign-in message. Anyone who can read a visitor's mailbox can sign in as them, though they still cannot read the visitor's notes without the notes passphrase.
- **A lost passphrase cannot be reset.** If a visitor forgets their notes passphrase and has lost their recovery code, their encrypted writing is gone for good. Nobody can recover it, including the site operator.
- **We can see that you wrote, not what you wrote.** The server can see which passage a note or tracking entry is attached to, when it changed, roughly how long it is, and the visitor's status, priority, and reading-plan progress.
- **Encryption protects what is stored.** It covers the database, the backups, hosting staff, and anyone who obtains a copy of either. It does not protect against the site's own program being changed to misbehave, because that program is delivered by the site on each visit.
- **Text sent to Gemini goes to Google.** When a visitor uses their own key, the passage and question (and any note they include) are sent to Google in readable form under Google's terms.
- **Deleted data lingers in backups** until those backups expire. The privacy page states the retention period.

### What You Must Do Yourself
- Turn on 2-step verification for the five accounts that control the site: Squarespace (the domain), the hosting provider, Google Cloud (the Google sign-in credentials), the email-sending service (the sign-in codes), and the code repository. Whoever controls any one of them controls `scripture.works`.
- At the email-sending service, turn off open tracking and link tracking, and keep the shortest message-history retention it offers. Its message history contains live sign-in codes.
- Provide a contact address for privacy and deletion requests that reaches an inbox you read.
- Keep the domain on auto-renew with transfer lock on.
- Decide who besides you may access the production database. The default is nobody.
- Arrange for someone qualified and independent of the build to review the finished encryption work (Subphase 1.6) before launch. A mistake there can make notes readable or permanently lost without any visible sign.
- Have the privacy page reviewed by someone qualified before launch if you expect visitors from places with privacy laws (for example the EU, the UK, or California). This plan is not legal advice.

### PM Acceptance & Sign-Off Checklist (Release Gate)
- [ ] The network report for a signed-out visit with no Gemini key shows no address contacted other than `scripture.works` — no font, analytics, or tracker requests.
- [ ] Two different Google accounts each see only their own saved data.
- [ ] Signed out, every reading feature works and nothing can be saved.
- [ ] Export produces the visitor's notes; **Delete my account** removes everything and signs them out.
- [ ] A note containing an unusual phrase cannot be found by searching the raw database or a backup for that phrase.
- [ ] On a second device the notes stay locked until the passphrase is entered; a wrong passphrase reveals nothing; the recovery code works.
- [ ] The screen that sets the passphrase says plainly that a lost passphrase and recovery code cannot be recovered by anyone.
- [ ] An independent reviewer has examined the encryption implementation (strongly recommended; the PM may waive this in writing).
- [ ] A sign-in email contains only the code and its expiry, with no images and no tracked links, and the same screen appears for a known and an unknown address.
- [ ] The privacy page states the six honest limits above in plain words, names the email-sending service, and shows the contact address.
- [ ] 2-step verification is on for all five controlling accounts.
- [ ] A restore from a database backup has been rehearsed once.

---

## 2. Coding Agent Specification & Technical Blueprint

### Access
- **PS-1 — Open reading, signed-in saving.** Reading features need no session. Every feature that stores something on the server for a visitor requires sign-in: notes, highlights, reading plans, tracking, tags, and any saved feature added later. Layout preferences kept in the browser's `localStorage` are not server data and need no account.
- **PS-2 — Ownership.** The user id comes only from the session. Every query on a visitor-owned table filters on it. A request for another visitor's row returns `404`.
- **PS-3 — New saved data.** Any new visitor-owned table has `user_id NOT NULL` with a cascading foreign key, and an isolation test, before it merges.

### Data Minimisation
- **PS-4 — Store the minimum.** Account data is limited to the provider's subject id, email, and display name. Do not request offline access or store Google refresh tokens. If the auth library persists access tokens, ID tokens, IP addresses, or user agents, turn that off where it supports doing so; anything that cannot be turned off is listed on `/privacy`.
- **PS-5 — Clean logs.** Logs never contain note text, email addresses, session tokens, cookies, auth codes, or Gemini keys. Log ids and status codes.
- **PS-6 — Waitlist emails.** Addresses collected by the landing page are used only for the launch notification, get the same protections as account data, are removable on request, and are listed on `/privacy`.

### No Third Parties
- **PS-7 — Allowed destinations.** The visitor's browser contacts only the site's own origin, `accounts.google.com` during a sign-in the visitor starts, and `generativelanguage.googleapis.com` when the visitor has set a key. Fonts are self-hosted. No CDNs, analytics, error trackers, embeds, or remote images.
- **PS-8 — Content Security Policy enforces PS-7.** `default-src 'self'`; `script-src 'self'` with nonces or hashes and no `'unsafe-inline'` or `'unsafe-eval'`; `style-src 'self'`; `font-src 'self'`; `img-src 'self' data:`; `connect-src 'self' https://generativelanguage.googleapis.com`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`; `form-action 'self'` (add `https://accounts.google.com` only if sign-in is started by a form post). Use SvelteKit's built-in CSP support for the nonces.
- **PS-9 — Other headers.** `Strict-Transport-Security` of at least one year (add `includeSubDomains` only after confirming every subdomain serves HTTPS), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a `Permissions-Policy` that denies camera, microphone, geolocation, and payment.

### Input and Output
- **PS-10 — Parameterised SQL only.** No request value is ever concatenated into a query.
- **PS-11 — Validate everything.** Every endpoint checks the shape, type, and size of its input and rejects unknown fields. Set explicit caps for note length, tag count and length, and search query length. For encrypted fields the server checks the envelope format and caps the ciphertext length, since it cannot see the text.
- **PS-12 — Sanitise rendered Markdown.** Notes (after decryption in the browser) and AI answers are sanitised before display, with no raw HTML passthrough. `{@html}` is used only on sanitised output. Because the Gemini key lives in browser storage, any script injection would expose it: treat every such finding as release-blocking.
- **PS-13 — Quiet errors.** Error responses never include stack traces, SQL, or file paths.

### Sessions and Requests
- **PS-14 — Sessions.** The session cookie is `HttpOnly`, `Secure`, and `SameSite=Lax`. Sessions are stored in the database, expire, and can be revoked. Signing out ends the session on the server. Deleting an account ends all of its sessions.
- **PS-15 — Cross-site requests.** SvelteKit's built-in CSRF protection stays on with no `csrf.trustedOrigins` entries. No route sends CORS headers that admit another origin.
- **PS-16 — Rate limits.** Public read endpoints (search above all) and, more strictly, sign-in and write endpoints are rate limited and answer `429` when exceeded. Signed-out limits key on IP address held in memory only; IP addresses are not written to the database.
- **PS-17 — Verified email.** Accept a Google sign-in only when Google reports the email as verified.

### The Gemini Key
- **PS-18 — Browser only.** The key is never sent to the server and never placed in a cookie, a URL, a log, or an account. It is sent to Google in the `x-goog-api-key` request header, not in the query string.

### Infrastructure
- **PS-19 — Encrypted everywhere.** HTTPS for visitors and SSL required on the connection between the application and the database. Where the host allows, the database is reachable only on the private network.
- **PS-20 — Least privilege.** The running application uses a database role that cannot create, alter, or drop tables. Migrations run with a separate role at deploy time.
- **PS-21 — Secrets.** Secrets exist only in the host's environment settings. `.env` is git-ignored. A secret that is exposed anywhere is rotated.
- **PS-22 — Backups.** Automated daily database backups, a stated retention period, and one rehearsed restore before launch.
- **PS-23 — Dependencies.** The lockfile is committed. `npm audit` shows no high or critical finding in production dependencies before each release.

### Encryption of What Visitors Write
- **PS-24 — Encrypted in the browser.** Every free-text field a visitor types — note text, tags, reading-plan titles, and any free-text field added later, such as a highlight comment — is encrypted in the browser before it is sent. The server stores and returns ciphertext only, and no plain-text copy is kept anywhere.
- **PS-25 — Keys never reach the server.** The passphrase, the recovery code, the wrapping keys, and the unwrapped data key never leave the browser: not in a request, a URL, a cookie, `localStorage`, a log, or an error report. The server holds only the wrapped data key and the public derivation parameters.
- **PS-26 — Standard cryptography only.** Use the browser's Web Crypto API: AES-256-GCM with a fresh random 96-bit IV per encryption and the row identity as additional authenticated data; PBKDF2-HMAC-SHA-256 with at least 600,000 iterations and a random 16-byte salt for the passphrase; a 256-bit random recovery code. No hand-written ciphers, and no third-party cryptography library without PM approval.
- **PS-27 — No back door.** There is no operator reset, no escrowed key, and no passphrase reminder. Losing both the passphrase and the recovery code makes the encrypted content unrecoverable, and the product says so before the passphrase is set.
- **PS-28 — Decrypted text stays in the page.** Decrypted text is never sent to the server, never written to `localStorage`, and never logged. The server therefore never searches, renders, appends to, exports, or builds embeddings from visitor text; those happen in the browser or not at all. The one place decrypted text may go is Gemini, when the visitor explicitly includes it.
- **PS-29 — The readable remainder is declared.** Fields left readable to the server (passage references, status, priority, dates, plan schedule and progress, ciphertext sizes) are listed on `/privacy`. No field moves from encrypted to readable without a PM decision.

### Email Sign-In
- **PS-30 — Email delivery.** The site sends exactly one kind of message: the sign-in code (plus a single launch notification to waitlist addresses). It is sent from the server through one named transactional email service, signed for the `scripture.works` domain (SPF, DKIM, DMARC). Open tracking and link tracking are off. The message has no remote images, no marketing, and no links that pass through a tracker. The service is named on `/privacy`, its API key is a secret (PS-21), and its stored message history is kept as short as the service allows.
- **PS-31 — One-time codes, no passwords.** The site has no passwords. A sign-in code is 6 digits, lasts 10 minutes, works once, is invalidated after 5 wrong attempts, and is stored only as a hash. Requesting a code gives the same response, in the same time, for known and unknown addresses. Code requests are rate limited per address and per IP, and attempts per pending sign-in (PS-16). The same verified email address is one account whether reached by Google or by code; an unverified address is never linked.

### Agent Verification Commands (DoD)
```bash
npm audit --omit=dev --audit-level=high && npm test -- src/lib/crypto src/lib/server/email-sign-in.test.ts && npx playwright test tests/e2e/account-isolation.spec.ts tests/e2e/privacy-network.spec.ts tests/e2e/security-headers.spec.ts tests/e2e/encryption.spec.ts
```
- `tests/e2e/encryption.spec.ts` saves a note, tag, and plan title containing unique marker strings, then asserts: no marker appears in any request body or in any database column; a second browser profile shows the content locked until the passphrase is entered; a wrong passphrase reveals nothing; the recovery code restores access; the passphrase and recovery code never appear in any request (PS-24, PS-25, PS-27).
- `tests/e2e/privacy-network.spec.ts` records every request while a signed-out visitor with no Gemini key loads `/` and `/app`, opens chapters, searches, views a diff, and opens Echoes. It fails on any request to another origin (PS-7).
- `tests/e2e/security-headers.spec.ts` asserts the headers in PS-8 and PS-9 on `/`, `/app`, and one API route, and asserts `429` once a rate limit is exceeded (PS-16).
- `tests/e2e/account-isolation.spec.ts` is defined in Subphase 6.1 (PS-1, PS-2).
