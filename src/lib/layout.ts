// How a chapter is set on the page in Read mode: paragraphs, poetry lines, section headings and
// psalm titles, the way a printed Bible sets them.
//
// The structure is the Berean Standard Bible's (verse_layout, seeded from the publisher's USFM).
// The verse text is never changed: a verse that is split across lines is cut at character offsets
// into its own text, so every word on the page is still the corpus text.

/** What a block of text is: a paragraph (indented, flush or centred), a poetry line (left or right),
 *  a list line, or a psalm title. */
export type BlockKind = 'p' | 'm' | 'pc' | 'q' | 'qr' | 'li' | 'd';

export interface BlockStart {
	block: BlockKind;
	/** Indent level of a poetry or list line. */
	indent?: 1 | 2;
	/** A blank line before the block (USFM \b), as between the stanzas of a psalm. */
	stanza?: boolean;
	/** Section headings set above the block, in order. */
	headings?: string[];
}

/** A new block that starts inside a verse, `at` characters into that verse's text. */
export interface LayoutBreak extends BlockStart {
	at: number;
}

/** The structure that starts at one verse. Verses with none simply run on. */
export interface VerseLayout {
	verse: number;
	/** The block this verse opens, if it opens one. */
	block?: BlockKind;
	indent?: 1 | 2;
	stanza?: boolean;
	headings?: string[];
	/** The psalm's title, which opens verse 1 in English numbering (block 'd'). */
	title?: string;
	/** Blocks that start later inside this verse. */
	breaks?: LayoutBreak[];
}

/** A run of one verse's words inside a block. A verse set over several lines has several pieces. */
export interface Piece {
	verse: number;
	text: string;
	/** Whether the verse number is set before this piece (only the verse's first words carry it). */
	numbered: boolean;
}

export interface PoemLine {
	kind: 'q' | 'qr' | 'li';
	level: 1 | 2;
	pieces: Piece[];
}

export type Unit =
	| { type: 'heading'; text: string }
	| { type: 'title'; pieces: Piece[] }
	| { type: 'para'; kind: 'p' | 'm' | 'pc'; indent: boolean; space: boolean; pieces: Piece[] }
	| { type: 'poem'; space: boolean; lines: PoemLine[] };

/**
 * 'full'   the text the structure belongs to (BSB): headings, titles and breaks inside verses.
 * 'verses' another English text: only what starts at a verse boundary (paragraphs, poetry lines,
 *          stanza breaks), since the BSB's headings and line breaks belong to its own wording.
 * 'none'   one running paragraph, as for the Hebrew and Greek.
 */
export type LayoutMode = 'full' | 'verses' | 'none';

interface Segment {
	start?: BlockStart;
	text: string;
}

function segments(text: string, layout: VerseLayout | undefined, mode: LayoutMode): Segment[] {
	if (!layout || mode === 'none') return [{ text }];

	if (mode === 'verses' || !text) {
		// A title opens the verse in the BSB only; elsewhere the verse opens with the block after it.
		const opener: BlockStart | undefined =
			layout.block === 'd'
				? layout.breaks?.[0]
				: layout.block
					? { block: layout.block, indent: layout.indent, stanza: layout.stanza }
					: undefined;
		const start = opener && {
			block: opener.block,
			indent: opener.indent,
			stanza: (layout.stanza || opener.stanza) ?? undefined
		};
		return [{ start: mode === 'full' && start ? { ...start, headings: layout.headings } : start, text }];
	}

	const out: Segment[] = [];
	const first: BlockStart | undefined = layout.block
		? { block: layout.block, indent: layout.indent, stanza: layout.stanza, headings: layout.headings }
		: layout.headings?.length || layout.stanza
			? { block: 'p', stanza: layout.stanza, headings: layout.headings }
			: undefined;
	let from = 0;
	let start = first;
	for (const cut of layout.breaks ?? []) {
		// Offsets that do not fit the text are ignored, so a bad row can only lose a line break.
		if (!Number.isInteger(cut.at) || cut.at <= from || cut.at >= text.length) continue;
		out.push({ start, text: text.slice(from, cut.at).trimEnd() });
		start = cut;
		from = cut.at;
	}
	out.push({ start, text: text.slice(from).trimStart() });
	return out;
}

const POETRY = new Set<BlockKind>(['q', 'qr', 'li']);

/**
 * Sets verses `from`..`from + texts.length - 1` as a list of headings, titles, paragraphs and poems.
 * `texts[i]` is verse `from + i`; an empty string is a verse this text lacks.
 */
export function setChapter(
	texts: string[],
	from: number,
	layout: VerseLayout[] | undefined,
	mode: LayoutMode
): Unit[] {
	const byVerse = new Map((layout ?? []).map((l) => [l.verse, l]));
	const units: Unit[] = [];
	let current: Unit | undefined;

	const open = (start: BlockStart) => {
		if (mode === 'full') for (const text of start.headings ?? []) units.push({ type: 'heading', text });
		const previous = units.at(-1);
		const space = Boolean(start.stanza);
		if (start.block === 'd') {
			current = { type: 'title', pieces: [] };
		} else if (POETRY.has(start.block)) {
			const line: PoemLine = { kind: start.block as PoemLine['kind'], level: start.indent ?? 1, pieces: [] };
			// Lines of one stanza share a poem; a blank line, a heading or prose starts the next.
			if (current?.type === 'poem' && previous === current && !space) {
				current.lines.push(line);
				return;
			}
			current = { type: 'poem', space, lines: [line] };
		} else {
			const kind = start.block as 'p' | 'm' | 'pc';
			const indent =
				kind === 'p' && previous !== undefined && previous.type !== 'heading' && previous.type !== 'title';
			current = { type: 'para', kind, indent, space, pieces: [] };
		}
		units.push(current);
	};

	const piecesOf = (unit: Unit): Piece[] =>
		unit.type === 'poem'
			? unit.lines[unit.lines.length - 1].pieces
			: unit.type === 'heading'
				? []
				: unit.pieces;

	texts.forEach((text, i) => {
		const verse = from + i;
		const parts = segments(text, byVerse.get(verse), mode);
		const placed: Piece[] = [];
		let numbered = false;
		for (const part of parts) {
			if (part.start) open(part.start);
			if (!current || current.type === 'heading') open({ block: 'p' });
			// A psalm title carries no number; the number is set before the first line of the psalm.
			const piece: Piece = { verse, text: part.text, numbered: !numbered && current!.type !== 'title' };
			if (piece.numbered) numbered = true;
			piecesOf(current!).push(piece);
			placed.push(piece);
		}
		if (!numbered) placed[0].numbered = true;
	});

	return units;
}
