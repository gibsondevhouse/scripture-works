// Scripture Echoes seeder (Subphase 1.4): cross-references into `scripture_echoes`.
//
//   npm run db:seed:echoes            (after db:seed:corpus)
//
// Reads data/crossrefs/cross_references.txt (OpenBible.info, CC BY), keeps links with at least
// MIN_VOTES reader votes, orients each link earliest-first, classifies it, adds the curated edges,
// and replaces the seeded edges in one transaction. Re-running never duplicates an edge.

import { existsSync, readFileSync } from 'node:fs';
import { bookByAbbrev } from '../src/lib/server/corpus-allowlist.ts';
import {
	CURATED_EDGES,
	MIN_VOTES,
	classify,
	confidence,
	curatedRef,
	orient,
	parseRange,
	parseRef,
	refKey,
	type Ref,
	type Relationship
} from '../src/lib/server/crossrefs.ts';
import { loadTranslation, sha256 } from './lib/corpus.ts';
import { ALLOWED_TRANSLATIONS } from '../src/lib/server/corpus-allowlist.ts';
import { createPool, describeTarget } from './lib/db.ts';

const FILE = 'data/crossrefs/cross_references.txt';
const SOURCE_OPENBIBLE = 'openbible_cc_by';
const SOURCE_CURATED = 'curated';
const started = performance.now();

if (!existsSync(FILE)) {
	console.error(`${FILE} is missing. Run: npm run data:fetch`);
	process.exit(1);
}

// Verse texts used for classification and for dropping references to verses that do not exist.
const textOf = (code: string) => {
	const t = loadTranslation(ALLOWED_TRANSLATIONS.find((d) => d.code === code)!);
	return new Map(t.verses.map((v) => [refKey(v), v.text]));
};
const bsb = textOf('en_bsb');
const kjv = textOf('en_kjv');
const exists = (r: Ref) => bsb.has(refKey(r)) || kjv.has(refKey(r));

interface Edge {
	origin: Ref;
	echo: Ref;
	votes: number;
	source: string;
}

const edges = new Map<string, Edge>();
let lines = 0;
let belowThreshold = 0;
let unparsed = 0;
let missingVerse = 0;

const raw = readFileSync(FILE);
for (const line of raw.toString('utf8').split('\n').slice(1)) {
	if (!line.trim()) continue;
	lines++;
	const [fromS, toS, votesS] = line.split('\t');
	const votes = Number(votesS);
	if (!(votes >= MIN_VOTES)) {
		belowThreshold++;
		continue;
	}
	const from = parseRef(fromS);
	const targets = parseRange(toS ?? '');
	if (!from || !targets.length) {
		unparsed++;
		continue;
	}
	for (const to of targets) {
		if (!exists(from) || !exists(to)) {
			missingVerse++;
			continue;
		}
		const pair = orient(from, to);
		if (!pair) continue;
		const key = `${refKey(pair[0])}>${refKey(pair[1])}`;
		const prev = edges.get(key);
		if (!prev || prev.votes < votes)
			edges.set(key, { origin: pair[0], echo: pair[1], votes, source: SOURCE_OPENBIBLE });
	}
}

for (const [o, e] of CURATED_EDGES) {
	const origin = curatedRef(o);
	const echo = curatedRef(e);
	if (!exists(origin) || !exists(echo))
		throw new Error(`Curated edge ${o} -> ${e} names a verse that does not exist`);
	const key = `${o}>${e}`;
	edges.set(key, { origin, echo, votes: edges.get(key)?.votes ?? 0, source: SOURCE_CURATED });
}

const prevVerse = (r: Ref) => bsb.get(refKey({ ...r, verse: r.verse - 1 }));
const rows = [...edges.values()].map((e) => {
	const rel: Relationship = classify({
		origin: e.origin,
		echo: e.echo,
		votes: e.votes,
		originText: bsb.get(refKey(e.origin)),
		echoText: bsb.get(refKey(e.echo)),
		echoPreviousText: prevVerse(e.echo)
	});
	return { ...e, rel, confidence: e.source === SOURCE_CURATED ? 1 : confidence(e.votes) };
});

const pool = createPool();
const db = await pool.connect();
console.log(`Seeding echoes into ${describeTarget()}`);
try {
	await db.query('BEGIN');
	await db.query(`
		CREATE TEMP TABLE incoming (
			ob VARCHAR(8), oc INT, ov INT, eb VARCHAR(8), ec INT, ev INT,
			rel VARCHAR(24), conf REAL, source VARCHAR(32)
		) ON COMMIT DROP`);

	const BATCH = 5000;
	for (let i = 0; i < rows.length; i += BATCH) {
		const b = rows.slice(i, i + BATCH);
		await db.query(
			`INSERT INTO incoming SELECT * FROM unnest($1::text[], $2::int[], $3::int[], $4::text[], $5::int[], $6::int[], $7::text[], $8::real[], $9::text[])`,
			[
				b.map((r) => r.origin.book),
				b.map((r) => r.origin.chapter),
				b.map((r) => r.origin.verse),
				b.map((r) => r.echo.book),
				b.map((r) => r.echo.chapter),
				b.map((r) => r.echo.verse),
				b.map((r) => r.rel),
				b.map((r) => r.confidence),
				b.map((r) => r.source)
			]
		);
	}

	// Upsert, keeping any ai_summary a later enrichment pass has written.
	await db.query(`
		INSERT INTO scripture_echoes (origin_book_abbrev, origin_chapter, origin_verse, echo_book_abbrev, echo_chapter, echo_verse,
		                              relationship_type, confidence_score, source)
		SELECT ob, oc, ov, eb, ec, ev, rel, conf, source FROM incoming
		ON CONFLICT (origin_book_abbrev, origin_chapter, origin_verse, echo_book_abbrev, echo_chapter, echo_verse)
		DO UPDATE SET relationship_type = EXCLUDED.relationship_type, confidence_score = EXCLUDED.confidence_score,
		              source = EXCLUDED.source
		WHERE (scripture_echoes.relationship_type, scripture_echoes.confidence_score, scripture_echoes.source)
		      IS DISTINCT FROM (EXCLUDED.relationship_type, EXCLUDED.confidence_score, EXCLUDED.source)`);

	// Drop seeded edges that the current data no longer produces (for example after a vote change).
	const removed = await db.query(
		`DELETE FROM scripture_echoes s WHERE s.source IN ($1, $2)
		 AND NOT EXISTS (SELECT 1 FROM incoming i WHERE i.ob = s.origin_book_abbrev AND i.oc = s.origin_chapter AND i.ov = s.origin_verse
		                 AND i.eb = s.echo_book_abbrev AND i.ec = s.echo_chapter AND i.ev = s.echo_verse)`,
		[SOURCE_OPENBIBLE, SOURCE_CURATED]
	);
	await db.query('COMMIT');

	const { rows: counts } = await pool.query<{ relationship_type: string; count: string }>(
		`SELECT relationship_type, COUNT(*) FROM scripture_echoes GROUP BY 1 ORDER BY 2 DESC`
	);
	console.log(`Source: OpenBible.info cross-references (CC BY), sha256 ${sha256(raw).slice(0, 12)}…`);
	console.log(
		`  ${lines.toLocaleString('en-US')} links read; ${belowThreshold.toLocaleString('en-US')} under ${MIN_VOTES} votes skipped; ` +
			`${missingVerse.toLocaleString('en-US')} pointing at verses absent from BSB and KJV skipped; ${unparsed} unparsed.`
	);
	console.log(`  ${CURATED_EDGES.length} curated edges. ${removed.rowCount ?? 0} stale edges removed.`);
	console.table(counts.map((c) => ({ relationship: c.relationship_type, edges: Number(c.count) })));

	// Signature chains (PM checklist).
	for (const [book, chapter, verse] of [
		['is', 40, 3],
		['is', 53, 5],
		['is', 53, 7]
	] as const) {
		const { rows: chain } = await pool.query<{ ref: string; relationship_type: string }>(
			`SELECT b.display_name || ' ' || e.echo_chapter || ':' || e.echo_verse AS ref, e.relationship_type
			 FROM scripture_echoes e JOIN books b ON b.abbrev = e.echo_book_abbrev
			 WHERE e.origin_book_abbrev = $1 AND e.origin_chapter = $2 AND e.origin_verse = $3
			   AND e.relationship_type <> 'thematic_parallel'
			 ORDER BY b.canonical_order, e.echo_chapter, e.echo_verse`,
			[book, chapter, verse]
		);
		console.log(
			`  ${bookByAbbrev(book)!.displayName} ${chapter}:${verse} → ${chain.map((c) => `${c.ref} (${c.relationship_type})`).join(', ')}`
		);
	}
	console.log(`Done in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
} catch (err) {
	await db.query('ROLLBACK');
	console.error(`Echo seeding failed and was rolled back: ${(err as Error).message}`);
	process.exitCode = 1;
} finally {
	db.release();
	await pool.end();
}
