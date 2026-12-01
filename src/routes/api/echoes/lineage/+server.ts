import { error, json } from '@sveltejs/kit';
import { bookByAbbrev, dbCode } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';
import { DEFAULT_DEPTH, MAX_DEPTH, getLineage, type Lineage } from '#lib/server/echoes/lineage-service.js';
import { rangeFits, versesIn } from '#lib/server/verse-bounds.js';
import type { RequestHandler } from './$types';

export const prerender = false;

const ALLOWED = new Set(['b', 'c', 'v', 'depth', 't']);

/**
 * GET /api/echoes/lineage?b=is&c=40&v=3&depth=2&t=bsb
 *
 * One verse with the earlier passages it draws on and the later passages that take it up, followed
 * `depth` generations (1–3, default 2). `t` is the text the verses are quoted in (default BSB).
 * Public Bible data only: nothing here depends on who is asking.
 */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	const params = url.searchParams;
	for (const key of params.keys()) {
		if (!ALLOWED.has(key) || params.getAll(key).length > 1) error(400, 'Unknown parameter.');
	}

	const book = bookByAbbrev(params.get('b') ?? '');
	const chapter = wholeNumber(params.get('c'));
	const verse = wholeNumber(params.get('v'));
	if (!book || chapter === null || chapter < 1 || chapter > book.chapters) error(400, 'Unknown passage.');
	if (verse === null || verse < 1) error(400, 'Unknown verse.');

	const depth = params.has('depth') ? wholeNumber(params.get('depth')) : DEFAULT_DEPTH;
	if (depth === null || depth < 1 || depth > MAX_DEPTH) error(400, `Depth must be 1 to ${MAX_DEPTH}.`);

	const text = params.get('t') ?? 'bsb';
	if (!Object.hasOwn(dbCode, text)) error(400, 'Unknown text.');

	// The chapter's real length when the library can say; 200 otherwise (as for notes, CC-003-06).
	if (!rangeFits(await versesIn(book.abbrev, chapter), verse, verse)) error(400, 'Unknown verse.');

	let lineage: Lineage;
	try {
		lineage = await getLineage(book, chapter, verse, { depth, textId: text as TextId });
	} catch {
		console.error('echoes: lineage query failed');
		error(503, 'Cross-references are unavailable right now.');
	}
	// A verse number only another numbering has (Psalm 118:100 exists in the Douay alone) is in
	// range but is no verse of this library's reader: it has no text here.
	if (!lineage.nodes.find((n) => n.id === lineage.root)?.text) error(400, 'Unknown verse.');

	setHeaders({ 'cache-control': 'public, max-age=3600' });
	return json(lineage);
};

/** Digits only, so "2.0", "1e1", " 3" and "0x2" are refused rather than read as numbers. */
function wholeNumber(value: string | null): number | null {
	if (value === null || !/^\d{1,4}$/.test(value)) return null;
	return Number(value);
}
