// Shapes the plans API returns, shared by the server module and the Plans screens.

import type { PlanOrder } from './schedule.js';

export type PlanStatus = 'active' | 'paused';

/** The most chapters a plan lists under Today; the rest are counted in `todayMore`. */
export const TODAY_LIMIT = 40;

export interface PlanItem {
	bookAbbrev: string;
	chapter: number;
	scheduledDate: string;
	completed: boolean;
}

export interface PlanSummary {
	id: string;
	/** The library plan it was started from; null when the reader built it. */
	templateId: string | null;
	order: PlanOrder;
	/** Encrypted title (sw1. envelope), or null. Decrypted in the browser only. */
	titleEnc: string | null;
	status: PlanStatus;
	startDate: string;
	targetEndDate: string;
	readDays: number;
	dailyChapterTarget: number;
	totalCount: number;
	completedCount: number;
	overdueCount: number;
	/** Reading days scheduled, and how many of them are behind the reader. */
	totalDays: number;
	daysElapsed: number;
	/** The next date with unread chapters, or null when the plan is finished. */
	nextDate: string | null;
	/** Books in the plan, in canonical order. */
	books: string[];
	/** Due today, plus anything earlier still unread, up to TODAY_LIMIT. Empty for paused plans. */
	today: PlanItem[];
	/** Unread chapters past TODAY_LIMIT that `today` leaves out (the reader is far behind). */
	todayMore: number;
	createdAt: string;
}

export interface PlanDetail extends PlanSummary {
	/** Per book in the plan: chapters read, chapters scheduled, and the first one still unread. */
	bookCounts: Record<string, { read: number; total: number; firstUnread: number | null }>;
	/** The next few reading days after today. */
	upcoming: PlanItem[];
}

/** Every reading day of a plan, in order (GET /api/plans/[id]/schedule). */
export interface PlanSchedule {
	days: { date: string; items: PlanItem[] }[];
}
