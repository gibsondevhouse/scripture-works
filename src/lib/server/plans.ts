// Per-visitor reading plan generator and active plan queries (Subphase 1.5, Step 6; PS-2, PS-24).
// Plan titles stay NULL until Subphase 1.6 adds client-side encryption; UI derives the label from plan_type.

import { bible } from '#lib/bible.js';
import { CHRONOLOGICAL_RUNS } from './chronological-order.js';
import { transaction, writer } from './db-write.js';

export type PlanType = 'canonical' | 'chronological' | 'balanced';

export interface ScheduledChapter {
	scheduledDate: string;
	bookAbbrev: string;
	chapter: number;
}

export interface ActivePlanSummary {
	id: string;
	planType: PlanType;
	startDate: string;
	targetEndDate: string;
	dailyChapterTarget: number;
	completedCount: number;
	totalCount: number;
	overdueCount: number;
	otCompleted: number;
	ntCompleted: number;
	bookCounts: Record<string, number>;
	todayItems: Array<{
		bookAbbrev: string;
		chapter: number;
		scheduledDate: string;
		completed: boolean;
	}>;
}

const VALID_PLAN_TYPES = new Set<PlanType>(['canonical', 'chronological', 'balanced']);

export function isValidPlanType(value: unknown): value is PlanType {
	return typeof value === 'string' && VALID_PLAN_TYPES.has(value as PlanType);
}

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number): Date {
	const d = new Date(base.getTime());
	d.setUTCDate(d.getUTCDate() + days);
	return d;
}

/** All 1,189 chapters in historical order (Theographic, CC BY-SA 4.0; see chronological-order.ts). */
export function chronologicalChapters(): Array<{ bookAbbrev: string; chapter: number }> {
	const list: Array<{ bookAbbrev: string; chapter: number }> = [];
	for (const [bookAbbrev, first, last] of CHRONOLOGICAL_RUNS) {
		for (let chapter = first; chapter <= last; chapter++) list.push({ bookAbbrev, chapter });
	}
	return list;
}

async function orderedChapters(planType: PlanType): Promise<Array<{ bookAbbrev: string; chapter: number }>> {
	if (planType === 'canonical') {
		const list: Array<{ bookAbbrev: string; chapter: number }> = [];
		for (const book of bible) {
			for (let ch = 1; ch <= book.chapters; ch++) {
				list.push({ bookAbbrev: book.abbrev, chapter: ch });
			}
		}
		return list;
	}

	if (planType === 'chronological') return chronologicalChapters();

	// Balanced: interleave OT (929 chapters) and NT (260 chapters) proportionally (~3.57 OT per 1 NT).
	const ot: Array<{ bookAbbrev: string; chapter: number }> = [];
	const nt: Array<{ bookAbbrev: string; chapter: number }> = [];
	for (const book of bible) {
		const target = book.testament === 'OT' ? ot : nt;
		for (let ch = 1; ch <= book.chapters; ch++) {
			target.push({ bookAbbrev: book.abbrev, chapter: ch });
		}
	}
	const list: Array<{ bookAbbrev: string; chapter: number }> = [];
	let oi = 0;
	let ni = 0;
	while (oi < ot.length || ni < nt.length) {
		for (let k = 0; k < 3 && oi < ot.length; k++) list.push(ot[oi++]);
		if (ni < nt.length) list.push(nt[ni++]);
	}
	return list;
}

export async function generatePlanSchedule(
	planType: PlanType,
	startDateStr: string,
	targetEndDateStr: string
): Promise<{ items: ScheduledChapter[]; dailyTarget: number }> {
	const start = new Date(`${startDateStr}T00:00:00Z`);
	const end = new Date(`${targetEndDateStr}T00:00:00Z`);
	const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
	const chapters = await orderedChapters(planType);
	const items: ScheduledChapter[] = chapters.map((ch, idx) => {
		const dayOffset = Math.min(totalDays - 1, Math.floor((idx * totalDays) / chapters.length));
		return {
			scheduledDate: isoDate(addDays(start, dayOffset)),
			bookAbbrev: ch.bookAbbrev,
			chapter: ch.chapter
		};
	});
	return {
		items,
		dailyTarget: Math.max(1, Math.round(chapters.length / totalDays))
	};
}

export async function startPlan(
	userId: string,
	planType: PlanType,
	startDateStr?: string,
	targetEndDateStr?: string
): Promise<{ id: string; totalCount: number }> {
	const today = new Date();
	const start = startDateStr && /^\d{4}-\d{2}-\d{2}$/.test(startDateStr) ? startDateStr : isoDate(today);
	const end =
		targetEndDateStr && /^\d{4}-\d{2}-\d{2}$/.test(targetEndDateStr)
			? targetEndDateStr
			: isoDate(addDays(new Date(`${start}T00:00:00Z`), 364));

	const { items, dailyTarget } = await generatePlanSchedule(planType, start, end);

	return transaction(async (client) => {
		await client.query(`UPDATE reading_plans SET is_active = FALSE WHERE user_id = $1 AND is_active = TRUE`, [
			userId
		]);

		const planRes = await client.query<{ id: string }>(
			`INSERT INTO reading_plans (user_id, title_enc, plan_type, start_date, target_end_date, daily_chapter_target, include_apocrypha, is_active)
			 VALUES ($1, NULL, $2, $3::date, $4::date, $5, FALSE, TRUE)
			 RETURNING id`,
			[userId, planType, start, end, dailyTarget]
		);
		const planId = planRes.rows[0].id;

		// Batch insert using unnest for speed and single parameterized query (PS-10).
		const dates = items.map((i) => i.scheduledDate);
		const books = items.map((i) => i.bookAbbrev);
		const chapters = items.map((i) => i.chapter);
		await client.query(
			`INSERT INTO reading_plan_items (plan_id, scheduled_date, book_abbrev, chapter)
			 SELECT $1, d::date, b, c
			   FROM unnest($2::text[], $3::text[], $4::int[]) AS t(d, b, c)`,
			[planId, dates, books, chapters]
		);

		await client.query(
			`UPDATE reading_plan_items i
			    SET completed_at = pt.updated_at
			   FROM passage_tracking pt
			  WHERE i.plan_id = $1
			    AND pt.user_id = $2
			    AND pt.book_abbrev = i.book_abbrev
			    AND pt.chapter = i.chapter
			    AND pt.verse_start = 0
			    AND pt.verse_end = 0
			    AND pt.status = 'completed'`,
			[planId, userId]
		);

		return { id: planId, totalCount: items.length };
	});
}

export async function getActivePlan(userId: string): Promise<ActivePlanSummary | null> {
	const pool = writer();
	const planRes = await pool.query<{
		id: string;
		plan_type: PlanType;
		start_date: string;
		target_end_date: string;
		daily_chapter_target: number;
	}>(
		`SELECT id, plan_type, start_date::text, target_end_date::text, daily_chapter_target
		   FROM reading_plans
		  WHERE user_id = $1 AND is_active = TRUE
		  LIMIT 1`,
		[userId]
	);

	const plan = planRes.rows[0];
	if (!plan) return null;

	const countsRes = await pool.query<{
		total_count: string;
		completed_count: string;
		overdue_count: string;
		ot_completed: string;
		nt_completed: string;
	}>(
		`SELECT COUNT(*)::text AS total_count,
		        COUNT(i.completed_at)::text AS completed_count,
		        COUNT(*) FILTER (WHERE i.completed_at IS NULL AND i.scheduled_date < CURRENT_DATE)::text AS overdue_count,
		        COUNT(*) FILTER (WHERE i.completed_at IS NOT NULL AND b.canon_section = 'OT')::text AS ot_completed,
		        COUNT(*) FILTER (WHERE i.completed_at IS NOT NULL AND b.canon_section = 'NT')::text AS nt_completed
		   FROM reading_plan_items i
		   JOIN books b ON b.abbrev = i.book_abbrev
		  WHERE i.plan_id = $1`,
		[plan.id]
	);

	const bookCountsRes = await pool.query<{ book_abbrev: string; count: number }>(
		`SELECT book_abbrev, COUNT(*)::int AS count
		   FROM reading_plan_items
		  WHERE plan_id = $1 AND completed_at IS NOT NULL
		  GROUP BY book_abbrev`,
		[plan.id]
	);
	const bookCounts: Record<string, number> = {};
	for (const r of bookCountsRes.rows) bookCounts[r.book_abbrev] = r.count;

	const todayRes = await pool.query<{
		book_abbrev: string;
		chapter: number;
		scheduled_date: string;
		completed: boolean;
	}>(
		`SELECT book_abbrev,
		        chapter,
		        scheduled_date::text,
		        (completed_at IS NOT NULL) AS completed
		   FROM reading_plan_items
		  WHERE plan_id = $1
		    AND (scheduled_date = CURRENT_DATE OR (scheduled_date < CURRENT_DATE AND completed_at IS NULL))
		  ORDER BY scheduled_date, id
		  LIMIT 25`,
		[plan.id]
	);

	return {
		id: plan.id,
		planType: plan.plan_type,
		startDate: plan.start_date,
		targetEndDate: plan.target_end_date,
		dailyChapterTarget: plan.daily_chapter_target,
		completedCount: Number(countsRes.rows[0]?.completed_count ?? 0),
		totalCount: Number(countsRes.rows[0]?.total_count ?? 0),
		overdueCount: Number(countsRes.rows[0]?.overdue_count ?? 0),
		otCompleted: Number(countsRes.rows[0]?.ot_completed ?? 0),
		ntCompleted: Number(countsRes.rows[0]?.nt_completed ?? 0),
		bookCounts,
		todayItems: todayRes.rows.map((r) => ({
			bookAbbrev: r.book_abbrev,
			chapter: r.chapter,
			scheduledDate: r.scheduled_date,
			completed: r.completed
		}))
	};
}

/**
 * Zero-guilt rebalance (Subphase 3.3): redistributes all unread items of the user's active plan
 * evenly from today through target_end_date without altering completed history.
 */
export async function rebalancePlan(userId: string): Promise<{ rescheduled: number } | null> {
	return transaction(async (client) => {
		const planRes = await client.query<{ id: string; target_end_date: string }>(
			`SELECT id, target_end_date::text
			   FROM reading_plans
			  WHERE user_id = $1 AND is_active = TRUE
			  LIMIT 1`,
			[userId]
		);
		const plan = planRes.rows[0];
		if (!plan) return null;

		const unreadRes = await client.query<{ id: string }>(
			`SELECT id
			   FROM reading_plan_items
			  WHERE plan_id = $1 AND completed_at IS NULL
			  ORDER BY scheduled_date, id`,
			[plan.id]
		);
		const unread = unreadRes.rows;
		if (unread.length === 0) return { rescheduled: 0 };

		const today = new Date();
		const todayStr = isoDate(today);
		const todayUtc = new Date(`${todayStr}T00:00:00Z`);
		const endUtc = new Date(`${plan.target_end_date}T00:00:00Z`);
		const totalDays = Math.max(1, Math.round((endUtc.getTime() - todayUtc.getTime()) / 86_400_000) + 1);

		const ids: string[] = [];
		const newDates: string[] = [];
		for (let idx = 0; idx < unread.length; idx++) {
			const dayOffset = Math.min(totalDays - 1, Math.floor((idx * totalDays) / unread.length));
			ids.push(unread[idx].id);
			newDates.push(isoDate(addDays(todayUtc, dayOffset)));
		}

		await client.query(
			`UPDATE reading_plan_items i
			    SET scheduled_date = t.d::date
			   FROM unnest($1::uuid[], $2::text[]) AS t(id, d)
			  WHERE i.id = t.id AND i.plan_id = $3`,
			[ids, newDates, plan.id]
		);

		return { rescheduled: unread.length };
	});
}
