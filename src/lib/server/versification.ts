// Hebrew-to-English verse alignment (Subphase 1.3, table `versification_map`).
//
// The Westminster Leningrad Codex follows Hebrew numbering. Where it differs from English Bibles,
// each Hebrew verse is mapped to the English verse it corresponds to. Verses whose numbers agree
// are not stored: a missing row means "same reference".
//
// The rules below are the standard Hebrew/English correspondences. Each is a contiguous Hebrew
// range mapped onto a contiguous English range. The seeder checks every rule against the actual
// verse counts in he_wlc and en_bsb before writing anything.

export interface VerseRef {
	book: string;
	chapter: number;
	verse: number;
}

export interface ShiftRule {
	book: string;
	/** Hebrew chapter and inclusive verse range. */
	heb: [chapter: number, from: number, to: number];
	/** English chapter and first verse. */
	eng: [chapter: number, from: number];
	/** When true, every Hebrew verse in the range maps to the single English verse (psalm titles). */
	collapse?: boolean;
}

const r = (book: string, hc: number, hf: number, ht: number, ec: number, ef: number): ShiftRule => ({
	book,
	heb: [hc, hf, ht],
	eng: [ec, ef]
});

/** Psalms whose title is verse 1 in Hebrew (and verses 1-2 for the four marked 2). */
export const PSALM_TITLES: Readonly<Record<number, 1 | 2>> = Object.fromEntries(
	[
		3, 4, 5, 6, 7, 8, 9, 12, 18, 19, 20, 21, 22, 30, 31, 34, 36, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49,
		51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 67, 68, 69, 70, 75, 76, 77, 80, 81, 83, 84,
		85, 88, 89, 92, 102, 108, 140, 142
	].map((n) => [n, n === 51 || n === 52 || n === 54 || n === 60 ? 2 : 1])
);

export const CHAPTER_SHIFTS: readonly ShiftRule[] = [
	r('gn', 32, 1, 1, 31, 55),
	r('gn', 32, 2, 33, 32, 1),
	r('ex', 7, 26, 29, 8, 1),
	r('ex', 8, 1, 28, 8, 5),
	r('ex', 21, 37, 37, 22, 1),
	r('ex', 22, 1, 30, 22, 2),
	r('lv', 5, 20, 26, 6, 1),
	r('lv', 6, 1, 23, 6, 8),
	r('nm', 17, 1, 15, 16, 36),
	r('nm', 17, 16, 28, 17, 1),
	r('nm', 25, 19, 19, 26, 1),
	r('nm', 30, 1, 1, 29, 40),
	r('nm', 30, 2, 17, 30, 1),
	r('dt', 13, 1, 1, 12, 32),
	r('dt', 13, 2, 19, 13, 1),
	r('dt', 23, 1, 1, 22, 30),
	r('dt', 23, 2, 26, 23, 1),
	r('dt', 28, 69, 69, 29, 1),
	r('dt', 29, 1, 28, 29, 2),
	r('1sm', 21, 1, 1, 20, 42),
	r('1sm', 21, 2, 16, 21, 1),
	r('1sm', 24, 1, 1, 23, 29),
	r('1sm', 24, 2, 23, 24, 1),
	r('2sm', 19, 1, 1, 18, 33),
	r('2sm', 19, 2, 44, 19, 1),
	r('1rs', 5, 1, 14, 4, 21),
	r('1rs', 5, 15, 32, 5, 1),
	r('1rs', 22, 44, 44, 22, 43),
	r('1rs', 22, 45, 54, 22, 44),
	r('2rs', 12, 1, 1, 11, 21),
	r('2rs', 12, 2, 22, 12, 1),
	r('1cr', 5, 27, 41, 6, 1),
	r('1cr', 6, 1, 66, 6, 16),
	r('1cr', 12, 5, 5, 12, 4),
	r('1cr', 12, 6, 41, 12, 5),
	r('2cr', 1, 18, 18, 2, 1),
	r('2cr', 2, 1, 17, 2, 2),
	r('2cr', 13, 23, 23, 14, 1),
	r('2cr', 14, 1, 14, 14, 2),
	r('ne', 3, 33, 38, 4, 1),
	r('ne', 4, 1, 17, 4, 7),
	r('ne', 7, 68, 72, 7, 69),
	r('ne', 10, 1, 1, 9, 38),
	r('ne', 10, 2, 40, 10, 1),
	r('job', 40, 25, 32, 41, 1),
	r('job', 41, 1, 26, 41, 9),
	r('ec', 4, 17, 17, 5, 1),
	r('ec', 5, 1, 19, 5, 2),
	r('ct', 7, 1, 1, 6, 13),
	r('ct', 7, 2, 14, 7, 1),
	r('is', 8, 23, 23, 9, 1),
	r('is', 9, 1, 20, 9, 2),
	r('is', 64, 1, 11, 64, 2),
	r('jr', 8, 23, 23, 9, 1),
	r('jr', 9, 1, 25, 9, 2),
	r('ez', 21, 1, 5, 20, 45),
	r('ez', 21, 6, 37, 21, 1),
	r('dn', 3, 31, 33, 4, 1),
	r('dn', 4, 1, 34, 4, 4),
	r('dn', 6, 1, 1, 5, 31),
	r('dn', 6, 2, 29, 6, 1),
	r('os', 2, 1, 2, 1, 10),
	r('os', 2, 3, 25, 2, 1),
	r('os', 12, 1, 1, 11, 12),
	r('os', 12, 2, 15, 12, 1),
	r('os', 14, 1, 1, 13, 16),
	r('os', 14, 2, 10, 14, 1),
	r('jl', 3, 1, 5, 2, 28),
	r('jl', 4, 1, 21, 3, 1),
	r('jn', 2, 1, 1, 1, 17),
	r('jn', 2, 2, 11, 2, 1),
	r('mq', 4, 14, 14, 5, 1),
	r('mq', 5, 1, 14, 5, 2),
	r('na', 2, 1, 1, 1, 15),
	r('na', 2, 2, 14, 2, 1),
	r('zc', 2, 1, 4, 1, 18),
	r('zc', 2, 5, 17, 2, 1),
	r('ml', 3, 19, 24, 4, 1)
];

/** Builds the psalm-title rules for a psalm of `hebVerses` verses. */
function psalmRules(psalm: number, hebVerses: number): ShiftRule[] {
	const title = PSALM_TITLES[psalm];
	if (!title) return [];
	return [
		{ book: 'sl', heb: [psalm, 1, title], eng: [psalm, 1], collapse: true },
		{ book: 'sl', heb: [psalm, title + 1, hebVerses], eng: [psalm, 1] }
	];
}

/** The English verse a Hebrew verse corresponds to, or null when the numbers agree. */
export function hebrewToEnglish(ref: VerseRef, psalmLengths: ReadonlyMap<number, number>): VerseRef | null {
	const rules =
		ref.book === 'sl'
			? psalmRules(ref.chapter, psalmLengths.get(ref.chapter) ?? 0)
			: CHAPTER_SHIFTS.filter((s) => s.book === ref.book);

	for (const rule of rules) {
		const [hc, hf, ht] = rule.heb;
		if (ref.chapter !== hc || ref.verse < hf || ref.verse > ht) continue;
		const [ec, ef] = rule.eng;
		const verse = rule.collapse ? ef : ef + (ref.verse - hf);
		if (ec === ref.chapter && verse === ref.verse) return null;
		return { book: ref.book, chapter: ec, verse };
	}
	return null;
}

export interface MapRow {
	source: VerseRef;
	target: VerseRef;
}

/**
 * Builds the versification rows for every Hebrew verse present, and checks the result against
 * the English verse list. Returns the rows and any problems found.
 */
export function buildHebrewMap(
	hebrewVerses: readonly VerseRef[],
	englishVerses: ReadonlySet<string>
): { rows: MapRow[]; problems: string[]; unreachedEnglish: string[] } {
	const key = (v: VerseRef) => `${v.book} ${v.chapter}:${v.verse}`;
	const psalmLengths = new Map<number, number>();
	for (const v of hebrewVerses) {
		if (v.book === 'sl') psalmLengths.set(v.chapter, Math.max(psalmLengths.get(v.chapter) ?? 0, v.verse));
	}

	const rows: MapRow[] = [];
	const problems: string[] = [];
	const reached = new Set<string>();

	for (const v of hebrewVerses) {
		const target = hebrewToEnglish(v, psalmLengths) ?? v;
		if (target !== v) rows.push({ source: v, target });
		if (!englishVerses.has(key(target)))
			problems.push(`Hebrew ${key(v)} maps to ${key(target)}, which English does not have`);
		reached.add(key(target));
	}

	const otBooks = new Set(hebrewVerses.map((v) => v.book));
	const unreachedEnglish = [...englishVerses].filter((k) => otBooks.has(k.split(' ')[0]) && !reached.has(k));
	return { rows, problems, unreachedEnglish };
}
