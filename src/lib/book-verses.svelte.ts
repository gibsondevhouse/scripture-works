// Each book's most linked verse in every English text and the original, shared by the sections of
// the home page that show it. The page carries only the references; a verse's text is fetched once
// from /api/book-verse when its book is chosen, and kept for the rest of the visit.
//
// Only the browser writes here. A verse the server sent with the page is passed in by the caller
// rather than stored, so nothing is kept in server memory between visitors.

import { SvelteMap } from 'svelte/reactivity';
import { bible } from '#lib/bible.js';
import type { WordedVerse } from '#lib/atlas.js';

export type BookVerse = WordedVerse & { links: number };

const loaded = new SvelteMap<number, BookVerse>();
// Not reactive on purpose: it only stops a second fetch and is never read by markup.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const asked = new Set<number>();

/** The verse for a book if it has arrived: fetched in this visit, or sent with the page. */
export function bookVerse(book: number | null, fromPage: BookVerse | null = null): BookVerse | null {
	if (book === null) return null;
	return loaded.get(book) ?? (fromPage?.book === book ? fromPage : null);
}

/** Starts fetching a book's verse in the browser, once. */
export function fetchBookVerse(book: number | null) {
	if (book === null || typeof window === 'undefined' || loaded.has(book) || asked.has(book)) return;
	asked.add(book);
	fetch(`/api/book-verse?book=${bible[book].slug}`)
		.then((r) => (r.ok ? r.json() : null))
		.then((v: BookVerse | null) => {
			if (v) loaded.set(book, v);
			else asked.delete(book);
		})
		.catch(() => asked.delete(book));
}
