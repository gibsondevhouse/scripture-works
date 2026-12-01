// Per-visitor chapter reading progress (Subphase 1.5, Step 6; PS-2, PS-10, PS-11).
// Uses writer() only inside this server module.

import type pg from 'pg';
import { bookByAbbrev } from '#lib/bible.js';
import { transaction, writer } from './db-write.js';

export function validateBookChapter(bookAbbrev: string, chapter: number): boolean {
	const book = bookByAbbrev(bookAbbrev);
	if (!book) return false;
	return Number.isInteger(chapter) && chapter >= 1 && chapter <= book.chapters;
}

export async function getAllBookProgressCounts(userId: string): Promise<Record<string, number>> {
	const { rows } = await writer().query<{ book_abbrev: string; count: number }>(
		`SELECT book_abbrev, COUNT(*)::int AS count
		   FROM passage_tracking
		  WHERE user_id = $1
		    AND verse_start = 0
		    AND verse_end = 0
		    AND status = 'completed'
		  GROUP BY book_abbrev`,
		[userId]
	);
	const counts: Record<string, number> = {};
	for (const r of rows) counts[r.book_abbrev] = r.count;
	return counts;
}

export async function getBookProgress(userId: string, bookAbbrev: string): Promise<number[]> {
	if (!bookByAbbrev(bookAbbrev)) return [];
	const { rows } = await writer().query<{ chapter: number }>(
		`SELECT chapter
		   FROM passage_tracking
		  WHERE user_id = $1
		    AND book_abbrev = $2
		    AND verse_start = 0
		    AND verse_end = 0
		    AND status = 'completed'
		  ORDER BY chapter`,
		[userId, bookAbbrev]
	);
	return rows.map((r) => r.chapter);
}

/**
 * Marks a chapter read (or unread again) in every one of the visitor's plans that includes it.
 * A calendar can read a chapter twice, so each plan changes one reading: marking read completes
 * its first unread reading of the chapter; marking unread clears the one marked most recently.
 * Runs inside the caller's transaction, beside the change to its chapter-level tracking row.
 */
export async function syncPlanItems(
	client: pg.PoolClient,
	userId: string,
	bookAbbrev: string,
	chapter: number,
	read: boolean
): Promise<void> {
	await client.query(
		read
			? `UPDATE reading_plan_items i
			      SET completed_at = NOW()
			     FROM (SELECT DISTINCT ON (plan_id) id
			             FROM reading_plan_items
			            WHERE plan_id IN (SELECT id FROM reading_plans WHERE user_id = $1)
			              AND book_abbrev = $2
			              AND chapter = $3
			              AND completed_at IS NULL
			            ORDER BY plan_id, position) t
			    WHERE i.id = t.id`
			: `UPDATE reading_plan_items i
			      SET completed_at = NULL
			     FROM (SELECT DISTINCT ON (plan_id) id
			             FROM reading_plan_items
			            WHERE plan_id IN (SELECT id FROM reading_plans WHERE user_id = $1)
			              AND book_abbrev = $2
			              AND chapter = $3
			              AND completed_at IS NOT NULL
			            ORDER BY plan_id, completed_at DESC, position DESC) t
			    WHERE i.id = t.id`,
		[userId, bookAbbrev, chapter]
	);
}

/**
 * Reading progress lives in the chapter's verse 0–0 passage_tracking row, which the study queue
 * shares (status, priority, encrypted tags). Marking a chapter unread removes the row only when
 * nothing else is kept on it; otherwise it resets the status and keeps the priority and tags.
 */
export async function setChapterRead(
	userId: string,
	bookAbbrev: string,
	chapter: number,
	read: boolean
): Promise<void> {
	if (!validateBookChapter(bookAbbrev, chapter)) {
		throw new Error('Invalid book or chapter.');
	}

	await transaction(async (client) => {
		if (read) {
			await client.query(
				`INSERT INTO passage_tracking (user_id, book_abbrev, chapter, verse_start, verse_end, status, priority)
				 VALUES ($1, $2, $3, 0, 0, 'completed', 'none')
				 ON CONFLICT (user_id, book_abbrev, chapter, verse_start, verse_end)
				 DO UPDATE SET status = 'completed', updated_at = NOW()`,
				[userId, bookAbbrev, chapter]
			);
		} else {
			await client.query(
				`DELETE FROM passage_tracking
				  WHERE user_id = $1
				    AND book_abbrev = $2
				    AND chapter = $3
				    AND verse_start = 0
				    AND verse_end = 0
				    AND status = 'completed'
				    AND priority = 'none'
				    AND tags_enc IS NULL`,
				[userId, bookAbbrev, chapter]
			);
			await client.query(
				`UPDATE passage_tracking
				    SET status = 'unread', updated_at = NOW()
				  WHERE user_id = $1
				    AND book_abbrev = $2
				    AND chapter = $3
				    AND verse_start = 0
				    AND verse_end = 0
				    AND status = 'completed'`,
				[userId, bookAbbrev, chapter]
			);
		}
		await syncPlanItems(client, userId, bookAbbrev, chapter, read);
	});
}
