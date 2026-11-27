import { error, json } from '@sveltejs/kit';
import { listTracking, upsertTracking } from '#lib/server/notes.js';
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
		typeof verseEnd !== 'number' ||
		typeof status !== 'string' ||
		typeof priority !== 'string'
	) {
		throw error(400, 'Missing required tracking fields.');
	}

	const saved = await upsertTracking(user.id, {
		id: typeof id === 'string' ? id : undefined,
		bookAbbrev,
		chapter,
		verseStart,
		verseEnd,
		status: status as never,
		priority: priority as never,
		tagsEnc: typeof tagsEnc === 'string' ? tagsEnc : null
	});
	if (!saved) {
		throw error(400, 'Invalid tracking payload.');
	}
	return json({ item: saved });
};
