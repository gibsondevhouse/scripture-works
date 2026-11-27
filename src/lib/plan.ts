// Reading-plan logic for a balanced plan: an Old Testament track and a New Testament track,
// each read in canonical order at its own daily pace. Pure functions, so the same code can run
// on the server against a reader's real plan later.

import { OT_CHAPTERS, TOTAL_CHAPTERS, books, chapterAt, type Book } from './data/canon';

export interface Plan {
	/** Chapters due per day on each track. */
	pace: { ot: number; nt: number };
	/** How many chapters of each track were scheduled up to the end of yesterday. */
	scheduled: { ot: number; nt: number };
	/** Canon indices of every chapter the reader has completed. */
	read: Set<number>;
	/** Today's date, as days since the Unix epoch (UTC). */
	today: number;
}

export interface QueueItem {
	id: string;
	label: string;
	chapters: number[];
	overdue: boolean;
}

const DAY = 86_400_000;

export function dayNumber(year: number, month: number, day: number): number {
	return Math.floor(Date.UTC(year, month - 1, day) / DAY);
}

export function formatDay(day: number): string {
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(day * DAY));
}

function readOn(plan: Plan, track: 'ot' | 'nt'): number {
	let count = 0;
	for (const index of plan.read) {
		if ((track === 'ot') === index < OT_CHAPTERS) count++;
	}
	return count;
}

export function progress(plan: Plan) {
	const ot = readOn(plan, 'ot');
	const nt = readOn(plan, 'nt');
	return { ot, nt, total: ot + nt, percent: ((ot + nt) / TOTAL_CHAPTERS) * 100 };
}

export function bookProgress(plan: Plan, book: Book): number {
	let count = 0;
	for (let c = 0; c < book.chapters; c++) if (plan.read.has(book.start + c)) count++;
	return count;
}

/** The next `count` unread chapters on a track, at or after `from` (a canon index). */
function nextUnread(plan: Plan, track: 'ot' | 'nt', from: number, count: number): number[] {
	const end = track === 'ot' ? OT_CHAPTERS : TOTAL_CHAPTERS;
	const out: number[] = [];
	for (let index = from; index < end && out.length < count; index++) {
		if (!plan.read.has(index)) out.push(index);
	}
	return out;
}

function trackStart(track: 'ot' | 'nt'): number {
	return track === 'ot' ? 0 : OT_CHAPTERS;
}

/** Unread chapters that were scheduled before today. */
export function overdue(plan: Plan): number[] {
	const out: number[] = [];
	for (const track of ['ot', 'nt'] as const) {
		const start = trackStart(track);
		for (let index = start; index < start + plan.scheduled[track]; index++) {
			if (!plan.read.has(index)) out.push(index);
		}
	}
	return out;
}

/** Groups consecutive chapters of one book into a single line, e.g. "Judges 1–3". */
function group(indices: number[], isOverdue: boolean): QueueItem[] {
	const items: QueueItem[] = [];
	for (const index of indices) {
		const { book, chapter } = chapterAt(index);
		const last = items[items.length - 1];
		const lastIndex = last ? last.chapters[last.chapters.length - 1] : -2;
		if (last && lastIndex === index - 1 && chapterAt(lastIndex).book === book) {
			last.chapters.push(index);
			const first = chapterAt(last.chapters[0]).chapter;
			last.label = `${book.name} ${first}–${chapter}`;
		} else {
			items.push({
				id: `${isOverdue ? 'late' : 'today'}-${index}`,
				label: `${book.name} ${chapter}`,
				chapters: [index],
				overdue: isOverdue
			});
		}
	}
	return items;
}

/** Everything on the reader's plate today: carried-over chapters first, then today's own. */
export function queue(plan: Plan): QueueItem[] {
	const late = overdue(plan);
	const todays = (['ot', 'nt'] as const).flatMap((track) =>
		nextUnread(plan, track, trackStart(track) + plan.scheduled[track], plan.pace[track])
	);
	return [...group(late, true), ...group(todays, false)];
}

/** The last day of the plan if the reader keeps the daily pace from today. */
export function finishDay(plan: Plan, basis: 'schedule' | 'actual'): number {
	let days = 0;
	for (const track of ['ot', 'nt'] as const) {
		const size = track === 'ot' ? OT_CHAPTERS : TOTAL_CHAPTERS - OT_CHAPTERS;
		const done = basis === 'schedule' ? plan.scheduled[track] : readOn(plan, track);
		days = Math.max(days, Math.ceil((size - done) / plan.pace[track]));
	}
	return plan.today + Math.max(days, 1) - 1;
}

/**
 * Shift the schedule: nothing is marked late any more, the daily pace stays the same,
 * and the finish date moves out to fit. Reading history is untouched.
 */
export function rebalance(plan: Plan): Plan {
	return { ...plan, scheduled: { ot: readOn(plan, 'ot'), nt: readOn(plan, 'nt') }, read: new Set(plan.read) };
}

export function toggle(plan: Plan, chapters: number[], done: boolean): Plan {
	const read = new Set(plan.read);
	for (const index of chapters) {
		if (done) read.add(index);
		else read.delete(index);
	}
	return { ...plan, read };
}

/** A sample plan in progress, used by the preview and the landing page. */
export function samplePlan(): Plan {
	const read = new Set<number>();
	for (let index = 0; index < 210; index++) read.add(index); // Genesis 1 – Joshua 23
	for (let index = 0; index < 132; index++) read.add(OT_CHAPTERS + index); // Matthew 1 – Romans 15
	return { pace: { ot: 3, nt: 1 }, scheduled: { ot: 213, nt: 133 }, read, today: dayNumber(2027, 3, 12) };
}

export { books };
