import { error, json } from '@sveltejs/kit';
import { bookByAbbrev } from '#lib/bible.js';
import {
	getAllBookProgressCounts,
	getBookProgress,
	setChapterRead,
	validateBookChapter
} from '#lib/server/progress.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const book = url.searchParams.get('book');
	if (!book) {
		const counts = await getAllBookProgressCounts(user.id);
		return json({ counts });
	}
	if (!bookByAbbrev(book)) {
		throw error(400, 'Invalid book.');
	}
	const chapters = await getBookProgress(user.id, book);
	return json({ book, chapters });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`progress-write:${user.id}`, 60, 60_000)) {
		throw error(429, 'Too many updates. Wait a moment and try again.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON.');
	}

	if (!body || typeof body !== 'object') {
		throw error(400, 'Invalid request body.');
	}
	const { book, chapter, read } = body as Record<string, unknown>;
	if (typeof book !== 'string' || typeof chapter !== 'number' || typeof read !== 'boolean') {
		throw error(400, 'Expected { book, chapter, read }.');
	}
	if (!validateBookChapter(book, chapter)) {
		throw error(400, 'Invalid book or chapter.');
	}

	await setChapterRead(user.id, book, chapter, read);
	return json({ book, chapter, read });
};
