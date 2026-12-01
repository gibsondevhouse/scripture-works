// The safe corpus (Subphase 1.3): the only ten texts scripture.works may load, and the 80-book registry.
//
// Nothing outside ALLOWED_TRANSLATIONS is ever ingested. Each file is pinned to one commit of the
// source repository and to a SHA-256 digest, so a different file under an approved name is refused too.
// No imports: this module is loaded both by the app and by the Node seeding scripts.

export const CORPUS_SOURCE = {
	repository: 'thiagobodruk/bible',
	commit: '4c8b8a4a7bd75fee381e1b55523b152191d6a1a5',
	url: (file: string) =>
		`https://raw.githubusercontent.com/thiagobodruk/bible/4c8b8a4a7bd75fee381e1b55523b152191d6a1a5/json/${file}`
} as const;

export type Philosophy = 'literal' | 'balanced' | 'readable' | 'original';
export type TestamentScope = 'FULL' | 'FULL_APOCRYPHA' | 'OT' | 'NT';

export interface TranslationDescriptor {
	code: string;
	file: string;
	sha256: string;
	displayName: string;
	shortCode: string;
	languageCode: 'en' | 'he' | 'grc';
	textDirection: 'ltr' | 'rtl';
	philosophy: Philosophy;
	testamentScope: TestamentScope;
	licenseNote: string;
	isDefaultRagAnchor: boolean;
	expectedBooks: 66 | 80 | 39 | 27;
}

const KJV_LICENCE =
	'Public domain, except in the United Kingdom, where the King James Version is held under Crown letters patent.';

export const ALLOWED_TRANSLATIONS: readonly TranslationDescriptor[] = [
	{
		code: 'en_bsb',
		file: 'en_bsb.json',
		sha256: 'fdac871af8be43688532002785a9024aa93a160832b5c53fdc5c135a3ea1a954',
		displayName: 'Berean Standard Bible',
		shortCode: 'BSB',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'balanced',
		testamentScope: 'FULL',
		licenseNote: 'Public domain. The Berean Standard Bible was dedicated to the public domain in 2023.',
		isDefaultRagAnchor: true,
		expectedBooks: 66
	},
	{
		code: 'en_web',
		file: 'en_web.json',
		sha256: 'cbbf29032d4c64597cad8d49b634fde48d887352441588b6adf7083f7ba6940e',
		displayName: 'World English Bible',
		shortCode: 'WEB',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'readable',
		testamentScope: 'FULL',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'en_kjv',
		file: 'en_kjv.json',
		sha256: 'f627b3c24a617013a4514ab24b6dd1bb305b09af237994c018f74cb9c7e71f41',
		displayName: 'King James Version',
		shortCode: 'KJV',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL',
		licenseNote: KJV_LICENCE,
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'en_kjva',
		file: 'en_kjva.json',
		sha256: 'bc0fc472228d6246687ffa69ce8e3ca9d22bca4fb3199dbbd5e070aea8eca3f5',
		displayName: 'King James Version with Apocrypha',
		shortCode: 'KJVA',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL_APOCRYPHA',
		licenseNote: KJV_LICENCE,
		isDefaultRagAnchor: false,
		expectedBooks: 80
	},
	{
		code: 'en_asv',
		file: 'en_asv.json',
		sha256: '4f274e5c370d38b97b3f09dcbe0b73258a9902f06dfad573fdb530e08c343cc6',
		displayName: 'American Standard Version (1901)',
		shortCode: 'ASV',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'en_ylt98',
		file: 'en_ylt98.json',
		sha256: 'cd669c1bf9c2eb4c4f99821489fcdbd7858179716c3a87d797295ea9aa32ebe6',
		displayName: 'Young’s Literal Translation (1898)',
		shortCode: 'YLT',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'en_darby',
		file: 'en_darby.json',
		sha256: '28bf1698f7efb84a824e78b99c9b83d6bff8f1a628346c1e5965f5c5fcbc17d6',
		displayName: 'Darby Translation (1890)',
		shortCode: 'DARBY',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'en_dra',
		file: 'en_dra.json',
		sha256: 'd6b440d9cd8d3805b55470c7b75ddf62d34c6438d06917807f76e10d4f7ec979',
		displayName: 'Douay-Rheims American Edition (1899)',
		shortCode: 'DRA',
		languageCode: 'en',
		textDirection: 'ltr',
		philosophy: 'literal',
		testamentScope: 'FULL',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 66
	},
	{
		code: 'he_wlc',
		file: 'he_wlc.json',
		sha256: '14f4c95ee5c2ca49347b1070f85b928359551390083c7092f574aceae3b977f1',
		displayName: 'Westminster Leningrad Codex',
		shortCode: 'WLC',
		languageCode: 'he',
		textDirection: 'rtl',
		philosophy: 'original',
		testamentScope: 'OT',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 39
	},
	{
		code: 'grc_grctr',
		file: 'grc_grctr.json',
		sha256: '1df9789e76f569e15c5e169095bade658646a3f9aef382edf2a1fba137f26ac3',
		displayName: 'Textus Receptus',
		shortCode: 'TR',
		languageCode: 'grc',
		textDirection: 'ltr',
		philosophy: 'original',
		testamentScope: 'NT',
		licenseNote: 'Public domain.',
		isDefaultRagAnchor: false,
		expectedBooks: 27
	}
];

/**
 * Where the Berean Standard Bible's paragraphs, poetry lines, section headings and psalm titles come
 * from. The corpus file above is plain verse strings; this is the publisher's own USFM, from one
 * tagged release, pinned to a SHA-256 digest like every corpus file. Only the structure is taken
 * from it: the verse text in the database stays the corpus text.
 */
export const STRUCTURE_SOURCE = {
	repository: 'BSB-publishing/bsb2usfm',
	release: 'v5.24',
	file: 'BSB_usfm.zip',
	sha256: 'be31ef23eb38492de9e6e17983b7d46a1a4abe010bd1ff2ad3e338795d21233d',
	translation: 'en_bsb',
	url: 'https://github.com/BSB-publishing/bsb2usfm/releases/download/v5.24/BSB_usfm.zip',
	licenseNote:
		'Public domain. BSB Publishing dedicates the Berean Standard Bible text, in every format, to the public domain.'
} as const;

const ALLOWED_FILES = new Set(ALLOWED_TRANSLATIONS.map((t) => t.file));

/** True only for the ten approved file names. */
export function isAllowedFile(fileName: string): boolean {
	return ALLOWED_FILES.has(fileName);
}

// ---------------------------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------------------------

export type CanonSection = 'OT' | 'NT' | 'APOCRYPHA';
export type CanonDivision =
	| 'Law'
	| 'History'
	| 'Wisdom'
	| 'Major Prophets'
	| 'Minor Prophets'
	| 'Gospels'
	| 'Church History'
	| 'Epistles'
	| 'Apocalypse'
	| 'Apocrypha';

/**
 * The key to the era number each book carries (`books.era`, seeded by scripts/seed-bible.ts).
 * Broad historical setting of each book, used by the chronological Echoes timeline (Subphase 4.2).
 * Approximate and editable: where a book's setting is debated, the conventional placement is used.
 */
export const ERAS = [
	{ id: 1, label: 'Beginnings and patriarchs' },
	{ id: 2, label: 'Exodus and wilderness' },
	{ id: 3, label: 'Conquest and judges' },
	{ id: 4, label: 'United kingdom' },
	{ id: 5, label: 'Divided kingdom' },
	{ id: 6, label: 'Exile' },
	{ id: 7, label: 'Return and restoration' },
	{ id: 8, label: 'Between the testaments' },
	{ id: 9, label: 'Life of Jesus' },
	{ id: 10, label: 'Early church' }
] as const;

export interface BookDescriptor {
	/** Primary key in `books.abbrev`. */
	abbrev: string;
	/** Abbreviation used in the source JSON files, when it differs. */
	sourceAbbrev: string;
	/** OSIS code, used by the cross-reference dataset. */
	osis: string;
	displayName: string;
	section: CanonSection;
	order: number;
	division: CanonDivision;
	era: number;
	/** Chapter count in English versification. */
	chapters: number;
}

type Row = [
	abbrev: string,
	osis: string,
	name: string,
	chapters: number,
	division: CanonDivision,
	era: number,
	source?: string
];

// Source abbreviations come from thiagobodruk/bible. Two are changed for use as keys:
// 'jó' (Job) becomes 'job' so keys stay ASCII, and the long Apocrypha keys are shortened to fit
// books.abbrev VARCHAR(8).
const OT: Row[] = [
	['gn', 'Gen', 'Genesis', 50, 'Law', 1],
	['ex', 'Exod', 'Exodus', 40, 'Law', 2],
	['lv', 'Lev', 'Leviticus', 27, 'Law', 2],
	['nm', 'Num', 'Numbers', 36, 'Law', 2],
	['dt', 'Deut', 'Deuteronomy', 34, 'Law', 2],
	['js', 'Josh', 'Joshua', 24, 'History', 3],
	['jz', 'Judg', 'Judges', 21, 'History', 3],
	['rt', 'Ruth', 'Ruth', 4, 'History', 3],
	['1sm', '1Sam', '1 Samuel', 31, 'History', 4],
	['2sm', '2Sam', '2 Samuel', 24, 'History', 4],
	['1rs', '1Kgs', '1 Kings', 22, 'History', 5],
	['2rs', '2Kgs', '2 Kings', 25, 'History', 5],
	['1cr', '1Chr', '1 Chronicles', 29, 'History', 4],
	['2cr', '2Chr', '2 Chronicles', 36, 'History', 5],
	['ed', 'Ezra', 'Ezra', 10, 'History', 7],
	['ne', 'Neh', 'Nehemiah', 13, 'History', 7],
	['et', 'Esth', 'Esther', 10, 'History', 7],
	['job', 'Job', 'Job', 42, 'Wisdom', 1, 'jó'],
	['sl', 'Ps', 'Psalms', 150, 'Wisdom', 4],
	['pv', 'Prov', 'Proverbs', 31, 'Wisdom', 4],
	['ec', 'Eccl', 'Ecclesiastes', 12, 'Wisdom', 4],
	['ct', 'Song', 'Song of Songs', 8, 'Wisdom', 4],
	['is', 'Isa', 'Isaiah', 66, 'Major Prophets', 5],
	['jr', 'Jer', 'Jeremiah', 52, 'Major Prophets', 5],
	['lm', 'Lam', 'Lamentations', 5, 'Major Prophets', 6],
	['ez', 'Ezek', 'Ezekiel', 48, 'Major Prophets', 6],
	['dn', 'Dan', 'Daniel', 12, 'Major Prophets', 6],
	['os', 'Hos', 'Hosea', 14, 'Minor Prophets', 5],
	['jl', 'Joel', 'Joel', 3, 'Minor Prophets', 5],
	['am', 'Amos', 'Amos', 9, 'Minor Prophets', 5],
	['ob', 'Obad', 'Obadiah', 1, 'Minor Prophets', 6],
	['jn', 'Jonah', 'Jonah', 4, 'Minor Prophets', 5],
	['mq', 'Mic', 'Micah', 7, 'Minor Prophets', 5],
	['na', 'Nah', 'Nahum', 3, 'Minor Prophets', 5],
	['hc', 'Hab', 'Habakkuk', 3, 'Minor Prophets', 5],
	['sf', 'Zeph', 'Zephaniah', 3, 'Minor Prophets', 5],
	['ag', 'Hag', 'Haggai', 2, 'Minor Prophets', 7],
	['zc', 'Zech', 'Zechariah', 14, 'Minor Prophets', 7],
	['ml', 'Mal', 'Malachi', 4, 'Minor Prophets', 7]
];

const NT: Row[] = [
	['mt', 'Matt', 'Matthew', 28, 'Gospels', 9],
	['mc', 'Mark', 'Mark', 16, 'Gospels', 9],
	['lc', 'Luke', 'Luke', 24, 'Gospels', 9],
	['jo', 'John', 'John', 21, 'Gospels', 9],
	['atos', 'Acts', 'Acts', 28, 'Church History', 10],
	['rm', 'Rom', 'Romans', 16, 'Epistles', 10],
	['1co', '1Cor', '1 Corinthians', 16, 'Epistles', 10],
	['2co', '2Cor', '2 Corinthians', 13, 'Epistles', 10],
	['gl', 'Gal', 'Galatians', 6, 'Epistles', 10],
	['ef', 'Eph', 'Ephesians', 6, 'Epistles', 10],
	['fp', 'Phil', 'Philippians', 4, 'Epistles', 10],
	['cl', 'Col', 'Colossians', 4, 'Epistles', 10],
	['1ts', '1Thess', '1 Thessalonians', 5, 'Epistles', 10],
	['2ts', '2Thess', '2 Thessalonians', 3, 'Epistles', 10],
	['1tm', '1Tim', '1 Timothy', 6, 'Epistles', 10],
	['2tm', '2Tim', '2 Timothy', 4, 'Epistles', 10],
	['tt', 'Titus', 'Titus', 3, 'Epistles', 10],
	['fm', 'Phlm', 'Philemon', 1, 'Epistles', 10],
	['hb', 'Heb', 'Hebrews', 13, 'Epistles', 10],
	['tg', 'Jas', 'James', 5, 'Epistles', 10],
	['1pe', '1Pet', '1 Peter', 5, 'Epistles', 10],
	['2pe', '2Pet', '2 Peter', 3, 'Epistles', 10],
	['1jo', '1John', '1 John', 5, 'Epistles', 10],
	['2jo', '2John', '2 John', 1, 'Epistles', 10],
	['3jo', '3John', '3 John', 1, 'Epistles', 10],
	['jd', 'Jude', 'Jude', 1, 'Epistles', 10],
	['ap', 'Rev', 'Revelation', 22, 'Apocalypse', 10]
];

const APOCRYPHA: Row[] = [
	['1esd', '1Esd', '1 Esdras', 9, 'Apocrypha', 8],
	['2esd', '2Esd', '2 Esdras', 16, 'Apocrypha', 8],
	['tb', 'Tob', 'Tobit', 14, 'Apocrypha', 8],
	['jt', 'Jdt', 'Judith', 16, 'Apocrypha', 8],
	['estgr', 'AddEsth', 'Esther (Greek)', 7, 'Apocrypha', 8, 'ester-grego'],
	['sb', 'Wis', 'Wisdom of Solomon', 19, 'Apocrypha', 8],
	['eclo', 'Sir', 'Sirach', 51, 'Apocrypha', 8],
	['br', 'Bar', 'Baruch', 6, 'Apocrypha', 8],
	['praz', 'PrAzar', 'Prayer of Azariah', 1, 'Apocrypha', 8, 'oracao-azarias'],
	['sus', 'Sus', 'Susanna', 1, 'Apocrypha', 8, 'susana'],
	['bel', 'Bel', 'Bel and the Dragon', 1, 'Apocrypha', 8, 'bel-dragao'],
	['prman', 'PrMan', 'Prayer of Manasseh', 1, 'Apocrypha', 8, 'oracao-manasses'],
	['1mc', '1Macc', '1 Maccabees', 16, 'Apocrypha', 8],
	['2mc', '2Macc', '2 Maccabees', 15, 'Apocrypha', 8]
];

function build(rows: Row[], section: CanonSection, offset: number): BookDescriptor[] {
	return rows.map(([abbrev, osis, displayName, chapters, division, era, source], i) => ({
		abbrev,
		sourceAbbrev: source ?? abbrev,
		osis,
		displayName,
		section,
		order: offset + i + 1,
		division,
		era,
		chapters
	}));
}

export const BOOKS: readonly BookDescriptor[] = [
	...build(OT, 'OT', 0),
	...build(NT, 'NT', 39),
	...build(APOCRYPHA, 'APOCRYPHA', 66)
];

const bySource = new Map(BOOKS.map((b) => [b.sourceAbbrev.toLowerCase(), b]));
const byOsis = new Map(BOOKS.map((b) => [b.osis.toLowerCase(), b]));
const byAbbrev = new Map(BOOKS.map((b) => [b.abbrev, b]));

/** Resolves a source-file abbreviation (e.g. 'jó', 'ester-grego') to its book. */
export function bookFromSource(sourceAbbrev: string): BookDescriptor | undefined {
	return bySource.get(sourceAbbrev.toLowerCase());
}

/** Resolves an OSIS / OpenBible code (e.g. 'Gen', '1Pet') to its book. */
export function normalizeAbbrev(osis: string): string | undefined {
	return byOsis.get(osis.toLowerCase())?.abbrev;
}

export function bookByAbbrev(abbrev: string): BookDescriptor | undefined {
	return byAbbrev.get(abbrev);
}

/**
 * Chapter counts that differ in Hebrew versification. Used when validating he_wlc.
 * Hebrew Joel has 4 chapters (English 2:28-32 is Hebrew 3; English 3 is Hebrew 4) and Hebrew
 * Malachi has 3 (English 4 is Hebrew 3:19-24).
 */
export const HEBREW_CHAPTER_COUNTS: Readonly<Record<string, number>> = { jl: 4, ml: 3 };

/**
 * Known gaps in the pinned source files. The seeder reports these instead of failing, so the gap
 * stays visible until a corrected source is chosen.
 */
export const KNOWN_SOURCE_GAPS: readonly {
	translation: string;
	book: string;
	chapter: number;
	note: string;
}[] = [
	{
		translation: 'he_wlc',
		book: 'jl',
		chapter: 4,
		note: 'Hebrew Joel 4 (English Joel 3:1-21, 21 verses) is missing from he_wlc.json at the pinned commit.'
	}
];

/** The sixteen verses the critical Greek text leaves out, which the BSB and the ASV carry in notes only. */
const CRITICAL_TEXT_OMISSIONS = [
	'mt 17:21',
	'mt 18:11',
	'mt 23:14',
	'mc 7:16',
	'mc 9:44',
	'mc 9:46',
	'mc 11:26',
	'mc 15:28',
	'lc 17:36',
	'lc 23:17',
	'jo 5:4',
	'atos 8:37',
	'atos 15:34',
	'atos 24:7',
	'atos 28:29',
	'rm 16:24'
] as const;

/**
 * Verses a translation leaves out, as "book chapter:verse" in traditional numbering.
 *
 * The source files give each chapter as a plain list of verse texts with no numbers, and drop an
 * omitted verse from the list. Numbering by position would therefore give every later verse in the
 * chapter a number one too low (Matthew 17:22 would be stored as 17:21). The seeder numbers around
 * these verses instead, so each is a gap and the verses after it keep their traditional numbers.
 *
 * en_bsb is checked against the publisher's own verse numbers by the layout seeder
 * (STRUCTURE_SOURCE), which refuses to run if they differ. The other three were found by aligning
 * each short chapter with the King James Version, verse by verse.
 */
export const OMITTED_VERSES: Readonly<Record<string, readonly string[]>> = {
	en_bsb: CRITICAL_TEXT_OMISSIONS,
	en_asv: CRITICAL_TEXT_OMISSIONS,
	en_web: ['lc 17:36', 'atos 8:37', 'atos 15:34', 'atos 24:7'],
	en_darby: ['mt 23:14', 'atos 8:37', 'atos 15:34']
};

/**
 * The verse numbers of a chapter the source gives as `count` verse texts in order: 1…count, stepping
 * over each verse the translation leaves out. Throws when a listed omission lies beyond the chapter,
 * which means the source or the list has changed.
 */
export function verseNumbers(translation: string, book: string, chapter: number, count: number): number[] {
	const prefix = `${book} ${chapter}:`;
	const omitted = new Set(
		(OMITTED_VERSES[translation] ?? [])
			.filter((r) => r.startsWith(prefix))
			.map((r) => Number(r.slice(prefix.length)))
	);
	const numbers: number[] = [];
	for (let n = 1; numbers.length < count; n++) if (!omitted.has(n)) numbers.push(n);
	const last = Math.max(0, ...omitted);
	if (last > count + omitted.size)
		throw new Error(
			`${translation} ${prefix}${last} is listed as omitted, but the chapter has only ${count} verses`
		);
	return numbers;
}
