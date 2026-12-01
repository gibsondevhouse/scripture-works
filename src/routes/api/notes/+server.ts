import { error, json } from '@sveltejs/kit';
import { bookByAbbrev } from '#lib/bible.js';
import {
	deleteNote,
	isValidAiModel,
	isBadCursorError,
	isValidUuid,
	listNotes,
	listNotesForExport,
	NOTES_PAGE,
	notesCursor,
	parseNotesCursor,
	upsertNote
} from '#lib/server/notes.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const book = url.searchParams.get('book');
	const chapterRaw = url.searchParams.get('chapter');
	const exportRaw = url.searchParams.get('export');
	const cursorRaw = url.searchParams.get('after');

	// Both or neither: a book without a chapter must not quietly return every note.
	if ((book === null) !== (chapterRaw === null)) {
		throw error(400, 'Give both book and chapter, or neither.');
	}
	// The export is the only list that pages, and it always covers every note: a cursor on the
	// recent list, or an export of one chapter, would quietly return something else.
	if (exportRaw !== null && exportRaw !== '1') throw error(400, 'Invalid export.');
	if (cursorRaw !== null && exportRaw === null) throw error(400, 'A cursor needs export=1.');
	if (exportRaw !== null && book !== null) throw error(400, 'An export covers every note.');

	if (book !== null && chapterRaw !== null) {
		const b = bookByAbbrev(book);
		const chapter = Number(chapterRaw);
		if (!b || !Number.isInteger(chapter) || chapter < 1 || chapter > b.chapters) {
			throw error(400, 'Invalid book or chapter.');
		}
		const notes = await listNotes(user.id, { bookAbbrev: book, chapter });
		return json({ notes });
	}

	// The most recently updated notes, one page only, for the "Recent notes" list.
	if (exportRaw === null) return json({ notes: await listNotes(user.id) });

	// Every note, a page at a time, in an order no edit can change: `next` fetches the page
	// after (CC-003-01).
	const after = parseNotesCursor(cursorRaw);
	if (cursorRaw !== null && !after) throw error(400, 'Invalid cursor.');
	let rows;
	try {
		rows = await listNotesForExport(user.id, after);
	} catch (err) {
		// A cursor shaped like a timestamp can still name a moment that does not exist
		// (30 February, hour 99). Only Postgres knows for sure, so its refusal is the check.
		if (after && isBadCursorError(err)) throw error(400, 'Invalid cursor.');
		throw err;
	}
	const notes = rows.slice(0, NOTES_PAGE);
	const next = rows.length > NOTES_PAGE ? notesCursor(notes[notes.length - 1]) : null;
	return json({ notes, next });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`notes-write:${user.id}`, 120, 60_000)) {
		throw error(429, 'Too many note updates. Wait a moment and try again.');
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

	const { id, bookAbbrev, chapter, verseStart, verseEnd, bodyEnc, sourceAiModel } = body as Record<
		string,
		unknown
	>;
	if (
		typeof id !== 'string' ||
		typeof bookAbbrev !== 'string' ||
		typeof chapter !== 'number' ||
		typeof verseStart !== 'number' ||
		typeof verseEnd !== 'number' ||
		typeof bodyEnc !== 'string'
	) {
		throw error(400, 'Missing required note fields.');
	}
	if (sourceAiModel !== undefined && sourceAiModel !== null && !isValidAiModel(sourceAiModel)) {
		throw error(400, 'Invalid sourceAiModel.');
	}

	const saved = await upsertNote(user.id, {
		id,
		bookAbbrev,
		chapter,
		verseStart,
		verseEnd,
		bodyEnc,
		sourceAiModel: sourceAiModel ?? null
	});
	if (!saved) {
		throw error(400, 'Invalid note payload or envelope.');
	}
	return json({ note: saved }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	if (!allow(`notes-delete:${user.id}`, 30, 60_000)) {
		throw error(429, 'Too many requests. Wait a moment and try again.');
	}

	const id = url.searchParams.get('id');
	if (!isValidUuid(id)) {
		throw error(400, 'Invalid note id.');
	}
	const deleted = await deleteNote(user.id, id);
	if (!deleted) {
		throw error(404, 'Note not found.');
	}
	return json({ deleted: true });
};
