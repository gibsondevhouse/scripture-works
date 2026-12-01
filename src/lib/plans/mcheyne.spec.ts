import { describe, expect, it } from 'vitest';
import { bible } from '#lib/bible.js';
import { MCHEYNE_CALENDAR } from '#lib/data/mcheyne.js';
import { templateById, templateChapterCount, templateSchedule } from './catalog.js';
import { calendarChapters, parsePassage } from './fixed.js';
import { EVERY_DAY, WEEKDAYS, buildSchedule, readingLabels, type ChapterRef } from './schedule.js';

const key = (c: ChapterRef) => `${c.bookAbbrev} ${c.chapter}`;
const days = calendarChapters(MCHEYNE_CALENDAR);
/** Index of a calendar date in the 365 days. */
const day = (month: number, date: number) =>
	[31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, month - 1).reduce((a, b) => a + b, 0) + date - 1;
const counts = new Map<string, number>();
for (const c of days.flat()) counts.set(key(c), (counts.get(key(c)) ?? 0) + 1);

describe("M'Cheyne's calendar (data)", () => {
	it('has 365 days of four readings, every one a real chapter', () => {
		expect(MCHEYNE_CALENDAR).toHaveLength(365);
		for (const day of MCHEYNE_CALENDAR) {
			expect(day).toHaveLength(4);
			for (const passage of day) expect(parsePassage(passage).length, passage).toBeGreaterThan(0);
		}
	});

	it('begins and ends where M’Cheyne set it', () => {
		expect(MCHEYNE_CALENDAR[0]).toEqual(['Genesis 1', 'Matthew 1', 'Ezra 1', 'Acts 1']);
		expect(MCHEYNE_CALENDAR[364]).toEqual(['2 Chronicles 36', 'Revelation 22', 'Malachi 4', 'John 21']);
	});

	it('reads the Old Testament once and the New Testament and Psalms twice', () => {
		for (const book of bible) {
			const times = book.testament === 'NT' || book.abbrev === 'sl' ? 2 : 1;
			for (let chapter = 1; chapter <= book.chapters; chapter++) {
				expect(counts.get(`${book.abbrev} ${chapter}`), `${book.name} ${chapter}`).toBe(times);
			}
		}
		expect(counts.size).toBe(1189);
		expect(days.flat()).toHaveLength(929 - 150 + 150 * 2 + 260 * 2);
	});

	it('runs each column straight through its books, Jeremiah 45 aside', () => {
		// M'Cheyne reads Jeremiah 45 with 36 (8 August), so column 3 goes 44 → 46 later.
		expect(MCHEYNE_CALENDAR[day(8, 8)][2]).toBe('Jeremiah 36, 45');
		for (let col = 0; col < 4; col++) {
			const refs = MCHEYNE_CALENDAR.flatMap((d) => parsePassage(d[col])).filter(
				(r) => !(r.bookAbbrev === 'jr' && r.chapter === 45)
			);
			refs.slice(1).forEach((r, i) => {
				const prev = refs[i];
				const books = bible.find((b) => b.abbrev === prev.bookAbbrev)!;
				const sameChapter = r.bookAbbrev === prev.bookAbbrev && r.chapter === prev.chapter;
				const next =
					(r.bookAbbrev === prev.bookAbbrev &&
						r.chapter === prev.chapter + (key(prev) === 'jr 44' ? 2 : 1)) ||
					(r.chapter === 1 && prev.chapter === books.chapters && r.bookAbbrev !== prev.bookAbbrev);
				// A column may move on to a book out of canon order (Psalms after John), but only once
				// the last book is finished, and it never skips or repeats a chapter.
				expect(sameChapter || next, `column ${col + 1}: ${key(prev)} → ${key(r)}`).toBe(true);
			});
		}
	});

	it('reads every split chapter in parts from verse 1 with no gap', () => {
		for (let col = 0; col < 4; col++) {
			const refs = MCHEYNE_CALENDAR.flatMap((day) => parsePassage(day[col]));
			refs.forEach((r, i) => {
				if (!r.verses) return;
				const before = refs[i - 1];
				const continues =
					before?.verses && before.bookAbbrev === r.bookAbbrev && before.chapter === r.chapter;
				expect(continues ? r.verses[0] === before.verses![1] + 1 : r.verses[0] === 1, key(r)).toBe(true);
			});
		}
	});

	it('puts a split chapter on the day that reads most of it', () => {
		const dayOf = (abbrev: string, chapter: number, from = 0) =>
			days.findIndex((d, i) => i >= from && d.some((c) => c.bookAbbrev === abbrev && c.chapter === chapter));
		expect(dayOf('sl', 119)).toBe(day(6, 28));
		expect(dayOf('sl', 119, day(7, 1))).toBe(day(10, 31));
		expect(dayOf('sl', 78)).toBe(day(5, 24));
		expect(dayOf('lc', 1)).toBe(day(2, 15));
		expect(dayOf('ex', 12)).toBe(day(3, 1));
		expect([dayOf('is', 8), dayOf('is', 9), dayOf('is', 10)]).toEqual([day(5, 10), day(5, 11), day(5, 12)]);
		expect(dayOf('zc', 13)).toBe(day(12, 26));
		// 22 June reads Deuteronomy 27–28:19 and Psalm 119:1–24; both chapters fall on later days.
		expect(readingLabels(days[day(6, 22)])).toEqual(['Deuteronomy 27', 'Isaiah 54', 'Matthew 2']);
		expect(readingLabels(days[day(6, 23)])).toEqual(['Deuteronomy 28', 'Isaiah 55', 'Matthew 3']);
	});

	it('never reads one chapter twice on a day', () => {
		for (const d of days) expect(new Set(d.map(key)).size).toBe(d.length);
	});
});

describe("M'Cheyne's calendar (plan)", () => {
	const t = templateById('mcheyne')!;

	it('is a whole-Bible library plan with a credit', () => {
		expect(t.shelves).toContain('whole');
		expect(t.days).toBe(365);
		expect(t.books).toHaveLength(66);
		expect(t.credit).toMatch(/M'Cheyne.*1842.*public domain/);
		expect(templateChapterCount(t)).toBe(1599);
	});

	it('maps each calendar day to one reading day from the start', () => {
		const s = templateSchedule(t, '2027-01-01', EVERY_DAY)!;
		expect(s.days).toHaveLength(365);
		expect(s.startDate).toBe('2027-01-01');
		expect(s.endDate).toBe('2027-12-31');
		expect(s.items).toHaveLength(1599);
		expect(s.days[0].chapters.map(key)).toEqual(['gn 1', 'mt 1', 'ed 1', 'atos 1']);

		// Weekdays only: the same 365 days, Monday to Friday, so the calendar runs about 73 weeks.
		const w = templateSchedule(t, '2026-11-30', WEEKDAYS)!;
		expect(w.days).toHaveLength(365);
		expect(
			w.days.map((d) => new Date(`${d.date}T00:00:00Z`).getUTCDay()).every((n) => n >= 1 && n <= 5)
		).toBe(true);
		expect(w.days[0].chapters).toEqual(s.days[0].chapters);
	});

	it('builds from any fixed days', () => {
		const s = buildSchedule({
			days: [[{ bookAbbrev: 'gn', chapter: 1 }], [], [{ bookAbbrev: 'gn', chapter: 2 }]],
			startDate: '2027-01-01',
			readDays: EVERY_DAY
		})!;
		expect(s.days.map((d) => d.date)).toEqual(['2027-01-01', '2027-01-02']);
		expect(buildSchedule({ days: [], startDate: '2027-01-01', readDays: EVERY_DAY })).toBeNull();
	});
});
