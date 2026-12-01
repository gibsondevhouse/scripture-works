// The reading-plan library: plans anyone can start. Most are rules (a choice of books, an order and
// a length) generated from the canon itself, so none depends on a publisher's schedule. A few are
// classic calendars set down day by day by authors long dead and now in the public domain; those
// carry their fixed `schedule`. The chronological order is Theographic's (CC BY-SA 4.0); plans that
// use it carry the credit.

import { bible } from '#lib/bible.js';
import { CHRONOLOGY_SOURCE } from '#lib/data/chronological-order.js';
import type { Division } from '#lib/data/canon.js';
import { MCHEYNE_CALENDAR, MCHEYNE_SOURCE } from '#lib/data/mcheyne.js';
import { calendarChapters } from './fixed.js';
import {
	buildSchedule,
	orderedChapters,
	type ChapterRef,
	type FixedDays,
	type PlanOrder,
	type Schedule
} from './schedule.js';

export type Shelf = 'whole' | 'nt' | 'ot' | 'short';

export const SHELVES: { id: Shelf; label: string }[] = [
	{ id: 'whole', label: 'Whole Bible' },
	{ id: 'nt', label: 'New Testament' },
	{ id: 'ot', label: 'Old Testament' },
	{ id: 'short', label: 'Under a month' }
];

export interface PlanTemplate {
	id: string;
	title: string;
	/** One line for the card. */
	blurb: string;
	/** A short paragraph for the plan page. */
	description: string;
	/** Books in the plan, in canonical order. */
	books: string[];
	/** The chapter order, and the cover's pattern. A fixed calendar keeps its own order within it. */
	order: PlanOrder;
	/** Shown in place of the order's own name, for a calendar with an order of its own. */
	orderLabel?: string;
	/** Reading days. */
	days: number;
	shelves: Shelf[];
	/** The few words set on the cover. */
	cover: string;
	credit?: string;
	/** A calendar set down day by day: each entry is one reading day's chapters. */
	schedule?: FixedDays;
}

/** A library entry for a fixed calendar: its books and length come from the calendar itself. */
function fixedPlan(
	plan: Omit<PlanTemplate, 'books' | 'days' | 'schedule'> & { schedule: FixedDays }
): PlanTemplate {
	const used = new Set(plan.schedule.flat().map((c) => c.bookAbbrev));
	return {
		...plan,
		books: bible.filter((b) => used.has(b.abbrev)).map((b) => b.abbrev),
		days: plan.schedule.length
	};
}

function byDivision(...divisions: Division[]): string[] {
	return bible.filter((b) => divisions.includes(b.division)).map((b) => b.abbrev);
}
function range(first: string, last: string): string[] {
	const a = bible.findIndex((b) => b.abbrev === first);
	const z = bible.findIndex((b) => b.abbrev === last);
	return bible.slice(a, z + 1).map((b) => b.abbrev);
}

const ALL = bible.map((b) => b.abbrev);
const OT = bible.filter((b) => b.testament === 'OT').map((b) => b.abbrev);
const NT = bible.filter((b) => b.testament === 'NT').map((b) => b.abbrev);
const CHRONOLOGY_CREDIT = `Order derived from ${CHRONOLOGY_SOURCE.name} by ${CHRONOLOGY_SOURCE.author} (${CHRONOLOGY_SOURCE.license}).`;

export const TEMPLATES: PlanTemplate[] = [
	{
		id: 'bible-in-a-year',
		title: 'Genesis to Revelation',
		blurb: 'The whole Bible in book order, in a year.',
		description:
			'Every chapter from Genesis 1 to Revelation 22, in the order the Bible lists its books. About three chapters, or thirteen minutes, a day.',
		books: ALL,
		order: 'canonical',
		days: 365,
		shelves: ['whole'],
		cover: 'Genesis — Revelation'
	},
	{
		id: 'chronological',
		title: 'The Bible as it happened',
		blurb: 'Every chapter in historical order, in a year.',
		description:
			"The whole Bible arranged by when its events took place. Job sits among the patriarchs, the psalms beside David's life, Kings beside Chronicles, the prophets with the kings they served, the Gospels side by side, and Paul's letters within his journeys in Acts.",
		books: ALL,
		order: 'chronological',
		days: 365,
		shelves: ['whole'],
		cover: 'In the order it happened',
		credit: CHRONOLOGY_CREDIT
	},
	{
		id: 'old-and-new',
		title: 'Old and New together',
		blurb: 'Both testaments every day, in a year.',
		description:
			'Each day carries the Old Testament and the New Testament forward together, in proportion, so both finish on the same day a year from now.',
		books: ALL,
		order: 'balanced',
		days: 365,
		shelves: ['whole'],
		cover: 'Old and New'
	},
	fixedPlan({
		id: 'mcheyne',
		title: "M'Cheyne's calendar",
		blurb: 'Four readings a day: the Old Testament once, the New Testament and Psalms twice.',
		description:
			"Robert Murray M'Cheyne drew up this calendar in 1842 for his congregation in Dundee, so that the whole Bible might be read once in the year and all might be feeding in the same pasture at the same time. Each day has four readings, two for the family and two for private reading: Genesis and Ezra begin together with Matthew and Acts, and over the year the Old Testament is read once and the New Testament and the Psalms twice. Where the calendar divides a chapter over several days, such as Psalm 119, the whole chapter falls on the day that reads most of it.",
		order: 'balanced',
		orderLabel: "M'Cheyne's own",
		shelves: ['whole'],
		cover: 'Four readings a day',
		credit: `Calendar by ${MCHEYNE_SOURCE.author} (${MCHEYNE_SOURCE.place}, ${MCHEYNE_SOURCE.year}), in the public domain.`,
		schedule: calendarChapters(MCHEYNE_CALENDAR)
	}),
	{
		id: 'bible-in-90-days',
		title: 'The Bible in 90 days',
		blurb: 'Cover to cover in three months.',
		description:
			'The whole Bible in book order at about thirteen chapters a day: close to an hour of reading, for a season of immersion.',
		books: ALL,
		order: 'canonical',
		days: 90,
		shelves: ['whole'],
		cover: 'Ninety days'
	},
	{
		id: 'new-testament-90',
		title: 'The New Testament in 90 days',
		blurb: 'Matthew to Revelation in three months.',
		description: 'All 260 chapters of the New Testament in book order, about three a day.',
		books: NT,
		order: 'canonical',
		days: 90,
		shelves: ['nt'],
		cover: 'Matthew — Revelation'
	},
	{
		id: 'gospels-side-by-side',
		title: 'The Gospels side by side',
		blurb: "Jesus' life in order, across all four Gospels.",
		description:
			'Matthew, Mark, Luke and John read together in the order of the events they tell, from the birth narratives to the resurrection. About three chapters a day for a month.',
		books: byDivision('Gospels'),
		order: 'chronological',
		days: 30,
		shelves: ['nt', 'short'],
		cover: 'Four Gospels, one story',
		credit: CHRONOLOGY_CREDIT
	},
	{
		id: 'early-church',
		title: 'Acts and the letters',
		blurb: 'The early church, with each letter in its place.',
		description:
			'Acts read in order, with each letter placed at the point in the story when it was written: James early, Galatians after the first journey, Romans after the Corinthian letters. About three chapters a day.',
		books: [...byDivision('Acts', 'Letters')],
		order: 'chronological',
		days: 50,
		shelves: ['nt'],
		cover: 'Acts and the letters',
		credit: CHRONOLOGY_CREDIT
	},
	{
		id: 'pauls-letters',
		title: "Paul's letters as he wrote them",
		blurb: 'Galatians to 2 Timothy, in the order written.',
		description:
			"Paul's thirteen letters in the order they were written, from Galatians to his last letter, 2 Timothy. About three chapters a day for a month.",
		books: range('rm', 'fm'),
		order: 'chronological',
		days: 30,
		shelves: ['nt', 'short'],
		cover: "Paul's letters",
		credit: CHRONOLOGY_CREDIT
	},
	{
		id: 'psalms-30',
		title: 'Psalms in a month',
		blurb: 'Five psalms a day for thirty days.',
		description:
			'All 150 psalms in order, five a day. Some days are short, and Psalm 119 makes one day long.',
		books: ['sl'],
		order: 'canonical',
		days: 30,
		shelves: ['ot', 'short'],
		cover: 'Psalms'
	},
	{
		id: 'proverbs-31',
		title: 'A proverb a day',
		blurb: 'One chapter of Proverbs for each day of a month.',
		description: 'The thirty-one chapters of Proverbs, one a day. A short reading to start or end the day.',
		books: ['pv'],
		order: 'canonical',
		days: 31,
		shelves: ['ot', 'short'],
		cover: 'Proverbs'
	},
	{
		id: 'torah',
		title: 'The five books of Moses',
		blurb: 'Genesis to Deuteronomy in two months.',
		description:
			'The Law, from creation to the death of Moses on the edge of the promised land. About three chapters a day.',
		books: byDivision('Law'),
		order: 'canonical',
		days: 60,
		shelves: ['ot'],
		cover: 'Genesis — Deuteronomy'
	},
	{
		id: 'wisdom',
		title: 'The wisdom books',
		blurb: 'Job, Psalms, Proverbs, Ecclesiastes and Song of Songs.',
		description: 'The poetry and wisdom of the Old Testament in two months, about four chapters a day.',
		books: byDivision('Wisdom'),
		order: 'canonical',
		days: 60,
		shelves: ['ot'],
		cover: 'Wisdom'
	},
	{
		id: 'prophets',
		title: 'The prophets in their time',
		blurb: 'Isaiah to Malachi, in the order they spoke.',
		description:
			'The major and minor prophets arranged by when they prophesied, so Hosea, Amos and Isaiah speak together and the books of the exile follow. About three chapters a day.',
		books: byDivision('Major Prophets', 'Minor Prophets'),
		order: 'chronological',
		days: 90,
		shelves: ['ot'],
		cover: 'The prophets',
		credit: CHRONOLOGY_CREDIT
	},
	{
		id: 'old-testament-year',
		title: 'The Old Testament in a year',
		blurb: 'Genesis to Malachi, about two and a half chapters a day.',
		description: 'All 929 chapters of the Old Testament in book order over a year.',
		books: OT,
		order: 'canonical',
		days: 365,
		shelves: ['ot'],
		cover: 'Genesis — Malachi'
	}
];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));

export function templateById(id: string | null | undefined): PlanTemplate | undefined {
	return id ? byId.get(id) : undefined;
}

/** The plan's chapters in reading order; a calendar's repeated chapters count each time. */
export function templateChapters(template: PlanTemplate): ChapterRef[] {
	return template.schedule ? template.schedule.flat() : orderedChapters(template.books, template.order);
}

/** How many chapters the plan reads, counting a calendar's repeated chapters each time. */
export function templateChapterCount(template: PlanTemplate): number {
	return template.schedule ? template.schedule.flat().length : chapterCount(template.books);
}

/**
 * The plan laid out from `startDate` on the chosen reading days, as the server stores it. `days`
 * is the reader's own length; a calendar keeps its fixed days and ignores it.
 */
export function templateSchedule(
	template: PlanTemplate,
	startDate: string,
	readDays: number,
	days: number = template.days
): Schedule | null {
	if (template.schedule) return buildSchedule({ days: template.schedule, startDate, readDays });
	return buildSchedule({
		chapters: orderedChapters(template.books, template.order),
		startDate,
		pace: { kind: 'days', days },
		readDays
	});
}

export function chapterCount(books: Iterable<string>): number {
	const chosen = new Set(books);
	return bible.reduce((sum, b) => sum + (chosen.has(b.abbrev) ? b.chapters : 0), 0);
}
