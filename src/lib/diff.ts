// Word-level comparison of two renderings of the same verse.
// Returns the words of `other`, each flagged when it has no counterpart in `base`.

export interface DiffToken {
	text: string;
	changed: boolean;
}

function key(word: string): string {
	return word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function words(text: string): string[] {
	return text.split(/\s+/).filter(Boolean);
}

export function diffWords(base: string, other: string): DiffToken[] {
	const a = words(base).map(key);
	const bWords = words(other);
	const b = bWords.map(key);

	// Longest common subsequence table.
	const rows = a.length + 1;
	const cols = b.length + 1;
	const table: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
	for (let i = a.length - 1; i >= 0; i--) {
		for (let j = b.length - 1; j >= 0; j--) {
			table[i][j] =
				a[i] === b[j] && a[i] !== '' ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
		}
	}

	const shared = new Array<boolean>(b.length).fill(false);
	let i = 0;
	let j = 0;
	while (i < a.length && j < b.length) {
		if (a[i] === b[j] && a[i] !== '') {
			shared[j] = true;
			i++;
			j++;
		} else if (table[i + 1][j] >= table[i][j + 1]) {
			i++;
		} else {
			j++;
		}
	}

	// Punctuation-only tokens are never marked on their own.
	return bWords.map((text, index) => ({ text, changed: !shared[index] && b[index] !== '' }));
}

/** Share of words in `other` that differ from `base`, from 0 to 1. */
export function difference(base: string, other: string): number {
	const tokens = diffWords(base, other);
	if (tokens.length === 0) return 0;
	return tokens.filter((t) => t.changed).length / tokens.length;
}
