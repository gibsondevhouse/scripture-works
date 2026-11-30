// What the workspace shell (sidebar, compact bar, Go to) shares with the page inside it: the reader,
// Plans or the Echoes timeline. The shell stays on screen while those pages change under it.
// Preferences stay in this browser (PS-1); reading progress comes from the account when signed in.

import { bible, bookBySlug, type BibleBook } from '#lib/bible.js';
import { defaultPrefs, loadPrefs, type ReaderPrefs } from '#lib/prefs.js';
import { plansNav } from './plans.svelte.js';

export interface ReadingPlace {
	book: BibleBook;
	chapter: number;
}

class WorkspaceStore {
	prefs = $state<ReaderPrefs>({ ...defaultPrefs });
	/** Preferences are loaded from this browser (they can't be known on the server). */
	ready = $state(false);

	/** The chapter being read, or the one last read while on Plans or Echoes. */
	place = $state.raw<ReadingPlace | null>(null);
	/** The verse chosen in that chapter, remembered with it. */
	verse = $state<number | null>(null);

	/** Chapters of the place's book marked read, and how many of each book (signed in only). */
	readChapters = $state.raw<Set<number>>(new Set());
	bookProgress = $state<Record<string, number>>({});

	// Set by the reader so the shell can make room: the Compare panel, the sheet on a phone, and the
	// compact bar stepping aside while reading down the page.
	drawer = $state(false);
	sheetOpen = $state(false);
	barAway = $state(false);

	/** The Go to palette, opened from the reader's title as well as the shell. */
	palette: { open: (book?: BibleBook) => void } | null = null;

	/** Loads this browser's preferences once, whichever part of the workspace asks first. */
	init(): void {
		if (this.ready) return;
		this.prefs = loadPrefs();
		const last = this.prefs.last;
		const book = last ? bookBySlug(last.slug) : undefined;
		if (!this.place && book && last) {
			this.place = { book, chapter: last.chapter };
			this.verse = last.verse ?? null;
		}
		this.ready = true;
	}

	/** Where the Reader link goes: the chapter last read, or the beginning. */
	get readerPlace(): ReadingPlace {
		return this.place ?? { book: bible[0], chapter: 1 };
	}

	/** Marks the current chapter read or unread, shown at once and put back if the server says no. */
	async toggleRead(place: ReadingPlace): Promise<void> {
		const { book, chapter } = place;
		const nextRead = !this.readChapters.has(chapter);
		const apply = (read: boolean) => {
			const others = [...this.readChapters].filter((n) => n !== chapter);
			const updated = new Set(read ? [...others, chapter] : others);
			this.readChapters = updated;
			this.bookProgress = { ...this.bookProgress, [book.abbrev]: updated.size };
		};
		apply(nextRead);
		const res = await fetch('/api/progress', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ book: book.abbrev, chapter, read: nextRead })
		}).catch(() => null);
		if (res?.ok) {
			// Plans show how much of their books is already read; that count is now out of date.
			plansNav.readCounts = null;
		} else if (this.place?.book === book) {
			apply(!nextRead);
		}
	}
}

export const workspace = new WorkspaceStore();
