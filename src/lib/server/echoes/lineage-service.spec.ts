import { afterAll, describe, expect, it } from 'vitest';
import { bookByAbbrev } from '#lib/bible.js';
import { getChapter, type Relationship } from '../bible.js';
import { db } from '../db.js';
import { writer } from '../db-write.js';
import {
	BRANCH_LIMIT,
	DOWNSTREAM_LIMIT,
	MAX_DEPTH,
	ROOT_LIMIT,
	clampDepth,
	getLineage,
	nodeId,
	settle,
	shape,
	type Lineage,
	type LinkRow,
	type OriginRow,
	type Runner,
	type TreeRow
} from './lineage-service.js';

// Subphase 4.1. The graph tests need the local database (`npm run db:up`) with the corpus and
// echoes seeded (`npm run db:seed`), like study-tools.spec.ts.

afterAll(async () => {
	await writer().end();
	await db().end();
});

const book = (abbrev: string) => bookByAbbrev(abbrev)!;
const ref = (id: string) => {
	const [b, c, v] = id.split('.');
	return { book: b, chapter: Number(c), verse: Number(v) };
};
const row = (
	from: string,
	to: string,
	depth: number,
	rank = 1,
	kind: Relationship = 'allusion',
	parent_rank = 0
): TreeRow => {
	const f = ref(from);
	return {
		from_book: f.book,
		from_chapter: f.chapter,
		from_verse: f.verse,
		...ref(to),
		kind,
		score: 1,
		summary: null,
		depth,
		rank,
		parent_rank
	};
};
const link = (from: string, to: string, kind: Relationship = 'thematic_parallel'): LinkRow => {
	const { depth: _d, rank: _r, parent_rank: _p, ...rest } = row(from, to, 0, 0, kind);
	return rest;
};
const origin = (id: string, total = 1): OriginRow => ({
	...ref(id),
	kind: 'thematic_parallel',
	score: 0.5,
	summary: null,
	total
});
const gen = (l: Lineage, generation: number) => l.nodes.filter((n) => n.generation === generation);
const ids = (l: Lineage, generation: number) => gen(l, generation).map((n) => n.id);

/** Every edge joins two returned nodes, earlier passage first, and no edge or node repeats. */
function expectSound(l: Lineage) {
	const byId = new Map(l.nodes.map((n) => [n.id, n]));
	expect(byId.size).toBe(l.nodes.length);
	expect(new Set(l.edges.map((e) => `${e.from}>${e.to}`)).size).toBe(l.edges.length);
	const place = (id: string) => {
		const n = byId.get(id)!;
		return n.order * 1_000_000 + n.chapter * 1000 + n.verse;
	};
	for (const e of l.edges) {
		expect(byId.has(e.from), e.from).toBe(true);
		expect(byId.has(e.to), e.to).toBe(true);
		expect(place(e.from), `${e.from} > ${e.to}`).toBeLessThan(place(e.to));
	}
	// Every node but the chosen verse hangs off something: a later passage off the generation before it.
	for (const n of l.nodes) {
		if (n.generation > 0) {
			expect(
				l.edges.some((e) => e.to === n.id && byId.get(e.from)!.generation === n.generation - 1),
				n.id
			).toBe(true);
		}
		if (n.generation < 0) expect(l.edges.some((e) => e.from === n.id && e.to === l.root)).toBe(true);
	}
}

describe('shaping rows into a lineage', () => {
	const root = ref('is.40.3');

	it('keeps a verse reached twice once, at its shortest distance, with both links', () => {
		const s = shape(
			root,
			[],
			[
				row('is.40.3', 'mt.3.3', 1, 1),
				row('is.40.3', 'mc.1.3', 1, 2),
				row('mt.3.3', 'mc.1.3', 2, 1),
				row('mt.3.3', 'lc.3.4', 2, 2),
				row('mc.1.3', 'lc.3.4', 2, 1)
			]
		);
		expect(Object.fromEntries(s.generations)).toEqual({
			'is.40.3': 0,
			'mt.3.3': 1,
			'mc.1.3': 1,
			'lc.3.4': 2
		});
		expect(s.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(
			['is.40.3>mc.1.3', 'is.40.3>mt.3.3', 'mc.1.3>lc.3.4', 'mt.3.3>lc.3.4', 'mt.3.3>mc.1.3'].sort()
		);
		expect(s.truncated).toBe(false);
	});

	it('keeps one edge when the same link arrives by two routes', () => {
		const s = shape(
			root,
			[],
			[
				row('is.40.3', 'mt.3.3', 1),
				row('is.40.3', 'mc.1.3', 1, 2),
				row('mt.3.3', 'mc.1.3', 2),
				row('mc.1.3', 'jo.1.23', 2),
				row('mc.1.3', 'jo.1.23', 3)
			]
		);
		expect(s.edges.filter((e) => e.from === 'mc.1.3' && e.to === 'jo.1.23')).toHaveLength(1);
		expect(s.generations.get('jo.1.23')).toBe(2);
	});

	it('puts origins at generation -1 and points them at the chosen verse', () => {
		const s = shape(root, [origin('ex.23.20'), origin('is.35.8')], [row('is.40.3', 'mt.3.3', 1)]);
		expect(s.generations.get('ex.23.20')).toBe(-1);
		expect(s.edges).toContainEqual({
			from: 'is.35.8',
			to: 'is.40.3',
			kind: 'thematic_parallel',
			score: 0.5,
			summary: null
		});
	});

	it('never loops: a row leading back to the chosen verse, an origin or itself is dropped', () => {
		const s = shape(
			root,
			[origin('ex.23.20')],
			[
				row('is.40.3', 'mt.3.3', 1),
				row('mt.3.3', 'is.40.3', 2),
				row('mt.3.3', 'ex.23.20', 2),
				row('mt.3.3', 'mt.3.3', 2),
				row('ex.23.20', 'lc.3.4', 2)
			]
		);
		expect([...s.generations.keys()]).toEqual(['is.40.3', 'ex.23.20', 'mt.3.3']);
		expect(s.edges.map((e) => `${e.from}>${e.to}`)).toEqual(['ex.23.20>is.40.3', 'is.40.3>mt.3.3']);
	});

	it('cuts the most distant, weakest passages first and takes their branches with them', () => {
		const s = shape(
			root,
			[origin('ex.23.20')],
			[
				row('is.40.3', 'mt.3.3', 1, 1),
				row('is.40.3', 'mc.1.3', 1, 2),
				row('mt.3.3', 'lc.3.4', 2, 1),
				row('mt.3.3', 'jo.1.23', 2, 2),
				row('mc.1.3', 'lc.1.76', 2, 1),
				row('jo.1.23', 'ap.1.1', 3, 1)
			],
			4
		);
		// Rank 1 of each branch before rank 2 of any; origins do not count toward the cap.
		expect([...s.generations.keys()]).toEqual([
			'is.40.3',
			'ex.23.20',
			'mt.3.3',
			'mc.1.3',
			'lc.1.76',
			'lc.3.4'
		]);
		expect(s.truncated).toBe(true);
		expect(s.edges.some((e) => e.from === 'jo.1.23' || e.to === 'jo.1.23')).toBe(false);
	});

	it('when the cap falls inside a tier, the strongest parents keep their echo', () => {
		const s = shape(
			root,
			[],
			[
				row('is.40.3', 'mt.3.3', 1, 1),
				row('is.40.3', 'ap.1.1', 1, 2),
				// Same depth and rank: the child of the root's first echo wins over the second's,
				// though "ap" sorts before "mt".
				row('ap.1.1', 'ap.2.2', 2, 1, 'allusion', 2),
				row('mt.3.3', 'lc.3.4', 2, 1, 'allusion', 1)
			],
			3
		);
		expect([...s.generations.keys()]).toEqual(['is.40.3', 'mt.3.3', 'ap.1.1', 'lc.3.4']);
		expect(s.truncated).toBe(true);
	});

	it('leaves out books that are not in the 66-book canon', () => {
		const s = shape(
			root,
			[origin('tb.1.1')],
			[row('is.40.3', 'sr.1.1', 1), row('sr.1.1', 'mt.3.3', 2), row('is.40.3', 'mc.1.3', 1, 2)]
		);
		expect([...s.generations.keys()]).toEqual(['is.40.3', 'mc.1.3']);
		expect(s.edges).toHaveLength(1);
	});

	it('adds the links the walk missed and moves a direct echo up to its true generation', () => {
		// Hebrews 13:20 is a direct echo the walk cut, reached only through Luke 2:14.
		const shaped = shape(
			root,
			[origin('ex.23.20')],
			[row('is.40.3', 'lc.2.14', 1), row('lc.2.14', 'hb.13.20', 2)]
		);
		expect(shaped.generations.get('hb.13.20')).toBe(2);
		const s = settle(root, shaped, [
			link('is.40.3', 'lc.2.14', 'allusion'),
			link('is.40.3', 'hb.13.20'),
			link('lc.2.14', 'hb.13.20'),
			// Ignored: a passage not in the answer, a link back to the chosen verse, to an origin, from an origin, and a loop.
			link('is.40.3', 'ap.1.1'),
			link('hb.13.20', 'is.40.3'),
			link('lc.2.14', 'ex.23.20'),
			link('ex.23.20', 'lc.2.14'),
			link('lc.2.14', 'lc.2.14')
		]);
		expect(Object.fromEntries(s.generations)).toEqual({
			'is.40.3': 0,
			'ex.23.20': -1,
			'lc.2.14': 1,
			'hb.13.20': 1
		});
		expect(s.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(
			['ex.23.20>is.40.3', 'is.40.3>hb.13.20', 'is.40.3>lc.2.14', 'lc.2.14>hb.13.20'].sort()
		);
		// The walk's own classification of a link is kept, not replaced.
		expect(s.edges.find((e) => e.to === 'lc.2.14')!.kind).toBe('allusion');
	});

	it('keeps depth within 1 to 3', () => {
		expect(clampDepth(undefined)).toBe(2);
		expect(clampDepth(0)).toBe(1);
		expect(clampDepth(9)).toBe(MAX_DEPTH);
		expect(clampDepth(2.5)).toBe(2);
		expect(clampDepth(Number.NaN)).toBe(2);
	});
});

describe('lineage from the library', () => {
	it('gives Isaiah 40:3 its origins, its echoes and their echoes', async () => {
		const l = await getLineage(book('is'), 40, 3);
		expectSound(l);
		expect(l.root).toBe('is.40.3');
		expect(l.depth).toBe(2);
		expect(l.truncated).toBe(false);

		const root = l.nodes[0];
		expect(root).toMatchObject({
			id: 'is.40.3',
			name: 'Isaiah',
			order: 23,
			division: 'Major Prophets',
			generation: 0,
			textId: 'bsb'
		});
		expect(root.era).toBeGreaterThanOrEqual(1);
		expect(root.text).toContain('Prepare the way');

		// The four Gospels quote it outright.
		const children = gen(l, 1);
		expect(children).toHaveLength(root.childCount);
		const kindOf = (to: string) => l.edges.find((e) => e.from === l.root && e.to === to)?.kind;
		for (const id of ['mt.3.3', 'mc.1.3', 'lc.3.4', 'jo.1.23']) expect(kindOf(id), id).toBe('direct_quote');
		expect(kindOf('ml.3.1')).toBe('thematic_parallel');
		expect(kindOf('lc.1.76')).toBe('allusion');

		// A second generation exists, each verse hanging off a first-generation one.
		const grandchildren = gen(l, 2);
		expect(grandchildren.length).toBeGreaterThan(10);
		const first = new Set(ids(l, 1));
		for (const g of grandchildren) {
			expect(
				l.edges.some((e) => e.to === g.id && first.has(e.from)),
				g.id
			).toBe(true);
			expect(g.text.length).toBeGreaterThan(0);
		}

		// Earlier passages it draws on.
		const origins = gen(l, -1);
		expect(origins.length).toBe(l.origins);
		expect(origins.length).toBeGreaterThan(0);
		for (const o of origins) expect(o.order).toBeLessThanOrEqual(23);
	});

	it('answers for every verse of Genesis 22:1–14', async () => {
		const all = await Promise.all(
			Array.from({ length: 14 }, (_, i) => getLineage(book('gn'), 22, i + 1, { depth: 2 }))
		);
		for (const l of all) expectSound(l);
		// The binding of Isaac is taken up in Hebrews 11:17 and James 2:21, and those are taken up again.
		const first = all[0];
		expect(ids(first, 1)).toContain('hb.11.17');
		expect(gen(first, 2).length).toBeGreaterThan(0);
		const direct = new Set(all.flatMap((l) => ids(l, 1)));
		expect(direct.has('tg.2.21')).toBe(true);
		// A verse with no echoes still answers, alone.
		for (const l of all) {
			const root = l.nodes[0];
			expect(root.generation).toBe(0);
			expect(gen(l, 1).length).toBe(Math.min(root.childCount, ROOT_LIMIT));
		}
	});

	it('stops at the depth asked for', async () => {
		const one = await getLineage(book('is'), 40, 3, { depth: 1 });
		expectSound(one);
		expect(gen(one, 2)).toHaveLength(0);
		expect(gen(one, 1).length).toBeGreaterThan(0);
		expect(one.nodes.every((n) => n.generation <= 1)).toBe(true);
		// Links between two direct echoes are part of the answer even at depth 1.
		expect(one.edges.some((e) => e.from !== one.root && e.to !== one.root)).toBe(true);

		const three = await getLineage(book('is'), 40, 3, { depth: 3 });
		expectSound(three);
		expect(gen(three, 3).length).toBeGreaterThan(0);
		expect(Math.max(...three.nodes.map((n) => n.generation))).toBe(3);
	});

	it('caps a crowded answer, and still files every direct echo it holds as one', async () => {
		// Isaiah 9:6 has 117 direct echoes: more than are followed, and far more than fit at depth 3.
		const l = await getLineage(book('is'), 9, 6, { depth: 3 });
		expectSound(l);
		const downstream = l.nodes.filter((n) => n.generation > 0);
		expect(l.nodes[0].childCount).toBeGreaterThan(ROOT_LIMIT);
		expect(downstream).toHaveLength(DOWNSTREAM_LIMIT);
		expect(l.truncated).toBe(true);
		expect(DOWNSTREAM_LIMIT).toBe(ROOT_LIMIT + ROOT_LIMIT * BRANCH_LIMIT);

		// Whatever route found it, a passage that echoes the chosen verse directly is generation 1
		// and is joined to it.
		const direct = await db().query<{ id: string }>(
			`SELECT echo_book_abbrev || '.' || echo_chapter || '.' || echo_verse AS id
			   FROM scripture_echoes
			  WHERE origin_book_abbrev = 'is' AND origin_chapter = 9 AND origin_verse = 6`
		);
		const directIds = new Set(direct.rows.map((r) => r.id));
		const first = ids(l, 1);
		expect(first.length).toBeGreaterThan(ROOT_LIMIT);
		for (const n of downstream) {
			expect(n.generation === 1, n.id).toBe(directIds.has(n.id));
			expect(
				l.edges.some((e) => e.from === l.root && e.to === n.id),
				n.id
			).toBe(directIds.has(n.id));
		}

		// Asking for more generations never loses a passage the shorter answer had.
		const two = await getLineage(book('is'), 9, 6, { depth: 2 });
		expectSound(two);
		expect(two.truncated).toBe(false);
		const deep = new Set(l.nodes.map((n) => n.id));
		for (const n of two.nodes) expect(deep.has(n.id), n.id).toBe(true);
	});

	it('returns the same answer every time', async () => {
		const a = await getLineage(book('sl'), 22, 1, { depth: 3 });
		const b = await getLineage(book('sl'), 22, 1, { depth: 3 });
		expect(b).toEqual(a);
	});

	it('quotes verses in the text asked for, and in the BSB where that text has no such verse', async () => {
		const kjv = await getLineage(book('is'), 40, 3, { textId: 'kjv' });
		expect(kjv.textId).toBe('kjv');
		expect(kjv.nodes.every((n) => n.textId === 'kjv')).toBe(true);
		expect(kjv.nodes[0].text).toContain('Prepare ye the way');

		// The Greek text has no Old Testament; the Hebrew text has no New.
		const greek = await getLineage(book('is'), 40, 3, { textId: 'tr' });
		for (const n of greek.nodes) {
			expect(n.textId, n.id).toBe(bookByAbbrev(n.book)!.testament === 'NT' ? 'tr' : 'bsb');
			expect(n.text.length, n.id).toBeGreaterThan(0);
		}
		expect(greek.nodes[0].text).toContain('Prepare the way');
		expect(greek.nodes.find((n) => n.id === 'mt.3.3')!.text).toMatch(/[Ͱ-Ͽἀ-῿]/);

		const hebrew = await getLineage(book('is'), 40, 3, { textId: 'wlc' });
		for (const n of hebrew.nodes) {
			expect(n.textId, n.id).toBe(bookByAbbrev(n.book)!.testament === 'OT' ? 'wlc' : 'bsb');
		}
		expect(hebrew.nodes[0].text).toMatch(/[֐-׿]/);
	});

	it('falls back to the KJV for a verse the BSB does not number, and says so', async () => {
		// The BSB ends Acts 28 at verse 30; the cross-references know a verse 31.
		const l = await getLineage(book('atos'), 28, 31, { depth: 1 });
		expect(l.nodes[0]).toMatchObject({ id: 'atos.28.31', textId: 'kjv' });
		expect(l.nodes[0].text).toContain('Preaching the kingdom of God');
	});

	it('labels each verse with the text it is really in', async () => {
		const answer = (text: string | null, fallback: string | null, last_resort: string | null): Runner =>
			(async (sql: string) =>
				sql.includes('unnest') && sql.includes('canonical_order')
					? [
							{
								book: 'jo',
								chapter: 1,
								verse: 1,
								order: 43,
								division: 'Gospels',
								era: 9,
								text,
								fallback,
								last_resort,
								child_count: 0
							}
						]
					: []) as unknown as Runner;
		const read = async (...texts: [string | null, string | null, string | null]) => {
			const l = await getLineage(book('jo'), 1, 1, { textId: 'web' }, answer(...texts));
			return [l.nodes[0].text, l.nodes[0].textId];
		};
		expect(await read('web words', 'bsb words', 'kjv words')).toEqual(['web words', 'web']);
		expect(await read('   ', 'bsb words', 'kjv words')).toEqual(['bsb words', 'bsb']);
		expect(await read(null, null, 'kjv words')).toEqual(['kjv words', 'kjv']);
		expect(await read(null, ' ', null)).toEqual(['', 'bsb']);
	});

	it('answers a verse that only looks back with its origins and nothing below it', async () => {
		const found = await db().query<{ book: string; chapter: number; verse: number }>(
			`SELECT e.echo_book_abbrev AS book, e.echo_chapter AS chapter, e.echo_verse AS verse
			   FROM scripture_echoes e
			  WHERE NOT EXISTS (SELECT 1 FROM scripture_echoes o
			                     WHERE o.origin_book_abbrev = e.echo_book_abbrev AND o.origin_chapter = e.echo_chapter
			                       AND o.origin_verse = e.echo_verse)
			  ORDER BY 1, 2, 3
			  LIMIT 1`
		);
		expect(found.rows).toHaveLength(1);
		const { book: abbrev, chapter, verse } = found.rows[0];
		const l = await getLineage(book(abbrev), chapter, verse, { depth: 3 });
		expectSound(l);
		expect(gen(l, 1)).toHaveLength(0);
		expect(l.origins).toBeGreaterThan(0);
		expect(gen(l, -1)).toHaveLength(Math.min(l.origins, ROOT_LIMIT));
		expect(l.edges.every((e) => e.to === l.root)).toBe(true);
		expect(l.nodes[0].childCount).toBe(0);
	});

	it('finds the Hebrew verse where Hebrew and English numbering differ', async () => {
		// Psalm 51 has a two-verse title in Hebrew, so English 51:1 is Hebrew 51:3.
		const chapter = await getChapter(book('sl'), 51);
		const l = await getLineage(book('sl'), 51, 1, { depth: 1, textId: 'wlc' });
		expect(l.nodes[0].textId).toBe('wlc');
		expect(l.nodes[0].text).toBe(chapter.text.wlc![0]);
		const seven = await getLineage(book('sl'), 51, 7, { depth: 1, textId: 'wlc' });
		expect(seven.nodes[0].text).toBe(chapter.text.wlc![6]);
	});

	it('answers a verse nothing echoes with the verse alone', async () => {
		const leaf = await db().query<{ book: string; chapter: number; verse: number }>(
			`SELECT v.book_abbrev AS book, v.chapter, v.verse
			   FROM verses v
			   JOIN books b ON b.abbrev = v.book_abbrev AND b.canon_section <> 'APOCRYPHA'
			  WHERE v.translation_code = 'en_bsb'
			    AND NOT EXISTS (SELECT 1 FROM scripture_echoes e
			                     WHERE (e.origin_book_abbrev = v.book_abbrev AND e.origin_chapter = v.chapter AND e.origin_verse = v.verse)
			                        OR (e.echo_book_abbrev = v.book_abbrev AND e.echo_chapter = v.chapter AND e.echo_verse = v.verse))
			  ORDER BY b.canonical_order, v.chapter, v.verse
			  LIMIT 1`
		);
		expect(leaf.rows).toHaveLength(1);
		const { book: abbrev, chapter, verse } = leaf.rows[0];
		const l = await getLineage(book(abbrev), chapter, verse, { depth: 3 });
		expect(l.nodes).toHaveLength(1);
		expect(l.edges).toEqual([]);
		expect(l.origins).toBe(0);
		expect(l.nodes[0].childCount).toBe(0);
	});
});

describe('the recursive query on a graph with a loop', () => {
	it('walks a loop once and stops', async () => {
		// A temporary table of the same name hides the real one for this connection only, so the
		// production SQL runs unchanged against edges that loop: A -> B -> C -> A, and B -> B. The
		// reading pool is read-only and cannot make even a temporary table, so this one test borrows
		// a connection from the writing pool; it writes nothing that outlives the connection's use.
		const client = await writer().connect();
		try {
			await client.query(
				'CREATE TEMP TABLE scripture_echoes (LIKE public.scripture_echoes INCLUDING DEFAULTS) ON COMMIT PRESERVE ROWS'
			);
			await client.query(
				`INSERT INTO scripture_echoes
				   (origin_book_abbrev, origin_chapter, origin_verse, echo_book_abbrev, echo_chapter, echo_verse, relationship_type)
				 VALUES ('gn', 1, 1, 'jo', 1, 1, 'allusion'),
				        ('jo', 1, 1, 'ap', 1, 1, 'allusion'),
				        ('ap', 1, 1, 'gn', 1, 1, 'allusion'),
				        ('jo', 1, 1, 'jo', 1, 1, 'allusion')`
			);
			const walked: string[] = [];
			const run: Runner = async (text, values) => {
				const rows = (await client.query(text, values)).rows;
				for (const r of rows) if ('depth' in r) walked.push(`${r.depth}:${r.from_book}>${r.book}`);
				return rows;
			};
			const l = await getLineage(book('gn'), 1, 1, { depth: 3 }, run);
			// The query itself took each step once: it did not step back onto John 1:1 or Genesis 1:1.
			expect(walked.sort()).toEqual(['1:gn>jo', '2:jo>ap']);
			// Revelation 1:1 is already an origin of Genesis 1:1 here, so it is not drawn again below it.
			expect(l.nodes.map((n) => [n.id, n.generation])).toEqual([
				['gn.1.1', 0],
				['ap.1.1', -1],
				['jo.1.1', 1]
			]);
			expect(l.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(['ap.1.1>gn.1.1', 'gn.1.1>jo.1.1']);
			expect(nodeId(l.nodes[0])).toBe(l.root);
		} finally {
			await client.query('DROP TABLE IF EXISTS pg_temp.scripture_echoes').catch(() => {});
			client.release();
		}
	});
});
