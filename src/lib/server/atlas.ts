// Counts the whole Bible for the home page (src/lib/atlas.ts describes the figures).
//
// The corpus never changes while the server runs, so the counting happens once, on the first
// visit, and the result is kept in memory. A failed count is not kept, so the next visit retries.
// All SQL is fixed text with no visitor input (PS-10).

import { bible, bookByAbbrev, readerEnglish } from '#lib/bible.js';
import {
	LINK_KINDS,
	blockAfter,
	countWords,
	isPoetry,
	type Atlas,
	type BookFigures,
	type LinkKind,
	type Meet,
	type Pair
} from '#lib/atlas.js';
import type { BlockKind, LayoutBreak } from '#lib/layout.js';
import type { TextId } from '#lib/data/passages.js';
import { getChapter } from './bible.js';
import { query } from './db.js';

/** Verses shown in "One verse, many wordings": well known, and worded differently across the texts. */
const FEATURED: [slug: string, chapter: number, verse: number][] = [
	['genesis', 1, 1],
	['psalms', 23, 1],
	['isaiah', 40, 3],
	['john', 3, 16],
	['1-corinthians', 13, 4]
];

let pending: Promise<Atlas> | undefined;

export function getAtlas(): Promise<Atlas> {
	pending ??= count().catch((err) => {
		pending = undefined;
		throw err;
	});
	return pending;
}

async function count(): Promise<Atlas> {
	const versesQuery = query<{
		book_abbrev: string;
		chapter: number;
		verse: number;
		text: string;
		block: BlockKind | null;
		breaks: LayoutBreak[] | null;
	}>(
		`SELECT v.book_abbrev, v.chapter, v.verse, v.text, l.block, l.breaks
		   FROM verses v
		   JOIN books b ON b.abbrev = v.book_abbrev
		   LEFT JOIN verse_layout l
		     ON l.translation_code = v.translation_code
		    AND l.book_abbrev = v.book_abbrev
		    AND l.chapter = v.chapter
		    AND l.verse = v.verse
		  WHERE v.translation_code = 'en_bsb'
		  ORDER BY b.canonical_order, v.chapter, v.verse`,
		[]
	);
	const pairsQuery = query<{ a: string; b: string; kind: string; n: string }>(
		`SELECT origin_book_abbrev AS a, echo_book_abbrev AS b, relationship_type AS kind, count(*) AS n
		   FROM scripture_echoes
		  GROUP BY 1, 2, 3`,
		[]
	);
	const linkedQuery = query<{ book_abbrev: string; chapter: number; verse: number; n: string }>(
		`SELECT book_abbrev, chapter, verse, count(*) AS n
		   FROM (SELECT origin_book_abbrev AS book_abbrev, origin_chapter AS chapter, origin_verse AS verse FROM scripture_echoes
		         UNION ALL
		         SELECT echo_book_abbrev, echo_chapter, echo_verse FROM scripture_echoes) refs
		  GROUP BY 1, 2, 3
		  ORDER BY 4 DESC, 1, 2, 3
		  LIMIT 1`,
		[]
	);

	// Where each book meets each other book most: the chapter with the most links between them, and
	// in it the verse with the most. Counted for all links together and for each kind alone.
	const meetQuery = query<{ here: string; there: string; kind: string | null; c: number; v: number }>(
		`WITH sides AS (
		   SELECT origin_book_abbrev AS here, echo_book_abbrev AS there, origin_chapter AS c, origin_verse AS v, relationship_type AS kind
		     FROM scripture_echoes
		   UNION ALL
		   SELECT echo_book_abbrev, origin_book_abbrev, echo_chapter, echo_verse, relationship_type
		     FROM scripture_echoes
		 ), counted AS (
		   SELECT here, there, kind, c, v, count(*) AS n
		     FROM sides
		    WHERE here <> there
		    GROUP BY GROUPING SETS ((here, there, kind, c, v), (here, there, c, v))
		 ), chaptered AS (
		   SELECT *, sum(n) OVER (PARTITION BY here, there, kind, c) AS cn
		     FROM counted
		    WHERE kind IS NULL OR kind IN ('direct_quote', 'fulfillment', 'allusion')
		 ), ranked AS (
		   SELECT here, there, kind, c, v,
		          row_number() OVER (PARTITION BY here, there, kind ORDER BY cn DESC, n DESC, c, v) AS r
		     FROM chaptered
		 )
		 SELECT here, there, kind, c, v FROM ranked WHERE r = 1`,
		[]
	);

	// The most linked verse in each book.
	const topVerseQuery = query<{ book_abbrev: string; chapter: number; verse: number; n: string }>(
		`SELECT book_abbrev, chapter, verse, n
		   FROM (SELECT book_abbrev, chapter, verse, count(*) AS n,
		                row_number() OVER (PARTITION BY book_abbrev ORDER BY count(*) DESC, chapter, verse) AS r
		           FROM (SELECT origin_book_abbrev AS book_abbrev, origin_chapter AS chapter, origin_verse AS verse FROM scripture_echoes
		                 UNION ALL
		                 SELECT echo_book_abbrev, echo_chapter, echo_verse FROM scripture_echoes) refs
		          GROUP BY 1, 2, 3) ranked
		  WHERE r = 1`,
		[]
	);

	const [verseRows, pairRows, linkedRows, meetRows, topVerseRows] = await Promise.all([
		versesQuery,
		pairsQuery,
		linkedQuery,
		meetQuery,
		topVerseQuery
	]);
	const topByBook = new Map<number, { chapter: number; verse: number; links: number }>();
	for (const row of topVerseRows) {
		const book = bookByAbbrev(row.book_abbrev);
		if (book) topByBook.set(book.index, { chapter: row.chapter, verse: row.verse, links: Number(row.n) });
	}

	// ---- length, and how much is set as poetry ----
	const books: BookFigures[] = bible.map(() => ({ verses: 0, words: 0, poetry: 0, links: 0 }));
	const chapterWords: number[][] = bible.map((b) => Array.from({ length: b.chapters }, () => 0));
	const chapterVerses: number[][] = bible.map((b) => Array.from({ length: b.chapters }, () => 0));
	const chapters = new Map<string, { book: number; chapter: number; verses: number }>();
	let block: BlockKind | null = null;
	let lastBook = -1;
	const textOf = new Map<string, string>();

	for (const row of verseRows) {
		const book = bookByAbbrev(row.book_abbrev);
		if (!book) continue;
		if (book.index !== lastBook) {
			block = null;
			lastBook = book.index;
		}
		const figures = books[book.index];
		const words = countWords(row.text);
		figures.verses++;
		figures.words += words;
		if (row.chapter >= 1 && row.chapter <= chapterWords[book.index].length) {
			chapterWords[book.index][row.chapter - 1] += words;
			chapterVerses[book.index][row.chapter - 1]++;
		}
		block = blockAfter(block, row.block, row.breaks);
		if (isPoetry(block)) figures.poetry++;

		const key = `${book.index}:${row.chapter}`;
		const ch = chapters.get(key) ?? { book: book.index, chapter: row.chapter, verses: 0 };
		ch.verses++;
		chapters.set(key, ch);
		textOf.set(`${key}:${row.verse}`, row.text);
	}

	// ---- connections between books ----
	const joined = new Map<string, number>();
	const joinedByKind = new Map<LinkKind, Map<string, number>>(LINK_KINDS.map((k) => [k, new Map()]));
	const linksByKind = new Map<LinkKind, number>(LINK_KINDS.map((k) => [k, 0]));
	let links = 0;
	const heardInNew = bible.map(() => 0);
	for (const row of pairRows) {
		const a = bookByAbbrev(row.a);
		const b = bookByAbbrev(row.b);
		if (!a || !b) continue;
		const n = Number(row.n);
		const kind = (LINK_KINDS as readonly string[]).includes(row.kind) ? (row.kind as LinkKind) : null;
		links += n;
		if (kind) linksByKind.set(kind, linksByKind.get(kind)! + n);
		if (a.index === b.index) continue;
		books[a.index].links += n;
		books[b.index].links += n;
		const [lo, hi] = a.index < b.index ? [a, b] : [b, a];
		const key = `${lo.index}:${hi.index}`;
		joined.set(key, (joined.get(key) ?? 0) + n);
		if (kind) {
			const byKind = joinedByKind.get(kind)!;
			byKind.set(key, (byKind.get(key) ?? 0) + n);
		}
		if (lo.testament === 'OT' && hi.testament === 'NT') heardInNew[lo.index] += n;
	}
	const toPairs = (m: Map<string, number>): Pair[] =>
		[...m]
			.map(([key, n]) => {
				const [a, b] = key.split(':').map(Number);
				return [a, b, n] as Pair;
			})
			.sort((x, y) => x[2] - y[2]);
	const pairs = toPairs(joined);
	const meetAt = new Map<string, [number, number]>();
	for (const row of meetRows) {
		const here = bookByAbbrev(row.here);
		const there = bookByAbbrev(row.there);
		if (here && there) meetAt.set(`${here.index}>${there.index}>${row.kind ?? 'all'}`, [row.c, row.v]);
	}
	const meetsFor = (list: Pair[], kind: string): Meet[] =>
		list.map(
			([a, b]) =>
				[
					...(meetAt.get(`${a}>${b}>${kind}`) ?? [1, 1]),
					...(meetAt.get(`${b}>${a}>${kind}`) ?? [1, 1])
				] as Meet
		);
	const meets = meetsFor(pairs, 'all');
	const kinds = Object.fromEntries(
		LINK_KINDS.map((k) => {
			const list = toPairs(joinedByKind.get(k)!);
			return [k, { pairs: list, meets: meetsFor(list, k), links: linksByKind.get(k)! }];
		})
	) as Atlas['kinds'];

	// ---- facts ----
	const all = [...chapters.values()];
	// An empty verses table (not yet seeded) must not crash the home page.
	const first = all[0] ?? { book: 0, chapter: 1, verses: 0 };
	const longestChapter = all.reduce((best, ch) => (ch.verses > best.verses ? ch : best), first);
	const shortestChapter = all.reduce((best, ch) => (ch.verses < best.verses ? ch : best), first);
	const mostHeard = heardInNew.reduce((best, n, i) => (n > heardInNew[best] ? i : best), 0);

	const top = linkedRows[0];
	const topBook = top ? bookByAbbrev(top.book_abbrev) : undefined;
	const mostLinkedVerse = topBook
		? {
				book: topBook.index,
				chapter: top.chapter,
				verse: top.verse,
				links: Number(top.n),
				text: textOf.get(`${topBook.index}:${top.chapter}:${top.verse}`) ?? ''
			}
		: { book: 0, chapter: 1, verse: 1, links: 0, text: '' };

	// ---- one verse, many wordings ----
	const featured = await Promise.all(
		FEATURED.map(([slug, chapter, verse]) =>
			verseEverywhere(
				bible.find((b) => b.slug === slug)!,
				chapter,
				verse
			)
		)
	);
	// Each book's most linked verse, offered beside the featured ones when that book is chosen. Only
	// the references travel with the page; a verse's text is fetched when its book is chosen.
	const bookVerses = bible.map((book) => {
		const top = topByBook.get(book.index);
		return { book: book.index, chapter: top?.chapter ?? 1, verse: top?.verse ?? 1, links: top?.links ?? 0 };
	});

	const sum = (pick: (b: BookFigures) => number) => books.reduce((n, b) => n + pick(b), 0);
	return {
		books,
		chapterWords,
		chapterVerses,
		pairs,
		meets,
		kinds,
		totals: { verses: sum((b) => b.verses), words: sum((b) => b.words), poetry: sum((b) => b.poetry), links },
		facts: {
			longestChapter,
			shortestChapter,
			mostLinkedVerse,
			mostHeardInNew: { book: mostHeard, links: heardInNew[mostHeard] }
		},
		featured,
		bookVerses
	};
}

/** A verse in every English text and the original, as the wordings section on the home page shows it. */
export async function verseEverywhere(book: (typeof bible)[number], chapter: number, verse: number) {
	const data = await getChapter(book, chapter);
	const ids: TextId[] = [...readerEnglish, book.testament === 'OT' ? 'wlc' : 'tr'];
	const text: Partial<Record<TextId, string>> = {};
	for (const id of ids) {
		const t = data.text[id]?.[verse - 1];
		if (t) text[id] = t;
	}
	return { book: book.index, chapter, verse, text };
}

/** A book's most linked verse with its text, for the wordings section (null if the count failed). */
export async function getBookVerse(index: number) {
	const atlas = await getAtlas();
	const ref = atlas.bookVerses[index];
	if (!ref) return null;
	return { ...(await verseEverywhere(bible[index], ref.chapter, ref.verse)), links: ref.links };
}
