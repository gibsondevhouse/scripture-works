import { error, json } from '@sveltejs/kit';
import { SEARCH_MAX_LENGTH, searchWords } from '#lib/server/bible.js';
import type { RequestHandler } from './$types';

export const prerender = false;

/** GET /api/search?q=still+waters — words in the Berean Standard Bible. */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	for (const key of url.searchParams.keys()) if (key !== 'q') error(400, 'Unknown parameter.');
	const q = (url.searchParams.get('q') ?? '').trim();
	if (q.length < 2 || q.length > SEARCH_MAX_LENGTH)
		error(400, `Search for 2 to ${SEARCH_MAX_LENGTH} characters.`);

	try {
		const hits = await searchWords(q);
		setHeaders({ 'cache-control': 'public, max-age=3600' });
		return json({ hits });
	} catch {
		console.error('search: query failed');
		error(503, 'Search is unavailable right now.');
	}
};
