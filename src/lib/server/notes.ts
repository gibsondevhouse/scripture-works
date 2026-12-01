// Per-visitor encrypted study notes and passage tracking (Subphase 3.4; PS-2, PS-10, PS-11, PS-24).
// All free text (body_enc, tags_enc) is stored and returned as sw1. ciphertext envelopes unchanged.

import { transaction, writer } from './db-write.js';
import { syncPlanItems } from './progress.js';
import { validPassage } from './verse-bounds.js';
import { validateEncryptedEnvelope } from './vault.js';
import type { TrackingPriority, TrackingStatus } from '#lib/study/taxonomy.js';

export type { TrackingPriority, TrackingStatus };

export interface StudyNoteRow {
	id: string;
	bookAbbrev: string;
	chapter: number;
	verseStart: number;
	verseEnd: number;
	bodyEnc: string;
	sourceAiModel: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface PassageTrackingRow {
	id: string;
	bookAbbrev: string;
	chapter: number;
	verseStart: number;
	verseEnd: number;
	status: TrackingStatus;
	priority: TrackingPriority;
	tagsEnc: string | null;
	updatedAt: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_STATUSES = new Set<TrackingStatus>(['unread', 'reading', 'studying', 'revisit', 'completed']);
const VALID_PRIORITIES = new Set<TrackingPriority>(['urgent', 'high', 'medium', 'low', 'none']);
const AI_MODEL_RE = /^[a-z0-9._-]{1,64}$/;
/** Notes returned for one chapter at most; far more than a reader writes on one chapter. */
const CHAPTER_NOTES_LIMIT = 500;
/** Notes in one page: the recent list shows one page, the export pages through them all. */
export const NOTES_PAGE = 200;
/** Rows the Study Queue shows; the query asks for one more to tell the queue it was cut short. */
export const QUEUE_LIMIT = 250;
const CURSOR_RE =
	/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?[+-]\d{2}(?::\d{2})?)\|([0-9a-f-]{36})$/i;
/** Postgres codes for a date or time that has the right shape but cannot exist (30 February). */
const BAD_DATETIME_CODES = new Set(['22007', '22008', '22009']);

/**
 * A page boundary in the export: the last note's `created_at` and id. Neither ever changes, so
 * a note edited while the export is paging keeps its place and is not skipped.
 */
export function parseNotesCursor(raw: string | null): { createdAt: string; id: string } | null {
	const m = raw ? CURSOR_RE.exec(raw) : null;
	return m && isValidUuid(m[2]) ? { createdAt: m[1], id: m[2] } : null;
}

export function notesCursor(note: { createdAt: string; id: string }): string {
	return `${note.createdAt}|${note.id}`;
}

/** True when Postgres refused a cursor's timestamp: the caller's mistake, not a server fault. */
export function isBadCursorError(err: unknown): boolean {
	const code = (err as { code?: unknown } | null)?.code;
	return typeof code === 'string' && BAD_DATETIME_CODES.has(code);
}

export function isValidUuid(value: unknown): value is string {
	return typeof value === 'string' && UUID_RE.test(value);
}

export function isValidStatus(value: unknown): value is TrackingStatus {
	return typeof value === 'string' && VALID_STATUSES.has(value as TrackingStatus);
}

export function isValidPriority(value: unknown): value is TrackingPriority {
	return typeof value === 'string' && VALID_PRIORITIES.has(value as TrackingPriority);
}

/** The model id an AI-drafted note came from (e.g. gemini-2.5-flash), never free text. */
export function isValidAiModel(value: unknown): value is string {
	return typeof value === 'string' && AI_MODEL_RE.test(value);
}

type NoteQueryRow = {
	id: string;
	book_abbrev: string;
	chapter: number;
	verse_start: number;
	verse_end: number;
	body_enc: string;
	source_ai_model: string | null;
	created_at: string;
	updated_at: string;
};

function toNote(r: NoteQueryRow): StudyNoteRow {
	return {
		id: r.id,
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		verseStart: r.verse_start,
		verseEnd: r.verse_end,
		bodyEnc: r.body_enc,
		sourceAiModel: r.source_ai_model,
		createdAt: r.created_at,
		updatedAt: r.updated_at
	};
}

/** One chapter's notes, or the NOTES_PAGE most recently updated notes for the "Recent notes" list. */
export async function listNotes(
	userId: string,
	filter?: { bookAbbrev: string; chapter: number }
): Promise<StudyNoteRow[]> {
	const pool = writer();
	const res = filter
		? await pool.query<NoteQueryRow>(
				`SELECT id, book_abbrev, chapter, verse_start, verse_end, body_enc,
				        source_ai_model, created_at::text, updated_at::text
				   FROM study_notes
				  WHERE user_id = $1 AND book_abbrev = $2 AND chapter = $3
				  ORDER BY verse_start, updated_at DESC
				  LIMIT $4`,
				[userId, filter.bookAbbrev, filter.chapter, CHAPTER_NOTES_LIMIT]
			)
		: await pool.query<NoteQueryRow>(
				`SELECT id, book_abbrev, chapter, verse_start, verse_end, body_enc,
				        source_ai_model, created_at::text, updated_at::text
				   FROM study_notes
				  WHERE user_id = $1
				  ORDER BY updated_at DESC, id DESC
				  LIMIT $2`,
				[userId, NOTES_PAGE]
			);
	return res.rows.map(toNote);
}

/**
 * One page of every note, for the export (CC-003-01). Pages on `created_at` and id, which never
 * change: paging on `updated_at` would silently skip a note saved while the export was running,
 * because the save moves it above the cursor. A full page returns NOTES_PAGE + 1 rows when more
 * follow; the caller trims it and hands out a cursor.
 */
export async function listNotesForExport(
	userId: string,
	after?: { createdAt: string; id: string } | null
): Promise<StudyNoteRow[]> {
	const res = await writer().query<NoteQueryRow>(
		`SELECT id, book_abbrev, chapter, verse_start, verse_end, body_enc,
		        source_ai_model, created_at::text, updated_at::text
		   FROM study_notes
		  WHERE user_id = $1
		    AND ($2::timestamptz IS NULL OR (created_at, id) < ($2::timestamptz, $3::uuid))
		  ORDER BY created_at DESC, id DESC
		  LIMIT $4`,
		[userId, after?.createdAt ?? null, after?.id ?? null, NOTES_PAGE + 1]
	);
	return res.rows.map(toNote);
}

export async function upsertNote(
	userId: string,
	input: {
		id: string;
		bookAbbrev: string;
		chapter: number;
		verseStart: number;
		verseEnd: number;
		bodyEnc: string;
		sourceAiModel?: string | null;
	}
): Promise<StudyNoteRow | null> {
	if (!isValidUuid(input.id)) return null;
	if (!(await validPassage(input.bookAbbrev, input.chapter, input.verseStart, input.verseEnd))) return null;
	const bodyEnc = validateEncryptedEnvelope(input.bodyEnc, 65_536);
	if (!bodyEnc) return null;
	if (input.sourceAiModel != null && !isValidAiModel(input.sourceAiModel)) return null;

	// An id that belongs to another visitor matches ON CONFLICT (id) but fails the WHERE, so
	// nothing is written and no row comes back.
	const { rows } = await writer().query<{
		id: string;
		book_abbrev: string;
		chapter: number;
		verse_start: number;
		verse_end: number;
		body_enc: string;
		source_ai_model: string | null;
		created_at: string;
		updated_at: string;
	}>(
		`INSERT INTO study_notes (id, user_id, book_abbrev, chapter, verse_start, verse_end, body_enc, source_ai_model)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 ON CONFLICT (id) DO UPDATE SET
		   body_enc = EXCLUDED.body_enc,
		   source_ai_model = COALESCE(EXCLUDED.source_ai_model, study_notes.source_ai_model),
		   updated_at = NOW()
		 WHERE study_notes.user_id = $2
		 RETURNING id, book_abbrev, chapter, verse_start, verse_end, body_enc, source_ai_model, created_at::text, updated_at::text`,
		[
			input.id,
			userId,
			input.bookAbbrev,
			input.chapter,
			input.verseStart,
			input.verseEnd,
			bodyEnc,
			input.sourceAiModel ?? null
		]
	);

	const r = rows[0];
	if (!r) return null;
	return {
		id: r.id,
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		verseStart: r.verse_start,
		verseEnd: r.verse_end,
		bodyEnc: r.body_enc,
		sourceAiModel: r.source_ai_model,
		createdAt: r.created_at,
		updatedAt: r.updated_at
	};
}

export async function deleteNote(userId: string, noteId: string): Promise<boolean> {
	if (!isValidUuid(noteId)) return false;
	const res = await writer().query(`DELETE FROM study_notes WHERE id = $1 AND user_id = $2`, [
		noteId,
		userId
	]);
	return (res.rowCount ?? 0) > 0;
}

export async function listTracking(
	userId: string,
	filter?: { bookAbbrev: string; chapter: number }
): Promise<PassageTrackingRow[]> {
	type TrackingQueryRow = {
		id: string;
		book_abbrev: string;
		chapter: number;
		verse_start: number;
		verse_end: number;
		status: TrackingStatus;
		priority: TrackingPriority;
		tags_enc: string | null;
		updated_at: string;
	};
	const res = filter
		? await writer().query<TrackingQueryRow>(
				`SELECT pt.id, pt.book_abbrev, pt.chapter, pt.verse_start, pt.verse_end,
				        pt.status, pt.priority, pt.tags_enc, pt.updated_at::text
				   FROM passage_tracking pt
				  WHERE pt.user_id = $1 AND pt.book_abbrev = $2 AND pt.chapter = $3 AND pt.verse_start > 0
				  ORDER BY pt.verse_start, pt.updated_at DESC
				  LIMIT 250`,
				[userId, filter.bookAbbrev, filter.chapter]
			)
		: await writer().query<TrackingQueryRow>(
				`SELECT pt.id, pt.book_abbrev, pt.chapter, pt.verse_start, pt.verse_end,
				        pt.status, pt.priority, pt.tags_enc, pt.updated_at::text
				   FROM passage_tracking pt
				   JOIN books b ON b.abbrev = pt.book_abbrev
				  WHERE pt.user_id = $1
				    -- A verse set back to Unread with no priority or tags has left the queue (CC-003-05).
				    AND (pt.status IN ('studying', 'revisit') OR pt.priority <> 'none'
				         OR (pt.verse_start > 0 AND (pt.status <> 'unread' OR pt.tags_enc IS NOT NULL)))
				  ORDER BY CASE pt.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
				           b.canonical_order, pt.chapter, pt.verse_start
				  LIMIT $2`,
				[userId, QUEUE_LIMIT + 1]
			);
	return res.rows.map((r) => ({
		id: r.id,
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		verseStart: r.verse_start,
		verseEnd: r.verse_end,
		status: r.status,
		priority: r.priority,
		tagsEnc: r.tags_enc,
		updatedAt: r.updated_at
	}));
}

/**
 * Saves the status, priority and (optionally) encrypted tags of one passage. Rows are keyed by
 * the passage; the server assigns ids, so a client can never pick one that collides with another
 * visitor's row. `tagsEnc` left out keeps the stored tags; `null` clears them.
 *
 * verse 0–0 is the whole chapter, the same row reading progress uses: setting it to or from
 * 'completed' marks the chapter read or unread in the visitor's plans too, as progress.ts does.
 */
export async function upsertTracking(
	userId: string,
	input: {
		bookAbbrev: string;
		chapter: number;
		verseStart: number;
		verseEnd: number;
		status: TrackingStatus;
		priority: TrackingPriority;
		tagsEnc?: string | null;
	}
): Promise<PassageTrackingRow | null> {
	if (!(await validPassage(input.bookAbbrev, input.chapter, input.verseStart, input.verseEnd))) return null;
	if (!isValidStatus(input.status) || !isValidPriority(input.priority)) return null;
	const setTags = input.tagsEnc !== undefined;
	const tagsEnc = input.tagsEnc == null ? null : validateEncryptedEnvelope(input.tagsEnc, 4096);
	if (input.tagsEnc != null && !tagsEnc) return null;
	const wholeChapter = input.verseStart === 0 && input.verseEnd === 0;

	const r = await transaction(async (client) => {
		const { rows } = await client.query<{
			id: string;
			book_abbrev: string;
			chapter: number;
			verse_start: number;
			verse_end: number;
			status: TrackingStatus;
			priority: TrackingPriority;
			tags_enc: string | null;
			updated_at: string;
		}>(
			`INSERT INTO passage_tracking (id, user_id, book_abbrev, chapter, verse_start, verse_end, status, priority, tags_enc)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
			 ON CONFLICT (user_id, book_abbrev, chapter, verse_start, verse_end)
			 DO UPDATE SET
			   status = EXCLUDED.status,
			   priority = EXCLUDED.priority,
			   tags_enc = CASE WHEN $10::boolean THEN EXCLUDED.tags_enc ELSE passage_tracking.tags_enc END,
			   updated_at = NOW()
			 RETURNING id, book_abbrev, chapter, verse_start, verse_end, status, priority, tags_enc, updated_at::text`,
			[
				crypto.randomUUID(),
				userId,
				input.bookAbbrev,
				input.chapter,
				input.verseStart,
				input.verseEnd,
				input.status,
				input.priority,
				tagsEnc,
				setTags
			]
		);
		if (wholeChapter) {
			await syncPlanItems(client, userId, input.bookAbbrev, input.chapter, input.status === 'completed');
		} else if (rows[0]?.status === 'unread' && rows[0].priority === 'none' && rows[0].tags_enc === null) {
			// A verse set back to nothing is not kept: it would only sit in the queue (CC-003-05).
			await client.query('DELETE FROM passage_tracking WHERE id = $1 AND user_id = $2', [rows[0].id, userId]);
		}
		return rows[0];
	});

	if (!r) return null;
	return {
		id: r.id,
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		verseStart: r.verse_start,
		verseEnd: r.verse_end,
		status: r.status,
		priority: r.priority,
		tagsEnc: r.tags_enc,
		updatedAt: r.updated_at
	};
}
