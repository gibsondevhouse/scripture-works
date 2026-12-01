// Fixed day-by-day calendars (M'Cheyne's and the like): readings set down by their author, day by
// day, rather than generated from rules. A calendar's passages are written as references
// ("Genesis 9, 10", "Psalm 119:1–24"); this turns them into the whole chapters a plan tracks.

import { bible } from '#lib/bible.js';
import type { ChapterRef } from './schedule.js';

export interface PassagePart extends ChapterRef {
	/** The verses read, when the passage reads only part of the chapter. */
	verses?: [first: number, last: number];
}

const NAMES = new Map<string, string>([
	...bible.map((b) => [b.name, b.abbrev] as [string, string]),
	['Psalm', 'sl']
]);
const PASSAGE_RE = /^(.+?) (\d.*)$/;
const PART_RE = /^(\d+)(?::(\d+)(?:[–-](\d+))?)?$/;

/** "Genesis 9, 10" → Genesis 9 and 10; "Exodus 11, 12:1–21" → Exodus 11 and part of 12. Throws on anything else. */
export function parsePassage(text: string): PassagePart[] {
	const m = PASSAGE_RE.exec(text);
	const abbrev = m && NAMES.get(m[1]);
	const book = abbrev ? bible.find((b) => b.abbrev === abbrev) : undefined;
	if (!m || !book) throw new Error(`Unknown book in "${text}"`);
	return m[2].split(', ').map((part) => {
		const p = PART_RE.exec(part);
		if (!p) throw new Error(`Unreadable reference "${part}" in "${text}"`);
		const chapter = Number(p[1]);
		if (chapter < 1 || chapter > book.chapters) throw new Error(`No chapter ${chapter} in "${text}"`);
		if (p[2] === undefined) return { bookAbbrev: book.abbrev, chapter };
		const first = Number(p[2]);
		const last = p[3] === undefined ? first : Number(p[3]);
		if (first < 1 || last < first) throw new Error(`Bad verses "${part}" in "${text}"`);
		return { bookAbbrev: book.abbrev, chapter, verses: [first, last] };
	});
}

/**
 * Whole chapters for each day of a calendar whose days are lists of passages (one per column).
 * A chapter split over consecutive days of one column is scheduled once, on the day that reads
 * the larger share of its verses (the earlier day on a tie); the other parts are left out.
 */
export function calendarChapters(calendar: readonly (readonly string[])[]): ChapterRef[][] {
	const parsed = calendar.map((day) => day.map(parsePassage));
	// For every partial reading, the day that keeps the chapter: [day, column, part index] → keep?
	const keep = new Set<string>();
	const columns = Math.max(0, ...parsed.map((d) => d.length));
	for (let col = 0; col < columns; col++) {
		let run: { day: number; size: number; key: string }[] = [];
		let runChapter = '';
		const close = () => {
			if (run.length > 0) keep.add(run.reduce((best, r) => (r.size > best.size ? r : best)).key);
			run = [];
			runChapter = '';
		};
		parsed.forEach((day, d) => {
			(day[col] ?? []).forEach((part, i) => {
				const chapterKey = `${part.bookAbbrev} ${part.chapter}`;
				if (!part.verses) {
					close();
					return;
				}
				const prev = run.at(-1);
				if (chapterKey !== runChapter || !prev || prev.day < d - 1) close();
				runChapter = chapterKey;
				run.push({ day: d, size: part.verses[1] - part.verses[0] + 1, key: `${d}:${col}:${i}` });
			});
		});
		close();
	}
	return parsed.map((day, d) =>
		day.flatMap((parts, col) =>
			parts
				.filter((part, i) => !part.verses || keep.has(`${d}:${col}:${i}`))
				.map(({ bookAbbrev, chapter }) => ({ bookAbbrev, chapter }))
		)
	);
}
