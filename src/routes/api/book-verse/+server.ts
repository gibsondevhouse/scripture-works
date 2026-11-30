import { error, json } from '@sveltejs/kit';
import { bookBySlug } from '#lib/bible.js';
import { getBookVerse } from '#lib/server/atlas.js';
import type { RequestHandler } from './$types';

export const prerender = false;

const ALLOWED = new Set(['book']);

/** GET /api/book-verse?book=isaiah — the book's most linked verse in every English text and the original. */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	for (const key of url.searchParams.keys()) if (!ALLOWED.has(key)) error(400, 'Unknown parameter.');
	const book = bookBySlug(url.searchParams.get('book') ?? '');
	if (!book) error(400, 'Unknown book.');

	let verse: Awaited<ReturnType<typeof getBookVerse>>;
	try {
		verse = await getBookVerse(book.index);
	} catch {
		console.error('book-verse: query failed');
		error(503, 'The library is not reachable right now.');
	}
	if (!verse) error(404, 'No verse found.');
	setHeaders({ 'cache-control': 'public, max-age=3600' });
	return json(verse);
};
