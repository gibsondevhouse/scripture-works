import { error, json } from '@sveltejs/kit';
import { bookByAbbrev } from '#lib/bible.js';
import {
	isValidPriority,
	isValidStatus,
	isValidUuid,
	listTracking,
	QUEUE_LIMIT,
	upsertTracking
} from '#lib/server/notes.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const book = url.searchParams.get('book');
	const chapterRaw = url.searchParams.get('chapter');

	if ((book === null) !== (chapterRaw === null)) {
		throw error(400, 'Give both book and chapter, or neither.');
	}
	if (book !== null && chapterRaw !== null) {
		const b = bookByAbbrev(book);
		const chapter = Number(chapterRaw);
		if (!b || !Number.isInteger(chapter) || chapter < 1 || chapter > b.chapters) {
			throw error(400, 'Invalid book or chapter.');
		}
		const items = await listTracking(user.id, { bookAbbrev: book, chapter });
		return json({ items });
	}

	// The queue is cut at QUEUE_LIMIT rows, and says so instead of dropping the rest unseen.
	const rows = await listTracking(user.id);
	return json({ items: rows.slice(0, QUEUE_LIMIT), capped: rows.length > QUEUE_LIMIT });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`tracking-write:${user.id}`, 60, 60_000)) {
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

	const { id, bookAbbrev, chapter, verseStart, verseEnd, status, priority, tagsEnc } = body as Record<
		string,
		unknown
	>;
	if (
		typeof bookAbbrev !== 'string' ||
		typeof chapter !== 'number' ||
		typeof verseStart !== 'number' ||
		typeof verseEnd !== 'number'
	) {
		throw error(400, 'Missing required tracking fields.');
	}
	if (!isValidStatus(status)) throw error(400, 'Invalid status.');
	if (!isValidPriority(priority)) throw error(400, 'Invalid priority.');
	// Rows are keyed by passage and their ids are the server's; an id sent along (as the study
	// queue does) is checked for shape and otherwise ignored.
	if (id !== undefined && !isValidUuid(id)) throw error(400, 'Invalid id.');
	// Left out keeps the stored tags; null clears them.
	if (tagsEnc !== undefined && tagsEnc !== null && typeof tagsEnc !== 'string') {
		throw error(400, 'Invalid tags.');
	}

	const saved = await upsertTracking(user.id, {
		bookAbbrev,
		chapter,
		verseStart,
		verseEnd,
		status,
		priority,
		tagsEnc
	});
	if (!saved) {
		throw error(400, 'Invalid tracking payload.');
	}
	return json({ item: saved });
};
