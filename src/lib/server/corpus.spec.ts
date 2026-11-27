import { describe, expect, it } from 'vitest';
import {
	ALLOWED_TRANSLATIONS,
	BOOKS,
	bookFromSource,
	isAllowedFile,
	normalizeAbbrev
} from './corpus-allowlist';
import { cleanVerse } from './corpus-text';
import { CHAPTER_SHIFTS, PSALM_TITLES, buildHebrewMap, hebrewToEnglish } from './versification';

describe('corpus allowlist', () => {
	it('approves exactly the ten safe-corpus files', () => {
		expect(ALLOWED_TRANSLATIONS.map((t) => t.shortCode)).toEqual([
			'BSB',
			'WEB',
			'KJV',
			'KJVA',
			'ASV',
			'YLT',
			'DARBY',
			'DRA',
			'WLC',
			'TR'
		]);
		expect(ALLOWED_TRANSLATIONS.filter((t) => t.isDefaultRagAnchor).map((t) => t.code)).toEqual(['en_bsb']);
		for (const t of ALLOWED_TRANSLATIONS) expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
	});

	it('rejects copyrighted and unknown files', () => {
		for (const f of [
			'en_niv.json',
			'en_esv.json',
			'en_nlt.json',
			'en_nasb.json',
			'EN_BSB.json',
			'../en_bsb.json',
			'en_bsb.json.bak'
		]) {
			expect(isAllowedFile(f)).toBe(false);
		}
		expect(isAllowedFile('en_bsb.json')).toBe(true);
	});

	it('registers 66 canonical and 14 Apocrypha books with short ASCII keys', () => {
		expect(BOOKS).toHaveLength(80);
		expect(BOOKS.filter((b) => b.section === 'OT')).toHaveLength(39);
		expect(BOOKS.filter((b) => b.section === 'NT')).toHaveLength(27);
		expect(BOOKS.filter((b) => b.section === 'APOCRYPHA')).toHaveLength(14);
		expect(BOOKS.map((b) => b.order)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1));
		expect(new Set(BOOKS.map((b) => b.abbrev)).size).toBe(80);
		for (const b of BOOKS) expect(b.abbrev).toMatch(/^[0-9a-z]{2,8}$/);
		const canon = BOOKS.filter((b) => b.section !== 'APOCRYPHA');
		expect(canon.reduce((n, b) => n + b.chapters, 0)).toBe(1189);
	});

	it('resolves source and OSIS abbreviations', () => {
		expect(bookFromSource('jó')?.abbrev).toBe('job');
		expect(bookFromSource('ester-grego')?.abbrev).toBe('estgr');
		expect(normalizeAbbrev('Gen')).toBe('gn');
		expect(normalizeAbbrev('Isa')).toBe('is');
		expect(normalizeAbbrev('1Pet')).toBe('1pe');
		expect(normalizeAbbrev('John')).toBe('jo');
		expect(normalizeAbbrev('Jonah')).toBe('jn');
		expect(normalizeAbbrev('Nope')).toBeUndefined();
	});

	it('covers every book code used by the OpenBible dataset', () => {
		const codes =
			'1Chr 1Cor 1John 1Kgs 1Pet 1Sam 1Thess 1Tim 2Chr 2Cor 2John 2Kgs 2Pet 2Sam 2Thess 2Tim 3John Acts Amos Col Dan Deut Eccl Eph Esth Exod Ezek Ezra Gal Gen Hab Hag Heb Hos Isa Jas Jer Job Joel John Jonah Josh Jude Judg Lam Lev Luke Mal Mark Matt Mic Nah Neh Num Obad Phil Phlm Prov Ps Rev Rom Ruth Song Titus Zech Zeph'.split(
				' '
			);
		expect(codes).toHaveLength(66);
		for (const c of codes) expect(normalizeAbbrev(c), c).toBeDefined();
	});
});

describe('verse cleaning', () => {
	it('removes the World English Bible footnote fragments and stray spaces', () => {
		expect(
			cleanVerse('en_web', 'In the beginning , God " (Elohim). created the heavens and the earth .')
		).toBe('In the beginning, God created the heavens and the earth.');
		expect(cleanVerse('en_web', 'God , " (Elohim). and didn’t do')).toBe('God, and didn’t do');
	});

	it('closes the spaces the World English Bible conversion left inside quotation marks and contractions', () => {
		expect(cleanVerse('en_web', 'Love is patient and is kind. Love doesn’ t envy.')).toBe(
			'Love is patient and is kind. Love doesn’t envy.'
		);
		expect(cleanVerse('en_web', 'The servant ’ s name was Malchus.')).toBe('The servant’s name was Malchus.');
		expect(cleanVerse('en_web', 'They heard Yahweh God ’s voice')).toBe('They heard Yahweh God’s voice');
		expect(cleanVerse('en_web', 'he can ’ t see God’s Kingdom.')).toBe('he can’t see God’s Kingdom.');
		expect(cleanVerse('en_web', 'your sons, and your sons ’ wives with you.')).toBe(
			'your sons, and your sons’ wives with you.'
		);
		expect(
			cleanVerse(
				'en_web',
				'He said to the woman, " Has God really said, ‘ You shall not eat of any tree of the garden ’?"'
			)
		).toBe('He said to the woman, "Has God really said, ‘You shall not eat of any tree of the garden’?"');
		expect(cleanVerse('en_web', 'God said, " Let there be light," and there was light.')).toBe(
			'God said, "Let there be light," and there was light.'
		);
		expect(cleanVerse('en_web', '" Go out of the ship.')).toBe('"Go out of the ship.');
		// Plural possessives that were already right stay as they are.
		expect(cleanVerse('en_web', 'the Jews’ Passover')).toBe('the Jews’ Passover');
	});

	it('removes the BSB bracket artifact and keeps spaced ellipses', () => {
		expect(cleanVerse('en_bsb', 'exposed on it.’[’’]')).toBe('exposed on it.’');
		expect(cleanVerse('en_bsb', 'their registration numbered . . . 40,500.')).toBe(
			'their registration numbered . . . 40,500.'
		);
		expect(cleanVerse('en_bsb', 'called Edom. )')).toBe('called Edom.)');
	});

	it('keeps words supplied in brackets', () => {
		expect(cleanVerse('en_ylt98', 'darkness [is] on the face of the deep ,')).toBe(
			'darkness [is] on the face of the deep,'
		);
	});

	it('leaves Hebrew marks and their order untouched', () => {
		const raw = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים';
		const cleaned = cleanVerse('he_wlc', `  ${raw}  `);
		expect(cleaned).toBe(raw);
		expect([...cleaned].length).toBe([...raw].length);
	});
});

describe('Hebrew versification', () => {
	const psalms = new Map([
		[3, 9],
		[23, 6],
		[51, 21]
	]);
	const map = (book: string, chapter: number, verse: number) =>
		hebrewToEnglish({ book, chapter, verse }, psalms);

	it('maps the well-known chapter shifts', () => {
		expect(map('ml', 3, 19)).toEqual({ book: 'ml', chapter: 4, verse: 1 });
		expect(map('ml', 3, 24)).toEqual({ book: 'ml', chapter: 4, verse: 6 });
		expect(map('jl', 3, 1)).toEqual({ book: 'jl', chapter: 2, verse: 28 });
		expect(map('gn', 32, 1)).toEqual({ book: 'gn', chapter: 31, verse: 55 });
		expect(map('job', 41, 1)).toEqual({ book: 'job', chapter: 41, verse: 9 });
		expect(map('ml', 3, 18)).toBeNull();
		expect(map('gn', 1, 1)).toBeNull();
	});

	it('folds psalm titles into English verse 1', () => {
		expect(map('sl', 3, 1)).toBeNull();
		expect(map('sl', 3, 2)).toEqual({ book: 'sl', chapter: 3, verse: 1 });
		expect(map('sl', 3, 9)).toEqual({ book: 'sl', chapter: 3, verse: 8 });
		expect(map('sl', 51, 2)).toEqual({ book: 'sl', chapter: 51, verse: 1 });
		expect(map('sl', 51, 3)).toEqual({ book: 'sl', chapter: 51, verse: 1 });
		expect(map('sl', 51, 4)).toEqual({ book: 'sl', chapter: 51, verse: 2 });
		expect(map('sl', 23, 1)).toBeNull();
		expect(Object.keys(PSALM_TITLES)).toHaveLength(62);
	});

	it('has no overlapping Hebrew ranges', () => {
		const seen = new Set<string>();
		for (const r of CHAPTER_SHIFTS) {
			for (let v = r.heb[1]; v <= r.heb[2]; v++) {
				const k = `${r.book} ${r.heb[0]}:${v}`;
				expect(seen.has(k), k).toBe(false);
				seen.add(k);
			}
		}
	});

	it('reports a Hebrew verse that lands outside English', () => {
		const result = buildHebrewMap([{ book: 'ml', chapter: 3, verse: 19 }], new Set(['ml 3:19']));
		expect(result.problems).toHaveLength(1);
		expect(result.rows).toEqual([
			{ source: { book: 'ml', chapter: 3, verse: 19 }, target: { book: 'ml', chapter: 4, verse: 1 } }
		]);
	});
});
