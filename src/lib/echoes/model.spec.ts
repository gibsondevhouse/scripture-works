import { describe, expect, it } from 'vitest';
import { bible, bookByAbbrev } from '#lib/bible.js';
import type { Relationship } from '#lib/server/bible.js';
import { BOOKS, ERAS } from '#lib/server/corpus-allowlist.js';
import type { Lineage, LineageNode } from '#lib/server/echoes/lineage-service.js';
import {
	ALL_SHOWN,
	ERA_LABELS,
	KINDS,
	MAX_LANE_ROWS,
	buildAxis,
	buildLanes,
	buildTree,
	directLinks,
	eraOf,
	nodeLabel,
	xOf
} from './model.js';

function node(id: string, generation: number, childCount = 0): LineageNode {
	const [book, chapter, verse] = id.split('.');
	const b = bookByAbbrev(book)!;
	return {
		id,
		book,
		chapter: Number(chapter),
		verse: Number(verse),
		name: b.name,
		order: b.index + 1,
		division: b.division,
		era: eraOf(b),
		generation,
		text: `text of ${id}`,
		textId: 'bsb',
		childCount
	};
}
const edge = (from: string, to: string, kind: Relationship = 'allusion', score = 1) => ({
	from,
	to,
	kind,
	score,
	summary: null
});
const lineage = (nodes: LineageNode[], edges: ReturnType<typeof edge>[]): Lineage => ({
	root: nodes[0].id,
	depth: 2,
	textId: 'bsb',
	nodes,
	edges,
	origins: nodes.filter((n) => n.generation === -1).length,
	truncated: false
});

const sample = lineage(
	[
		node('is.40.3', 0, 4),
		node('ex.23.20', -1),
		node('mt.3.3', 1, 3),
		node('mc.1.3', 1, 1),
		node('ml.3.1', 1),
		node('lc.3.4', 1),
		node('jo.1.23', 2),
		node('atos.13.24', 2)
	],
	[
		edge('ex.23.20', 'is.40.3', 'thematic_parallel', 0.4),
		edge('is.40.3', 'mt.3.3', 'direct_quote'),
		edge('is.40.3', 'mc.1.3', 'direct_quote', 0.9),
		edge('is.40.3', 'ml.3.1', 'thematic_parallel'),
		edge('is.40.3', 'lc.3.4', 'fulfillment'),
		edge('mt.3.3', 'mc.1.3', 'thematic_parallel'),
		edge('mt.3.3', 'jo.1.23', 'allusion'),
		edge('mt.3.3', 'atos.13.24', 'thematic_parallel'),
		edge('mc.1.3', 'jo.1.23', 'direct_quote')
	]
);

describe('eras', () => {
	it('match the library for every book', () => {
		expect(ERA_LABELS).toHaveLength(ERAS.length);
		for (const book of bible) {
			expect(eraOf(book), book.name).toBe(BOOKS.find((b) => b.abbrev === book.abbrev)!.era);
		}
	});
});

describe('timeline axis', () => {
	it('gives all 66 books equal room, grouped by division in canon order', () => {
		const axis = buildAxis('canonical');
		expect(axis.books).toHaveLength(66);
		expect(axis.books[0].book.name).toBe('Genesis');
		expect(axis.books[65].book.name).toBe('Revelation');
		expect(axis.groups.map((g) => g.label)).toEqual([
			'Law',
			'History',
			'Wisdom',
			'Major Prophets',
			'Minor Prophets',
			'Gospels',
			'Acts',
			'Letters',
			'Revelation'
		]);
		expect(axis.groups.reduce((sum, g) => sum + g.width, 0)).toBeCloseTo(1, 9);
		expect(axis.divide).toBeCloseTo(39 / 66, 9);
	});

	it('orders by era, then canon, in chronological order', () => {
		const axis = buildAxis('chronological');
		expect(axis.books).toHaveLength(66);
		expect(axis.books.slice(0, 2).map((b) => b.book.name)).toEqual(['Genesis', 'Job']);
		const eras = axis.books.map((b) => eraOf(b.book));
		expect([...eras].sort((a, b) => a - b)).toEqual(eras);
		expect(axis.groups.map((g) => g.label)).toEqual([
			'Beginnings',
			'Exodus',
			'Conquest and judges',
			'United kingdom',
			'Divided kingdom',
			'Exile',
			'Return',
			'Life of Jesus',
			'Early church'
		]);
		// No Old Testament book is set after the Gospels, so the testaments still divide cleanly.
		expect(axis.divide).toBeCloseTo(39 / 66, 9);
	});

	it('places a verse inside its book, further along for a later chapter', () => {
		const axis = buildAxis('canonical');
		const isaiah = axis.books[22];
		const early = xOf(axis, { book: 'is', chapter: 1 });
		const late = xOf(axis, { book: 'is', chapter: 66 });
		expect(early).toBeGreaterThan(isaiah.start);
		expect(late).toBeLessThan(isaiah.start + isaiah.width);
		expect(late).toBeGreaterThan(early);
		expect(xOf(axis, { book: 'nope', chapter: 1 })).toBe(0);
		// The same verse moves when the order changes.
		expect(xOf(buildAxis('chronological'), { book: 'job', chapter: 1 })).toBeLessThan(
			xOf(axis, { book: 'job', chapter: 1 })
		);
	});
});

describe('direct links and lanes', () => {
	it('lists what is joined to the chosen verse, strongest first, with its direction', () => {
		const links = directLinks(sample);
		expect(links.map((l) => `${l.direction}:${l.node.id}:${l.kind}`)).toEqual([
			'later:mt.3.3:direct_quote',
			'later:mc.1.3:direct_quote',
			'later:lc.3.4:fulfillment',
			'later:ml.3.1:thematic_parallel',
			'earlier:ex.23.20:thematic_parallel'
		]);
	});

	it("puts each link in its kind's lane and hides the kinds switched off", () => {
		const axis = buildAxis('canonical');
		const lanes = buildLanes(directLinks(sample), axis, ALL_SHOWN);
		expect(lanes.map((l) => l.kind.id)).toEqual(KINDS.map((k) => k.id));
		expect(lanes[0].marks.map((m) => m.node.id)).toEqual(['mt.3.3', 'mc.1.3']);
		expect(lanes[1].marks).toEqual([]);
		expect(lanes[1].rows).toBe(1);
		const fewer = buildLanes(directLinks(sample), axis, { ...ALL_SHOWN, direct_quote: false });
		expect(fewer.map((l) => l.kind.id)).not.toContain('direct_quote');
	});

	it('steps crowded marks down a row, up to the most rows a lane takes', () => {
		const axis = buildAxis('canonical');
		const crowd = lineage(
			[node('is.40.3', 0), ...Array.from({ length: 7 }, (_, i) => node(`mt.3.${i + 1}`, 1))],
			Array.from({ length: 7 }, (_, i) => edge('is.40.3', `mt.3.${i + 1}`, 'allusion'))
		);
		const [lane] = buildLanes(directLinks(crowd), axis, {
			...ALL_SHOWN,
			direct_quote: false,
			thematic_parallel: false,
			fulfillment: false
		});
		expect(lane.rows).toBe(MAX_LANE_ROWS);
		expect(new Set(lane.marks.map((m) => m.row)).size).toBe(MAX_LANE_ROWS);
		expect(lane.marks.every((m) => m.row >= 0 && m.row < MAX_LANE_ROWS)).toBe(true);
		// Marks far apart share the top row.
		const spread = buildLanes(directLinks(sample), axis, ALL_SHOWN)[2];
		expect(spread.marks.map((m) => m.node.id)).toEqual(['ex.23.20', 'ml.3.1']);
		expect(spread.marks.every((m) => m.row === 0)).toBe(true);
	});
});

describe('family tree', () => {
	const base = { shown: ALL_SHOWN, open: new Set<string>(), limit: 12, all: false };

	it('draws the chosen verse, its direct echoes strongest first, and its origins', () => {
		const tree = buildTree(sample, base)!;
		expect(tree.root.node.id).toBe('is.40.3');
		expect(tree.root.children.map((c) => `${c.node.id}:${c.kind}`)).toEqual([
			'mt.3.3:direct_quote',
			'mc.1.3:direct_quote',
			'lc.3.4:fulfillment',
			'ml.3.1:thematic_parallel'
		]);
		expect(tree.root.children.every((c) => c.children.length === 0)).toBe(true);
		expect(tree.root.children.map((c) => c.canOpen)).toEqual([true, true, false, false]);
		expect(tree.origins.map((o) => o.node.id)).toEqual(['ex.23.20']);
		expect(tree.more).toBe(0);
	});

	it('opens a passage to show its own echoes, each drawn once', () => {
		const tree = buildTree(sample, { ...base, open: new Set(['mt.3.3', 'mc.1.3']) })!;
		const [matthew, mark] = tree.root.children;
		// Mark 1:3 is already a direct echo, so it is not drawn again under Matthew.
		expect(matthew.children.map((c) => c.node.id)).toEqual(['jo.1.23', 'atos.13.24']);
		// John 1:23 is drawn under Matthew, the first open parent that lists it.
		expect(mark.children).toEqual([]);
		expect(matthew.hidden).toBe(1);
	});

	it('honours the filter chips and the first-view limit', () => {
		const quotes = buildTree(sample, {
			...base,
			shown: { ...ALL_SHOWN, thematic_parallel: false, fulfillment: false }
		})!;
		expect(quotes.root.children.map((c) => c.node.id)).toEqual(['mt.3.3', 'mc.1.3']);
		expect(quotes.origins).toEqual([]);

		const limited = buildTree(sample, { ...base, limit: 2 })!;
		expect(limited.root.children).toHaveLength(2);
		expect(limited.more).toBe(2);
		expect(buildTree(sample, { ...base, limit: 2, all: true })!.root.children).toHaveLength(4);
	});

	it('answers null when the chosen verse is missing', () => {
		expect(buildTree({ ...sample, root: 'gn.1.1' }, base)).toBeNull();
	});
});

describe('labels', () => {
	it('names a verse as the reader does', () => {
		expect(nodeLabel({ book: 'is', chapter: 40, verse: 3 })).toBe('Isaiah 40:3');
		expect(nodeLabel({ book: 'jd', chapter: 1, verse: 14 })).toBe('Jude 14');
	});
});
