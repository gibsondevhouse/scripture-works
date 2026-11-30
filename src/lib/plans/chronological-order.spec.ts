import { describe, expect, it } from 'vitest';
import { bible, bookByAbbrev } from '#lib/bible.js';
import { CHRONOLOGICAL_RUNS, CHRONOLOGY_SOURCE } from '#lib/data/chronological-order.js';
import { buildSchedule, orderedChapters } from './schedule.js';

const order = orderedChapters(
	bible.map((b) => b.abbrev),
	'chronological'
);
const position = new Map(order.map((c, i) => [`${c.bookAbbrev} ${c.chapter}`, i]));
const at = (abbrev: string, chapter: number) => {
	const i = position.get(`${abbrev} ${chapter}`);
	if (i === undefined) throw new Error(`${abbrev} ${chapter} missing`);
	return i;
};

describe('chronological reading order', () => {
	it('schedules every one of the 1,189 chapters exactly once', () => {
		expect(order).toHaveLength(1189);
		expect(position.size).toBe(1189);
		for (const book of bible) {
			for (let ch = 1; ch <= book.chapters; ch++) expect(position.has(`${book.abbrev} ${ch}`)).toBe(true);
		}
	});

	it('only names real books and chapters', () => {
		for (const [abbrev, first, last] of CHRONOLOGICAL_RUNS) {
			const book = bookByAbbrev(abbrev);
			expect(book, abbrev).toBeDefined();
			expect(first).toBeGreaterThanOrEqual(1);
			expect(last).toBeGreaterThanOrEqual(first);
			expect(last).toBeLessThanOrEqual(book!.chapters);
		}
	});

	it('never moves backwards in time', () => {
		const years = CHRONOLOGICAL_RUNS.map((r) => r[3]);
		for (let i = 1; i < years.length; i++) expect(years[i]).toBeGreaterThanOrEqual(years[i - 1]);
	});

	it('keeps every book except Psalms in its own chapter order', () => {
		for (const book of bible) {
			if (book.abbrev === 'sl') continue;
			for (let ch = 2; ch <= book.chapters; ch++) {
				expect(at(book.abbrev, ch), `${book.name} ${ch}`).toBeGreaterThan(at(book.abbrev, ch - 1));
			}
		}
	});

	it('reads each letter, Revelation and Deuteronomy in one sitting', () => {
		for (const book of bible.filter((b) => ['dt', 'rm', 'gl', 'hb', 'ap'].includes(b.abbrev))) {
			expect(at(book.abbrev, book.chapters) - at(book.abbrev, 1)).toBe(book.chapters - 1);
		}
	});

	it('follows the story', () => {
		expect(order[0]).toEqual({ bookAbbrev: 'gn', chapter: 1 });
		expect(order.at(-1)).toEqual({ bookAbbrev: 'ap', chapter: 22 });
		// Job sits in the patriarchal age, before the Exodus.
		expect(at('job', 1)).toBeLessThan(at('ex', 1));
		// David's life comes before the psalms written in it, and Kings beside Chronicles.
		expect(at('2sm', 6)).toBeLessThan(at('sl', 24));
		expect(at('1rs', 6)).toBeLessThan(at('2cr', 3));
		expect(at('2cr', 3)).toBeLessThan(at('2rs', 1));
		// Isaiah's ministry overlaps Hezekiah; Lamentations follows the fall of Jerusalem.
		expect(at('is', 36)).toBeGreaterThan(at('2rs', 17));
		expect(at('lm', 1)).toBeGreaterThan(at('jr', 32));
		// The Gospels are read side by side, then Acts, with the letters among Paul's journeys.
		expect(at('lc', 1)).toBeLessThan(at('mt', 3));
		expect(at('jo', 21)).toBeLessThan(at('atos', 1));
		expect(at('gl', 1)).toBeGreaterThan(at('atos', 13));
		expect(at('gl', 1)).toBeLessThan(at('atos', 28));
		expect(at('ml', 4)).toBeLessThan(at('mt', 1));
	});

	it('credits its CC BY-SA source', () => {
		expect(CHRONOLOGY_SOURCE).toMatchObject({ license: 'CC BY-SA 4.0', author: 'Robert Rouse' });
	});

	it('feeds the chronological plan', () => {
		const schedule = buildSchedule({
			chapters: order,
			startDate: '2027-01-01',
			pace: { kind: 'end', endDate: '2027-12-31' },
			readDays: 127
		});
		const { items, dailyTarget } = schedule!;
		expect(items).toHaveLength(1189);
		expect(items[0]).toMatchObject({ scheduledDate: '2027-01-01', bookAbbrev: 'gn', chapter: 1 });
		expect(items.at(-1)).toMatchObject({ scheduledDate: '2027-12-31', bookAbbrev: 'ap', chapter: 22 });
		expect(dailyTarget).toBe(4);
	});
});
