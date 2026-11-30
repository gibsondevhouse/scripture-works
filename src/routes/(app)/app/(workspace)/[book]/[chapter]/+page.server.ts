import { error, redirect } from '@sveltejs/kit';
import { bookBySlug, parseReference, placeHref } from '#lib/bible.js';
import { getChapter } from '#lib/server/bible.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, setHeaders, isDataRequest }) => {
	const book = bookBySlug(params.book);
	const chapter = /^\d{1,3}$/.test(params.chapter) ? Number(params.chapter) : NaN;

	if (!book) {
		// "/app/jn/3" and other typed forms go to the canonical address.
		const place = parseReference(`${params.book.replace(/-/g, ' ')} ${params.chapter}`);
		if (place) redirect(308, placeHref(place));
		error(404, 'There is no book by that name.');
	}
	if (!Number.isInteger(chapter) || chapter < 1) error(404, `${book.name} has no chapter ${params.chapter}.`);
	if (chapter > book.chapters) redirect(307, `/app/${book.slug}/${book.chapters}`);

	const v = Number(url.searchParams.get('v'));

	try {
		const data = await getChapter(book, chapter);
		// Only the chapter data fetched when turning pages may be cached. The HTML page is never cached:
		// it carries a fresh CSP nonce (PS-8) and must match the scripts of the current build, or a
		// browser holding an old copy fails to start the reader after an update.
		if (isDataRequest) setHeaders({ 'cache-control': 'public, max-age=300' });
		return {
			slug: book.slug,
			chapter,
			// A verse is chosen only when the address names one; otherwise the chapter opens unlit.
			verse: Number.isInteger(v) && v >= 1 && v <= data.verses ? v : null,
			verses: data.verses,
			text: data.text,
			layout: data.layout
		};
	} catch {
		console.error('reader: chapter query failed');
		error(503, 'The library is not reachable right now.');
	}
};
