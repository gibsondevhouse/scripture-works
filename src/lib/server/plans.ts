// Per-visitor reading plans: several at once, from the library or built by hand (Phase 3;
// PS-2, PS-10, PS-24). Every query is scoped by user_id; a plan id alone never reaches a row.
// Titles arrive and leave as sw1. envelopes (title_enc); the server never sees them in clear.

import { bible, bookByAbbrev } from '#lib/bible.js';
import { templateById } from '#lib/plans/catalog.js';
import {
	EVERY_DAY,
	MAX_PER_DAY,
	MAX_READING_DAYS,
	buildSchedule,
	daysBetween,
	isIsoDate,
	isValidPlanOrder,
	isValidReadDays,
	orderedChapters,
	readingDates,
	rebalanceDates,
	spread,
	type FixedDays,
	type Pace,
	type PlanOrder
} from '#lib/plans/schedule.js';
import {
	TODAY_LIMIT,
	type PlanDetail,
	type PlanItem,
	type PlanSchedule,
	type PlanStatus,
	type PlanSummary
} from '#lib/plans/types.js';
import type pg from 'pg';
import { transaction, writer } from './db-write.js';
import { isValidUuid } from './notes.js';
import { validateEncryptedEnvelope } from './vault.js';

/** Plans one visitor may keep at once, finished ones included. */
export const MAX_PLANS = 50;

export function isValidPlanId(value: unknown): value is string {
	return isValidUuid(value);
}

/** The server's date, unless the browser's own date is within a day of it (time zones). */
export function resolveToday(clientToday: unknown, now = new Date()): string {
	const server = now.toISOString().slice(0, 10);
	if (isIsoDate(clientToday) && Math.abs(daysBetween(server, clientToday)) <= 1) return clientToday;
	return server;
}

// ---------------------------------------------------------------------------------------------
// Creating a plan
// ---------------------------------------------------------------------------------------------

export interface NewPlan {
	id: string;
	templateId: string | null;
	books: string[];
	order: PlanOrder;
	startDate: string;
	pace: Pace;
	readDays: number;
	titleEnc: string | null;
	/** Leave chapters read before the plan unread in it, instead of counting them (the default). */
	fresh: boolean;
	/** A library calendar's fixed days, which take the place of books, order and pace. */
	schedule?: FixedDays;
}

/** Checks a pace from a create request against the plan's start. Returns the pace or a message. */
function parsePace(value: unknown, startDate: string): Pace | string {
	const pace = value as Record<string, unknown> | undefined;
	if (
		pace?.kind === 'days' &&
		Number.isInteger(pace.days) &&
		(pace.days as number) >= 1 &&
		(pace.days as number) <= MAX_READING_DAYS
	) {
		return { kind: 'days', days: pace.days as number };
	}
	if (
		pace?.kind === 'perDay' &&
		Number.isInteger(pace.perDay) &&
		(pace.perDay as number) >= 1 &&
		(pace.perDay as number) <= MAX_PER_DAY
	) {
		return { kind: 'perDay', perDay: pace.perDay as number };
	}
	if (pace?.kind === 'end' && isIsoDate(pace.endDate)) {
		const span = daysBetween(startDate, pace.endDate);
		if (span < 0) return 'The finish date is before the start.';
		if (span > MAX_READING_DAYS * 2) return 'Choose a finish date within three years.';
		return { kind: 'end', endDate: pace.endDate };
	}
	return 'Invalid pace.';
}

/** Checks a create request. Returns the plan, or a message saying what is wrong. */
export function parseNewPlan(body: unknown, today: string): NewPlan | string {
	if (!body || typeof body !== 'object') return 'Invalid request body.';
	const b = body as Record<string, unknown>;

	if (!isValidPlanId(b.id)) return 'Invalid plan id.';
	const startDate = b.startDate === undefined ? today : b.startDate;
	if (!isIsoDate(startDate)) return 'Invalid start date.';
	if (daysBetween(today, startDate) < -1 || daysBetween(today, startDate) > 366)
		return 'Start the plan within the next year.';
	const readDays = b.readDays === undefined ? EVERY_DAY : b.readDays;
	if (!isValidReadDays(readDays)) return 'Choose at least one reading day.';

	let titleEnc: string | null = null;
	if (b.titleEnc !== undefined && b.titleEnc !== null) {
		titleEnc = validateEncryptedEnvelope(b.titleEnc, 4096);
		if (!titleEnc) return 'Invalid encrypted title.';
	}

	if (b.fresh !== undefined && typeof b.fresh !== 'boolean') return 'Invalid request body.';
	const fresh = b.fresh === true;

	if (b.templateId !== undefined && b.templateId !== null) {
		const template = typeof b.templateId === 'string' ? templateById(b.templateId) : undefined;
		if (!template) return 'Unknown library plan.';
		// A library plan keeps its books and order; its length can be the reader's own.
		const pace =
			b.pace === undefined ? { kind: 'days' as const, days: template.days } : parsePace(b.pace, startDate);
		if (typeof pace === 'string') return pace;
		return {
			id: b.id,
			templateId: template.id,
			books: template.books,
			order: template.order,
			startDate,
			pace,
			readDays,
			titleEnc,
			fresh,
			...(template.schedule ? { schedule: template.schedule } : {})
		};
	}

	if (!Array.isArray(b.books) || b.books.length === 0) return 'Choose at least one book.';
	if (b.books.length > bible.length || !b.books.every((a) => typeof a === 'string' && bookByAbbrev(a)))
		return 'Unknown book in plan.';
	if (!isValidPlanOrder(b.order)) return 'Invalid order.';

	const parsed = parsePace(b.pace, startDate);
	if (typeof parsed === 'string') return parsed;

	return {
		id: b.id,
		templateId: null,
		books: [...new Set(b.books as string[])],
		order: b.order,
		startDate,
		pace: parsed,
		readDays,
		titleEnc,
		fresh
	};
}

export async function createPlan(
	userId: string,
	plan: NewPlan
): Promise<{ id: string; totalCount: number } | string> {
	const schedule = plan.schedule
		? buildSchedule({ days: plan.schedule, startDate: plan.startDate, readDays: plan.readDays })
		: buildSchedule({
				chapters: orderedChapters(plan.books, plan.order),
				startDate: plan.startDate,
				pace: plan.pace,
				readDays: plan.readDays
			});
	if (!schedule) return 'Those dates leave no reading day.';

	return transaction(async (client) => {
		const owned = await client.query<{ n: number }>(
			`SELECT COUNT(*)::int AS n FROM reading_plans WHERE user_id = $1`,
			[userId]
		);
		if (owned.rows[0].n >= MAX_PLANS) {
			return `You have ${MAX_PLANS} plans. Delete one to start another.`;
		}

		const inserted = await client.query<{ id: string }>(
			`INSERT INTO reading_plans
			     (id, user_id, title_enc, plan_type, template_id, start_date, target_end_date,
			      daily_chapter_target, include_apocrypha, status, read_days)
			 VALUES ($1, $2, $3, $4, $5, $6::date, $7::date, $8, FALSE, 'active', $9)
			 ON CONFLICT (id) DO NOTHING
			 RETURNING id`,
			[
				plan.id,
				userId,
				plan.titleEnc,
				plan.order,
				plan.templateId,
				schedule.startDate,
				schedule.endDate,
				schedule.dailyTarget,
				plan.readDays
			]
		);
		if (inserted.rowCount === 0) return 'That plan already exists.';

		await client.query(
			`INSERT INTO reading_plan_items (plan_id, scheduled_date, book_abbrev, chapter, position)
			 SELECT $1, d::date, b, c, p
			   FROM unnest($2::text[], $3::text[], $4::int[], $5::int[]) AS t(d, b, c, p)`,
			[
				plan.id,
				schedule.items.map((i) => i.scheduledDate),
				schedule.items.map((i) => i.bookAbbrev),
				schedule.items.map((i) => i.chapter),
				schedule.items.map((_, i) => i)
			]
		);

		if (plan.fresh) return { id: plan.id, totalCount: schedule.items.length };

		// Chapters the reader has already marked read count toward the new plan: the first time
		// the plan reads each one (a calendar can read a chapter twice).
		await client.query(
			`UPDATE reading_plan_items i
			    SET completed_at = pt.updated_at
			   FROM passage_tracking pt,
			        (SELECT DISTINCT ON (book_abbrev, chapter) id
			           FROM reading_plan_items
			          WHERE plan_id = $1
			          ORDER BY book_abbrev, chapter, position) first
			  WHERE i.plan_id = $1
			    AND i.id = first.id
			    AND pt.user_id = $2
			    AND pt.book_abbrev = i.book_abbrev
			    AND pt.chapter = i.chapter
			    AND pt.verse_start = 0
			    AND pt.verse_end = 0
			    AND pt.status = 'completed'`,
			[plan.id, userId]
		);

		return { id: plan.id, totalCount: schedule.items.length };
	});
}

// ---------------------------------------------------------------------------------------------
// Reading plans back
// ---------------------------------------------------------------------------------------------

const canonIndex = new Map(bible.map((b, i) => [b.abbrev, i]));

interface PlanRow {
	id: string;
	template_id: string | null;
	plan_type: PlanOrder;
	title_enc: string | null;
	status: PlanStatus;
	start_date: string;
	target_end_date: string;
	read_days: number;
	daily_chapter_target: number;
	created_at: Date;
	total_count: number;
	completed_count: number;
	overdue_count: number;
	total_days: number;
	days_elapsed: number;
	next_date: string | null;
	books: string[];
}

const SUMMARY_SQL = `
	SELECT p.id, p.template_id, p.plan_type, p.title_enc, p.status,
	       p.start_date::text, p.target_end_date::text, p.read_days, p.daily_chapter_target, p.created_at,
	       COUNT(i.id)::int AS total_count,
	       COUNT(i.completed_at)::int AS completed_count,
	       COUNT(i.id) FILTER (WHERE i.completed_at IS NULL AND i.scheduled_date < $2::date)::int AS overdue_count,
	       COUNT(DISTINCT i.scheduled_date)::int AS total_days,
	       COUNT(DISTINCT i.scheduled_date) FILTER (WHERE i.scheduled_date <= $2::date)::int AS days_elapsed,
	       (MIN(i.scheduled_date) FILTER (WHERE i.completed_at IS NULL))::text AS next_date,
	       COALESCE(ARRAY_AGG(DISTINCT i.book_abbrev) FILTER (WHERE i.id IS NOT NULL), '{}') AS books
	  FROM reading_plans p
	  LEFT JOIN reading_plan_items i ON i.plan_id = p.id
	 WHERE p.user_id = $1`;

interface TodayList {
	items: PlanItem[];
	more: number;
}
const NOTHING_TODAY: TodayList = { items: [], more: 0 };

function toSummary(row: PlanRow, today: TodayList): PlanSummary {
	return {
		id: row.id,
		templateId: row.template_id,
		order: row.plan_type,
		titleEnc: row.title_enc,
		status: row.status,
		startDate: row.start_date,
		targetEndDate: row.target_end_date,
		readDays: row.read_days,
		dailyChapterTarget: row.daily_chapter_target,
		totalCount: row.total_count,
		completedCount: row.completed_count,
		overdueCount: row.overdue_count,
		totalDays: row.total_days,
		daysElapsed: row.days_elapsed,
		nextDate: row.next_date,
		books: [...row.books].sort((a, b) => (canonIndex.get(a) ?? 0) - (canonIndex.get(b) ?? 0)),
		today: today.items,
		todayMore: today.more,
		createdAt: row.created_at.toISOString()
	};
}

interface ItemRow {
	plan_id: string;
	book_abbrev: string;
	chapter: number;
	scheduled_date: string;
	completed: boolean;
}

function toItem(r: ItemRow): PlanItem {
	return {
		bookAbbrev: r.book_abbrev,
		chapter: r.chapter,
		scheduledDate: r.scheduled_date,
		completed: r.completed
	};
}

/**
 * Today's chapters for the given plans: due today, plus anything earlier still unread. A plan far
 * behind lists its first TODAY_LIMIT and counts the rest, so the screen can say how many it left out.
 */
async function todayItems(userId: string, planIds: string[], today: string): Promise<Map<string, TodayList>> {
	const lists = new Map<string, TodayList>();
	if (planIds.length === 0) return lists;
	const { rows } = await writer().query<ItemRow & { due: number }>(
		`SELECT plan_id, book_abbrev, chapter, scheduled_date, completed, due
		   FROM (SELECT i.plan_id, i.book_abbrev, i.chapter, i.scheduled_date::text,
		                (i.completed_at IS NOT NULL) AS completed,
		                ROW_NUMBER() OVER (PARTITION BY i.plan_id ORDER BY i.position) AS rn,
		                COUNT(*) OVER (PARTITION BY i.plan_id)::int AS due
		           FROM reading_plan_items i
		           JOIN reading_plans p ON p.id = i.plan_id
		          WHERE p.user_id = $1
		            AND i.plan_id = ANY($2::uuid[])
		            AND (i.scheduled_date = $3::date OR (i.scheduled_date < $3::date AND i.completed_at IS NULL))) t
		  WHERE rn <= $4
		  ORDER BY plan_id, rn`,
		[userId, planIds, today, TODAY_LIMIT]
	);
	for (const id of planIds) lists.set(id, { items: [], more: 0 });
	for (const r of rows) {
		const list = lists.get(r.plan_id);
		if (!list) continue;
		list.items.push(toItem(r));
		list.more = Math.max(0, r.due - TODAY_LIMIT);
	}
	return lists;
}

export async function listPlans(userId: string, today: string): Promise<PlanSummary[]> {
	const { rows } = await writer().query<PlanRow>(
		`${SUMMARY_SQL} GROUP BY p.id ORDER BY p.created_at DESC LIMIT $3`,
		[userId, today, MAX_PLANS]
	);
	const active = rows.filter((r) => r.status === 'active').map((r) => r.id);
	const items = await todayItems(userId, active, today);
	return rows.map((r) => toSummary(r, items.get(r.id) ?? NOTHING_TODAY));
}

export async function getPlan(userId: string, planId: string, today: string): Promise<PlanDetail | null> {
	const { rows } = await writer().query<PlanRow>(`${SUMMARY_SQL} AND p.id = $3 GROUP BY p.id`, [
		userId,
		today,
		planId
	]);
	const row = rows[0];
	if (!row) return null;

	const pool = writer();
	const [items, counts, upcoming] = await Promise.all([
		todayItems(userId, [planId], today),
		pool.query<{ book_abbrev: string; read: number; total: number; first_unread: number | null }>(
			`SELECT i.book_abbrev, COUNT(i.completed_at)::int AS read, COUNT(*)::int AS total,
			        MIN(i.chapter) FILTER (WHERE i.completed_at IS NULL) AS first_unread
			   FROM reading_plan_items i
			   JOIN reading_plans p ON p.id = i.plan_id
			  WHERE p.user_id = $1 AND i.plan_id = $2
			  GROUP BY i.book_abbrev`,
			[userId, planId]
		),
		pool.query<ItemRow>(
			`SELECT i.plan_id, i.book_abbrev, i.chapter, i.scheduled_date::text, (i.completed_at IS NOT NULL) AS completed
			   FROM reading_plan_items i
			   JOIN reading_plans p ON p.id = i.plan_id
			  WHERE p.user_id = $1 AND i.plan_id = $2
			    AND i.scheduled_date IN (
			          SELECT DISTINCT scheduled_date FROM reading_plan_items
			           WHERE plan_id = $2 AND scheduled_date > $3::date
			           ORDER BY scheduled_date LIMIT 6)
			  ORDER BY i.position`,
			[userId, planId, today]
		)
	]);

	const bookCounts: PlanDetail['bookCounts'] = {};
	for (const r of counts.rows) {
		bookCounts[r.book_abbrev] = { read: r.read, total: r.total, firstUnread: r.first_unread };
	}
	return {
		...toSummary(row, row.status === 'active' ? (items.get(planId) ?? NOTHING_TODAY) : NOTHING_TODAY),
		bookCounts,
		upcoming: upcoming.rows.map(toItem)
	};
}

/** Every reading day of the plan, past and to come, with what was read. Null when it is not theirs. */
export async function getPlanSchedule(userId: string, planId: string): Promise<PlanSchedule | null> {
	const { rows } = await writer().query<ItemRow>(
		`SELECT i.plan_id, i.book_abbrev, i.chapter, i.scheduled_date::text, (i.completed_at IS NOT NULL) AS completed
		   FROM reading_plan_items i
		   JOIN reading_plans p ON p.id = i.plan_id
		  WHERE p.user_id = $1 AND i.plan_id = $2
		  ORDER BY i.scheduled_date, i.position`,
		[userId, planId]
	);
	if (rows.length === 0) {
		const owned = await writer().query(`SELECT 1 FROM reading_plans WHERE user_id = $1 AND id = $2`, [
			userId,
			planId
		]);
		return owned.rowCount ? { days: [] } : null;
	}
	const days: PlanSchedule['days'] = [];
	for (const r of rows) {
		const last = days.at(-1);
		if (last && last.date === r.scheduled_date) last.items.push(toItem(r));
		else days.push({ date: r.scheduled_date, items: [toItem(r)] });
	}
	return { days };
}

// ---------------------------------------------------------------------------------------------
// Changing a plan
// ---------------------------------------------------------------------------------------------

export interface ScheduleChange {
	readDays: number;
	endDate: string;
}

/** Checks a request to change a plan's reading days and finish date. */
export function parseScheduleChange(value: unknown, today: string): ScheduleChange | string {
	if (!value || typeof value !== 'object') return 'Invalid schedule.';
	const v = value as Record<string, unknown>;
	if (!isValidReadDays(v.readDays)) return 'Choose at least one reading day.';
	if (!isIsoDate(v.endDate)) return 'Invalid finish date.';
	if (daysBetween(today, v.endDate) < 0) return 'Choose a finish date from today on.';
	if (daysBetween(today, v.endDate) > MAX_READING_DAYS * 2) return 'Choose a finish date within three years.';
	return { readDays: v.readDays, endDate: v.endDate };
}

/**
 * New reading days and finish date. The unread chapters are laid out again, in plan order, from
 * today (or the start, if that is later) through the finish date; what has been read is untouched.
 */
export async function reschedulePlan(
	userId: string,
	planId: string,
	today: string,
	change: ScheduleChange
): Promise<{ rescheduled: number; targetEndDate: string } | string | null> {
	return transaction((client) => rescheduleWith(client, userId, planId, today, change));
}

/** reschedulePlan inside the caller's transaction. Every refusal comes before any write. */
async function rescheduleWith(
	client: pg.PoolClient,
	userId: string,
	planId: string,
	today: string,
	change: ScheduleChange
): Promise<{ rescheduled: number; targetEndDate: string } | string | null> {
	const planRes = await client.query<{ start_date: string; target_end_date: string }>(
		`SELECT start_date::text, target_end_date::text FROM reading_plans WHERE user_id = $1 AND id = $2 FOR UPDATE`,
		[userId, planId]
	);
	const plan = planRes.rows[0];
	if (!plan) return null;

	const unread = await client.query<{ id: string }>(
		`SELECT id FROM reading_plan_items WHERE plan_id = $1 AND completed_at IS NULL ORDER BY position`,
		[planId]
	);
	const from = plan.start_date > today ? plan.start_date : today;
	if (change.endDate < from) return 'The finish date is before the plan starts.';

	if (unread.rows.length === 0) {
		// Everything is read, so the plan finished where it stands; only its reading days change.
		await client.query(`UPDATE reading_plans SET read_days = $3 WHERE user_id = $1 AND id = $2`, [
			userId,
			planId,
			change.readDays
		]);
		return { rescheduled: 0, targetEndDate: plan.target_end_date };
	}

	const days = readingDates(from, change.readDays, { end: change.endDate });
	if (days.length === 0) return 'Those dates leave no reading day.';
	const perDay = Math.ceil(unread.rows.length / days.length);
	if (perDay > MAX_PER_DAY) {
		return `That asks for ${perDay} chapters a reading day. Choose a later finish date or more days.`;
	}

	const dates = spread(unread.rows.length, days);
	await client.query(
		`UPDATE reading_plan_items i
		    SET scheduled_date = t.d::date
		   FROM unnest($1::uuid[], $2::text[]) AS t(id, d)
		  WHERE i.id = t.id AND i.plan_id = $3`,
		[unread.rows.map((r) => r.id), dates, planId]
	);
	const targetEndDate = dates.at(-1)!;
	await client.query(
		`UPDATE reading_plans
		    SET read_days = $3, target_end_date = $4::date, daily_chapter_target = $5
		  WHERE user_id = $1 AND id = $2`,
		[userId, planId, change.readDays, targetEndDate, perDay]
	);
	return { rescheduled: unread.rows.length, targetEndDate };
}

/** Thrown inside updatePlan's transaction so a refused change rolls back the ones before it. */
class PlanChangeRefused extends Error {}

export interface PlanPatch {
	status?: PlanStatus;
	/** With status 'active': spread the days missed while paused from today on. */
	rebalance?: boolean;
	/** Left out keeps the title; null clears it. An sw1. envelope, already checked. */
	titleEnc?: string | null;
	schedule?: ScheduleChange;
}

/**
 * Applies every change to one plan in a single transaction: all of them, or none if any is
 * refused. Null when the plan is not the visitor's; a string says why a change was refused.
 */
export async function updatePlan(
	userId: string,
	planId: string,
	today: string,
	patch: PlanPatch
): Promise<{ schedule?: { rescheduled: number; targetEndDate: string } } | string | null> {
	try {
		return await transaction(async (client) => {
			const owned = await client.query(
				`SELECT 1 FROM reading_plans WHERE user_id = $1 AND id = $2 FOR UPDATE`,
				[userId, planId]
			);
			if (!owned.rowCount) return null;

			if (patch.status !== undefined) {
				await client.query(`UPDATE reading_plans SET status = $3 WHERE user_id = $1 AND id = $2`, [
					userId,
					planId,
					patch.status
				]);
				if (patch.status === 'active' && patch.rebalance === true) {
					await rebalanceWith(client, userId, planId, today);
				}
			}
			if (patch.titleEnc !== undefined) {
				await client.query(`UPDATE reading_plans SET title_enc = $3 WHERE user_id = $1 AND id = $2`, [
					userId,
					planId,
					patch.titleEnc
				]);
			}
			if (patch.schedule) {
				const result = await rescheduleWith(client, userId, planId, today, patch.schedule);
				if (typeof result === 'string') throw new PlanChangeRefused(result);
				if (result) return { schedule: result };
			}
			return {};
		});
	} catch (err) {
		if (err instanceof PlanChangeRefused) return err.message;
		throw err;
	}
}

export function isValidPlanStatus(value: unknown): value is PlanStatus {
	return value === 'active' || value === 'paused';
}

/** Removes the plan and its schedule. Chapters marked read stay read (passage_tracking). */
export async function deletePlan(userId: string, planId: string): Promise<boolean> {
	const res = await writer().query(`DELETE FROM reading_plans WHERE user_id = $1 AND id = $2`, [
		userId,
		planId
	]);
	return (res.rowCount ?? 0) > 0;
}

/**
 * Zero-guilt rebalance (Subphase 3.3): spreads the plan's unread chapters from today through its
 * finish date on its reading days, without touching what has been read.
 */
export async function rebalancePlan(
	userId: string,
	planId: string,
	today: string
): Promise<{ rescheduled: number; targetEndDate: string } | null> {
	return transaction((client) => rebalanceWith(client, userId, planId, today));
}

/** rebalancePlan inside the caller's transaction. */
async function rebalanceWith(
	client: pg.PoolClient,
	userId: string,
	planId: string,
	today: string
): Promise<{ rescheduled: number; targetEndDate: string } | null> {
	const planRes = await client.query<{
		target_end_date: string;
		read_days: number;
		daily_chapter_target: number;
	}>(
		`SELECT target_end_date::text, read_days, daily_chapter_target
		   FROM reading_plans
		  WHERE user_id = $1 AND id = $2
		  FOR UPDATE`,
		[userId, planId]
	);
	const plan = planRes.rows[0];
	if (!plan) return null;

	const unread = await client.query<{ id: string }>(
		`SELECT id FROM reading_plan_items
		  WHERE plan_id = $1 AND completed_at IS NULL
		  ORDER BY position`,
		[planId]
	);
	if (unread.rows.length === 0) return { rescheduled: 0, targetEndDate: plan.target_end_date };

	const dates = rebalanceDates(
		unread.rows.length,
		today,
		plan.target_end_date,
		plan.read_days,
		plan.daily_chapter_target
	);
	await client.query(
		`UPDATE reading_plan_items i
		    SET scheduled_date = t.d::date
		   FROM unnest($1::uuid[], $2::text[]) AS t(id, d)
		  WHERE i.id = t.id AND i.plan_id = $3`,
		[unread.rows.map((r) => r.id), dates, planId]
	);
	const end = dates.at(-1)!;
	const targetEndDate = end > plan.target_end_date ? end : plan.target_end_date;
	await client.query(`UPDATE reading_plans SET target_end_date = $3::date WHERE user_id = $1 AND id = $2`, [
		userId,
		planId,
		targetEndDate
	]);
	return { rescheduled: unread.rows.length, targetEndDate };
}
