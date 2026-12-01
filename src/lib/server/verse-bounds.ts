// How many verses each chapter has, so a saved note or tracking row names a verse that exists
// (CC-003-06). Counted once from the library, the highest verse number any translation gives the
// chapter, and kept in memory: the corpus does not change while the server runs.

import { validateBookChapter } from './progress.js';
import { query } from './db.js';

let counts: Promise<Map<string, number> | null> | undefined;

function load(): Promise<Map<string, number> | null> {
	counts ??= query<{ book_abbrev: string; chapter: number; n: number }>(
		`SELECT book_abbrev, chapter, MAX(verse)::int AS n FROM verses GROUP BY book_abbrev, chapter`,
		[]
	)
		.then((rows) => new Map(rows.map((r) => [`${r.book_abbrev}.${r.chapter}`, r.n])))
		.catch(() => {
			// Asked again next time rather than remembering the failure.
			counts = undefined;
			console.error('verse-bounds: counting verses failed');
			return null;
		});
	return counts;
}

/** Highest verse number in a chapter, or null when the library cannot be asked. */
export async function versesIn(bookAbbrev: string, chapter: number): Promise<number | null> {
	const map = await load();
	return map?.get(`${bookAbbrev}.${chapter}`) ?? null;
}

/**
 * Whether a range fits a chapter of `max` verses: 0–0 is the whole chapter; otherwise
 * 1 ≤ start ≤ end ≤ max. With no count to hand (`null`), 200 stands in, the longest chapter's
 * bound, so saving still works while the library is unreachable.
 */
export function rangeFits(max: number | null, verseStart: number, verseEnd: number): boolean {
	if (!Number.isInteger(verseStart) || !Number.isInteger(verseEnd)) return false;
	if (verseStart === 0) return verseEnd === 0;
	return verseStart >= 1 && verseEnd >= verseStart && verseEnd <= (max ?? 200);
}

/** A book, chapter and verse range that exist in the canon. */
export async function validPassage(
	bookAbbrev: string,
	chapter: number,
	verseStart: number,
	verseEnd: number
): Promise<boolean> {
	if (!validateBookChapter(bookAbbrev, chapter)) return false;
	if (!Number.isInteger(verseStart) || !Number.isInteger(verseEnd)) return false;
	if (verseStart === 0) return verseEnd === 0;
	return rangeFits(await versesIn(bookAbbrev, chapter), verseStart, verseEnd);
}
