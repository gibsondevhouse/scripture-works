// Reads the Berean Standard Bible's structure out of its USFM (paragraphs, poetry lines, stanza
// breaks, section headings and psalm titles) and places it on the corpus verse text.
//
// Used by the layout seeder only. The USFM's words are used to find where a line starts inside a
// corpus verse; they are never stored, so the reader keeps showing the corpus text.
// No imports: this module is loaded by the Node seeding scripts as well as by the tests.

export type BlockKind = 'p' | 'm' | 'pc' | 'q' | 'qr' | 'li' | 'd';

export interface BlockStart {
	block: BlockKind;
	indent?: 1 | 2;
	stanza?: boolean;
	headings?: string[];
}

export interface UsfmPiece {
	/** Set when this piece of the verse opens a new block. */
	start?: BlockStart;
	text: string;
}

export interface UsfmVerse {
	chapter: number;
	verse: number;
	pieces: UsfmPiece[];
}

/** USFM book codes of the 66 books, in the canonical order of BOOKS in corpus-allowlist.ts. */
export const USFM_BOOKS = [
	'GEN',
	'EXO',
	'LEV',
	'NUM',
	'DEU',
	'JOS',
	'JDG',
	'RUT',
	'1SA',
	'2SA',
	'1KI',
	'2KI',
	'1CH',
	'2CH',
	'EZR',
	'NEH',
	'EST',
	'JOB',
	'PSA',
	'PRO',
	'ECC',
	'SNG',
	'ISA',
	'JER',
	'LAM',
	'EZK',
	'DAN',
	'HOS',
	'JOL',
	'AMO',
	'OBA',
	'JON',
	'MIC',
	'NAM',
	'HAB',
	'ZEP',
	'HAG',
	'ZEC',
	'MAL',
	'MAT',
	'MRK',
	'LUK',
	'JHN',
	'ACT',
	'ROM',
	'1CO',
	'2CO',
	'GAL',
	'EPH',
	'PHP',
	'COL',
	'1TH',
	'2TH',
	'1TI',
	'2TI',
	'TIT',
	'PHM',
	'HEB',
	'JAS',
	'1PE',
	'2PE',
	'1JN',
	'2JN',
	'3JN',
	'JUD',
	'REV'
] as const;

const BLOCKS: Record<string, Omit<BlockStart, 'stanza' | 'headings'>> = {
	p: { block: 'p' },
	pi: { block: 'p' },
	pi1: { block: 'p' },
	m: { block: 'm' },
	mi: { block: 'm' },
	nb: { block: 'm' },
	// The BSB marks the refrains of Genesis 1 ("And there was evening…") and lists of names this way;
	// they are set as paragraphs without a first-line indent.
	lf: { block: 'm' },
	pc: { block: 'pc' },
	q: { block: 'q', indent: 1 },
	q1: { block: 'q', indent: 1 },
	q2: { block: 'q', indent: 2 },
	q3: { block: 'q', indent: 2 },
	qr: { block: 'qr' },
	li: { block: 'li', indent: 1 },
	li1: { block: 'li', indent: 1 },
	li2: { block: 'li', indent: 2 },
	li3: { block: 'li', indent: 2 },
	d: { block: 'd' }
};

const IGNORED = new Set([
	'id',
	'ide',
	'h',
	'toc1',
	'toc2',
	'toc3',
	'mt',
	'mt1',
	'mt2',
	'mt3',
	'rem',
	'usfm',
	'r',
	'mr',
	'sr',
	'cl',
	'cp'
]);
const HEADINGS = new Set(['s', 's1', 's2', 's3']);

/** Removes notes, cross references and character markers, keeping the words. */
export function plainText(usfm: string): string {
	return usfm
		.replace(/\\f\s.*?\\f\*/gs, '')
		.replace(/\\fe\s.*?\\fe\*/gs, '')
		.replace(/\\x\s.*?\\x\*/gs, '')
		.replace(/\|[^\\]*(?=\\\+?w\*)/g, '')
		.replace(/\\\+?[a-z]+[0-9]*\*/g, '')
		.replace(/\\\+?[a-z]+[0-9]*\s?/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** "BOOK I" becomes "Book I", "ALEPH" becomes "Aleph": headings are never set in capitals. */
function sentenceCase(text: string): string {
	return text.replace(/\p{Lu}{2,}/gu, (word) =>
		/^[IVXLC]+$/.test(word) ? word : word[0] + word.slice(1).toLowerCase()
	);
}

/** Parses one book's USFM into its verses, each split into the pieces that start new blocks. */
export function parseUsfm(source: string): UsfmVerse[] {
	const verses: UsfmVerse[] = [];
	let chapter = 0;
	let current: UsfmVerse | undefined;
	let headings: string[] = [];
	let stanza = false;
	let open: BlockStart | undefined;
	let lastMarker = '';

	const add = (text: string) => {
		const clean = plainText(text);
		if (!clean) return;
		if (!current) throw new Error(`text outside a verse in chapter ${chapter}: "${clean.slice(0, 40)}"`);
		if (open) {
			current.pieces.push({ start: open, text: clean });
			open = undefined;
		} else if (current.pieces.length) {
			const last = current.pieces[current.pieces.length - 1];
			last.text = `${last.text} ${clean}`;
		} else {
			current.pieces.push({ text: clean });
		}
	};

	for (const raw of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
		const line = raw.trim();
		if (!line) continue;
		const m = /^\\([a-z]+[0-9]*)(?:\s+(.*))?$/s.exec(line);
		if (!m) {
			add(line);
			continue;
		}
		const [, marker, rest = ''] = m;
		const previous = lastMarker;
		lastMarker = marker;

		if (IGNORED.has(marker)) continue;
		if (marker === 'c') {
			chapter = Number(rest);
			current = undefined;
			continue;
		}
		if (HEADINGS.has(marker)) {
			headings.push(plainText(rest));
			continue;
		}
		if (marker === 'ms' || marker === 'ms1') {
			headings.push(sentenceCase(plainText(rest)));
			continue;
		}
		if (marker === 'qa') {
			// An acrostic letter, given twice (Hebrew letter, then its name): one heading, "א Aleph".
			const text = sentenceCase(plainText(rest));
			if (previous === 'qa' && headings.length) headings[headings.length - 1] += ` ${text}`;
			else headings.push(text);
			continue;
		}
		if (marker === 'b') {
			stanza = true;
			continue;
		}
		const kind = BLOCKS[marker];
		if (!kind) throw new Error(`unknown USFM marker \\${marker} in chapter ${chapter}`);

		// A description before a chapter's first verse names a division of Psalms ("Psalms 1–41"):
		// it joins the division's heading ("Book I: Psalms 1–41") instead of being a psalm title.
		if (marker === 'd' && !current && !/\\v\s/.test(rest)) {
			const text = plainText(rest);
			if (headings.length) headings[headings.length - 1] += `: ${text}`;
			else headings.push(text);
			continue;
		}

		open = { ...kind, ...(stanza && { stanza: true }), ...(headings.length && { headings }) };
		headings = [];
		stanza = false;

		const parts = rest.split(/\\v\s+(\d+)\s*/);
		add(parts[0]);
		for (let i = 1; i < parts.length; i += 2) {
			current = { chapter, verse: Number(parts[i]), pieces: [] };
			verses.push(current);
			add(parts[i + 1]);
		}
	}
	return verses;
}

// ---------------------------------------------------------------------------------------------
// Placing the breaks on the corpus text
// ---------------------------------------------------------------------------------------------

interface Word {
	norm: string;
	at: number;
}

function words(text: string): Word[] {
	const out: Word[] = [];
	for (const m of text.matchAll(/\S+/g)) {
		const norm = m[0]
			.normalize('NFKD')
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]/gu, '');
		if (norm) out.push({ norm, at: m.index });
	}
	return out;
}

/**
 * Finds where each piece after the first starts in `corpus`, the same verse in the corpus's
 * wording. The corpus may be an earlier printing, so a piece is found by its first words and by
 * the last words of the piece before it, near where the word count puts it. Returns one offset per
 * piece after the first, or null where it cannot be placed with confidence.
 */
export function placeBreaks(corpus: string, pieces: string[]): (number | null)[] {
	const target = words(corpus);
	const own = pieces.map(words);
	const total = own.reduce((n, w) => n + w.length, 0) || 1;
	const scale = target.length / total;
	const result: (number | null)[] = [];
	let floor = 1;
	let seen = own[0].length;

	for (let i = 1; i < pieces.length; i++) {
		const head = own[i].slice(0, 4).map((w) => w.norm);
		const tail = own[i - 1].slice(-3).map((w) => w.norm);
		const expected = seen * scale;
		seen += own[i].length;

		let best: { j: number; score: number; distance: number } | undefined;
		for (let j = floor; j < target.length; j++) {
			let forward = 0;
			while (forward < head.length && target[j + forward]?.norm === head[forward]) forward++;
			let backward = 0;
			while (backward < tail.length && target[j - 1 - backward]?.norm === tail[tail.length - 1 - backward])
				backward++;
			const score = forward + backward;
			// Two matching words, or one when a piece is a single word on each side of the break.
			const needed = Math.min(2, head.length + tail.length);
			if (score < needed || (forward === 0 && head.length > 0 && backward < 3)) continue;
			const distance = Math.abs(j - expected);
			if (!best || score > best.score || (score === best.score && distance < best.distance))
				best = { j, score, distance };
		}
		if (!best || best.distance > Math.max(4, target.length * 0.25)) {
			result.push(null);
			continue;
		}
		result.push(target[best.j].at);
		floor = best.j + 1;
	}
	return result;
}
