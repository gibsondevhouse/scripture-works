// The home page's figures: the whole Bible measured from its own text.
//
// Everything here is counted, never written by hand. The server (src/lib/server/atlas.ts) counts
// the Berean Standard Bible and the stored cross-references once; these helpers turn the counts
// into what a reader sees (reading time, pace, days) and are shared with the browser.

import { placeLabel, type Place } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';
import type { BlockKind, LayoutBreak } from '#lib/layout.js';

/** An unhurried pace for reading Scripture aloud in one's head. Said on the page wherever time is shown. */
export const WORDS_PER_MINUTE = 200;

export interface BookFigures {
	verses: number;
	words: number;
	/** Verses the BSB sets as poetry lines. */
	poetry: number;
	/** Cross-references that join this book to another book. */
	links: number;
}

/** Two books (canon indexes, a < b) and how many cross-references join them. */
export type Pair = [a: number, b: number, links: number];

/**
 * Where two books meet most, on each side: in book `a`, the chapter with the most links to `b` and
 * in it the verse with the most; then the same in book `b`.
 */
export type Meet = [chapterInA: number, verseInA: number, chapterInB: number, verseInB: number];

export interface VerseRef {
	/** Canon index of the book. */
	book: number;
	chapter: number;
	verse: number;
}

/** The kinds of cross-reference the graph can show on their own. Thematic parallels are most of the rest. */
export const LINK_KINDS = ['direct_quote', 'fulfillment', 'allusion'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export interface Atlas {
	/** In canon order, aligned with `bible` in src/lib/bible.ts. */
	books: BookFigures[];
	/** Words in each chapter of each book, in canon order: `chapterWords[book][chapter - 1]`. */
	chapterWords: number[][];
	/** Verses in each chapter of each book, in canon order: `chapterVerses[book][chapter - 1]`. */
	chapterVerses: number[][];
	/** Every pair of books joined at least once, fewest links first. */
	pairs: Pair[];
	/** Where the two books of each pair meet most, aligned with `pairs`. */
	meets: Meet[];
	/** The same, for each kind alone: its pairs (fewest links first), where they meet, and every link of that kind, within a book or between two. */
	kinds: Record<LinkKind, { pairs: Pair[]; meets: Meet[]; links: number }>;
	totals: { verses: number; words: number; poetry: number; links: number };
	facts: {
		longestChapter: { book: number; chapter: number; verses: number };
		shortestChapter: { book: number; chapter: number; verses: number };
		mostLinkedVerse: VerseRef & { links: number; text: string };
		/** The Old Testament book with the most cross-references into the New. */
		mostHeardInNew: { book: number; links: number };
	};
	/** A few well-known verses in every English text and the original. */
	featured: (VerseRef & { text: Partial<Record<TextId, string>> })[];
	/** Each book's most linked verse, in canon order. Its text is fetched when the book is chosen. */
	bookVerses: (VerseRef & { links: number })[];
}

/** A verse in every English text and the original, as the wordings section shows it. */
export interface WordedVerse extends VerseRef {
	text: Partial<Record<TextId, string>>;
	links?: number;
}

/** Words in a verse: runs of letters or digits, so a lone dash or bracket is not a word. */
export function countWords(text: string): number {
	let n = 0;
	for (const token of text.split(/\s+/)) if (/[\p{L}\p{N}]/u.test(token)) n++;
	return n;
}

/** The block in effect at the end of a verse, given the one in effect before it. */
export function blockAfter(
	before: BlockKind | null,
	start: BlockKind | null,
	breaks: LayoutBreak[] | null
): BlockKind | null {
	const last = breaks?.length ? breaks[breaks.length - 1].block : null;
	return last ?? start ?? before;
}

export function isPoetry(block: BlockKind | null): boolean {
	return block === 'q' || block === 'qr';
}

export function minutesFor(words: number): number {
	return words / WORDS_PER_MINUTE;
}

/** "4 min", "1 hr 20 min", "9 hr". Under a minute reads "1 min". */
export function formatMinutes(minutes: number): string {
	const m = Math.max(1, Math.round(minutes));
	if (m < 60) return `${m} min`;
	if (m >= 300) return `${Math.round(m / 60)} hr`;
	const five = Math.round(m / 5) * 5;
	const h = Math.floor(five / 60);
	const rest = five - h * 60;
	return rest ? `${h} hr ${rest} min` : `${h} hr`;
}

/** A plain span of days: "about 3 weeks", "about 4 months", "about 1 year and 2 months". */
export function formatDays(days: number): string {
	const d = Math.max(1, Math.round(days));
	if (d <= 13) return d === 1 ? 'a single day' : `${d} days`;
	if (d < 63) return `about ${Math.round(d / 7)} weeks`;
	const months = Math.round(d / 30.44);
	if (months < 12) return `about ${months} months`;
	const years = Math.floor(months / 12);
	const left = months - years * 12;
	const y = years === 1 ? '1 year' : `${years} years`;
	return left ? `about ${y} and ${left} month${left === 1 ? '' : 's'}` : `about ${y}`;
}

/** How a book's length reads at a reader's daily pace, in the terms they plan by. */
export const paceGroups = [
	{ label: 'In a day', upTo: 1 },
	{ label: 'Within a week', upTo: 7 },
	{ label: 'Within a month', upTo: 30 },
	{ label: 'Longer', upTo: Infinity }
] as const;

/** Whole days of reading `words` takes at `pace` minutes a day; never fewer than one. */
export function daysToRead(words: number, pace: number): number {
	return Math.max(1, Math.ceil(minutesFor(words) / pace - 1e-9));
}

export function paceGroupOf(days: number): number {
	return paceGroups.findIndex((g) => days <= g.upTo);
}

/** A chapter's place in the whole Bible read straight through: the word it starts at, and its length. */
export interface ChapterSpan {
	book: number;
	chapter: number;
	start: number;
	words: number;
}

export function chapterSpans(chapterWords: number[][]): ChapterSpan[] {
	const spans: ChapterSpan[] = [];
	let at = 0;
	chapterWords.forEach((list, book) =>
		list.forEach((words, i) => {
			spans.push({ book, chapter: i + 1, start: at, words });
			at += words;
		})
	);
	return spans;
}

/** The chapter being read at a given word of the whole Bible (the last chapter past the end). */
export function chapterAtWord(spans: ChapterSpan[], word: number): ChapterSpan {
	let lo = 0;
	let hi = spans.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (spans[mid].start <= word) lo = mid;
		else hi = mid - 1;
	}
	return spans[lo];
}

/** Where a book sits along the canon, 0 to 1, at the centre of its column. */
export function columnCentre(index: number, count: number): number {
	return (index + 0.5) / count;
}

/** The arc joining two columns, hanging below a baseline at y = 0 in a box `width` × `height`. */
export function arcPath(a: number, b: number, count: number, width: number, height: number): string {
	return arcBetween(columnCentre(a, count) * count, columnCentre(b, count) * count, count, width, height);
}

/**
 * Where each arc leaves its two books, in column units (book `i` spans i to i + 1).
 *
 * Rather than every arc leaving from the middle of its book, the arcs are spread across the book's
 * bar: arcs to its near neighbours leave from the side facing them, and the longest arcs from the
 * middle. Arcs that share a book then nest inside one another instead of crossing at its foot.
 * Returns [where it leaves `a`, where it reaches `b`] for each pair, keyed "a:b".
 */
export function arcEnds(pairs: Pair[], count: number, inset = 0.15): Map<string, [number, number]> {
	const partners: number[][] = Array.from({ length: count }, () => []);
	for (const [a, b] of pairs) {
		partners[a].push(b);
		partners[b].push(a);
	}
	const at = new Map<string, number>();
	partners.forEach((list, i) => {
		// Left of the bar to right: earlier books nearest first, then later books farthest first.
		const earlier = list.filter((j) => j < i).sort((x, y) => y - x);
		const later = list.filter((j) => j > i).sort((x, y) => y - x);
		const order = [...earlier, ...later];
		const span = 1 - 2 * inset;
		order.forEach((j, k) => at.set(`${i}>${j}`, i + inset + (span * (k + 0.5)) / order.length));
	});
	const ends = new Map<string, [number, number]>();
	for (const [a, b] of pairs) ends.set(`${a}:${b}`, [at.get(`${a}>${b}`)!, at.get(`${b}>${a}`)!]);
	return ends;
}

/**
 * The arc between two points on the baseline, given in column units, in a box `width` × `height`.
 * `fromEnd` draws the same arc starting at `x2`, so a stroke drawn along it grows out of that end.
 */
export function arcBetween(
	x1: number,
	x2: number,
	count: number,
	width: number,
	height: number,
	fromEnd = false
): string {
	const scale = width / count;
	const rx = (((x2 - x1) * scale) / 2).toFixed(2);
	const ry = ((height * (x2 - x1)) / count).toFixed(2);
	const [p, q] = [(x1 * scale).toFixed(2), (x2 * scale).toFixed(2)];
	return fromEnd ? `M${q} 0A${rx} ${ry} 0 0 1 ${p} 0` : `M${p} 0A${rx} ${ry} 0 0 0 ${q} 0`;
}

/** A reference as it is said: "Psalm 23:1", since one psalm is named in the singular. */
export function refLabel(place: Place): string {
	return placeLabel(place).replace(/^Psalms (?=\d)/, 'Psalm ');
}
