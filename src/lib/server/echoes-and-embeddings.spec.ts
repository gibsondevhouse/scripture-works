import { describe, expect, it } from 'vitest';
import {
	CURATED_EDGES,
	classify,
	confidence,
	curatedRef,
	orient,
	parseRange,
	parseRef,
	sharedRun
} from './crossrefs';
import { bookByAbbrev } from './corpus-allowlist';
import { EMBEDDING_DIMENSIONS, chunkChapter, chunkText, hashEmbedding, toVectorLiteral } from './embeddings';

const ref = (book: string, chapter: number, verse: number) => ({ book, chapter, verse });

describe('cross-reference parsing', () => {
	it('parses OpenBible references into book keys', () => {
		expect(parseRef('Isa.40.3')).toEqual(ref('is', 40, 3));
		expect(parseRef('1Pet.2.24')).toEqual(ref('1pe', 2, 24));
		expect(parseRef('Nope.1.1')).toBeNull();
		expect(parseRef('Gen.1')).toBeNull();
	});

	it('expands short ranges and keeps the first verse of long or cross-chapter ones', () => {
		expect(parseRange('Mark.1.2-Mark.1.5').map((r) => r.verse)).toEqual([2, 3, 4, 5]);
		expect(parseRange('Rom.5.1-Rom.5.21')).toEqual([ref('rm', 5, 1)]);
		expect(parseRange('Gen.1.31-Gen.2.3')).toEqual([ref('gn', 1, 31)]);
		expect(parseRange('Gen.1.1')).toEqual([ref('gn', 1, 1)]);
	});

	it('orients every edge earliest-first and drops self-links', () => {
		expect(orient(ref('mt', 3, 3), ref('is', 40, 3))).toEqual([ref('is', 40, 3), ref('mt', 3, 3)]);
		expect(orient(ref('gn', 1, 2), ref('gn', 1, 1))).toEqual([ref('gn', 1, 1), ref('gn', 1, 2)]);
		expect(orient(ref('gn', 1, 1), ref('gn', 1, 1))).toBeNull();
	});

	it('turns votes into a 0-1 confidence', () => {
		expect(confidence(0)).toBe(0);
		expect(confidence(99)).toBe(1);
		expect(confidence(1000)).toBe(1);
		expect(confidence(9)).toBeCloseTo(0.5, 2);
		expect(confidence(-3)).toBe(0);
	});
});

describe('relationship classification', () => {
	const isa =
		'A voice of one calling: “Prepare the way for the LORD in the wilderness; make a straight highway for our God in the desert.”';
	const mt =
		'This is he who was spoken of through the prophet Isaiah: “A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’”';

	it('finds shared wording but ignores runs of common words', () => {
		expect(sharedRun(isa, mt)).toBeGreaterThanOrEqual(5);
		expect(sharedRun('and he said to them that the', 'and he said to them that the')).toBe(0);
		expect(sharedRun('Do not be afraid', 'do not be afraid')).toBe(4);
	});

	it('uses the curated classification first', () => {
		expect(classify({ origin: ref('is', 40, 3), echo: ref('ml', 3, 1), votes: 108 })).toBe(
			'thematic_parallel'
		);
		expect(classify({ origin: ref('is', 53, 5), echo: ref('1pe', 2, 24), votes: 0 })).toBe('direct_quote');
	});

	it('classifies Old-to-New Testament links by wording, fulfilment language and votes', () => {
		const base = { origin: ref('is', 41, 10), echo: ref('mt', 14, 27) };
		expect(classify({ ...base, votes: 50, originText: isa, echoText: mt })).toBe('direct_quote');
		expect(classify({ ...base, votes: 5, echoText: 'This took place to fulfill what was spoken.' })).toBe(
			'fulfillment'
		);
		expect(
			classify({
				...base,
				votes: 5,
				echoText: 'x',
				echoPreviousText: 'so that the Scripture would be fulfilled'
			})
		).toBe('fulfillment');
		expect(classify({ ...base, votes: 25 })).toBe('allusion');
		expect(classify({ ...base, votes: 6 })).toBe('thematic_parallel');
	});

	it('treats links within one testament as thematic parallels', () => {
		expect(
			classify({
				origin: ref('gn', 1, 1),
				echo: ref('jr', 10, 12),
				votes: 500,
				originText: isa,
				echoText: isa
			})
		).toBe('thematic_parallel');
	});

	it('curates only real books, earliest passage first, Old to New Testament', () => {
		for (const [o, e] of CURATED_EDGES) {
			const origin = curatedRef(o);
			const echo = curatedRef(e);
			expect(bookByAbbrev(origin.book), o).toBeDefined();
			expect(bookByAbbrev(echo.book), e).toBeDefined();
			expect(orient(origin, echo)?.[0], `${o} -> ${e}`).toEqual(origin);
		}
	});
});

describe('passage chunks', () => {
	const verses = (n: number) => Array.from({ length: n }, (_, i) => ({ verse: i + 1, text: `v${i + 1}` }));
	const spans = (n: number) => chunkChapter(verses(n)).map((c) => [c.startVerse, c.endVerse]);

	it('uses 5-verse windows with a 1-verse overlap, clamped to the chapter', () => {
		expect(spans(1)).toEqual([[1, 1]]);
		expect(spans(5)).toEqual([[1, 5]]);
		expect(spans(9)).toEqual([
			[1, 5],
			[5, 9]
		]);
		expect(spans(10)).toEqual([
			[1, 5],
			[5, 9],
			[9, 10]
		]);
		expect(spans(0)).toEqual([]);
	});

	it('labels each chunk with its reference', () => {
		const [c] = chunkChapter(verses(3));
		expect(chunkText('Genesis', 1, c)).toBe('[Genesis 1:1-3 (BSB)] v1 v2 v3');
	});
});

describe('offline search vector', () => {
	const cos = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

	it('is deterministic, 1536-wide and unit length', () => {
		const v = hashEmbedding('The LORD is my shepherd; I shall not want.');
		expect(v).toHaveLength(EMBEDDING_DIMENSIONS);
		expect(v).toEqual(hashEmbedding('The LORD is my shepherd; I shall not want.'));
		expect(cos(v, v)).toBeCloseTo(1, 6);
	});

	it('scores shared wording above unrelated text', () => {
		const q = hashEmbedding('shepherd leads beside still waters');
		const psalm = hashEmbedding('The LORD is my shepherd. He leads me beside quiet waters.');
		const other = hashEmbedding('Now these are the generations of the sons of Noah.');
		expect(cos(q, psalm)).toBeGreaterThan(cos(q, other));
	});

	it('returns a zero vector for text with nothing to index, and formats pgvector literals', () => {
		expect(hashEmbedding('and the of').every((x) => x === 0)).toBe(true);
		expect(toVectorLiteral([0, 0.5, -0.25])).toBe('[0,0.500000,-0.250000]');
	});
});
