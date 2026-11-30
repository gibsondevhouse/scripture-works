import { bookBySlug } from '#lib/bible.js';
import { getAtlas, getBookVerse } from '#lib/server/atlas.js';
import type { PageServerLoad } from './$types';

// The home page's figures are counted once from the corpus and kept in memory
// (src/lib/server/atlas.ts), so each visit renders cheaply. The page itself is not cached by the
// browser: its HTML carries a fresh CSP nonce (PS-8) and must match the scripts of the current build.
// If the library cannot be reached, the page still opens and says so instead of failing.
//
// A shared address that names a book (/?book=isaiah) also carries that book's most linked verse, so
// the wordings section renders it from the server. Choosing a book later fetches it from
// /api/book-verse without reloading the page.
export const load: PageServerLoad = async ({ url }) => {
	// Counted on the server so the rendered page and the hydrated one agree.
	const year = new Date().getUTCFullYear();
	try {
		const book = bookBySlug(url.searchParams.get('book') ?? '');
		const [atlas, bookVerse] = await Promise.all([getAtlas(), book ? getBookVerse(book.index) : null]);
		return { atlas, bookVerse, year };
	} catch (err) {
		console.error('home: counting the corpus failed', err instanceof Error ? err.message : typeof err);
		return { atlas: null, bookVerse: null, year };
	}
};
