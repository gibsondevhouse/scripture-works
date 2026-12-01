// What the workspace shell (sidebar, compact bar, Go to) shares with the page inside it: the reader,
// Plans or the Echoes timeline. The shell stays on screen while those pages change under it.
// Preferences stay in this browser (PS-1); reading progress comes from the account when signed in.

import { tick } from 'svelte';
import { bible, bookBySlug, type BibleBook } from '#lib/bible.js';
import { freshDefaults, loadPrefs, type ReaderPrefs } from '#lib/prefs.js';
import { plansNav } from './plans.svelte.js';

export interface ReadingPlace {
	book: BibleBook;
	chapter: number;
}

class WorkspaceStore {
	prefs = $state<ReaderPrefs>(freshDefaults());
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

	/**
	 * Opens or folds the sidebar. When one of the two sidebar keys was pressed, focus moves to the other
	 * (Collapse sidebar, Show sidebar), since the pressed one is about to be hidden (CC-002-10). Focus
	 * that has dropped to the page is caught the same way.
	 */
	async setRail(open: boolean): Promise<void> {
		const before = document.activeElement;
		this.prefs.rail = open;
		await tick();
		const now = document.activeElement;
		const pressedKey =
			before instanceof HTMLElement && before.matches('[data-rail-expand], [data-rail-collapse]');
		const dropped = before && before !== document.body && (!now || now === document.body);
		if (!pressedKey && !dropped) return;
		document.querySelector<HTMLElement>(open ? '[data-rail-collapse]' : '[data-rail-expand]')?.focus();
	}

	/** Where the Reader link goes: the chapter last read, or the beginning. */
	get readerPlace(): ReadingPlace {
		return this.place ?? { book: bible[0], chapter: 1 };
	}

	// Chapters whose read mark is being saved: what the reader last asked for, and what the server
	// last confirmed. One request at a time per chapter, so quick double taps arrive in order.
	private marking = new Map<string, { want: boolean; saved: boolean }>();

	/** Marks the current chapter read or unread, shown at once and put back if the server says no. */
	/** Resolves false when the server did not keep the change (it is then undone on screen). */
	async toggleRead(place: ReadingPlace): Promise<boolean> {
		const { book, chapter } = place;
		const key = `${book.abbrev}.${chapter}`;
		const nextRead = !this.readChapters.has(chapter);
		const running = this.marking.get(key);
		this.showRead(book, chapter, nextRead, running ? running.want : !nextRead);
		if (running) {
			// The request already on its way sends this too once it returns.
			running.want = nextRead;
			return true;
		}
		const mark = { want: nextRead, saved: !nextRead };
		this.marking.set(key, mark);
		try {
			while (mark.want !== mark.saved) {
				const read = mark.want;
				const res = await fetch('/api/progress', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ book: book.abbrev, chapter, read })
				}).catch(() => null);
				if (!res?.ok) {
					// Put back what the server holds, whichever book is open now.
					this.showRead(book, chapter, mark.saved, mark.want);
					return false;
				}
				mark.saved = read;
				// Plans show how much of their books is already read; that count is now out of date.
				plansNav.invalidateReadCounts();
			}
			return true;
		} finally {
			this.marking.delete(key);
		}
	}

	/** Shows a chapter as read or not: its key when its book is open, and its book's count either way. */
	private showRead(book: BibleBook, chapter: number, read: boolean, was: boolean): void {
		if (read === was) return;
		if (this.place?.book === book) {
			const others = [...this.readChapters].filter((n) => n !== chapter);
			const updated = new Set(read ? [...others, chapter] : others);
			this.readChapters = updated;
			this.bookProgress = { ...this.bookProgress, [book.abbrev]: updated.size };
		} else {
			const count = (this.bookProgress[book.abbrev] ?? 0) + (read ? 1 : -1);
			this.bookProgress = { ...this.bookProgress, [book.abbrev]: Math.max(0, count) };
		}
	}
}

export const workspace = new WorkspaceStore();
