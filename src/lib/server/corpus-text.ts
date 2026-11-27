// Text cleaning for the corpus seeder (Subphase 1.3).
//
// Cleaning only removes damage introduced by the source files' conversion; it never changes wording.
// Hebrew keeps its exact Unicode sequence (vowel points, cantillation and mark order untouched),
// so the reader's own controls decide what to show.

const ELLIPSIS = '\u0000ELLIPSIS\u0000';

/** Removes spaces that sit before punctuation ("earth ." -> "earth."), keeping spaced ellipses. */
function tightenPunctuation(text: string): string {
	return text
		.replace(/ \. \. \./g, ELLIPSIS)
		.replace(/ +([,.;:?!])/g, '$1')
		.replace(/\( +/g, '(')
		.replace(/ +\)/g, ')')
		.replaceAll(ELLIPSIS, ' . . .');
}

function collapseWhitespace(text: string): string {
	return text.replace(/\s+/g, ' ').trim();
}

/**
 * World English Bible: the source file carries 39 leftover footnote fragments, always the
 * Hebrew name note after "God" — 'God " (Elohim). created'.
 */
function cleanWeb(text: string): string {
	return (
		text
			.replace(/ ?" ?\(Elohim\)\./g, '')
			// The conversion also put spaces inside quotation marks and contractions:
			// 'said, " Let', '‘ You shall', 'doesn’ t', 'servant ’ s', 'God ’s', 'sons ’ wives', 'garden ’?'.
			.replace(/(^|[\s(—])" (?=[\p{L}\p{N}‘(])/gu, '$1"')
			.replace(/‘ (?=\S)/g, '‘')
			.replace(/(\p{L}) ’ s\b/gu, '$1’s')
			.replace(/(\p{L}) ’(?=\p{L})/gu, '$1’')
			.replace(/(\S) ’(?=[\s?!.,;:"”)—]|$)/gu, '$1’')
			.replace(/(\p{L})’ (t|s|ll|re|ve|d|m)\b/gu, '$1’$2')
	);
}

/** Berean Standard Bible: 59 verses end with a stray '[’’]' conversion artifact. */
function cleanBsb(text: string): string {
	return text.replaceAll('[’’]', '');
}

export function cleanVerse(translationCode: string, raw: string): string {
	let text = raw.replace(/^\uFEFF/, '');

	if (translationCode === 'he_wlc') return collapseWhitespace(text);

	if (translationCode === 'en_web') text = cleanWeb(text);
	if (translationCode === 'en_bsb') text = cleanBsb(text);

	text = collapseWhitespace(text);
	if (translationCode.startsWith('en_')) text = tightenPunctuation(text);
	return text.normalize('NFC');
}
