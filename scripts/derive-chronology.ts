// Derives the chronological reading order (all 1,189 chapters) from Theographic Bible Metadata
// and writes it to src/lib/server/chronological-order.ts.
//
//   npm run data:chronology
//
// Source: Theographic Bible Metadata by Robert Rouse, CC BY-SA 4.0, one pinned commit, each file
// checked against its SHA-256. Only dates and references are read, never the verse text:
//   - events.json: each event's `sortKey`, a fractional year. Theographic dates its events from
//     Floyd Nolen Jones, The Chronology of the Old Testament (OT and Gospels), and from Todd
//     Atwood's timelines of Acts.
//   - verses.json: each verse's `osisRef`, its linked `event`s, and `yearNum`, the marginal year
//     from R. A. Torrey's Treasury of Scripture Knowledge (1880), after Ussher's Annals.
//   - books.json: `osisName` and `yearWritten`, an approximate composition year (21 books).
//
// The generated order is a derivative of Theographic, so it carries CC BY-SA 4.0 and the site
// credits it. The rest of the code base is unaffected.
//
// How a chapter is placed:
//   1. Each book is dated by one chronology, so two sources never disagree inside a book. When
//      most of its chapters belong to a short event (four years or less), the book uses event
//      dates: Jones for the Old Testament and Gospels, Atwood for Acts. Otherwise it uses the
//      margins (`yearNum`), or for a verse with none, the start of a longer event such as
//      "Prophecies of Isaiah" (62 years). The two disagree most in the New Testament, where Ussher
//      puts the crucifixion in AD 33 and Jones in AD 30.
//   2. A chapter's year is the median of its verses' years. A chapter with no dated verse takes
//      the year of the nearest dated chapter before it in the same book (or after it, at the
//      start). Haggai has no dated verse at all, so it uses the year its own first verse gives
//      (Hag 1:1, "the second year of Darius", 520 BC).
//   3. Inside every book except Psalms the chapters keep their book order: the years are fitted to
//      a non-decreasing sequence by an L1 isotonic fit (pool-adjacent-violators with medians), so
//      one outlier chapter cannot drag its neighbours. Psalms is an anthology, so each psalm is
//      placed by its own year.
//   4. Letters, Revelation and Deuteronomy (one address by Moses) are read whole: at the book's
//      `yearWritten` where Theographic gives one, otherwise at the median of its chapters' years.
//   5. All chapters are sorted by (year, canonical position). Equal years therefore read in canon
//      order: Kings before Chronicles, Samuel before the psalms of the same year.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOOKS, normalizeAbbrev } from '../src/lib/server/corpus-allowlist.ts';

const SOURCE = {
	repository: 'robertrouse/theographic-bible-metadata',
	commit: '6108f0fda9046a1b7592596c623ac4dd1fb2a00c',
	files: {
		events: {
			path: 'json/events.json',
			sha256: 'e21729678280c55455603a47df816656be9db75c5870c61fede0eb054f4c6c26'
		},
		books: {
			path: 'json/books.json',
			sha256: '14ae6443e75ec7493516ced7ae26526fbcbf95df24fb21982c213b30f3cdf22c'
		},
		verses: {
			path: 'json/verses.json',
			sha256: 'f4dc7cadeabf72ffa83499394cdfb9058e274441ecf3b577c69c550f8cdc2c05'
		}
	}
} as const;

const CACHE_DIR = 'data/theographic';
const OUT = 'src/lib/server/chronological-order.ts';

/** Books with no dated verse in the source, dated from their own opening verse. */
const BOOK_YEAR_OVERRIDES: Record<string, number> = {
	ag: -519 // Haggai 1:1, second year of Darius: 520 BC (astronomical -519)
};

/** Placed psalm by psalm instead of in book order. */
const ANTHOLOGIES = new Set(['sl']);

/** Read whole, at one year. */
const WHOLE_BOOKS = new Set([
	'dt',
	...BOOKS.filter((b) => b.division === 'Epistles' || b.division === 'Apocalypse').map((b) => b.abbrev)
]);

function sha256(buf: Buffer): string {
	return createHash('sha256').update(buf).digest('hex');
}

async function load(name: keyof typeof SOURCE.files): Promise<unknown> {
	const file = SOURCE.files[name];
	const path = join(CACHE_DIR, `${name}-${SOURCE.commit.slice(0, 7)}.json`);
	let body = existsSync(path) ? readFileSync(path) : undefined;
	if (!body || sha256(body) !== file.sha256) {
		const url = `https://raw.githubusercontent.com/${SOURCE.repository}/${SOURCE.commit}/${file.path}`;
		const res = await fetch(url, { headers: { 'user-agent': 'scripture-works-seeder' } });
		if (!res.ok) throw new Error(`${url} answered ${res.status}`);
		body = Buffer.from(await res.arrayBuffer());
		const digest = sha256(body);
		if (digest !== file.sha256)
			throw new Error(`${file.path}: checksum mismatch (got ${digest.slice(0, 12)}…)`);
		mkdirSync(CACHE_DIR, { recursive: true });
		writeFileSync(path, body);
	}
	return JSON.parse(body.toString('utf8'));
}

function median(values: number[]): number {
	const s = [...values].sort((a, b) => a - b);
	return s[Math.floor((s.length - 1) / 2)];
}

/** L1 isotonic fit: the closest non-decreasing sequence, pooling violators at their median. */
function isotonic(values: number[]): number[] {
	const blocks: { items: number[]; value: number }[] = [];
	for (const v of values) {
		blocks.push({ items: [v], value: v });
		while (blocks.length > 1 && blocks[blocks.length - 2].value > blocks[blocks.length - 1].value) {
			const last = blocks.pop()!;
			const prev = blocks.pop()!;
			const items = [...prev.items, ...last.items];
			blocks.push({ items, value: median(items) });
		}
	}
	return blocks.flatMap((b) => b.items.map(() => b.value));
}

interface Event {
	id: string;
	fields: { sortKey?: number; duration?: string };
}
interface Verse {
	fields: { osisRef: string; yearNum?: number; event?: string[] };
}

interface Book {
	fields: { osisName: string; yearWritten?: string };
}

const events = (await load('events')) as Event[];
const verses = (await load('verses')) as Verse[];
const books = (await load('books')) as Book[];

/** Events longer than this ("Prophecies of Isaiah", 62 years) are too coarse to place a chapter. */
const MAX_EVENT_YEARS = 4;
const UNIT_YEARS: Record<string, number> = { D: 1 / 365, M: 1 / 12, Y: 1 };

function durationYears(duration: string | undefined): number {
	const m = /^(\d+)([DMY])$/.exec(duration ?? '');
	return m ? Number(m[1]) * UNIT_YEARS[m[2]] : Infinity;
}

const eventYear = new Map<string, number>(); // short events only
const coarseEventYear = new Map<string, number>();
for (const e of events) {
	if (typeof e.fields.sortKey !== 'number') continue;
	const target = durationYears(e.fields.duration) <= MAX_EVENT_YEARS ? eventYear : coarseEventYear;
	target.set(e.id, e.fields.sortKey);
}

const canon = BOOKS.filter((b) => b.section !== 'APOCRYPHA');

/** Per chapter: years from short events, and years from the margins (or a longer event). */
interface ChapterYears {
	events: number[];
	margins: number[];
}
const chapters = new Map<string, ChapterYears>(); // "abbrev chapter"
for (const { fields } of verses) {
	const [osis, chapter] = fields.osisRef.split('.');
	const abbrev = normalizeAbbrev(osis);
	if (!abbrev) throw new Error(`unknown OSIS book ${osis}`);
	const key = `${abbrev} ${Number(chapter)}`;
	if (!chapters.has(key)) chapters.set(key, { events: [], margins: [] });
	const entry = chapters.get(key)!;
	const ids = fields.event ?? [];
	const short = ids.map((id) => eventYear.get(id)).filter((y) => y !== undefined);
	const coarse = ids.map((id) => coarseEventYear.get(id)).filter((y) => y !== undefined);
	if (short.length) entry.events.push(Math.min(...short));
	const margin = fields.yearNum ?? (coarse.length ? Math.min(...coarse) : undefined);
	if (typeof margin === 'number') entry.margins.push(margin);
	else if (short.length) entry.margins.push(Math.min(...short));
}

const yearWritten = new Map<string, number>();
for (const { fields } of books) {
	const abbrev = normalizeAbbrev(fields.osisName);
	const year = Number.parseInt(fields.yearWritten ?? '', 10);
	if (abbrev && Number.isFinite(year)) yearWritten.set(abbrev, year);
}

interface Placed {
	abbrev: string;
	chapter: number;
	canonIndex: number;
	year: number;
}

const placed: Placed[] = [];
let canonIndex = 0;
for (const book of canon) {
	const entries: ChapterYears[] = [];
	for (let ch = 1; ch <= book.chapters; ch++) {
		const entry = chapters.get(`${book.abbrev} ${ch}`);
		if (!entry) throw new Error(`source has no verses for ${book.abbrev} ${ch}`);
		entries.push(entry);
	}
	// One chronology per book: its events when most chapters have one, otherwise its margins.
	const byEvents = entries.filter((e) => e.events.length).length * 2 >= entries.length;
	const raw = entries.map((e) => {
		const ys = byEvents ? e.events : e.margins;
		return ys.length ? median(ys) : undefined;
	});
	const override = BOOK_YEAR_OVERRIDES[book.abbrev];
	const firstDated = override ?? raw.find((y) => y !== undefined);
	if (firstDated === undefined) throw new Error(`${book.abbrev} has no dated chapter and no override`);
	let carry = firstDated;
	const filled = raw.map((y) => (carry = override ?? y ?? carry));
	let fitted = ANTHOLOGIES.has(book.abbrev) ? filled : isotonic(filled);
	if (WHOLE_BOOKS.has(book.abbrev)) {
		const year = yearWritten.get(book.abbrev) ?? median(fitted);
		fitted = fitted.map(() => year);
	}
	fitted.forEach((year, i) =>
		placed.push({ abbrev: book.abbrev, chapter: i + 1, canonIndex: canonIndex++, year })
	);
}

if (placed.length !== 1189) throw new Error(`expected 1189 chapters, placed ${placed.length}`);
placed.sort((a, b) => a.year - b.year || a.canonIndex - b.canonIndex);

// Compress into runs of consecutive chapters of one book: [abbrev, first, last, year].
// The year is rounded down to a whole astronomical year for display; order is already fixed.
type Run = [string, number, number, number];
const runs: Run[] = [];
for (const p of placed) {
	const last = runs[runs.length - 1];
	if (last && last[0] === p.abbrev && last[2] + 1 === p.chapter) last[2] = p.chapter;
	else runs.push([p.abbrev, p.chapter, p.chapter, Math.floor(p.year)]);
}

const body = runs.map(([a, f, l, y]) => `\t['${a}', ${f}, ${l}, ${y}]`).join(',\n');
writeFileSync(
	OUT,
	`// GENERATED by scripts/derive-chronology.ts — do not edit by hand. Regenerate with
// \`npm run data:chronology\`; the script explains how each chapter is placed.
//
// The chronological reading order: all 1,189 chapters of the 66-book canon, as runs of
// consecutive chapters of one book, each with the year it is placed at.
//
// Derived from Theographic Bible Metadata by Robert Rouse
// (https://github.com/${SOURCE.repository}, commit ${SOURCE.commit.slice(0, 7)}),
// licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Its dates follow
// Floyd Nolen Jones, The Chronology of the Old Testament; Todd Atwood's timelines of Acts; and
// R. A. Torrey's Treasury of Scripture Knowledge (1880), after Ussher's Annals of the World.
// This file is a derivative of that dataset and is shared under the same licence.
//
// Years use astronomical numbering, as the source does: 0 is 1 BC and -1000 is 1001 BC.

/** [book abbrev, first chapter, last chapter, astronomical year] */
export type ChronologicalRun = readonly [abbrev: string, first: number, last: number, year: number];

export const CHRONOLOGY_SOURCE = {
	name: 'Theographic Bible Metadata',
	author: 'Robert Rouse',
	url: 'https://github.com/${SOURCE.repository}',
	commit: '${SOURCE.commit}',
	license: 'CC BY-SA 4.0',
	licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
} as const;

export const CHRONOLOGICAL_RUNS: readonly ChronologicalRun[] = [
${body}
];
`
);

console.log(`Chronology: ${SOURCE.repository} @ ${SOURCE.commit.slice(0, 7)}`);
console.log(`  wrote ${OUT}: ${placed.length} chapters in ${runs.length} runs`);
