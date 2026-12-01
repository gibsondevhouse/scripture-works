// Scripture Echoes lineage (Subphase 4.1): one verse, the earlier passages it draws on, and the
// later passages that take it up, followed for up to three generations.
//
// Every edge in `scripture_echoes` runs from the canonically earlier passage to the later one
// (see crossrefs.ts), so the graph has no loops. The recursive query still carries the path it
// walked and refuses to step onto a verse already on it, so a bad row can never make it spin.
//
// All SQL is parameterised (PS-10); the route checks every input against the canon first (PS-11).

import { bookByAbbrev, dbCode, type BibleBook } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';
import type { Relationship } from '../bible.js';
import { query } from '../db.js';

export const DEFAULT_DEPTH = 2;
export const MAX_DEPTH = 3;
/** Most direct echoes, and most origins, returned for the chosen verse. Matches the 1-hop list. */
export const ROOT_LIMIT = 40;
/** Most echoes followed from any verse below the chosen one when gathering passages. `childCount` says how many it has. */
export const BRANCH_LIMIT = 8;
/** Most later passages in one answer: every direct echo and every one of theirs fits; a third generation is cut here. */
export const DOWNSTREAM_LIMIT = ROOT_LIMIT + ROOT_LIMIT * BRANCH_LIMIT;

export interface VerseRef {
	book: string;
	chapter: number;
	verse: number;
}

export interface LineageNode extends VerseRef {
	/** "is.40.3" */
	id: string;
	/** Book name, e.g. "Isaiah". */
	name: string;
	/** 1-based position of the book in the canon. */
	order: number;
	/** Law, History, Wisdom, Major Prophets, Minor Prophets, Gospels, Church History, Epistles, Apocalypse. */
	division: string;
	/** Chronological era of the book, 1 (earliest) to 10. */
	era: number;
	/**
	 * Steps from the chosen verse: 0 is the verse itself, 1 its direct echoes, 2 theirs, and -1 an
	 * earlier passage it draws on. A verse reached by more than one route keeps the shortest.
	 */
	generation: number;
	/** The verse in the text asked for; in the BSB when that text lacks it; in the KJV when the BSB does too. */
	text: string;
	/** The text `text` is actually in. */
	textId: TextId;
	/** How many later passages echo this verse in all, followed here or not. */
	childCount: number;
}

export interface LineageEdge {
	/** The earlier passage (node id). */
	from: string;
	/** The later passage that takes it up (node id). */
	to: string;
	kind: Relationship;
	/** 0–1. */
	score: number;
	summary: string | null;
}

export interface Lineage {
	/** Node id of the chosen verse. */
	root: string;
	depth: number;
	textId: TextId;
	nodes: LineageNode[];
	/**
	 * Every stored link between the passages in `nodes` that runs from the chosen verse or a later
	 * passage to a later passage, plus each origin's link to the chosen verse; earlier passage first.
	 * A later passage always has a link from the generation before it. A link whose two ends are in
	 * the same generation, or more than one apart, is a real cross-link, not a branch of the tree.
	 */
	edges: LineageEdge[];
	/** How many earlier passages the chosen verse draws on in all (at most ROOT_LIMIT are returned). */
	origins: number;
	/** True when DOWNSTREAM_LIMIT cut the answer short. */
	truncated: boolean;
}

export interface LineageOptions {
	depth?: number;
	textId?: TextId;
}

/** Runs one parameterised query. Tests pass their own to query a single connection. */
export type Runner = <T extends Record<string, unknown>>(text: string, values: unknown[]) => Promise<T[]>;

export const nodeId = (r: VerseRef): string => `${r.book}.${r.chapter}.${r.verse}`;

/** Strongest kind first, then the surest link, then canon order so the answer never shuffles. */
const RANK = (alias: string, book: string, chapter: string, verse: string) =>
	`CASE ${alias}.relationship_type WHEN 'direct_quote' THEN 0 WHEN 'fulfillment' THEN 1 WHEN 'allusion' THEN 2 ELSE 3 END,
	 ${alias}.confidence_score DESC, ${alias}.${book}, ${alias}.${chapter}, ${alias}.${verse}`;

const TREE_SQL = `
WITH RECURSIVE tree AS (
  SELECT NULL::text AS from_book, NULL::int AS from_chapter, NULL::int AS from_verse,
         $1::text AS book, $2::int AS chapter, $3::int AS verse,
         NULL::text AS kind, NULL::real AS score, NULL::text AS summary,
         0 AS depth, 0::bigint AS rank, 0::bigint AS parent_rank,
         ARRAY[$1::text || '.' || $2::int || '.' || $3::int] AS path
  UNION ALL
  SELECT p.book, p.chapter, p.verse, c.book, c.chapter, c.verse, c.kind, c.score, c.summary,
         p.depth + 1, c.rank, p.rank, p.path || (c.book || '.' || c.chapter || '.' || c.verse)
    FROM tree p
   CROSS JOIN LATERAL (
     SELECT e.echo_book_abbrev::text AS book, e.echo_chapter AS chapter, e.echo_verse AS verse,
            e.relationship_type::text AS kind, e.confidence_score AS score, e.ai_summary AS summary,
            ROW_NUMBER() OVER (ORDER BY ${RANK('e', 'echo_book_abbrev', 'echo_chapter', 'echo_verse')}) AS rank
       FROM scripture_echoes e
      WHERE e.origin_book_abbrev = p.book AND e.origin_chapter = p.chapter AND e.origin_verse = p.verse
        AND NOT (e.echo_book_abbrev || '.' || e.echo_chapter || '.' || e.echo_verse) = ANY(p.path)
      ORDER BY rank
      LIMIT CASE WHEN p.depth = 0 THEN $5::int ELSE $6::int END
   ) c
   WHERE p.depth < $4::int
)
SELECT from_book, from_chapter, from_verse, book, chapter, verse, kind, score, summary, depth, rank::int AS rank,
       parent_rank::int AS parent_rank
  FROM tree
 WHERE depth > 0`;

const ORIGINS_SQL = `
SELECT e.origin_book_abbrev::text AS book, e.origin_chapter AS chapter, e.origin_verse AS verse,
       e.relationship_type::text AS kind, e.confidence_score AS score, e.ai_summary AS summary,
       (COUNT(*) OVER ())::int AS total
  FROM scripture_echoes e
 WHERE e.echo_book_abbrev = $1 AND e.echo_chapter = $2 AND e.echo_verse = $3
 ORDER BY ${RANK('e', 'origin_book_abbrev', 'origin_chapter', 'origin_verse')}
 LIMIT $4`;

/** The asked-for text of each node. $4 is the translation code. */
const PLAIN_TEXT_JOIN = `
  LEFT JOIN verses t
    ON t.translation_code = $4 AND t.book_abbrev = n.book AND t.chapter = n.chapter AND t.verse = n.verse`;

/**
 * The Hebrew text keeps Hebrew numbering; versification_map gives the English verse where they
 * differ, and several Hebrew verses can land on one English verse (as in getChapter, whose answer
 * this matches verse for verse). Asked from the English side so each node costs two index lookups:
 * the Hebrew verses mapped onto it, plus the verse of the same number unless that one is mapped
 * elsewhere. $4 is the translation code.
 */
const HEBREW_TEXT_JOIN = `
  LEFT JOIN LATERAL (
    SELECT string_agg(x.text, ' ' ORDER BY x.chapter, x.verse) AS text
      FROM (
        SELECT v.chapter, v.verse, v.text
          FROM versification_map m
          JOIN verses v
            ON v.translation_code = m.source_translation
           AND v.book_abbrev = m.source_book
           AND v.chapter = m.source_chapter
           AND v.verse = m.source_verse
         WHERE m.source_translation = $4
           AND m.source_book = n.book
           AND m.target_book = n.book
           AND m.target_chapter = n.chapter
           AND m.target_verse = n.verse
           AND m.source_chapter BETWEEN n.chapter - 1 AND n.chapter + 1
        UNION ALL
        SELECT v.chapter, v.verse, v.text
          FROM verses v
         WHERE v.translation_code = $4
           AND v.book_abbrev = n.book
           AND v.chapter = n.chapter
           AND v.verse = n.verse
           AND NOT EXISTS (
             SELECT 1 FROM versification_map m
              WHERE m.source_translation = v.translation_code
                AND m.source_book = v.book_abbrev
                AND m.source_chapter = v.chapter
                AND m.source_verse = v.verse)
      ) x
  ) t ON TRUE`;

/**
 * Every stored link from the chosen verse, or a later passage in the answer, to another later
 * passage in the answer. The walk above follows only the strongest few links from each verse, so
 * it can reach a verse by a long way round and never see the short one; this fills those in.
 * $1-$3 are the chosen verse and the later passages (the earlier end), $4-$6 the later passages.
 */
const LINKS_SQL = `
SELECT e.origin_book_abbrev::text AS from_book, e.origin_chapter AS from_chapter, e.origin_verse AS from_verse,
       e.echo_book_abbrev::text AS book, e.echo_chapter AS chapter, e.echo_verse AS verse,
       e.relationship_type::text AS kind, e.confidence_score AS score, e.ai_summary AS summary
  FROM unnest($1::text[], $2::int[], $3::int[]) AS p(book, chapter, verse)
 CROSS JOIN LATERAL (
   -- OFFSET 0 keeps this an index lookup per passage; joined freely, the planner reads the whole table.
   SELECT x.* FROM scripture_echoes x
    WHERE x.origin_book_abbrev = p.book AND x.origin_chapter = p.chapter AND x.origin_verse = p.verse
   OFFSET 0
 ) e
 WHERE (e.echo_book_abbrev::text, e.echo_chapter, e.echo_verse)
       IN (SELECT * FROM unnest($4::text[], $5::int[], $6::int[]))
 ORDER BY ${RANK('e', 'echo_book_abbrev', 'echo_chapter', 'echo_verse')},
          e.origin_book_abbrev, e.origin_chapter, e.origin_verse`;

const hydrateSql = (textJoin: string) => `
SELECT n.book, n.chapter, n.verse,
       b.canonical_order AS "order", b.canonical_division AS division, b.chronological_era AS era,
       t.text AS text, f.text AS fallback, k.text AS last_resort,
       (SELECT COUNT(*) FROM scripture_echoes e
         WHERE e.origin_book_abbrev = n.book AND e.origin_chapter = n.chapter AND e.origin_verse = n.verse)::int AS child_count
  FROM unnest($1::text[], $2::int[], $3::int[]) AS n(book, chapter, verse)
  JOIN books b ON b.abbrev = n.book
  ${textJoin}
  LEFT JOIN verses f
    ON f.translation_code = 'en_bsb' AND f.book_abbrev = n.book AND f.chapter = n.chapter AND f.verse = n.verse
  LEFT JOIN verses k
    ON k.translation_code = 'en_kjv' AND k.book_abbrev = n.book AND k.chapter = n.chapter AND k.verse = n.verse`;

export interface TreeRow {
	from_book: string;
	from_chapter: number;
	from_verse: number;
	book: string;
	chapter: number;
	verse: number;
	kind: Relationship;
	score: number;
	summary: string | null;
	depth: number;
	rank: number;
	/** The rank of the verse this row was reached from, among its own parent's echoes (0 for the chosen verse). */
	parent_rank: number;
}

export type LinkRow = Omit<TreeRow, 'depth' | 'rank' | 'parent_rank'>;

export interface OriginRow extends VerseRef {
	kind: Relationship;
	score: number;
	summary: string | null;
	total: number;
}

export interface Shape {
	/** Generation by node id, in the order nodes were admitted (root first). */
	generations: Map<string, number>;
	refs: Map<string, VerseRef>;
	edges: LineageEdge[];
	truncated: boolean;
}

/**
 * Turns the rows of the two graph queries into one set of nodes and edges.
 *
 * The recursive query returns a row per route, so a verse reached twice appears twice; here it
 * becomes one node at its shortest distance and each edge is kept once. Rows are taken nearest
 * generation first and, within a generation, strongest link first, so when the cap cuts the answer
 * it cuts the weakest, most distant passages and shares what is left evenly between branches.
 */
export function shape(
	root: VerseRef,
	origins: readonly OriginRow[],
	tree: readonly TreeRow[],
	downstreamLimit = DOWNSTREAM_LIMIT
): Shape {
	const rootId = nodeId(root);
	const generations = new Map<string, number>([[rootId, 0]]);
	const refs = new Map<string, VerseRef>([
		[rootId, { book: root.book, chapter: root.chapter, verse: root.verse }]
	]);
	const edges: LineageEdge[] = [];
	const seen = new Set<string>();
	let truncated = false;
	let downstream = 0;

	const edge = (
		from: string,
		to: string,
		r: { kind: Relationship; score: number; summary: string | null }
	) => {
		const key = `${from}>${to}`;
		if (seen.has(key)) return;
		seen.add(key);
		edges.push({ from, to, kind: r.kind, score: r.score, summary: r.summary });
	};

	for (const r of origins) {
		// A book outside the 66-book canon has no place in the reader, so it is left out (as in getEchoes).
		if (!bookByAbbrev(r.book)) continue;
		const id = nodeId(r);
		if (id === rootId) continue;
		if (!generations.has(id)) {
			generations.set(id, -1);
			refs.set(id, { book: r.book, chapter: r.chapter, verse: r.verse });
		}
		edge(id, rootId, r);
	}

	const ordered = [...tree].sort(
		(a, b) =>
			a.depth - b.depth ||
			a.rank - b.rank ||
			a.parent_rank - b.parent_rank ||
			compare(a.from_book, b.from_book) ||
			a.from_chapter - b.from_chapter ||
			a.from_verse - b.from_verse ||
			compare(a.book, b.book) ||
			a.chapter - b.chapter ||
			a.verse - b.verse
	);
	for (const r of ordered) {
		if (!bookByAbbrev(r.book)) continue;
		const from = nodeId({ book: r.from_book, chapter: r.from_chapter, verse: r.from_verse });
		const to = nodeId(r);
		// A parent that was cut, or left out, takes its branch with it. An origin is never a parent here.
		const parent = generations.get(from);
		if (parent === undefined || parent < 0 || from === to) continue;
		const known = generations.get(to);
		if (known === undefined) {
			if (downstream >= downstreamLimit) {
				truncated = true;
				continue;
			}
			downstream += 1;
			generations.set(to, r.depth);
			refs.set(to, { book: r.book, chapter: r.chapter, verse: r.verse });
		} else if (known <= 0) {
			// Never draw a later passage back onto the chosen verse or one of its origins.
			continue;
		}
		edge(from, to, r);
	}

	return { generations, refs, edges, truncated };
}

/** Plain code-unit order, so the answer does not depend on the server's locale. */
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Adds the links the walk did not follow and puts every later passage at its true distance.
 *
 * `links` are all stored links between passages already in the answer (LINKS_SQL). A direct echo
 * of the chosen verse that the walk only reached through another verse gains its link to the
 * chosen verse here and moves up to generation 1. No passage is added or removed.
 */
export function settle(root: VerseRef, shaped: Shape, links: readonly LinkRow[]): Shape {
	const rootId = nodeId(root);
	const edges = shaped.edges.filter((e) => e.to === rootId);
	const seen = new Set(edges.map((e) => `${e.from}>${e.to}`));
	const add = (e: LineageEdge) => {
		const key = `${e.from}>${e.to}`;
		const fromGen = shaped.generations.get(e.from);
		const toGen = shaped.generations.get(e.to);
		// Only between the chosen verse and later passages, or two later passages; never a loop.
		if (fromGen === undefined || toGen === undefined || fromGen < 0 || toGen <= 0) return;
		if (e.from === e.to || seen.has(key)) return;
		seen.add(key);
		edges.push(e);
	};
	for (const e of shaped.edges) if (e.to !== rootId) add(e);
	for (const r of links) {
		add({
			from: nodeId({ book: r.from_book, chapter: r.from_chapter, verse: r.from_verse }),
			to: nodeId(r),
			kind: r.kind,
			score: r.score,
			summary: r.summary
		});
	}

	// Shortest distance from the chosen verse along the links kept, breadth first.
	const out = new Map<string, string[]>();
	for (const e of edges) {
		if (e.to === rootId) continue;
		const list = out.get(e.from);
		if (list) list.push(e.to);
		else out.set(e.from, [e.to]);
	}
	const distance = new Map<string, number>([[rootId, 0]]);
	let frontier = [rootId];
	while (frontier.length) {
		const next: string[] = [];
		for (const id of frontier) {
			for (const to of out.get(id) ?? []) {
				if (distance.has(to)) continue;
				distance.set(to, distance.get(id)! + 1);
				next.push(to);
			}
		}
		frontier = next;
	}
	const generations = new Map<string, number>();
	for (const [id, g] of shaped.generations) generations.set(id, g > 0 ? (distance.get(id) ?? g) : g);

	return { generations, refs: shaped.refs, edges, truncated: shaped.truncated };
}

export function clampDepth(depth: number | undefined): number {
	if (depth === undefined || !Number.isInteger(depth)) return DEFAULT_DEPTH;
	return Math.min(MAX_DEPTH, Math.max(1, depth));
}

/**
 * The lineage of one verse. `book`, `chapter` and `verse` must already be checked against the canon.
 */
export async function getLineage(
	book: BibleBook,
	chapter: number,
	verse: number,
	options: LineageOptions = {},
	run: Runner = query
): Promise<Lineage> {
	const depth = clampDepth(options.depth);
	const textId: TextId = options.textId && Object.hasOwn(dbCode, options.textId) ? options.textId : 'bsb';
	const root: VerseRef = { book: book.abbrev, chapter, verse };

	const [tree, origins] = await Promise.all([
		run<TreeRow & Record<string, unknown>>(TREE_SQL, [
			book.abbrev,
			chapter,
			verse,
			depth,
			ROOT_LIMIT,
			BRANCH_LIMIT
		]),
		run<OriginRow & Record<string, unknown>>(ORIGINS_SQL, [book.abbrev, chapter, verse, ROOT_LIMIT])
	]);

	const shaped = shape(root, origins, tree);
	const ids = [...shaped.generations.keys()];
	const list = ids.map((id) => shaped.refs.get(id)!);
	const later = list.filter((r) => shaped.generations.get(nodeId(r))! > 0);
	const earlier = [root, ...later];
	const columns = (refs: VerseRef[]) => [
		refs.map((r) => r.book),
		refs.map((r) => r.chapter),
		refs.map((r) => r.verse)
	];

	const linksQuery = later.length
		? run<LinkRow & Record<string, unknown>>(LINKS_SQL, [...columns(earlier), ...columns(later)])
		: Promise.resolve([]);
	const rowsQuery = run<{
		book: string;
		chapter: number;
		verse: number;
		order: number;
		division: string;
		era: number;
		text: string | null;
		fallback: string | null;
		last_resort: string | null;
		child_count: number;
	}>(hydrateSql(textId === 'wlc' ? HEBREW_TEXT_JOIN : PLAIN_TEXT_JOIN), [...columns(list), dbCode[textId]]);
	const [links, rows] = await Promise.all([linksQuery, rowsQuery]);
	const { generations, refs, edges, truncated } = settle(root, shaped, links);
	const details = new Map(rows.map((r) => [nodeId(r), r]));

	const nodes: LineageNode[] = [];
	for (const id of ids) {
		const ref = refs.get(id)!;
		const row = details.get(id);
		const registry = bookByAbbrev(ref.book);
		if (!row || !registry) continue;
		// The text asked for; else the BSB; else the KJV, for the few verses the BSB does not number.
		const filled = (t: string | null) => (t?.trim() ? t : null);
		const own = filled(row.text);
		const bsb = filled(row.fallback);
		const kjv = filled(row.last_resort);
		nodes.push({
			id,
			book: ref.book,
			chapter: ref.chapter,
			verse: ref.verse,
			name: registry.name,
			order: row.order,
			division: row.division,
			era: row.era,
			generation: generations.get(id)!,
			text: own ?? bsb ?? kjv ?? '',
			textId: own ? textId : bsb || !kjv ? 'bsb' : 'kjv',
			childCount: row.child_count
		});
	}

	// Nearest first, then canon order: the chosen verse, its origins, its echoes, theirs.
	const rankOf = (g: number) => (g === 0 ? 0 : g < 0 ? 1 : g + 1);
	nodes.sort(
		(a, b) =>
			rankOf(a.generation) - rankOf(b.generation) ||
			a.order - b.order ||
			a.chapter - b.chapter ||
			a.verse - b.verse
	);

	const kept = new Set(nodes.map((n) => n.id));
	return {
		root: nodeId(root),
		depth,
		textId,
		nodes,
		edges: edges.filter((e) => kept.has(e.from) && kept.has(e.to)),
		origins: origins.length ? origins[0].total : 0,
		truncated
	};
}
