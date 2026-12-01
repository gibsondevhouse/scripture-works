import { afterAll, describe, expect, it } from 'vitest';
import { db } from './db.js';
import { writer } from './db-write.js';
import {
	NOTES_PAGE,
	QUEUE_LIMIT,
	listNotes,
	listNotesForExport,
	listTracking,
	notesCursor,
	parseNotesCursor,
	upsertNote,
	upsertTracking
} from './notes.js';
import { rangeFits, validPassage, versesIn } from './verse-bounds.js';

// Course Correction 003. Needs the local database (`npm run db:up`), like ownership.spec.ts.

const ENVELOPE = 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB';
const fixtureUsers: string[] = [];

async function visitor(): Promise<string> {
	const id = `test-user-${crypto.randomUUID()}`;
	fixtureUsers.push(id);
	await writer().query(
		`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'Visitor', $2, TRUE)`,
		[id, `${id}@example.test`]
	);
	return id;
}

afterAll(async () => {
	try {
		await writer().query('DELETE FROM "user" WHERE id = ANY($1::text[])', [fixtureUsers]);
	} finally {
		await writer().end();
		await db().end();
	}
});

describe('verse bounds (CC-003-06)', () => {
	it('knows how many verses a chapter has', async () => {
		expect(await versesIn('jo', 3)).toBe(36);
		expect(await versesIn('sl', 119)).toBe(176);
	});

	it('accepts real verses and the whole chapter, and nothing else', async () => {
		expect(await validPassage('jo', 3, 16, 16)).toBe(true);
		expect(await validPassage('jo', 3, 1, 36)).toBe(true);
		expect(await validPassage('jo', 3, 0, 0)).toBe(true);
		expect(await validPassage('jo', 3, 37, 37)).toBe(false);
		expect(await validPassage('gn', 1, 150, 150)).toBe(false);
		expect(await validPassage('jo', 3, 0, 5)).toBe(false);
		expect(await validPassage('jo', 3, 5, 4)).toBe(false);
		expect(await validPassage('jo', 22, 1, 1)).toBe(false);
	});

	it('falls back to the longest chapter when the count is unknown', () => {
		expect(rangeFits(null, 176, 176)).toBe(true);
		expect(rangeFits(null, 201, 201)).toBe(false);
		expect(rangeFits(10, 1.5, 2)).toBe(false);
	});

	it('refuses a note on a verse past the end of its chapter', async () => {
		const user = await visitor();
		const note = { id: crypto.randomUUID(), bookAbbrev: 'jo', chapter: 3, verseEnd: 40, bodyEnc: ENVELOPE };
		expect(await upsertNote(user, { ...note, verseStart: 40 })).toBeNull();
		expect(await upsertNote(user, { ...note, verseStart: 16, verseEnd: 16 })).not.toBeNull();
	});
});

describe('notes export paging (CC-003-01)', () => {
	// Inserted directly so the tests do not depend on the write rate limit or timing. Notes are
	// created in pairs that share a moment, so the id has to break the tie at a page boundary.
	async function manyNotes(user: string, total: number) {
		await writer().query(
			`INSERT INTO study_notes (id, user_id, book_abbrev, chapter, verse_start, verse_end, body_enc, created_at, updated_at)
			 SELECT gen_random_uuid(), $1, 'jo', 3, 16, 16, $2,
			        NOW() - ((g / 2) || ' seconds')::interval, NOW() - (g || ' seconds')::interval
			   FROM generate_series(1, $3) g`,
			[user, ENVELOPE, total]
		);
	}

	it('pages through every note without repeats or gaps', async () => {
		const user = await visitor();
		const total = NOTES_PAGE * 2 + 7;
		await manyNotes(user, total);
		const seen: string[] = [];
		let cursor: ReturnType<typeof parseNotesCursor> = null;
		let pages = 0;
		do {
			const rows = await listNotesForExport(user, cursor);
			const page = rows.slice(0, NOTES_PAGE);
			seen.push(...page.map((n) => n.id));
			cursor = rows.length > NOTES_PAGE ? parseNotesCursor(notesCursor(page[page.length - 1])) : null;
			if (rows.length > NOTES_PAGE) expect(cursor).not.toBeNull();
			pages += 1;
		} while (cursor);
		expect(pages).toBe(3);
		expect(seen).toHaveLength(total);
		expect(new Set(seen).size).toBe(total);
	});

	it('still returns a note that is edited before its page is fetched', async () => {
		const user = await visitor();
		const total = NOTES_PAGE + 7;
		await manyNotes(user, total);
		const first = await listNotesForExport(user);
		expect(first).toHaveLength(NOTES_PAGE + 1);
		const page1 = first.slice(0, NOTES_PAGE);

		// The oldest note is on the second page. Saving it now makes it the most recently updated.
		const { rows } = await writer().query<{ id: string }>(
			'SELECT id FROM study_notes WHERE user_id = $1 ORDER BY created_at, id LIMIT 1',
			[user]
		);
		const edited = rows[0].id;
		expect(page1.some((n) => n.id === edited)).toBe(false);
		const saved = await upsertNote(user, {
			id: edited,
			bookAbbrev: 'jo',
			chapter: 3,
			verseStart: 16,
			verseEnd: 16,
			bodyEnc: ENVELOPE
		});
		expect(saved).not.toBeNull();
		expect((await listNotes(user))[0].id).toBe(edited);

		const page2 = await listNotesForExport(user, parseNotesCursor(notesCursor(page1[page1.length - 1])));
		expect(page2).toHaveLength(7);
		expect(page2.some((n) => n.id === edited)).toBe(true);
		expect(new Set([...page1, ...page2].map((n) => n.id)).size).toBe(total);
	});

	it('keeps the recent list to one page, most recently updated first', async () => {
		const user = await visitor();
		await manyNotes(user, NOTES_PAGE + 3);
		const recent = await listNotes(user);
		expect(recent).toHaveLength(NOTES_PAGE);
		const stamps = recent.map((n) =>
			Date.parse(n.updatedAt.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
		);
		expect(stamps).toEqual([...stamps].sort((a, b) => b - a));
	});

	it('rejects a malformed cursor', () => {
		expect(parseNotesCursor('nope')).toBeNull();
		expect(parseNotesCursor("2026-11-30 10:00:00+00|'; DROP TABLE x")).toBeNull();
		expect(parseNotesCursor(null)).toBeNull();
	});
});

describe('Study Queue rows (CC-003-05)', () => {
	const verse = { bookAbbrev: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 };

	it('drops a verse set back to Unread with no priority', async () => {
		const user = await visitor();
		await upsertTracking(user, { ...verse, status: 'studying', priority: 'high' });
		expect(await listTracking(user)).toHaveLength(1);
		const reset = await upsertTracking(user, { ...verse, status: 'unread', priority: 'none' });
		expect(reset).toMatchObject({ status: 'unread', priority: 'none' });
		expect(await listTracking(user)).toEqual([]);
		const { rows } = await writer().query('SELECT 1 FROM passage_tracking WHERE user_id = $1', [user]);
		expect(rows).toHaveLength(0);
	});

	it('keeps a reset verse that still has tags', async () => {
		const user = await visitor();
		await upsertTracking(user, { ...verse, status: 'unread', priority: 'none', tagsEnc: ENVELOPE });
		expect(await listTracking(user)).toHaveLength(1);
	});

	it('asks for one row past the limit so the queue can say it was cut short', async () => {
		const user = await visitor();
		await writer().query(
			`INSERT INTO passage_tracking (id, user_id, book_abbrev, chapter, verse_start, verse_end, status, priority)
			 SELECT gen_random_uuid(), $1, 'sl', 119, g, g, 'studying', 'none' FROM generate_series(1, $2) g`,
			[user, QUEUE_LIMIT + 5]
		);
		expect(await listTracking(user)).toHaveLength(QUEUE_LIMIT + 1);
	});
});
