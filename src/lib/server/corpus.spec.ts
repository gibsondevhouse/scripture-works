import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	ALLOWED_TRANSLATIONS,
	BOOKS,
	OMITTED_VERSES,
	bookFromSource,
	isAllowedFile,
	normalizeAbbrev,
	verseNumbers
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

describe('verses a translation leaves out', () => {
	const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

	it('leaves a gap and keeps the traditional numbers of the verses after it', () => {
		// Matthew 17: the BSB has no verse 21, so its 26 verses are 1–20 and 22–27.
		expect(verseNumbers('en_bsb', 'mt', 17, 26)).toEqual([...range(1, 20), ...range(22, 27)]);
		// Acts 28: no verse 29; the chapter still ends at 31.
		expect(verseNumbers('en_bsb', 'atos', 28, 30)).toEqual([...range(1, 28), 30, 31]);
		// Mark 9 has two gaps.
		expect(verseNumbers('en_bsb', 'mc', 9, 48)).toEqual([...range(1, 43), 45, ...range(47, 50)]);
		// John 5: the gap is near the start, so almost the whole chapter depends on it.
		expect(verseNumbers('en_bsb', 'jo', 5, 46)).toEqual([...range(1, 3), ...range(5, 47)]);
		expect(verseNumbers('en_bsb', 'rm', 16, 26)).toEqual([...range(1, 23), ...range(25, 27)]);
		// Luke 17:36 is left out and verse 37 closes the chapter.
		expect(verseNumbers('en_bsb', 'lc', 17, 36).slice(-2)).toEqual([35, 37]);
	});

	it('numbers every other chapter, and every text that leaves nothing out, by position', () => {
		expect(verseNumbers('en_bsb', 'mt', 16, 28)).toEqual(range(1, 28));
		expect(verseNumbers('en_kjv', 'mt', 17, 27)).toEqual(range(1, 27));
		expect(verseNumbers('en_web', 'mt', 17, 27)).toEqual(range(1, 27));
		expect(verseNumbers('en_bsb', 'gn', 1, 0)).toEqual([]);
	});

	it('covers the same faults in the ASV, the WEB and Darby', () => {
		expect(OMITTED_VERSES.en_asv).toEqual(OMITTED_VERSES.en_bsb);
		expect(OMITTED_VERSES.en_bsb).toHaveLength(16);
		expect(verseNumbers('en_asv', 'mt', 17, 26).slice(19, 21)).toEqual([20, 22]);
		expect(verseNumbers('en_web', 'atos', 24, 26).slice(5, 7)).toEqual([6, 8]);
		expect(verseNumbers('en_darby', 'mt', 23, 38).slice(12, 14)).toEqual([13, 15]);
	});

	it('names only books in the registry and refuses an omission beyond the chapter', () => {
		const abbrevs = new Set(BOOKS.map((b) => b.abbrev));
		for (const [code, refs] of Object.entries(OMITTED_VERSES)) {
			expect(
				ALLOWED_TRANSLATIONS.some((t) => t.code === code),
				code
			).toBe(true);
			for (const ref of refs) {
				expect(ref).toMatch(/^[0-9a-z]+ \d+:\d+$/);
				expect(abbrevs.has(ref.split(' ')[0]), ref).toBe(true);
			}
		}
		// Matthew 17 with only 15 verses could not hold a verse 21 to leave out.
		expect(() => verseNumbers('en_bsb', 'mt', 17, 15)).toThrow(/listed as omitted/);
	});

	// The corpus files are downloaded (npm run data:fetch), not committed; where they are present,
	// the real text is checked too.
	const path = (code: string) => `data/corpus/${code}.json`;
	const chapter = (code: string, bookIndex: number, book: string, n: number) => {
		const books = JSON.parse(readFileSync(path(code), 'utf8').replace(/^\uFEFF/, '')) as {
			chapters: string[][];
		}[];
		const texts = books[bookIndex].chapters[n - 1];
		const numbers = verseNumbers(code, book, n, texts.length);
		return new Map(texts.map((text, i) => [numbers[i], text]));
	};
	const MT = 39;
	const MK = 40;
	const JN = 42;
	const AC = 43;

	it.skipIf(!existsSync(path('en_bsb')))('puts the BSB text under its traditional numbers', () => {
		const mt17 = chapter('en_bsb', MT, 'mt', 17);
		expect(mt17.get(20)).toContain('mustard seed');
		expect(mt17.has(21)).toBe(false);
		expect(mt17.get(22)).toMatch(/^When they gathered together in Galilee/);
		expect(mt17.get(27)).toContain('four-drachma coin');

		const acts28 = chapter('en_bsb', AC, 'atos', 28);
		expect(acts28.get(28)).toContain('salvation has been sent to the Gentiles');
		expect(acts28.has(29)).toBe(false);
		expect(acts28.get(30)).toMatch(/^Paul stayed there two full years/);
		expect(acts28.get(31)).toMatch(/^Boldly and freely he proclaimed the kingdom of God/);

		const mk9 = chapter('en_bsb', MK, 'mc', 9);
		expect(mk9.has(44)).toBe(false);
		expect(mk9.has(46)).toBe(false);
		expect(mk9.get(45)).toMatch(/^If your foot causes you to sin/);
		expect(mk9.get(47)).toMatch(/^And if your eye causes you to sin/);
		expect(mk9.get(48)).toContain('their worm never dies');

		const jn5 = chapter('en_bsb', JN, 'jo', 5);
		expect(jn5.has(4)).toBe(false);
		expect(jn5.get(8)).toContain('pick up your mat, and walk');
		expect([...jn5.keys()].at(-1)).toBe(47);

		const acts8 = chapter('en_bsb', AC, 'atos', 8);
		expect(acts8.has(37)).toBe(false);
		expect(acts8.get(38)).toContain('Philip baptized him');
	});

	it.skipIf(!['en_bsb', 'en_asv', 'en_web', 'en_darby', 'en_kjv'].every((c) => existsSync(path(c))))(
		'makes every chapter of the four texts end where the King James Version does',
		() => {
			const read = (code: string) =>
				JSON.parse(readFileSync(path(code), 'utf8').replace(/^\uFEFF/, '')) as { chapters: string[][] }[];
			const kjv = read('en_kjv');
			const canon = BOOKS.filter((b) => b.section !== 'APOCRYPHA');
			const differing: string[] = [];
			for (const code of ['en_bsb', 'en_asv', 'en_web', 'en_darby']) {
				read(code).forEach((book, i) =>
					book.chapters.forEach((texts, c) => {
						const last = verseNumbers(code, canon[i].abbrev, c + 1, texts.length).at(-1);
						if (last !== kjv[i].chapters[c].length) differing.push(`${code} ${canon[i].abbrev} ${c + 1}`);
					})
				);
			}
			// The World English Bible sets the doxology of Romans 16:25–27 at 14:24–26: a different
			// placement, not a shift, so those two chapters keep the numbers the WEB prints.
			expect(differing).toEqual(['en_web rm 14', 'en_web rm 16']);
		}
	);
});
