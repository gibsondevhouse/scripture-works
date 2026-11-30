// Per-visitor encrypted study notes and passage tracking (Subphase 3.4; PS-2, PS-10, PS-11, PS-24).
// All free text (body_enc, tags_enc) is stored and returned as sw1. ciphertext envelopes unchanged.

import { transaction, writer } from './db-write.js';
import { syncPlanItems, validateBookChapter } from './progress.js';
import { validateEncryptedEnvelope } from './vault.js';

export type TrackingStatus = 'unread' | 'reading' | 'studying' | 'revisit' | 'completed';
export type TrackingPriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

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

export function validatePassageRef(
	bookAbbrev: string,
	chapter: number,
	verseStart: number,
	verseEnd: number
): boolean {
	if (!validateBookChapter(bookAbbrev, chapter)) return false;
	return (
		Number.isInteger(verseStart) &&
		Number.isInteger(verseEnd) &&
		verseStart >= 0 &&
		verseStart <= 200 &&
		verseEnd >= verseStart &&
		verseEnd <= 200
	);
}

export async function listNotes(
	userId: string,
	filter?: { bookAbbrev: string; chapter: number }
): Promise<StudyNoteRow[]> {
	const pool = writer();
	const res = filter
		? await pool.query<{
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
				`SELECT id, book_abbrev, chapter, verse_start, verse_end, body_enc,
				        source_ai_model, created_at::text, updated_at::text
				   FROM study_notes
				  WHERE user_id = $1 AND book_abbrev = $2 AND chapter = $3
				  ORDER BY verse_start, updated_at DESC
				  LIMIT $4`,
				[userId, filter.bookAbbrev, filter.chapter, CHAPTER_NOTES_LIMIT]
			)
		: await pool.query<{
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
				`SELECT id, book_abbrev, chapter, verse_start, verse_end, body_enc,
				        source_ai_model, created_at::text, updated_at::text
				   FROM study_notes
				  WHERE user_id = $1
				  ORDER BY updated_at DESC
				  LIMIT 200`,
				[userId]
			);

	return res.rows.map((r) => ({
		id: r.id,
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		verseStart: r.verse_start,
		verseEnd: r.verse_end,
		bodyEnc: r.body_enc,
		sourceAiModel: r.source_ai_model,
		createdAt: r.created_at,
		updatedAt: r.updated_at
	}));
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
	if (!validatePassageRef(input.bookAbbrev, input.chapter, input.verseStart, input.verseEnd)) return null;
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
		   source_ai_model = EXCLUDED.source_ai_model,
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

export async function listTracking(userId: string): Promise<PassageTrackingRow[]> {
	const { rows } = await writer().query<{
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
		`SELECT pt.id, pt.book_abbrev, pt.chapter, pt.verse_start, pt.verse_end,
		        pt.status, pt.priority, pt.tags_enc, pt.updated_at::text
		   FROM passage_tracking pt
		   JOIN books b ON b.abbrev = pt.book_abbrev
		  WHERE pt.user_id = $1
		    AND (pt.verse_start > 0 OR pt.status IN ('studying', 'revisit') OR pt.priority <> 'none')
		  ORDER BY CASE pt.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
		           b.canonical_order, pt.chapter, pt.verse_start
		  LIMIT 250`,
		[userId]
	);
	return rows.map((r) => ({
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
	if (!validatePassageRef(input.bookAbbrev, input.chapter, input.verseStart, input.verseEnd)) return null;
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
