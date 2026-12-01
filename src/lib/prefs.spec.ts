import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPrefs, freshDefaults, loadPrefs } from './prefs.js';

const KEY = 'scripture.works:reader:v1';
let stored: Record<string, string> = {};

beforeEach(() => {
	stored = {};
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => stored[k] ?? null,
		setItem: (k: string, v: string) => {
			stored[k] = v;
		}
	});
});
afterEach(() => {
	vi.unstubAllGlobals();
});

const save = (value: unknown) => {
	stored[KEY] = JSON.stringify(value);
};

describe('loadPrefs', () => {
	it('starts from the defaults when nothing is saved, or what is saved is unreadable', () => {
		expect(loadPrefs()).toEqual(defaultPrefs);
		stored[KEY] = '{not json';
		expect(loadPrefs()).toEqual(defaultPrefs);
		vi.stubGlobal('localStorage', {
			getItem: () => {
				throw new Error('blocked');
			}
		});
		expect(loadPrefs()).toEqual(defaultPrefs);
	});

	it('never hands out the defaults’ own columns to be changed', () => {
		const prefs = loadPrefs();
		prefs.columns.push('kjv');
		expect(defaultPrefs.columns).toEqual(['bsb']);
		save({ mode: 'read', columns: ['nope'] });
		const fallback = loadPrefs();
		expect(fallback.columns).toEqual(['bsb']);
		expect(fallback.columns).not.toBe(defaultPrefs.columns);
		expect(freshDefaults().columns).not.toBe(defaultPrefs.columns);
	});

	it('keeps the last place to a whole chapter within the book', () => {
		save({ mode: 'read', last: { slug: 'genesis', chapter: 3.7 } });
		expect(loadPrefs().last).toEqual({ slug: 'genesis', chapter: 3, verse: undefined });
		save({ mode: 'read', last: { slug: 'genesis', chapter: 999 } });
		expect(loadPrefs().last?.chapter).toBe(50);
		for (const chapter of [0, -4, 'x', null]) {
			save({ mode: 'read', last: { slug: 'genesis', chapter } });
			expect(loadPrefs().last?.chapter, String(chapter)).toBe(1);
		}
	});

	it('keeps a remembered verse only when it is a real verse past the first', () => {
		save({ mode: 'read', last: { slug: 'john', chapter: 3, verse: 16.9 } });
		expect(loadPrefs().last?.verse).toBe(16);
		for (const verse of [1, 0, -3, 'x', null, 5000, 1e9]) {
			save({ mode: 'read', last: { slug: 'john', chapter: 3, verse } });
			expect(loadPrefs().last?.verse, String(verse)).toBeUndefined();
		}
	});

	it('forgets a last place in a book that does not exist', () => {
		save({ mode: 'read', last: { slug: 'nowhere', chapter: 2 } });
		expect(loadPrefs().last).toBeUndefined();
	});

	it('keeps the layout Focus mode returns to, cleaned (CC-003-09)', () => {
		save({ mode: 'read', rail: false, focus: { rail: true, mode: 'study' } });
		expect(loadPrefs().focus).toEqual({ rail: true, mode: 'study' });
		save({ mode: 'read', focus: { rail: 'yes', mode: 'columns' } });
		expect(loadPrefs().focus).toEqual({ rail: false, mode: 'read' });
		save({ mode: 'read' });
		expect(loadPrefs()).not.toHaveProperty('focus');
	});

	it('keeps the text size within its steps (Phase 2.3)', async () => {
		const { SIZE_MAX, SIZE_MIN, clampSize, sizeScale } = await import('./prefs');
		expect(clampSize(undefined)).toBe(0);
		expect(clampSize('big')).toBe(0);
		expect(clampSize(99)).toBe(SIZE_MAX);
		expect(clampSize(-99)).toBe(SIZE_MIN);
		expect(clampSize(1.4)).toBe(1);
		expect(sizeScale(0)).toBe(1);
		expect(sizeScale(SIZE_MIN)).toBeCloseTo(0.8, 9);
		expect(sizeScale(SIZE_MAX)).toBeCloseTo(1.4, 9);
	});
});
