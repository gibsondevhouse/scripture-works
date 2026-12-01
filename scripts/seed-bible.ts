// Corpus seeder (Subphase 1.3): loads the ten approved texts, the 80-book registry and the
// Hebrew/English versification map.
//
//   npm run db:seed:corpus
//
// Every file is checked (allowlist, pinned checksum, book and chapter counts) before anything is
// written, and everything is written in one transaction. Re-running changes only what differs.

import { ALLOWED_TRANSLATIONS, BOOKS, OMITTED_VERSES } from '../src/lib/server/corpus-allowlist.ts';
import { buildHebrewMap } from '../src/lib/server/versification.ts';
import { loadAll, rejectedFiles, type LoadedTranslation } from './lib/corpus.ts';
import { createPool, describeTarget, withTransaction } from './lib/db.ts';

const BATCH = 1000;
const started = performance.now();

// 1. Refuse anything not on the allowlist, before reading a byte of it.
for (const file of rejectedFiles()) {
	console.warn(`  rejected  ${file} — not on the approved list; skipped and never read`);
}

// 2. Load and validate all ten files.
let loaded: LoadedTranslation[];
try {
	loaded = loadAll();
} catch (err) {
	console.error(`Validation failed, nothing written: ${(err as Error).message}`);
	process.exit(1);
}

// 3. Build the versification map and check it against the real verse lists.
const wlc = loaded.find((t) => t.descriptor.code === 'he_wlc')!;
const bsb = loaded.find((t) => t.descriptor.code === 'en_bsb')!;
const english = new Set(
	bsb.verses
		.filter((v) => BOOKS.find((b) => b.abbrev === v.book)?.section === 'OT')
		.map((v) => `${v.book} ${v.chapter}:${v.verse}`)
);
const map = buildHebrewMap(wlc.verses, english);
if (map.problems.length) {
	console.error(`Versification check failed, nothing written:\n  ${map.problems.slice(0, 20).join('\n  ')}`);
	process.exit(1);
}

// 4. Write everything in one transaction.
const pool = createPool();
console.log(`Seeding ${describeTarget()}`);

try {
	await withTransaction(pool, async (db) => {
		for (const t of ALLOWED_TRANSLATIONS) {
			await db.query(
				`INSERT INTO translations (code, display_name, short_code, language_code, text_direction, philosophy,
			                           testament_scope, license_note, is_default_rag_anchor)
			 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
			 ON CONFLICT (code) DO UPDATE SET display_name = EXCLUDED.display_name, short_code = EXCLUDED.short_code,
			   language_code = EXCLUDED.language_code, text_direction = EXCLUDED.text_direction,
			   philosophy = EXCLUDED.philosophy, testament_scope = EXCLUDED.testament_scope,
			   license_note = EXCLUDED.license_note, is_default_rag_anchor = EXCLUDED.is_default_rag_anchor`,
				[
					t.code,
					t.displayName,
					t.shortCode,
					t.languageCode,
					t.textDirection,
					t.philosophy,
					t.testamentScope,
					t.licenseNote,
					t.isDefaultRagAnchor
				]
			);
		}

		await db.query(
			`INSERT INTO books (abbrev, display_name, canon_section, canonical_order, canonical_division, chronological_era, chapter_count)
		 SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::text[], $6::int[], $7::int[])
		 ON CONFLICT (abbrev) DO UPDATE SET display_name = EXCLUDED.display_name, canon_section = EXCLUDED.canon_section,
		   canonical_order = EXCLUDED.canonical_order, canonical_division = EXCLUDED.canonical_division,
		   chronological_era = EXCLUDED.chronological_era, chapter_count = EXCLUDED.chapter_count`,
			[
				BOOKS.map((b) => b.abbrev),
				BOOKS.map((b) => b.displayName),
				BOOKS.map((b) => b.section),
				BOOKS.map((b) => b.order),
				BOOKS.map((b) => b.division),
				BOOKS.map((b) => b.era),
				BOOKS.map((b) => b.chapters)
			]
		);

		for (const t of loaded) {
			const code = t.descriptor.code;
			for (let i = 0; i < t.verses.length; i += BATCH) {
				const batch = t.verses.slice(i, i + BATCH);
				await db.query(
					`INSERT INTO verses (translation_code, book_abbrev, chapter, verse, text)
				 SELECT $1, * FROM unnest($2::text[], $3::int[], $4::int[], $5::text[])
				 ON CONFLICT (translation_code, book_abbrev, chapter, verse)
				 DO UPDATE SET text = EXCLUDED.text WHERE verses.text IS DISTINCT FROM EXCLUDED.text`,
					[
						code,
						batch.map((v) => v.book),
						batch.map((v) => v.chapter),
						batch.map((v) => v.verse),
						batch.map((v) => v.text)
					]
				);
			}
			// Remove verses the source no longer has, so the table always equals the files.
			await db.query(
				`DELETE FROM verses v WHERE v.translation_code = $1
			 AND NOT EXISTS (SELECT 1 FROM unnest($2::text[], $3::int[], $4::int[]) AS s(b, c, n)
			                 WHERE s.b = v.book_abbrev AND s.c = v.chapter AND s.n = v.verse)`,
				[code, t.verses.map((v) => v.book), t.verses.map((v) => v.chapter), t.verses.map((v) => v.verse)]
			);
		}

		await db.query(`DELETE FROM versification_map WHERE source_translation = 'he_wlc'`);
		for (let i = 0; i < map.rows.length; i += BATCH) {
			const batch = map.rows.slice(i, i + BATCH);
			await db.query(
				`INSERT INTO versification_map (source_translation, source_book, source_chapter, source_verse, target_book, target_chapter, target_verse)
			 SELECT 'he_wlc', * FROM unnest($1::text[], $2::int[], $3::int[], $4::text[], $5::int[], $6::int[])`,
				[
					batch.map((r) => r.source.book),
					batch.map((r) => r.source.chapter),
					batch.map((r) => r.source.verse),
					batch.map((r) => r.target.book),
					batch.map((r) => r.target.chapter),
					batch.map((r) => r.target.verse)
				]
			);
		}
	});
} catch (err) {
	console.error(`Seeding failed and was rolled back: ${(err as Error).message}`);
	process.exitCode = 1;
}

if (!process.exitCode) {
	const { rows } = await pool.query<{
		code: string;
		short_code: string;
		testament_scope: string;
		books: string;
		verses: string;
	}>(
		`SELECT t.code, t.short_code, t.testament_scope,
		        COUNT(DISTINCT v.book_abbrev) AS books, COUNT(v.id) AS verses
		 FROM translations t LEFT JOIN verses v ON v.translation_code = t.code
		 GROUP BY t.code ORDER BY t.code`
	);
	const allowed = new Set(ALLOWED_TRANSLATIONS.map((t) => t.code));
	console.log('');
	console.table(
		rows.map((r) => ({
			code: r.code,
			short: r.short_code,
			scope: r.testament_scope,
			books: Number(r.books),
			verses: Number(r.verses)
		}))
	);
	const extra = rows.filter((r) => !allowed.has(r.code));
	if (extra.length)
		console.warn(
			`WARNING: the database holds translations outside the allowlist: ${extra.map((r) => r.code).join(', ')}`
		);

	const total = rows.reduce((n, r) => n + Number(r.verses), 0);
	console.log(`${rows.length} translations, ${total.toLocaleString('en-US')} verses.`);
	console.log(`Versification: ${map.rows.length} Hebrew verses mapped to English numbering.`);
	if (map.unreachedEnglish.length) {
		console.log(
			`  English verses with no Hebrew counterpart in the source (${map.unreachedEnglish.length}): ${summariseRefs(map.unreachedEnglish)}`
		);
	}
	for (const t of loaded) for (const w of t.warnings) console.warn(`  source gap: ${w}`);
	for (const t of loaded) {
		const omitted = OMITTED_VERSES[t.descriptor.code];
		if (omitted?.length)
			console.log(
				`  ${t.descriptor.shortCode} leaves out ${omitted.length} verses; later verses keep their numbers.`
			);
	}
	console.log(`Done in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
}
await pool.end();

function summariseRefs(refs: string[]): string {
	const byChapter = new Map<string, number[]>();
	for (const r of refs) {
		const [chap, verse] = r.split(':');
		byChapter.set(chap, [...(byChapter.get(chap) ?? []), Number(verse)]);
	}
	return [...byChapter].map(([c, vs]) => `${c}:${verseRanges(vs)}`).join('; ');
}

/** Sorted verse numbers as contiguous runs: [1, 2, 3, 5, 7, 8] → "1-3, 5, 7-8". */
function verseRanges(verses: number[]): string {
	const sorted = [...new Set(verses)].sort((a, b) => a - b);
	const runs: string[] = [];
	for (let i = 0; i < sorted.length; i++) {
		const first = sorted[i];
		while (sorted[i + 1] === sorted[i] + 1) i++;
		runs.push(first === sorted[i] ? `${first}` : `${first}-${sorted[i]}`);
	}
	return runs.join(', ');
}
