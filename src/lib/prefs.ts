// Reading preferences kept in this browser only (PS-1: layout preferences need no account and
// never reach the server). Every read is validated, and storage may be missing or blocked.

import { bookBySlug, readerEnglish, type Place } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';

const KEY = 'scripture.works:reader:v1';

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
	/** Whether the left book rail is expanded on desktop. */
	rail: boolean;
	/** Where this browser left off. `verse` is kept only when a verse was chosen. */
	last?: { slug: string; chapter: number; verse?: number };
}

export const defaultPrefs: ReaderPrefs = {
	mode: 'read',
	columns: ['bsb'],
	original: true,
	points: true,
	accents: true,
	rail: false
};

export function loadPrefs(): ReaderPrefs {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (!raw || typeof raw !== 'object') return { ...defaultPrefs };
		const columns: TextId[] = Array.isArray(raw.columns)
			? (raw.columns as unknown[])
					.filter((id): id is TextId => readerEnglish.includes(id as TextId))
					.slice(0, 3)
			: [];
		const last =
			raw.last && typeof raw.last.slug === 'string' && bookBySlug(raw.last.slug)
				? {
						slug: raw.last.slug,
						chapter: Math.max(
							1,
							Math.min(Number(raw.last.chapter) || 1, bookBySlug(raw.last.slug)!.chapters)
						),
						verse: Number(raw.last.verse) > 1 ? Math.floor(Number(raw.last.verse)) : undefined
					}
				: undefined;
		// Preferences saved before Read mode existed (no `mode`) open in Read mode with the rail folded,
		// the way a first visit does; the columns chosen then are kept for Study.
		const fromBefore = raw.mode !== 'read' && raw.mode !== 'study';
		return {
			mode: raw.mode === 'study' ? 'study' : 'read',
			columns: columns.length ? [...new Set(columns)] : defaultPrefs.columns,
			original: raw.original !== false,
			points: raw.points !== false,
			accents: raw.accents !== false,
			rail: fromBefore ? false : raw.rail === true,
			last
		};
	} catch {
		return { ...defaultPrefs };
	}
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
