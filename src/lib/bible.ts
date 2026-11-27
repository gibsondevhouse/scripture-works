// The whole-Bible registry shared by the live workspace, its server routes and the browser.
// Books keep the database keys (`books.abbrev`) beside the names readers use, so a URL like
// /app/1-corinthians/13 and a typed reference like "1 cor 13" both resolve to the same rows.

import { books as canon, type Book } from '#lib/data/canon.js';
import type { TextId } from '#lib/data/passages.js';

/** Database keys for the 66 books, in canonical order (see src/lib/server/corpus-allowlist.ts). */
const ABBREVS = [
	'gn',
	'ex',
	'lv',
	'nm',
	'dt',
	'js',
	'jz',
	'rt',
	'1sm',
	'2sm',
	'1rs',
	'2rs',
	'1cr',
	'2cr',
	'ed',
	'ne',
	'et',
	'job',
	'sl',
	'pv',
	'ec',
	'ct',
	'is',
	'jr',
	'lm',
	'ez',
	'dn',
	'os',
	'jl',
	'am',
	'ob',
	'jn',
	'mq',
	'na',
	'hc',
	'sf',
	'ag',
	'zc',
	'ml',
	'mt',
	'mc',
	'lc',
	'jo',
	'atos',
	'rm',
	'1co',
	'2co',
	'gl',
	'ef',
	'fp',
	'cl',
	'1ts',
	'2ts',
	'1tm',
	'2tm',
	'tt',
	'fm',
	'hb',
	'tg',
	'1pe',
	'2pe',
	'1jo',
	'2jo',
	'3jo',
	'jd',
	'ap'
] as const;

export interface BibleBook extends Book {
	/** URL segment, e.g. "1-corinthians". */
	slug: string;
	/** Key in the database. */
	abbrev: string;
	/** 0-based position in the canon. */
	index: number;
}

export const bible: BibleBook[] = canon.map((book, index) => ({
	...book,
	slug: book.name.toLowerCase().replace(/\s+/g, '-'),
	abbrev: ABBREVS[index],
	index
}));

const bySlug = new Map(bible.map((b) => [b.slug, b]));
const byAbbrev = new Map(bible.map((b) => [b.abbrev, b]));

export function bookBySlug(slug: string): BibleBook | undefined {
	return bySlug.get(slug.toLowerCase());
}
export function bookByAbbrev(abbrev: string): BibleBook | undefined {
	return byAbbrev.get(abbrev);
}

export interface Place {
	book: BibleBook;
	chapter: number;
	verse?: number;
}

export function placeHref(place: Place): string {
	const base = `/app/${place.book.slug}/${place.chapter}`;
	return place.verse ? `${base}?v=${place.verse}` : base;
}

/** "Isaiah 9:6", "Isaiah 9", "Jude" or "Jude 14": a book of one chapter names its verses directly. */
export function placeLabel(place: Place): string {
	if (place.book.chapters === 1) return place.verse ? `${place.book.name} ${place.verse}` : place.book.name;
	const name = `${place.book.name} ${place.chapter}`;
	return place.verse ? `${name}:${place.verse}` : name;
}

/** The chapter before or after, crossing book boundaries; undefined at either end of the canon. */
export function neighbour(book: BibleBook, chapter: number, step: -1 | 1): Place | undefined {
	const next = chapter + step;
	if (next >= 1 && next <= book.chapters) return { book, chapter: next };
	const other = bible[book.index + step];
	if (!other) return undefined;
	return { book: other, chapter: step === 1 ? 1 : other.chapters };
}

// ---------------------------------------------------------------------------------------------
// Texts the live reader offers
// ---------------------------------------------------------------------------------------------

/** English texts in the order the column menu lists them. KJVA and Douay-Rheims are held back (see the launch plan). */
export const readerEnglish: TextId[] = ['bsb', 'web', 'kjv', 'asv', 'darby', 'ylt'];

export const dbCode: Record<TextId, string> = {
	bsb: 'en_bsb',
	web: 'en_web',
	kjv: 'en_kjv',
	asv: 'en_asv',
	darby: 'en_darby',
	ylt: 'en_ylt98',
	wlc: 'he_wlc',
	tr: 'grc_grctr'
};

// ---------------------------------------------------------------------------------------------
// Typed references: "jn 3:16", "1 Cor 13", "psalm 23", "Song of Solomon 2"
// ---------------------------------------------------------------------------------------------

/** Common short forms that a plain prefix match would send to the wrong book. */
const ALIASES: Record<string, string> = {
	jn: 'john',
	jhn: 'john',
	mk: 'mark',
	mrk: 'mark',
	lk: 'luke',
	mt: 'matthew',
	ps: 'psalms',
	psa: 'psalms',
	pss: 'psalms',
	jas: 'james',
	jm: 'james',
	jdg: 'judges',
	judg: 'judges',
	jud: 'jude',
	dt: 'deuteronomy',
	ezk: 'ezekiel',
	eze: 'ezekiel',
	jl: 'joel',
	jon: 'jonah',
	nm: 'numbers',
	php: 'philippians',
	phil: 'philippians',
	phlm: 'philemon',
	philem: 'philemon',
	pr: 'proverbs',
	prv: 'proverbs',
	qoh: 'ecclesiastes',
	sos: 'song-of-songs',
	songofsolomon: 'song-of-songs',
	canticles: 'song-of-songs',
	rv: 'revelation',
	revelations: 'revelation',
	hb: 'habakkuk',
	am: 'amos',
	ob: 'obadiah',
	mi: 'micah',
	zp: 'zephaniah',
	hg: 'haggai',
	zc: 'zechariah',
	ml: 'malachi'
};

function compact(name: string): string {
	return name
		.toLowerCase()
		.replace(/\./g, ' ')
		.replace(/^(first|1st)\s+/, '1 ')
		.replace(/^(second|2nd)\s+/, '2 ')
		.replace(/^(third|3rd)\s+/, '3 ')
		.replace(/^iii\s+/, '3 ')
		.replace(/^ii\s+/, '2 ')
		.replace(/^i\s+(?=[a-z])/, '1 ')
		.replace(/[^a-z0-9]/g, '');
}

const compactNames = bible.map((b) => ({ book: b, key: compact(b.name) }));

/** Books whose names start with what was typed, best first. */
export function matchBooks(input: string, limit = 6): BibleBook[] {
	const key = compact(input);
	if (!key) return [];
	const alias = ALIASES[key];
	const out: BibleBook[] = [];
	if (alias) out.push(bySlug.get(alias)!);
	for (const { book, key: name } of compactNames) {
		if (out.length >= limit) break;
		if (name.startsWith(key) && !out.includes(book)) out.push(book);
	}
	return out;
}

/** Parses a typed reference. Returns undefined when the text is not a reference. */
export function parseReference(input: string): Place | undefined {
	const text = input.trim().replace(/\s+/g, ' ');
	// Book (which may start with 1-3 or i-iii), then optional chapter, then optional verse.
	const match =
		/^((?:[1-3]|i{1,3})?\s?[a-z][a-z .]*?)\s*(\d{1,3})?(?:\s*[:. ]\s*(\d{1,3}))?(?:\s*[-–]\s*\d{1,3})?$/i.exec(
			text
		);
	if (!match) return undefined;
	const [, name, chapterText, verseText] = match;
	const book = matchBooks(name, 1)[0];
	if (!book) return undefined;
	let chapter = chapterText ? Number(chapterText) : 1;
	let verse = verseText ? Number(verseText) : undefined;
	// One-chapter books are cited by verse alone: "Jude 3".
	if (book.chapters === 1 && chapterText && !verseText && chapter > 1) {
		verse = chapter;
		chapter = 1;
	}
	if (chapter < 1 || chapter > book.chapters) return undefined;
	if (verse !== undefined && verse < 1) return undefined;
	return { book, chapter, verse };
}
