// Display controls for pointed Hebrew (Westminster Leningrad Codex).
// Cantillation accents are U+0591–U+05AF, plus the meteg (U+05BD), which marks stress.
// Vowel points are U+05B0–U+05BC, the rafe (U+05BF), the shin and sin dots (U+05C1–U+05C2),
// the upper and lower dots (U+05C4–U+05C5) and qamats qatan (U+05C7).
// The maqaf (U+05BE), paseq (U+05C0) and sof pasuq (U+05C3) are punctuation and always stay.

const ACCENTS = /[֑-ֽ֯]/g;
const POINTS = /[ְ-ׇּֿׁׂׅׄ]/g;

export interface HebrewMarks {
	points: boolean;
	accents: boolean;
}

export function hebrewDisplay(text: string, marks: HebrewMarks): string {
	let out = text;
	if (!marks.accents) out = out.replace(ACCENTS, '');
	if (!marks.points) out = out.replace(POINTS, '');
	return out;
}
