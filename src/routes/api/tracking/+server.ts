import { error, json } from '@sveltejs/kit';
import {
	isValidPriority,
	isValidStatus,
	isValidUuid,
	listTracking,
	upsertTracking
} from '#lib/server/notes.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	const items = await listTracking(user.id);
	return json({ items });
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
