import { describe, expect, it } from 'vitest';
import { diffWords } from './diff';
import { hebrewDisplay } from './hebrew';

describe('diffWords', () => {
	it('marks only the words that differ', () => {
		const tokens = diffWords(
			'In the beginning God created the heavens and the earth.',
			'In the beginning God created the heaven and the earth.'
		);
		expect(tokens.filter((t) => t.changed).map((t) => t.text)).toEqual(['heaven']);
	});

	it('ignores case and punctuation when matching', () => {
		const tokens = diffWords(
			'The LORD is my shepherd; I shall not want.',
			'the Lord is my shepherd, I shall not want'
		);
		expect(tokens.some((t) => t.changed)).toBe(false);
	});

	it('marks nothing in identical text and every word in unrelated text', () => {
		const same = 'He was with God in the beginning.';
		expect(diffWords(same, same).every((t) => !t.changed)).toBe(true);
		expect(diffWords('alpha beta', 'gamma delta').every((t) => t.changed)).toBe(true);
	});
});

describe('hebrewDisplay', () => {
	// Genesis 1:1, first word, with vowel points and one cantillation accent.
	const word = 'בְּרֵאשִׁ֖ית';

	it('keeps everything when both kinds of mark are on', () => {
		expect(hebrewDisplay(word, { points: true, accents: true })).toBe(word);
	});

	it('removes accents but keeps vowel points', () => {
		const out = hebrewDisplay(word, { points: true, accents: false });
		expect(out).not.toContain('֖');
		expect(out).toContain('ֵ');
	});

	it('leaves bare consonants and keeps the verse-end mark', () => {
		expect(hebrewDisplay(word + '׃', { points: false, accents: false })).toBe('בראשית׃');
	});
});
