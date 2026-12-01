import { describe, expect, it } from 'vitest';
import {
	matchesQuery,
	MAX_TAGS,
	normalizeTag,
	openTags,
	parseQueueQuery,
	sealTags,
	withTag
} from './tags.js';
import { ago, parseStamp } from './time.js';

describe('tags', () => {
	it('normalises what a reader types', () => {
		expect(normalizeTag('#Sermon Prep')).toBe('sermon-prep');
		expect(normalizeTag('  ##hebrew_syntax ')).toBe('hebrew_syntax');
		expect(normalizeTag('#<b>x</b>')).toBe('bxb');
		expect(normalizeTag('###')).toBeNull();
		expect(normalizeTag('x'.repeat(50))).toHaveLength(32);
		expect(normalizeTag('#חסד')).toBe('חסד');
	});

	it('adds each tag once and stops at the limit', () => {
		expect(withTag(['covenant'], '#Covenant')).toEqual(['covenant']);
		const full = Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`);
		expect(withTag(full, 'more')).toEqual(full);
	});

	it('reads tag: and # tokens and plain words from the search field', () => {
		expect(parseQueueQuery('tag:#covenant #Grace genesis  15')).toEqual({
			tags: ['covenant', 'grace'],
			words: ['genesis', '15']
		});
		expect(parseQueueQuery('tag:faith')).toEqual({ tags: ['faith'], words: [] });
	});

	it('matches every tag and word, and nothing by tag while tags are locked', () => {
		const q = parseQueueQuery('#covenant gen');
		expect(matchesQuery(q, 'Genesis 15:1', ['covenant', 'faith'])).toBe(true);
		expect(matchesQuery(q, 'Genesis 15:1', ['faith'])).toBe(false);
		expect(matchesQuery(q, 'Genesis 15:1', null)).toBe(false);
		expect(matchesQuery(parseQueueQuery('john'), 'John 3:16', null)).toBe(true);
		expect(matchesQuery(parseQueueQuery('faith'), 'Romans 4:3', ['faith'])).toBe(true);
	});

	it('seals tags to their passage, so an envelope moved to another passage will not open', async () => {
		const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
			'encrypt',
			'decrypt'
		]);
		const here = { bookAbbrev: 'gn', chapter: 15, verseStart: 1, verseEnd: 6 };
		const sealed = await sealTags(key, 'u1', here, ['covenant']);
		expect(sealed).toMatch(/^sw1\./);
		expect(await openTags(key, 'u1', here, sealed)).toEqual(['covenant']);
		expect(await openTags(key, 'u1', { ...here, verseEnd: 5 }, sealed)).toBeNull();
		expect(await openTags(key, 'u2', here, sealed)).toBeNull();
		expect(await sealTags(key, 'u1', here, [])).toBeNull();
		expect(await openTags(key, 'u1', here, null)).toEqual([]);
	});
});

describe('ago', () => {
	const now = new Date('2026-11-30T12:00:00Z');
	it('says how long ago in words', () => {
		expect(ago(new Date('2026-11-30T11:59:30Z'), now)).toBe('just now');
		expect(ago(new Date('2026-11-30T11:59:00Z'), now)).toBe('a minute ago');
		expect(ago(new Date('2026-11-30T11:40:00Z'), now)).toBe('20 minutes ago');
		expect(ago(new Date('2026-11-30T09:00:00Z'), now)).toBe('3 hours ago');
		expect(ago(new Date('2026-11-29T09:00:00Z'), now)).toBe('yesterday');
		expect(ago(new Date('2026-11-26T09:00:00Z'), now)).toBe('4 days ago');
		expect(ago('not a date', now)).toBe('just now');
	});

	it('reads timestamps as Postgres prints them', () => {
		expect(parseStamp('2026-11-30 07:00:00.123-05').toISOString()).toBe('2026-11-30T12:00:00.123Z');
		expect(parseStamp('2026-11-30 12:00:00+00').toISOString()).toBe('2026-11-30T12:00:00.000Z');
	});
});
