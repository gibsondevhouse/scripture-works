import { describe, expect, it } from 'vitest';
import { STRUCTURE_SOURCE } from './corpus-allowlist';
import { USFM_BOOKS, parseUsfm, placeBreaks, plainText } from './usfm';

const PSALM_23 = String.raw`\c 23
\s1 The LORD Is My Shepherd
\r (\ref Ezekiel 34:11–24|EZK 34:11-24\ref*)
\d \v 1 A Psalm of David.
\q1 The LORD is my shepherd;\f + \fr 23:1 \ft See \ref Revelation 7:17|REV 7:17\ref*.\f*
\q2 I shall not want.
\q1 \v 2 He makes me lie down in green pastures;
\q2 He leads me beside quiet waters.
\b
\q1 \v 5 You prepare a table before me`;

const JOHN_1 = String.raw`\c 1
\p \v 21 “Then who \add are you\add*?” they inquired. “Are you Elijah?”
\p He said, “I am not.”
\p \v 22 So they said to him, “Who are you?”
\p \v 23 \add John\add* replied in the words of Isaiah the prophet:
\b
\q1 “I \add am\add* a voice of one calling in the wilderness,
\q2 ‘Make straight the way for \add the\add* Lord.’”\f + \fr 1:23 \ft \ref Isaiah 40:3|ISA 40:3\ref*\f*
\p \v 24 Then the Pharisees who had been sent \v 25 asked him`;

describe('BSB structure source', () => {
	it('is pinned to one release and one checksum', () => {
		expect(STRUCTURE_SOURCE.sha256).toMatch(/^[0-9a-f]{64}$/);
		expect(STRUCTURE_SOURCE.url).toBe(
			`https://github.com/${STRUCTURE_SOURCE.repository}/releases/download/${STRUCTURE_SOURCE.release}/${STRUCTURE_SOURCE.file}`
		);
		expect(USFM_BOOKS).toHaveLength(66);
		expect(new Set(USFM_BOOKS).size).toBe(66);
	});
});

describe('USFM parsing', () => {
	it('keeps the words and drops notes, references and character markers', () => {
		expect(
			plainText(String.raw`In \add the\add* beginning\f + \fr 1:1 \ft Or \fqa first\f* was \wj the Word\wj*.`)
		).toBe('In the beginning was the Word.');
	});

	it('reads a psalm title, its heading and its poetry lines', () => {
		const [v1, v2, v5] = parseUsfm(PSALM_23);
		expect(v1).toEqual({
			chapter: 23,
			verse: 1,
			pieces: [
				{ start: { block: 'd', headings: ['The LORD Is My Shepherd'] }, text: 'A Psalm of David.' },
				{ start: { block: 'q', indent: 1 }, text: 'The LORD is my shepherd;' },
				{ start: { block: 'q', indent: 2 }, text: 'I shall not want.' }
			]
		});
		expect(v2.pieces.map((p) => p.start?.indent)).toEqual([1, 2]);
		expect(v5.pieces[0].start).toEqual({ block: 'q', indent: 1, stanza: true });
	});

	it('reads paragraphs that start inside a verse, and verses that start inside a paragraph', () => {
		const verses = parseUsfm(JOHN_1);
		const v = (n: number) => verses.find((x) => x.verse === n)!;
		expect(v(21).pieces.map((p) => p.start?.block)).toEqual(['p', 'p']);
		expect(v(23).pieces.map((p) => [p.start?.block, p.start?.indent, p.start?.stanza])).toEqual([
			['p', undefined, undefined],
			['q', 1, true],
			['q', 2, undefined]
		]);
		expect(v(25).pieces).toEqual([{ text: 'asked him' }]);
	});

	it('joins a division of Psalms to its heading, and sets headings in sentence case', () => {
		const [v1] = parseUsfm(String.raw`\c 1
\ms BOOK I
\d Psalms 1–41
\s1 The Two Paths
\q1 \v 1 Blessed is the man`);
		expect(v1.pieces[0].start?.headings).toEqual(['Book I: Psalms 1–41', 'The Two Paths']);
		const [a] = parseUsfm(String.raw`\c 119
\qa א
\qa ALEPH
\b
\q1 \v 1 Blessed are those`);
		expect(a.pieces[0].start).toEqual({ block: 'q', indent: 1, stanza: true, headings: ['א Aleph'] });
	});

	it('refuses markers it does not know', () => {
		expect(() => parseUsfm('\\c 1\n\\zz \\v 1 Text')).toThrow(/unknown USFM marker/);
	});
});

describe('placing line breaks on the corpus text', () => {
	it('cuts the corpus verse where each USFM line starts', () => {
		const corpus = 'A Psalm of David. The LORD is my shepherd; I shall not want.';
		const at = placeBreaks(corpus, ['A Psalm of David.', 'The LORD is my shepherd;', 'I shall not want.']);
		expect(at).toEqual([18, 43]);
		expect(corpus.slice(at[0]!, at[1]!)).toBe('The LORD is my shepherd; ');
	});

	it('copes with different quotation marks and a slightly different wording', () => {
		const corpus =
			'John replied in the words of Isaiah the prophet: "I am a voice of one calling in the wilderness, ‘Make straight the way for the Lord.’"';
		const at = placeBreaks(corpus, [
			'John replied in the words of Isaiah the prophet:',
			'“I am a voice of one calling in the wilderness,',
			'‘Make straight the way for the Lord.’”'
		]);
		expect(corpus.slice(at[0]!).startsWith('"I am')).toBe(true);
		expect(corpus.slice(at[1]!).startsWith('‘Make')).toBe(true);
	});

	it('gives up rather than guess when the words are not there', () => {
		expect(placeBreaks('Something else entirely.', ['First line here,', 'second line there.'])).toEqual([
			null
		]);
	});
});
