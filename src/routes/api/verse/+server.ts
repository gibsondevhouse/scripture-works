import { error, json } from '@sveltejs/kit';
import { bookByAbbrev } from '#lib/bible.js';
import { getVerseText, type VerseText } from '#lib/server/bible.js';
import type { RequestHandler } from './$types';

export const prerender = false;

const ALLOWED = new Set(['b', 'c', 'v', 'e']);

/**
 * GET /api/verse?b=hb&c=11&v=17[&e=19] — the wording of one verse, or a short run of verses, in
 * the BSB. Used to preview a reference. Public Bible data only.
 */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	const params = url.searchParams;
	for (const key of params.keys()) {
		if (!ALLOWED.has(key) || params.getAll(key).length > 1) error(400, 'Unknown parameter.');
	}
	const whole = (value: string | null) => (value !== null && /^\d{1,3}$/.test(value) ? Number(value) : null);
	const book = bookByAbbrev(params.get('b') ?? '');
	const chapter = whole(params.get('c'));
	const verse = whole(params.get('v'));
	const end = params.has('e') ? whole(params.get('e')) : verse;
	if (!book || chapter === null || chapter < 1 || chapter > book.chapters) error(400, 'Unknown passage.');
	if (verse === null || verse < 1 || verse > 200 || end === null || end < verse || end > 200)
		error(400, 'Unknown verse.');

	let found: VerseText | null;
	try {
		found = await getVerseText(book, chapter, verse, end);
	} catch {
		console.error('verse: query failed');
		error(503, 'The library is not reachable right now.');
	}
	if (!found) error(404, 'No such verse.');
	setHeaders({ 'cache-control': 'public, max-age=86400' });
	return json(found);
};
