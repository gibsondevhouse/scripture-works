# scripture.works

A quiet workspace for deep Bible study. SvelteKit (Svelte 5) app, with the Bible texts in PostgreSQL 16 + pgvector.

The site and the app are kept apart:

- **The site**, `src/routes/(site)/`: `/` is the home page and `/login` is the sign-in door (sign-in is not open yet). The home page measures the whole Bible from the corpus (book lengths, reading time, cross-reference links, translation differences); the figures are counted once per server start in `src/lib/server/atlas.ts`. Its stylesheet is `src/lib/styles/site.css`.
- **The app**, `src/routes/(app)/`: `/app` is the reader. It covers all 66 books in eight texts, with cross-references, search and a Go to box (⌘K). Its stylesheet is `src/lib/styles/app.css`.
- Both share only `src/lib/styles/foundation.css` (typefaces, colour tokens, resets). Links that cross between the two carry `data-sveltekit-reload`, so moving from the site into the reader, or back, is a full page load. Keep that attribute on any new cross link.

The product plan lives in [docs/plans/scripture-works-launch-plan](docs/plans/scripture-works-launch-plan/README.md).

## What you need

- **Node.js 22.18 or newer.** The setup scripts run `.ts` files directly; this was tested on Node 26.
- **Docker Desktop** (or another Docker engine), for the local database.

## First-time setup

Run these once, from the project folder.

1. Install the packages:

   ```bash
   npm install
   ```

2. Create your local settings file. The defaults already point at the local database.

   ```bash
   cp .env.example .env
   ```

3. Start the database and the local mail catcher. The database listens on `127.0.0.1:5433`, so it won't clash with another PostgreSQL on 5432. The mail catcher is a pretend inbox at http://127.0.0.1:8025: while `RESEND_API_KEY` is unset, every email the site sends lands there instead of going anywhere real.

   ```bash
   npm run db:up
   ```

4. Create the tables:

   ```bash
   npm run db:migrate
   ```

5. Download the Bible texts, the Berean Standard Bible's paragraph and poetry structure, and the cross-references into `data/`. This is about 47 MB, and every Bible file is checked against a fixed checksum.

   ```bash
   npm run data:fetch
   ```

6. Load everything into the database: the texts, how Read mode sets them (paragraphs, poetry lines, headings), the cross-references and the search vectors.

   ```bash
   npm run db:seed
   ```

## Start the dev server

```bash
npm run dev
```

Then open http://localhost:5173 for the home page, or http://localhost:5173/app for the reader.

If port 5173 is taken, Vite picks the next free port and prints it. You can also choose a port yourself:

```bash
npm run dev -- --port 5180
```

## Every day after that

The database keeps its data between restarts. Usually you only need:

```bash
npm run db:up
```

```bash
npm run dev
```

To stop the database and the mail catcher:

```bash
docker compose down
```

The database's data stays in a Docker volume, so it is still there next time. Messages in the mail catcher are thrown away.

## Other commands

| Command | What it does |
| :-- | :-- |
| `npm run check` | Type-checks the whole project |
| `npm test` | Runs the unit tests once |
| `npm run lint` | Checks formatting (Prettier) and code rules (ESLint) |
| `npm run format` | Rewrites files in the house style |
| `npm run build` | Builds the production server into `build/` |
| `npm run preview` | Serves the production build locally |
| `npm run db:seed:corpus` | Reloads only the Bible texts, e.g. after changing `src/lib/server/corpus-text.ts` |
| `npm run db:seed:layout` | Reloads only Read mode's paragraphs, poetry lines and headings (run after `db:seed:corpus`) |

To run the production build by hand, with the database address from `.env`:

```bash
set -a; . ./.env; set +a; PORT=3000 node build
```

## If something goes wrong

- **The reader says "The library is not reachable right now".** The database isn't running, or `.env` is missing. Run `npm run db:up`, and check that `.env` exists.
- **Read mode shows a chapter as one long paragraph.** The layout table is empty. Run `npm run db:migrate`, then `npm run data:fetch` and `npm run db:seed:layout`.
- **A chapter shows "Not in the …" for some verses.** That text has no such verse; for example, English Joel 3 is missing from the Hebrew source. This is expected.
- **`npm run db:up` fails.** Start Docker Desktop first, then try again.
- **Port 5433 is already in use.** Set `DB_HOST_PORT` to another port before `npm run db:up`, and change the port in `DATABASE_URL` in `.env` to match.

## Database roles

`npm run db:migrate` creates two roles for the running site (PS-20): `sw_app_read`, which can only read the Bible tables, and `sw_app_write`, which can read and write visitors' saved rows but cannot change the Bible or any table's shape. Only server modules in `src/lib/server/` may use the writing connection (`db-write.ts`); a test fails if a route imports it. In development both connections use `DATABASE_URL`; production setup is in `.env.example`.

## Privacy rules for contributors

Everything is served from this site: fonts, scripts and images. Nothing loads from other companies' servers, and the Content Security Policy in `vite.config.ts` makes the browser refuse anything that tries. The reader saves nothing on the server, and it keeps your columns and last-read chapter in the browser only. The full rules are in the [Privacy & Security Standard](docs/plans/scripture-works-launch-plan/privacy-and-security-standard/README.md).
