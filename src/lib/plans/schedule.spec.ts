import { describe, expect, it } from 'vitest';
import { TEMPLATES, chapterCount, templateById } from './catalog.js';
import {
	EVERY_DAY,
	WEEKDAYS,
	buildSchedule,
	describeBooks,
	describeReadDays,
	isIsoDate,
	orderedChapters,
	readingDates,
	readingLabels,
	rebalanceDates
} from './schedule.js';

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

describe('library plans', () => {
	it('have unique ids, real books and a length', () => {
		expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
		for (const t of TEMPLATES) {
			expect(t.books.length, t.id).toBeGreaterThan(0);
			expect(t.days, t.id).toBeGreaterThan(0);
			expect(orderedChapters(t.books, t.order), t.id).toHaveLength(chapterCount(t.books));
		}
	});

	it('credit Theographic whenever they use its order, and a fixed calendar its author', () => {
		for (const t of TEMPLATES) {
			if (t.schedule) expect(t.credit, t.id).toMatch(/public domain/);
			else expect(Boolean(t.credit), t.id).toBe(t.order === 'chronological');
		}
	});

	it('finish on their last day', () => {
		const t = templateById('bible-in-a-year')!;
		const s = buildSchedule({
			chapters: orderedChapters(t.books, t.order),
			startDate: '2027-01-01',
			pace: { kind: 'days', days: t.days },
			readDays: EVERY_DAY
		})!;
		expect(s.days).toHaveLength(365);
		expect(s.endDate).toBe('2027-12-31');
		expect(s.days[0].chapters[0]).toEqual({ bookAbbrev: 'gn', chapter: 1 });
		for (const day of s.days) expect([3, 4]).toContain(day.chapters.length);
	});
});

describe('chapter order', () => {
	it('keeps book order for a custom selection, whatever order it was picked in', () => {
		expect(orderedChapters(['pv', 'rt'], 'canonical').map((c) => c.bookAbbrev)).toEqual([
			...Array(4).fill('rt'),
			...Array(31).fill('pv')
		]);
	});

	it('weaves both testaments through a balanced plan', () => {
		const list = orderedChapters(['gn', 'mt'], 'balanced');
		expect(list).toHaveLength(78);
		const firstTen = list.slice(0, 10).map((c) => c.bookAbbrev);
		expect(firstTen).toContain('gn');
		expect(firstTen).toContain('mt');
		// Both testaments finish together.
		const lastOf = (b: string) => list.findLastIndex((c) => c.bookAbbrev === b);
		expect(lastOf('gn')).toBeGreaterThan(list.length - 4);
		expect(lastOf('mt')).toBeGreaterThan(list.length - 4);
	});

	it('falls back to book order when a balanced plan has one testament', () => {
		expect(orderedChapters(['sl'], 'balanced')).toEqual(orderedChapters(['sl'], 'canonical'));
	});
});

describe('reading days and pace', () => {
	it('reads only on the chosen weekdays', () => {
		const dates = readingDates('2027-01-01', WEEKDAYS, { count: 10 });
		expect(dates).toHaveLength(10);
		for (const d of dates) expect([0, 6]).not.toContain(weekday(d));
	});

	it('sizes a plan by chapters a day', () => {
		const s = buildSchedule({
			chapters: orderedChapters(['pv'], 'canonical'),
			startDate: '2027-01-01',
			pace: { kind: 'perDay', perDay: 2 },
			readDays: EVERY_DAY
		})!;
		expect(s.days).toHaveLength(16);
		expect(s.dailyTarget).toBe(2);
	});

	it('lands on a finish date', () => {
		const s = buildSchedule({
			chapters: orderedChapters(['mt', 'mc', 'lc', 'jo'], 'canonical'),
			startDate: '2027-03-01',
			pace: { kind: 'end', endDate: '2027-03-31' },
			readDays: EVERY_DAY
		})!;
		expect(s.endDate).toBe('2027-03-31');
		expect(s.items).toHaveLength(89);
	});

	it('never gives a day nothing to read when there are more days than chapters', () => {
		const s = buildSchedule({
			chapters: orderedChapters(['ob'], 'canonical'),
			startDate: '2027-01-01',
			pace: { kind: 'days', days: 30 },
			readDays: EVERY_DAY
		})!;
		expect(s.days).toHaveLength(1);
	});

	it('refuses a pace that leaves no reading day', () => {
		expect(
			buildSchedule({
				chapters: orderedChapters(['pv'], 'canonical'),
				startDate: '2027-01-02',
				pace: { kind: 'end', endDate: '2027-01-02' },
				readDays: WEEKDAYS
			})
		).toBeNull();
	});

	it('refuses a pace of no chapters a day instead of reading one a day', () => {
		for (const perDay of [0, -2, Number.NaN]) {
			expect(
				buildSchedule({
					chapters: orderedChapters(['pv'], 'canonical'),
					startDate: '2027-01-01',
					pace: { kind: 'perDay', perDay },
					readDays: EVERY_DAY
				}),
				String(perDay)
			).toBeNull();
		}
	});

	it('finds no reading day, at once, when no weekday is chosen', () => {
		expect(readingDates('2027-01-01', 0, { count: 10 })).toEqual([]);
		expect(readingDates('2027-01-01', 128, { end: '2099-12-31' })).toEqual([]);
		expect(
			buildSchedule({
				chapters: orderedChapters(['pv'], 'canonical'),
				startDate: '2027-01-01',
				pace: { kind: 'days', days: 30 },
				readDays: 0
			})
		).toBeNull();
	});

	it('rebalances onto the remaining reading days, or runs on at the daily pace', () => {
		const dates = rebalanceDates(10, '2027-01-01', '2027-01-05', EVERY_DAY, 3);
		expect(dates[0]).toBe('2027-01-01');
		expect(dates.at(-1)).toBe('2027-01-05');
		const late = rebalanceDates(10, '2027-02-01', '2027-01-05', EVERY_DAY, 3);
		expect(new Set(late).size).toBe(4);
	});
});

describe('labels', () => {
	it('names a day by its runs of chapters', () => {
		expect(
			readingLabels([
				{ bookAbbrev: 'gn', chapter: 1 },
				{ bookAbbrev: 'gn', chapter: 2 },
				{ bookAbbrev: 'sl', chapter: 23 },
				{ bookAbbrev: 'jd', chapter: 1 }
			])
		).toEqual(['Genesis 1–2', 'Psalm 23', 'Jude']);
		expect(
			readingLabels([
				{ bookAbbrev: 'sl', chapter: 11 },
				{ bookAbbrev: 'sl', chapter: 12 },
				{ bookAbbrev: 'sl', chapter: 17 },
				{ bookAbbrev: 'sl', chapter: 35 }
			])
		).toEqual(['Psalms 11–12, 17, 35']);
	});

	it('names a set of books and reading days plainly', () => {
		expect(describeBooks(['sl', 'pv'])).toBe('Psalms and Proverbs');
		expect(describeBooks(['sl', 'mt', 'mc', 'lc', 'jo'])).toBe('Psalms and the Gospels');
		expect(describeBooks(['gn', 'ex', 'lv', 'nm', 'dt'])).toBe('The Law');
		expect(describeBooks(['rt', 'et', 'jn'])).toBe('Ruth, Esther and Jonah');
		expect(describeBooks(TEMPLATES[0].books)).toBe('The whole Bible');
		expect(describeReadDays(WEEKDAYS)).toBe('Weekdays');
		expect(describeReadDays(0b0101010)).toBe('Mon, Wed, Fri');
	});

	it('accepts only real dates', () => {
		expect(isIsoDate('2027-02-28')).toBe(true);
		expect(isIsoDate('2027-02-30')).toBe(false);
		expect(isIsoDate('27-2-1')).toBe(false);
	});
});
