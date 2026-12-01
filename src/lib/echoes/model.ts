// What the two Scripture Echoes views draw, worked out from one lineage answer (Subphases 4.2, 4.3).
// Pure functions: no DOM and no requests, so they are tested on their own.

import { bible, bookByAbbrev, type BibleBook } from '#lib/bible.js';
import type { Relationship } from '#lib/server/bible.js';
import type { Lineage, LineageEdge, LineageNode } from '#lib/server/echoes/lineage-service.js';

export interface Kind {
	id: Relationship;
	/** Lane and chip label. */
	label: string;
	/** Badge on a card: how the later passage uses the earlier one. */
	badge: string;
	css: 'quote' | 'allusion' | 'parallel' | 'fulfillment';
}

/** The four relationships, in the order of the timeline's lanes. */
export const KINDS: readonly Kind[] = [
	{ id: 'direct_quote', label: 'Direct quotation', badge: 'Quotes', css: 'quote' },
	{ id: 'allusion', label: 'Clear allusion', badge: 'Alludes', css: 'allusion' },
	{ id: 'thematic_parallel', label: 'Thematic parallel', badge: 'Parallel', css: 'parallel' },
	{ id: 'fulfillment', label: 'Fulfillment', badge: 'Fulfills', css: 'fulfillment' }
];
export const kindOf = (id: Relationship): Kind => KINDS.find((k) => k.id === id) ?? KINDS[2];

/** Strongest kind first: a quotation outranks a fulfilment, an allusion, a parallel (as the server ranks). */
const STRENGTH: Record<Relationship, number> = {
	direct_quote: 0,
	fulfillment: 1,
	allusion: 2,
	thematic_parallel: 3
};
const stronger = (a: { kind: Relationship; score: number }, b: { kind: Relationship; score: number }) =>
	STRENGTH[a.kind] - STRENGTH[b.kind] || b.score - a.score;

export type Shown = Record<Relationship, boolean>;
export const ALL_SHOWN: Shown = {
	direct_quote: true,
	allusion: true,
	thematic_parallel: true,
	fulfillment: true
};

// ---------------------------------------------------------------------------------------------
// Eras (chronological order). The same key as `ERAS` in src/lib/server/corpus-allowlist.ts, which
// the browser cannot import; eras.spec.ts keeps the two in step.
// ---------------------------------------------------------------------------------------------

export const ERA_LABELS: readonly string[] = [
	'Beginnings',
	'Exodus',
	'Conquest and judges',
	'United kingdom',
	'Divided kingdom',
	'Exile',
	'Return',
	'Between the testaments',
	'Life of Jesus',
	'Early church'
];

/** Era (1–10) of each of the 66 books, in canon order. */
const ERA_BY_INDEX: readonly number[] = [
	// Genesis – Deuteronomy
	1, 2, 2, 2, 2,
	// Joshua – Esther
	3, 3, 3, 4, 4, 5, 5, 4, 5, 7, 7, 7,
	// Job – Song of Songs
	1, 4, 4, 4, 4,
	// Isaiah – Daniel
	5, 5, 6, 6, 6,
	// Hosea – Malachi
	5, 5, 5, 6, 5, 5, 5, 5, 5, 7, 7, 7,
	// Matthew – John
	9, 9, 9, 9,
	// Acts – Revelation
	10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10
];
export const eraOf = (book: BibleBook): number => ERA_BY_INDEX[book.index] ?? 10;

// ---------------------------------------------------------------------------------------------
// The timeline's horizontal axis
// ---------------------------------------------------------------------------------------------

export type AxisOrder = 'canonical' | 'chronological';

export interface AxisBook {
	book: BibleBook;
	/** Left edge and width as fractions of the axis, 0–1. */
	start: number;
	width: number;
}
export interface AxisGroup {
	label: string;
	start: number;
	width: number;
}
export interface Axis {
	order: AxisOrder;
	books: AxisBook[];
	groups: AxisGroup[];
	/** Where the New Testament begins, 0–1; undefined when the order mixes the testaments. */
	divide?: number;
}

/**
 * Every book gets the same width, so a short book is as easy to find as a long one. In canon order
 * the books are grouped by division; in chronological order by the era each is set in, and within
 * an era they keep canon order.
 */
export function buildAxis(order: AxisOrder): Axis {
	const ordered =
		order === 'canonical' ? bible : [...bible].sort((a, b) => eraOf(a) - eraOf(b) || a.index - b.index);
	const width = 1 / ordered.length;
	const books = ordered.map((book, i) => ({ book, start: i * width, width }));
	const label = (book: BibleBook) => (order === 'canonical' ? book.division : ERA_LABELS[eraOf(book) - 1]);
	const groups: AxisGroup[] = [];
	for (const b of books) {
		const name = label(b.book);
		const last = groups[groups.length - 1];
		if (last && last.label === name) last.width += b.width;
		else groups.push({ label: name, start: b.start, width: b.width });
	}
	const firstNew = books.find((b) => b.book.testament === 'NT');
	const mixed = firstNew ? books.some((b) => b.start > firstNew.start && b.book.testament === 'OT') : true;
	return { order, books, groups, divide: firstNew && !mixed ? firstNew.start : undefined };
}

/** Where a verse falls along the axis, 0–1: its book's column, and how far through the book it is. */
export function xOf(axis: Axis, ref: { book: string; chapter: number }): number {
	const slot = axis.books.find((b) => b.book.abbrev === ref.book);
	if (!slot) return 0;
	const through = Math.min(1, Math.max(0, (ref.chapter - 0.5) / slot.book.chapters));
	return slot.start + slot.width * through;
}

// ---------------------------------------------------------------------------------------------
// The timeline's marks: the passages joined directly to the chosen verse
// ---------------------------------------------------------------------------------------------

export interface Link {
	node: LineageNode;
	kind: Relationship;
	score: number;
	/** "earlier": the chosen verse draws on this passage. "later": this passage takes it up. */
	direction: 'earlier' | 'later';
}

/** The passages joined directly to the chosen verse, strongest first. */
export function directLinks(lineage: Lineage): Link[] {
	const byId = new Map(lineage.nodes.map((n) => [n.id, n]));
	const links: Link[] = [];
	for (const e of lineage.edges) {
		const later = e.from === lineage.root;
		if (!later && e.to !== lineage.root) continue;
		const node = byId.get(later ? e.to : e.from);
		if (!node || node.id === lineage.root) continue;
		links.push({ node, kind: e.kind, score: e.score, direction: later ? 'later' : 'earlier' });
	}
	return links.sort(
		(a, b) => stronger(a, b) || a.node.order - b.node.order || a.node.chapter - b.node.chapter
	);
}

export interface Mark extends Link {
	/** 0–1 along the axis. */
	x: number;
	/** Row within its lane, 0 at the top, so marks that would sit on top of each other step down. */
	row: number;
}
export interface Lane {
	kind: Kind;
	marks: Mark[];
	rows: number;
}

/** Most rows a lane grows to before marks are allowed to overlap. */
export const MAX_LANE_ROWS = 4;

/**
 * Lays the direct links out in the four lanes. `gap` is the least distance, as a fraction of the
 * axis, between two marks on one row; closer marks go to the next row down.
 */
export function buildLanes(links: readonly Link[], axis: Axis, shown: Shown, gap = 0.018): Lane[] {
	return KINDS.filter((k) => shown[k.id]).map((kind) => {
		const placed = links
			.filter((l) => l.kind === kind.id)
			.map((l) => ({ ...l, x: xOf(axis, l.node), row: 0 }))
			.sort((a, b) => a.x - b.x || a.node.chapter - b.node.chapter || a.node.verse - b.node.verse);
		const ends: number[] = [];
		for (const mark of placed) {
			let row = ends.findIndex((end) => mark.x - end >= gap);
			if (row === -1) {
				if (ends.length < MAX_LANE_ROWS) row = ends.length;
				// Full: share the row whose last mark is furthest left.
				else row = ends.indexOf(Math.min(...ends));
			}
			ends[row] = mark.x;
			mark.row = row;
		}
		return { kind, marks: placed, rows: Math.max(1, ends.length) };
	});
}

// ---------------------------------------------------------------------------------------------
// The family tree
// ---------------------------------------------------------------------------------------------

export interface Branch {
	node: LineageNode;
	/** How this passage uses its parent in the tree; undefined for the chosen verse. */
	kind?: Relationship;
	children: Branch[];
	/** Echoes of this passage that are not drawn below it (open it, or re-root, to see them). */
	hidden: number;
	/** Whether this passage has echoes in the answer that could be opened below it. */
	canOpen: boolean;
}

export interface TreeOptions {
	shown: Shown;
	/** Ids of first-generation passages whose own echoes are drawn. */
	open: ReadonlySet<string>;
	/** Most direct echoes drawn at first; `all` lifts it. */
	limit: number;
	all: boolean;
}

export interface Tree {
	root: Branch;
	/** Earlier passages the chosen verse draws on, strongest first. */
	origins: { node: LineageNode; kind: Relationship }[];
	/** Direct echoes of the kinds shown that the limit left out. */
	more: number;
}

/** Most earlier passages drawn above the chosen verse. */
export const ORIGIN_LIMIT = 6;
/** Direct echoes drawn before "Show all". */
export const CHILD_LIMIT = 12;

/**
 * Builds the tree the graph draws. A passage reached from two parents is drawn once, under the
 * first open parent that lists it, so no card repeats.
 */
export function buildTree(lineage: Lineage, options: TreeOptions): Tree | null {
	const byId = new Map(lineage.nodes.map((n) => [n.id, n]));
	const rootNode = byId.get(lineage.root);
	if (!rootNode) return null;

	const out = new Map<string, LineageEdge[]>();
	for (const e of lineage.edges) {
		const list = out.get(e.from);
		if (list) list.push(e);
		else out.set(e.from, [e]);
	}
	const childrenOf = (id: string, generation: number) =>
		(out.get(id) ?? [])
			.filter((e) => options.shown[e.kind] && byId.get(e.to)?.generation === generation)
			.sort((a, b) => stronger(a, b) || (a.to < b.to ? -1 : 1));

	const direct = childrenOf(lineage.root, 1);
	const drawn = options.all ? direct : direct.slice(0, options.limit);
	const used = new Set<string>([lineage.root, ...drawn.map((e) => e.to)]);

	const children: Branch[] = drawn.map((edge) => {
		const node = byId.get(edge.to)!;
		const below = childrenOf(node.id, 2);
		const branches: Branch[] = [];
		if (options.open.has(node.id)) {
			for (const e of below) {
				if (used.has(e.to)) continue;
				used.add(e.to);
				const grandchild = byId.get(e.to)!;
				branches.push({
					node: grandchild,
					kind: e.kind,
					children: [],
					hidden: grandchild.childCount,
					canOpen: false
				});
			}
		}
		return {
			node,
			kind: edge.kind,
			children: branches,
			hidden: Math.max(0, node.childCount - branches.length),
			canOpen: below.length > 0
		};
	});

	const origins = lineage.edges
		.filter((e) => e.to === lineage.root && options.shown[e.kind] && byId.get(e.from)?.generation === -1)
		.sort((a, b) => stronger(a, b) || (a.from < b.from ? -1 : 1))
		.slice(0, ORIGIN_LIMIT)
		.map((e) => ({ node: byId.get(e.from)!, kind: e.kind }));

	return {
		root: {
			node: rootNode,
			children,
			hidden: Math.max(0, rootNode.childCount - children.length),
			canOpen: false
		},
		origins,
		more: direct.length - drawn.length
	};
}

/** "Isaiah 40:3" for a node; a one-chapter book names its verses directly. */
export function nodeLabel(node: { book: string; chapter: number; verse: number }): string {
	const book = bookByAbbrev(node.book);
	if (!book) return `${node.book} ${node.chapter}:${node.verse}`;
	return book.chapters === 1 ? `${book.name} ${node.verse}` : `${book.name} ${node.chapter}:${node.verse}`;
}
