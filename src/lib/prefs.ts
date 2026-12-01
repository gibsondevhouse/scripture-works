// Reading preferences kept in this browser only (PS-1: layout preferences need no account and
// never reach the server). Every read is validated, and storage may be missing or blocked.

import { bookBySlug, readerEnglish, type Place } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';

const KEY = 'scripture.works:reader:v1';

// The longest chapter (Psalm 119) has 176 verses; anything past that is not a place in the text.
const MAX_VERSE = 176;

/** Read: one column of running text, study tools away until asked for. Study: the full desk. */
export type ReaderMode = 'read' | 'study';

export interface ReaderPrefs {
	mode: ReaderMode;
	/** English texts in the columns, in order (the original language is added per testament).
	 *  Read mode shows only the first. */
	columns: TextId[];
	/** Whether the original-language column is shown. */
	original: boolean;
	points: boolean;
	accents: boolean;
	/** Scripture text size, in steps from the default: SIZE_MIN (smaller) to SIZE_MAX (larger). */
	size: number;
	/** Whether the left book rail is expanded on desktop. */
	rail: boolean;
	/** The layout Focus mode (F) returns to; kept here so a reload in Focus mode can still leave it
	 *  (CC-003-09). */
	focus?: { rail: boolean; mode: ReaderMode };
	/** Where this browser left off. `verse` is kept only when a verse was chosen. */
	last?: { slug: string; chapter: number; verse?: number };
}

export const defaultPrefs: Readonly<ReaderPrefs> = {
	mode: 'read',
	columns: ['bsb'],
	original: true,
	points: true,
	accents: true,
	size: 0,
	rail: false
};

export const SIZE_MIN = -2;
export const SIZE_MAX = 4;
/** Each step changes the Scripture text by a tenth: 80% at the smallest, 140% at the largest. */
export const sizeScale = (size: number): number => 1 + clampSize(size) * 0.1;
export function clampSize(size: unknown): number {
	const n = Math.round(Number(size));
	return Number.isFinite(n) ? Math.max(SIZE_MIN, Math.min(SIZE_MAX, n)) : 0;
}

export function loadPrefs(): ReaderPrefs {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (!raw || typeof raw !== 'object') return freshDefaults();
		const columns: TextId[] = Array.isArray(raw.columns)
			? (raw.columns as unknown[])
					.filter((id): id is TextId => readerEnglish.includes(id as TextId))
					.slice(0, 3)
			: [];
		const lastBook = raw.last && typeof raw.last.slug === 'string' ? bookBySlug(raw.last.slug) : undefined;
		const chapter = Math.floor(Number(raw.last?.chapter));
		const verse = Math.floor(Number(raw.last?.verse));
		const last = lastBook
			? {
					slug: lastBook.slug,
					chapter: Number.isFinite(chapter) ? Math.max(1, Math.min(chapter, lastBook.chapters)) : 1,
					// Verse 1 is the chapter's top, kept as no verse at all.
					verse: Number.isFinite(verse) && verse > 1 && verse <= MAX_VERSE ? verse : undefined
				}
			: undefined;
		// Preferences saved before Read mode existed (no `mode`) open in Read mode with the rail folded,
		// the way a first visit does; the columns chosen then are kept for Study.
		const fromBefore = raw.mode !== 'read' && raw.mode !== 'study';
		const focus =
			raw.focus && typeof raw.focus === 'object'
				? {
						rail: raw.focus.rail === true,
						mode: (raw.focus.mode === 'study' ? 'study' : 'read') as ReaderMode
					}
				: undefined;
		return {
			mode: raw.mode === 'study' ? 'study' : 'read',
			columns: columns.length ? [...new Set(columns)] : [...defaultPrefs.columns],
			original: raw.original !== false,
			points: raw.points !== false,
			accents: raw.accents !== false,
			size: clampSize(raw.size),
			rail: fromBefore ? false : raw.rail === true,
			...(focus ? { focus } : {}),
			last
		};
	} catch {
		return freshDefaults();
	}
}

/** A copy of the defaults the caller may change, sharing nothing (not even the columns) with them. */
export function freshDefaults(): ReaderPrefs {
	return { ...defaultPrefs, columns: [...defaultPrefs.columns] };
}

export function savePrefs(prefs: ReaderPrefs): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(prefs));
	} catch {
		// Private windows and blocked storage: the reader still works, it just will not remember.
	}
}

export function lastPlace(prefs: ReaderPrefs): Place | undefined {
	if (!prefs.last) return undefined;
	const book = bookBySlug(prefs.last.slug);
	return book ? { book, chapter: prefs.last.chapter, verse: prefs.last.verse } : undefined;
}
