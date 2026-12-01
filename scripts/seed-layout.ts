// Layout seeder: the Berean Standard Bible's paragraphs, poetry lines, stanza breaks, section
// headings and psalm titles, for Read mode.
//
//   npm run db:seed:layout        (run after db:seed:corpus)
//
// Reads the publisher's USFM (data/structure/BSB_usfm.zip, checked against its pinned SHA-256)
// and places each line break on the corpus verse text, which is not changed. Everything is checked
// before anything is written, and the table is replaced in one transaction.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALLOWED_TRANSLATIONS, BOOKS, STRUCTURE_SOURCE } from '../src/lib/server/corpus-allowlist.ts';
import { USFM_BOOKS, parseUsfm, placeBreaks, type BlockStart } from '../src/lib/server/usfm.ts';
import { STRUCTURE_DIR, loadTranslation, sha256 } from './lib/corpus.ts';
import { createPool, describeTarget, withTransaction } from './lib/db.ts';
import { unzipAll } from './lib/zip.ts';

interface Row {
	book: string;
	chapter: number;
	verse: number;
	block: string | null;
	indent: number | null;
	stanza: boolean;
	headings: string[] | null;
	title: string | null;
	breaks: (BlockStart & { at: number })[] | null;
}

const started = performance.now();
const source = STRUCTURE_SOURCE;

function fail(message: string): never {
	console.error(`Validation failed, nothing written: ${message}`);
	process.exit(1);
}

// 1. The pinned USFM archive.
const zipPath = join(STRUCTURE_DIR, source.file);
if (!existsSync(zipPath)) fail(`${zipPath} is missing. Run: npm run data:fetch`);
const zip = readFileSync(zipPath);
const digest = sha256(zip);
if (digest !== source.sha256)
	fail(
		`${source.file} does not match its pinned checksum (got ${digest.slice(0, 12)}…). Refusing to load it.`
	);

const files = new Map<string, string>();
for (const [name, body] of unzipAll(zip, (n) => /^[0-9A-Z]{3}\.usfm$/.test(n))) {
	const text = body.toString('utf8').replace(/^\uFEFF/, '');
	const code = /^\\id\s+([0-9A-Z]{3})/.exec(text)?.[1];
	if (!code || `${code}.usfm` !== name) fail(`${name} does not start with \\id ${name.slice(0, 3)}`);
	files.set(code, text);
}
if (files.size !== USFM_BOOKS.length)
	fail(`${source.file} holds ${files.size} books; expected ${USFM_BOOKS.length}`);

// 2. The corpus text the breaks are placed on.
const bsb = ALLOWED_TRANSLATIONS.find((t) => t.code === source.translation)!;
let corpus: Map<string, string>;
const corpusNumbers = new Map<string, number[]>();
try {
	const loaded = loadTranslation(bsb).verses;
	corpus = new Map(loaded.map((v) => [`${v.book} ${v.chapter}:${v.verse}`, v.text]));
	for (const v of loaded) {
		const key = `${v.book} ${v.chapter}`;
		corpusNumbers.set(key, [...(corpusNumbers.get(key) ?? []), v.verse]);
	}
} catch (err) {
	fail((err as Error).message);
}

// 3. Parse every book and place its breaks.
const canon = BOOKS.filter((b) => b.section !== 'APOCRYPHA');
const rows: Row[] = [];
const unplaced: string[] = [];
let placed = 0;

USFM_BOOKS.forEach((code, i) => {
	const book = canon[i];
	let verses;
	try {
		verses = parseUsfm(files.get(code)!);
	} catch (err) {
		fail(`${code}: ${(err as Error).message}`);
	}
	const chapters = Math.max(...verses.map((v) => v.chapter));
	if (chapters !== book.chapters)
		fail(`${code} has ${chapters} chapters; ${book.displayName} has ${book.chapters}`);

	// The corpus takes its verse numbers from a list of the verses the BSB leaves out
	// (OMITTED_VERSES); the USFM carries the publisher's own numbers. They must agree in every
	// chapter, or the reader would show a verse under the wrong number.
	for (let c = 1; c <= chapters; c++) {
		const usfm = verses.filter((v) => v.chapter === c).map((v) => v.verse);
		const ours = corpusNumbers.get(`${book.abbrev} ${c}`) ?? [];
		if (usfm.join() !== ours.join()) {
			const only = (a: number[], b: number[]) => a.filter((n) => !b.includes(n)).join(', ') || 'none';
			fail(
				`${book.displayName} ${c} is numbered differently in the corpus and in the publisher's USFM ` +
					`(only in the USFM: ${only(usfm, ours)}; only in the corpus: ${only(ours, usfm)}). ` +
					`Check OMITTED_VERSES in corpus-allowlist.ts.`
			);
		}
	}

	for (const v of verses) {
		const ref = `${book.abbrev} ${v.chapter}:${v.verse}`;
		const text = corpus.get(ref);
		if (text === undefined) continue; // Cannot happen: the numbering was checked above.
		const [first, ...rest] = v.pieces;
		if (!first) continue;
		const offsets = placeBreaks(
			text,
			v.pieces.map((p) => p.text)
		);

		let open: BlockStart | undefined = first.start;
		let title: string | null = open?.block === 'd' ? first.text : null;
		const breaks: Row['breaks'] = [];
		rest.forEach((piece, k) => {
			const at = offsets[k];
			if (at === null) {
				unplaced.push(
					`${book.displayName} ${v.chapter}:${v.verse} (line ${k + 2}: "${piece.text.slice(0, 30)}…")`
				);
				// A title that cannot be cut from its verse is left out, and the verse opens as the psalm does.
				if (k === 0 && title !== null) {
					open = { ...piece.start!, headings: open?.headings, stanza: open?.stanza || piece.start?.stanza };
					title = null;
				}
				return;
			}
			placed++;
			breaks.push({ at, ...piece.start! });
		});

		if (!open && !breaks.length) continue;
		rows.push({
			book: book.abbrev,
			chapter: v.chapter,
			verse: v.verse,
			block: open?.block ?? null,
			indent: open?.indent ?? null,
			stanza: Boolean(open?.stanza),
			headings: open?.headings ?? null,
			title,
			breaks: breaks.length ? breaks : null
		});
	}
});

// 4. Replace the table's rows for this text in one transaction.
const pool = createPool();
console.log(`Seeding layout into ${describeTarget()}`);
console.log(
	`Structure: ${source.repository} ${source.release} (${source.file}, sha256 ${source.sha256.slice(0, 12)}…)`
);

try {
	await withTransaction(pool, async (db) => {
		await db.query('DELETE FROM verse_layout WHERE translation_code = $1', [source.translation]);
		const BATCH = 2000;
		for (let i = 0; i < rows.length; i += BATCH) {
			await db.query(
				`INSERT INTO verse_layout (translation_code, book_abbrev, chapter, verse, block, indent, stanza_break, headings, psalm_title, breaks)
			 SELECT $1, r.book, r.chapter, r.verse, r.block, r.indent, r.stanza, r.headings, r.title, r.breaks
			   FROM jsonb_to_recordset($2::jsonb) AS r(book text, chapter int, verse int, block text, indent smallint,
			        stanza boolean, headings text[], title text, breaks jsonb)`,
				[source.translation, JSON.stringify(rows.slice(i, i + BATCH))]
			);
		}
	});
} catch (err) {
	console.error(`Seeding failed and was rolled back: ${(err as Error).message}`);
	process.exitCode = 1;
}
await pool.end();

if (!process.exitCode) {
	const count = (block: string) =>
		rows.filter((r) => r.block === block).length +
		rows.reduce((n, r) => n + (r.breaks ?? []).filter((b) => b.block === block).length, 0);
	const headings = rows.reduce(
		(n, r) =>
			n + (r.headings?.length ?? 0) + (r.breaks ?? []).reduce((m, b) => m + (b.headings?.length ?? 0), 0),
		0
	);
	console.log(
		`${rows.length.toLocaleString('en-US')} verses open a block: ${count('p') + count('m') + count('pc')} paragraphs, ` +
			`${(count('q') + count('qr')).toLocaleString('en-US')} poetry lines, ${count('li')} list lines, ` +
			`${headings.toLocaleString('en-US')} headings, ${rows.filter((r) => r.title).length} psalm titles.`
	);
	console.log(`${placed.toLocaleString('en-US')} line breaks placed inside verses.`);
	if (unplaced.length) {
		console.warn(
			`  ${unplaced.length} line breaks could not be placed on the corpus wording and were left out (the verse runs on):`
		);
		for (const u of unplaced.slice(0, 15)) console.warn(`    ${u}`);
		if (unplaced.length > 15) console.warn(`    … and ${unplaced.length - 15} more`);
	}
	console.log(`Verse numbers agree with the publisher's USFM in all ${corpusNumbers.size} chapters.`);
	console.log(`Done in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
}
