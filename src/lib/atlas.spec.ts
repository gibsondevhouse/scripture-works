import { describe, expect, it } from 'vitest';
import { bible } from './bible';
import {
	arcBetween,
	arcEnds,
	blockAfter,
	chapterAtWord,
	chapterSpans,
	countWords,
	daysToRead,
	formatDays,
	formatMinutes,
	isPoetry,
	paceGroupOf,
	refLabel
} from './atlas';

describe('home page figures', () => {
	it('counts words, not dashes or brackets', () => {
		expect(countWords('In the beginning God created the heavens and the earth.')).toBe(10);
		expect(countWords('and there was morning — the first day.')).toBe(7);
		expect(countWords('  ')).toBe(0);
	});

	it('carries the poetry block across verses until another block starts', () => {
		expect(blockAfter(null, 'q', null)).toBe('q');
		expect(blockAfter('q', null, null)).toBe('q');
		// A prose verse whose last line turns to poetry ends as poetry (Isaiah 40:3).
		expect(blockAfter('q', 'p', [{ at: 24, block: 'q', indent: 1 }])).toBe('q');
		expect(isPoetry('qr')).toBe(true);
		expect(isPoetry('p')).toBe(false);
	});

	it('writes reading time the way a reader plans by', () => {
		expect(formatMinutes(0.4)).toBe('1 min');
		expect(formatMinutes(12.2)).toBe('12 min');
		expect(formatMinutes(83)).toBe('1 hr 25 min');
		expect(formatMinutes(119)).toBe('2 hr');
		expect(formatMinutes(3634)).toBe('61 hr');
		expect(formatDays(1)).toBe('a single day');
		expect(formatDays(20)).toBe('about 3 weeks');
		expect(formatDays(242)).toBe('about 8 months');
		expect(formatDays(426)).toBe('about 1 year and 2 months');
	});

	it('counts whole days at a pace and groups them as a reader plans', () => {
		// 3,000 words is 15 minutes at 200 a minute.
		expect(daysToRead(3000, 15)).toBe(1);
		expect(daysToRead(3001, 15)).toBe(2);
		expect(daysToRead(10, 60)).toBe(1);
		expect([1, 2, 7, 8, 30, 31].map(paceGroupOf)).toEqual([0, 1, 1, 2, 2, 3]);
	});

	it('finds the chapter being read at any word of the Bible', () => {
		const spans = chapterSpans([[100, 50], [30]]);
		expect(spans.map((s) => [s.book, s.chapter, s.start])).toEqual([
			[0, 1, 0],
			[0, 2, 100],
			[1, 1, 150]
		]);
		expect(chapterAtWord(spans, 0).chapter).toBe(1);
		expect(chapterAtWord(spans, 99).chapter).toBe(1);
		expect(chapterAtWord(spans, 100).chapter).toBe(2);
		expect(chapterAtWord(spans, 150).book).toBe(1);
		expect(chapterAtWord(spans, 10_000).book).toBe(1);
	});

	it('says references the way readers write them', () => {
		const book = (slug: string) => bible.find((b) => b.slug === slug)!;
		expect(refLabel({ book: book('isaiah'), chapter: 9, verse: 6 })).toBe('Isaiah 9:6');
		expect(refLabel({ book: book('psalms'), chapter: 23, verse: 1 })).toBe('Psalm 23:1');
		expect(refLabel({ book: book('jude'), chapter: 1, verse: 14 })).toBe('Jude 14');
		expect(refLabel({ book: book('jude'), chapter: 1 })).toBe('Jude');
	});

	it('hangs each arc below the baseline, as deep as it is wide', () => {
		// From the centre of the first column to the centre of the last.
		expect(arcBetween(0.5, 65.5, 66, 660, 100)).toBe('M5.00 0A325.00 98.48 0 0 0 655.00 0');
	});

	it('spreads arcs across their book so the ones it shares nest instead of crossing', () => {
		// Book 2 is joined to books 0, 1, 3 and 4.
		const ends = arcEnds(
			[
				[0, 2, 1],
				[1, 2, 1],
				[2, 3, 1],
				[2, 4, 1]
			],
			5
		);
		const at2 = (key: string, side: 0 | 1) => ends.get(key)![side];
		// Across book 2, left to right: near earlier (1), far earlier (0), far later (4), near later (3).
		expect(at2('1:2', 1)).toBeLessThan(at2('0:2', 1));
		expect(at2('0:2', 1)).toBeLessThan(at2('2:4', 0));
		expect(at2('2:4', 0)).toBeLessThan(at2('2:3', 0));
		// Every end stays inside its book's bar.
		for (const [x1, x2] of ends.values()) {
			expect(x1 % 1).toBeGreaterThan(0.14);
			expect(x2 % 1).toBeLessThan(0.86);
		}
		// A book with one arc sends it from its middle.
		expect(ends.get('0:2')![0]).toBeCloseTo(0.5);
	});
});
