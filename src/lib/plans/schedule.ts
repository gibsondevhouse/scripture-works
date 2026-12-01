// Reading-plan scheduling, shared by the browser (previews, the plan builder) and the server
// (the rows it stores). Pure functions over ISO dates (YYYY-MM-DD, UTC) so both sides agree.

import { bible, bookByAbbrev } from '#lib/bible.js';
import { CHRONOLOGICAL_RUNS } from '#lib/data/chronological-order.js';

export type PlanOrder = 'canonical' | 'chronological' | 'balanced';

export interface ChapterRef {
	bookAbbrev: string;
	chapter: number;
}

export interface ScheduledChapter extends ChapterRef {
	scheduledDate: string;
}

/** How long a plan runs: a number of reading days, a finish date, or a daily amount. */
export type Pace =
	{ kind: 'days'; days: number } | { kind: 'end'; endDate: string } | { kind: 'perDay'; perDay: number };

/** Weekday bitmask, Sunday = 1 … Saturday = 64. */
export const EVERY_DAY = 127;
export const WEEKDAYS = 0b0111110;
export const DAY_NAMES = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday'
] as const;

export const MAX_READING_DAYS = 1100;
export const MAX_PER_DAY = 60;

export const PLAN_ORDERS: Record<PlanOrder, { label: string; blurb: string }> = {
	canonical: { label: 'Book order', blurb: 'Each book in turn, as the Bible lists them.' },
	chronological: {
		label: 'As it happened',
		blurb: 'Chapters in historical order, with books read side by side.'
	},
	balanced: { label: 'Old and New together', blurb: 'Some Old Testament and some New Testament each day.' }
};

const DAY_MS = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is string {
	if (typeof value !== 'string' || !ISO_RE.test(value)) return false;
	const d = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidPlanOrder(value: unknown): value is PlanOrder {
	return value === 'canonical' || value === 'chronological' || value === 'balanced';
}

export function isValidReadDays(value: unknown): value is number {
	return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= EVERY_DAY;
}

export function addDays(iso: string, days: number): string {
	return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Today in the visitor's own calendar, as an ISO date. */
export function localToday(now = new Date()): string {
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, '0');
	const d = String(now.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function isReadDay(iso: string, readDays: number): boolean {
	return (readDays & (1 << new Date(`${iso}T00:00:00Z`).getUTCDay())) !== 0;
}

export function formatPlanDate(iso: string, withYear = true): string {
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		...(withYear ? { year: 'numeric' } : {}),
		timeZone: 'UTC'
	}).format(new Date(`${iso}T00:00:00Z`));
}

/** "Every day", "Weekdays", or "Mon, Wed, Fri". */
export function describeReadDays(readDays: number): string {
	if (readDays === EVERY_DAY) return 'Every day';
	if (readDays === WEEKDAYS) return 'Weekdays';
	if (readDays === 0b1000001) return 'Weekends';
	return DAY_NAMES.filter((_, i) => readDays & (1 << i))
		.map((d) => d.slice(0, 3))
		.join(', ');
}

/** The chapters of the chosen books, in the chosen order. Unknown books are ignored. */
export function orderedChapters(books: Iterable<string>, order: PlanOrder): ChapterRef[] {
	const chosen = new Set(books);
	if (order === 'chronological') {
		const list: ChapterRef[] = [];
		for (const [bookAbbrev, first, last] of CHRONOLOGICAL_RUNS) {
			if (!chosen.has(bookAbbrev)) continue;
			for (let chapter = first; chapter <= last; chapter++) list.push({ bookAbbrev, chapter });
		}
		return list;
	}

	const ot: ChapterRef[] = [];
	const nt: ChapterRef[] = [];
	for (const book of bible) {
		if (!chosen.has(book.abbrev)) continue;
		const track = order === 'balanced' && book.testament === 'NT' ? nt : ot;
		for (let chapter = 1; chapter <= book.chapters; chapter++)
			track.push({ bookAbbrev: book.abbrev, chapter });
	}
	if (order === 'canonical' || nt.length === 0 || ot.length === 0) return [...ot, ...nt];

	// Balanced: weave the two testaments so each keeps pace with the other in proportion.
	const list: ChapterRef[] = [];
	let o = 0;
	let n = 0;
	while (o < ot.length || n < nt.length) {
		const takeOt = n >= nt.length || (o < ot.length && o * nt.length <= n * ot.length);
		list.push(takeOt ? ot[o++] : nt[n++]);
	}
	return list;
}

/**
 * Reading dates from `start` (inclusive) on the chosen weekdays: either the first `count` of them,
 * or all of them up to `end` (inclusive). Bounded by MAX_READING_DAYS.
 */
export function readingDates(
	start: string,
	readDays: number,
	limit: { count: number } | { end: string }
): string[] {
	const dates: string[] = [];
	// No weekday chosen: no date can match, so don't walk the calendar looking for one.
	if ((readDays & EVERY_DAY) === 0) return dates;
	const max = 'count' in limit ? Math.min(limit.count, MAX_READING_DAYS) : MAX_READING_DAYS;
	for (
		let d = start, guard = 0;
		dates.length < max && guard < MAX_READING_DAYS * 7;
		d = addDays(d, 1), guard++
	) {
		if ('end' in limit && d > limit.end) break;
		if (isReadDay(d, readDays)) dates.push(d);
	}
	return dates;
}

/**
 * Spreads `count` items over `dates` as evenly as possible, in order; item i reads on result[i].
 * The longer days fall through the plan rather than at its start, and the first item always
 * reads on the first date.
 */
export function spread(count: number, dates: string[]): string[] {
	const n = dates.length;
	if (n === 0) return [];
	const at = (i: number) =>
		count <= n ? Math.floor((i * n) / count) : Math.min(n - 1, Math.floor(((i + 0.5) * n) / count));
	return Array.from({ length: count }, (_, i) => dates[at(i)]);
}

export interface Schedule {
	items: ScheduledChapter[];
	/** Reading days, each with its chapters, in order. */
	days: { date: string; chapters: ChapterRef[] }[];
	startDate: string;
	endDate: string;
	dailyTarget: number;
}

/** A calendar set down day by day: each entry is one reading day's chapters, in order. */
export type FixedDays = readonly (readonly ChapterRef[])[];

/**
 * Lays the chapters out over the reading days the pace allows. Null when that leaves no day to read.
 * Given fixed `days` instead, each of them becomes the next reading day from the start date.
 */
export function buildSchedule(
	input:
		| { chapters: ChapterRef[]; startDate: string; pace: Pace; readDays: number }
		| { days: FixedDays; startDate: string; readDays: number }
): Schedule | null {
	if ('days' in input) return fixedSchedule(input.days, input.startDate, input.readDays);
	const { chapters, startDate, pace, readDays } = input;
	if (chapters.length === 0) return null;
	// No chapters a day is no pace at all (dividing by it would read one a day instead).
	if (pace.kind === 'perDay' && !(pace.perDay > 0)) return null;
	let dates: string[];
	if (pace.kind === 'end') {
		dates = readingDates(startDate, readDays, { end: pace.endDate });
	} else {
		const count = pace.kind === 'days' ? pace.days : Math.ceil(chapters.length / pace.perDay);
		dates = readingDates(startDate, readDays, { count: Math.min(count, chapters.length) });
	}
	if (dates.length === 0) return null;

	const when = spread(chapters.length, dates);
	const items = chapters.map((c, i) => ({ ...c, scheduledDate: when[i] }));
	const days: Schedule['days'] = [];
	for (const item of items) {
		const last = days.at(-1);
		const ref = { bookAbbrev: item.bookAbbrev, chapter: item.chapter };
		if (last && last.date === item.scheduledDate) last.chapters.push(ref);
		else days.push({ date: item.scheduledDate, chapters: [ref] });
	}
	return {
		items,
		days,
		startDate: days[0].date,
		endDate: days.at(-1)!.date,
		dailyTarget: Math.max(1, Math.ceil(chapters.length / days.length))
	};
}

function fixedSchedule(fixed: FixedDays, startDate: string, readDays: number): Schedule | null {
	const fixedDays = fixed.filter((d) => d.length > 0);
	if (fixedDays.length === 0 || fixedDays.length > MAX_READING_DAYS) return null;
	const dates = readingDates(startDate, readDays, { count: fixedDays.length });
	if (dates.length < fixedDays.length) return null;
	const days = fixedDays.map((chapters, i) => ({
		date: dates[i],
		chapters: chapters.map(({ bookAbbrev, chapter }) => ({ bookAbbrev, chapter }))
	}));
	const items = days.flatMap((day) => day.chapters.map((c) => ({ ...c, scheduledDate: day.date })));
	return {
		items,
		days,
		startDate: days[0].date,
		endDate: days.at(-1)!.date,
		dailyTarget: Math.max(1, Math.ceil(items.length / days.length))
	};
}

/**
 * New dates for a plan's unread chapters, from `from` through `end` on its reading days (zero-guilt
 * rebalance). When no reading day is left before `end`, the plan runs on at its daily target.
 */
export function rebalanceDates(
	count: number,
	from: string,
	end: string,
	readDays: number,
	dailyTarget: number
): string[] {
	let dates = end >= from ? readingDates(from, readDays, { end }) : [];
	if (dates.length === 0)
		dates = readingDates(from, readDays, { count: Math.ceil(count / Math.max(1, dailyTarget)) });
	return spread(count, dates);
}

/**
 * A day's chapters as labels: "Genesis 1–3", "Psalm 23", "Jude", and runs of one book that sit
 * together in the day joined as "Psalms 11–12, 17–19".
 */
export function readingLabels(chapters: ChapterRef[]): string[] {
	const runs: { book: string; first: number; last: number }[] = [];
	for (const c of chapters) {
		const last = runs.at(-1);
		if (last && last.book === c.bookAbbrev && c.chapter === last.last + 1) last.last = c.chapter;
		else runs.push({ book: c.bookAbbrev, first: c.chapter, last: c.chapter });
	}
	const groups: { book: string; runs: { first: number; last: number }[] }[] = [];
	for (const r of runs) {
		const last = groups.at(-1);
		if (last && last.book === r.book) last.runs.push(r);
		else groups.push({ book: r.book, runs: [r] });
	}
	return groups.map(({ book: abbrev, runs: rs }) => {
		const book = bookByAbbrev(abbrev);
		if (!book) return abbrev;
		if (book.chapters === 1) return book.name;
		const single = rs.length === 1 && rs[0].first === rs[0].last;
		const name = book.abbrev === 'sl' && single ? 'Psalm' : book.name;
		return `${name} ${rs.map((r) => (r.first === r.last ? `${r.first}` : `${r.first}–${r.last}`)).join(', ')}`;
	});
}

const DIVISION_NAMES: Record<string, string> = {
	Law: 'the Law',
	History: 'the history books',
	Wisdom: 'the wisdom books',
	'Major Prophets': 'the major prophets',
	'Minor Prophets': 'the minor prophets',
	Gospels: 'the Gospels',
	Letters: 'the letters'
};

function joinNames(parts: string[]): string {
	if (parts.length === 1) return parts[0];
	return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** A plain name for a set of books: "The whole Bible", "The New Testament", "Psalms and the Gospels". */
export function describeBooks(abbrevs: Iterable<string>): string {
	const chosen = new Set(abbrevs);
	const picked = bible.filter((b) => chosen.has(b.abbrev));
	if (picked.length === 0) return 'No books';
	if (picked.length === bible.length) return 'The whole Bible';
	for (const t of ['OT', 'NT'] as const) {
		const all = bible.filter((b) => b.testament === t);
		if (picked.length === all.length && picked.every((b) => b.testament === t))
			return t === 'OT' ? 'The Old Testament' : 'The New Testament';
	}
	// Whole divisions by their names, the rest book by book, in canon order.
	const parts: string[] = [];
	const done = new Set<string>();
	for (const b of picked) {
		if (done.has(b.division)) continue;
		const division = bible.filter((x) => x.division === b.division);
		const name = DIVISION_NAMES[b.division];
		if (name && division.length > 1 && division.every((x) => chosen.has(x.abbrev))) {
			parts.push(name);
			done.add(b.division);
		} else {
			parts.push(b.name);
		}
	}
	if (parts.length > 4) return `${picked[0].name} to ${picked.at(-1)!.name} · ${picked.length} books`;
	const text = joinNames(parts);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Roughly four minutes a chapter. */
export function readingMinutes(chapters: number): number {
	return chapters * 4;
}
