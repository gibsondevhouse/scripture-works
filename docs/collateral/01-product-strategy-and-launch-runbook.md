# scripture.works — Product Strategy & Launch Runbook

**For:** the Scripture Workspace Drive folder `01 - Product & Strategy`
**Written:** 2026-11-30
**State of the build:** every product phase (0–5) is built. Launch is waiting on the owner-only steps in Part 3.

---

## Part 1. What scripture.works is

A quiet workspace for reading and studying the Bible.

- **Read.** All 66 books in running text, set for long reading, with the BSB's own paragraphs, poetry lines and headings.
- **Study.** Up to three English translations side by side with the Hebrew or Greek, verse aligned. Any verse can be compared word for word across six English texts.
- **Plan.** Reading plans from a library or built by hand, with a rebalance that spreads a backlog forward instead of scolding.
- **Track and write.** Status, priority and tags on any verse, a study queue, and Markdown notes.
- **Trace.** Scripture Echoes: any verse on a 66-book timeline of the passages that quote, allude to, parallel or fulfil it, and as a family tree that can be re-rooted.
- **Ask, optionally.** A reader may add their own Google Gemini key and ask about the passage on screen. Without a key nothing changes and nothing is missing.

### Who it is for
People who read Scripture seriously and want tool-grade rigour without ads, pop-ups, streaks or an AI subscription.

### What it promises, and how each promise is kept

| Promise | How it is kept |
| :--- | :--- |
| Reading needs no account | Every reading, comparing, searching and Echoes view works signed out. |
| Your notes are yours alone | Notes, tags and plan titles are encrypted in the browser with a passphrase only the reader knows. The site stores ciphertext and cannot read it. An automated test proves no readable copy reaches a request, an API answer or the database. |
| No tracking | The browser contacts scripture.works only. Fonts are served from the site. There are no analytics, ads or outside scripts. An automated test fails if any request goes elsewhere. |
| AI is optional and private | The Gemini key is kept in the reader's browser and sent only to Google. It never reaches scripture.works. |
| Answers are grounded | Every Gemini request carries the exact wording of the texts on screen plus the Hebrew or Greek. Each reference in the answer links to the verse and previews it from the library, so a quotation can be checked. |

### What is not in v1
- The Apocrypha section, and the KJVA and Douay-Rheims texts in the reader (see open decisions).
- Search by meaning over personal notes.
- Use with no internet connection. "Offline" in older documents means "no AI key needed"; the site is a hosted web app.

---

## Part 2. The texts and their licences

| Text | Use | Licence |
| :--- | :--- | :--- |
| Berean Standard Bible (BSB) | Default reading text | Public domain (dedicated 2023) |
| World English Bible (WEB) | Reader | Public domain |
| King James Version (KJV) | Reader | Public domain, except in the United Kingdom (Crown letters patent) |
| American Standard Version (ASV) | Reader | Public domain |
| Darby Translation | Reader | Public domain |
| Young's Literal Translation (YLT) | Reader | Public domain |
| Westminster Leningrad Codex (Hebrew) | Old Testament original | Public domain |
| Textus Receptus (Greek) | New Testament original | Public domain |
| KJV with Apocrypha, Douay-Rheims | Loaded, not shown in v1 | Public domain |
| Cross-references | Scripture Echoes | OpenBible.info, **CC BY**: attribution is required wherever they are shown |

The cross-reference credit appears on the Echoes list and the Echoes page. A fuller "About the texts" page is an open decision.

---

## Part 3. Launch runbook

### What only the owner can do
These involve payment, passwords or secrets. Secret values go straight into the host's settings, never into a chat or a document.

1. **Hosting.** Create the Render account. Use *New > Blueprint* on this repository (`render.yaml`), review the plans and cost, and confirm. Check the plan names in the blueprint against Render's current list first.
2. **Database roles.** After the first migration, create two login users that are members of `sw_app_read` and `sw_app_write`, and enter their addresses as `APP_DATABASE_URL` and `APP_WRITE_DATABASE_URL`.
3. **Google sign-in.** In Google Cloud Console create the production OAuth client and consent screen (scopes `openid`, `email`, `profile`; home page `https://scripture.works`; privacy policy `https://scripture.works/privacy`). Authorized redirect URI: `https://scripture.works/api/auth/callback/google`. Enter `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` at the host.
4. **Email sign-in.** Create the Resend account, add `scripture.works` as a sending domain, turn open and link tracking off, choose the shortest message retention, and enter `RESEND_API_KEY` at the host.
5. **DNS at Squarespace.** Add the email records Resend shows (merge into any existing `v=spf1` record; never add a second). Later, at cutover, delete the "Squarespace Defaults" records and add the records Render shows. Leave `MX` and other `TXT` records in place.
6. **Account safety.** Turn on 2-step verification for Squarespace, Render, Google Cloud, Resend and GitHub. Keep the domain on auto-renew with transfer lock on.
7. **Backups.** Turn on daily database backups at the host and note the retention period; the privacy page must state it.

### Cutover sequence
Do not switch DNS until steps 1–5 pass on the host's temporary address.

1. Run against the production database, with the migration role: `npm run db:migrate`, then `npm run db:seed:corpus`, `npm run db:seed:layout`, `npm run db:seed:echoes`, `npm run db:seed:embeddings`.
2. Deploy. `GET /api/health` on the temporary address must answer `200` with `{"status":"ok","corpusTranslations":10,"echoesSeeded":true,"vectorExtension":true}`.
3. Add the temporary address as a second redirect URI and confirm Google sign-in works there.
4. Confirm email sign-in there: the code arrives, signs in once, and Resend shows the domain verified.
5. Save one test note through the live site. Search the production database and one backup for its text: it must not be found. Delete the test account.
6. Rehearse one backup restore into a scratch database.
7. Add `scripture.works` and `www.scripture.works` as custom domains, `www` redirecting to the bare domain.
8. Switch the DNS records at Squarespace and wait for the certificate.
9. Confirm both ways of signing in on `https://scripture.works`, then remove the temporary redirect URI.
10. Paste the address into a link preview tester and check the 1200×630 card.

### Release gates
- `npm run check`, `npm run lint`, `npm test`, `npm run build` and `npm run test:e2e` all pass.
- `npm audit --omit=dev --audit-level=high` reports nothing.
- The release checklist in the Privacy & Security Standard is complete.
- The Gemini exit gate has been run with a real key.

### If something goes wrong after cutover
- **Site down or health check failing:** roll back to the previous deploy in Render. The database is not changed by a deploy.
- **A bad migration:** restore the latest backup into a new database and point the service at it. Never edit an applied migration; write a new one.
- **Sign-in emails not arriving:** check the domain's verification in Resend and that there is exactly one SPF record.

---

## Part 4. Open decisions (owner)

1. **Hebrew Joel 4** is 21 verses short in the source file: find a second public-domain copy, or launch with the gap.
2. **Douay-Rheims numbering** differs in 214 chapters: build a map, or keep it out of side-by-side reading in v1. The Apocrypha section waits on this.
3. **"About the texts" page** for the full credits, including the CC BY cross-references.
4. **"Works offline" wording** in older copy should read "No AI key required".
5. **Search vectors:** keep the offline word-match vectors (visitors' searches never leave the site), or use Gemini embeddings.
6. **Search by meaning over notes, and saved highlights:** in v1 or later.
7. **Hosting:** confirm Render and Squarespace DNS.
8. **BSB verse numbering:** the import shifted verse numbers after any verse the BSB omits. A fix to the import is written and waiting; it needs a reseed.
