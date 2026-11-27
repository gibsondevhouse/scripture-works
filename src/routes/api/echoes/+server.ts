import { error, json } from '@sveltejs/kit';
import { bookByAbbrev } from '#lib/bible.js';
import { getEchoes } from '#lib/server/bible.js';
import type { RequestHandler } from './$types';

export const prerender = false;

const ALLOWED = new Set(['b', 'c', 'v']);

/** GET /api/echoes?b=is&c=40&v=3 — cross-references for one verse, both directions. */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	for (const key of url.searchParams.keys()) if (!ALLOWED.has(key)) error(400, 'Unknown parameter.');
	const book = bookByAbbrev(url.searchParams.get('b') ?? '');
	const chapter = Number(url.searchParams.get('c'));
	const verse = Number(url.searchParams.get('v'));
	if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters)
		error(400, 'Unknown passage.');
	if (!Number.isInteger(verse) || verse < 1 || verse > 200) error(400, 'Unknown verse.');

	try {
		const result = await getEchoes(book, chapter, verse);
		setHeaders({ 'cache-control': 'public, max-age=3600' });
		return json(result);
	} catch {
		console.error('echoes: query failed');
		error(503, 'Cross-references are unavailable right now.');
	}
};
