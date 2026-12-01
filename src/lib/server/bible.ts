// Reading queries for the live workspace. All SQL is parameterised (PS-10) and every input is
// checked against the canon registry before it reaches a query (PS-11).

import { bookByAbbrev, dbCode, readerEnglish, type BibleBook } from '#lib/bible.js';
import type { TextId } from '#lib/data/passages.js';
import type { BlockKind, LayoutBreak, VerseLayout } from '#lib/layout.js';
import { query } from './db.js';
import { HASH_MODEL, hashEmbedding, toVectorLiteral } from './embeddings.js';

export interface Chapter {
	/** Number of verses in English numbering. */
	verses: number;
	/** Verse texts by text id, index 0 = verse 1. A verse a text lacks is an empty string. */
	text: Partial<Record<TextId, string[]>>;
	/** How the BSB sets the chapter: where paragraphs, poetry lines and headings start (Read mode). */
	layout: VerseLayout[];
}

const codeToId = new Map(Object.entries(dbCode).map(([id, code]) => [code, id as TextId]));

export async function getChapter(book: BibleBook, chapter: number): Promise<Chapter> {
	const english = readerEnglish.map((id) => dbCode[id]);

	const englishRows = query<{ translation_code: string; verse: number; text: string }>(
		`SELECT translation_code, verse, text
		   FROM verses
		  WHERE book_abbrev = $1 AND chapter = $2 AND translation_code = ANY($3::text[])
		  ORDER BY verse`,
		[book.abbrev, chapter, english]
	);

	// The Hebrew text keeps Hebrew numbering; versification_map gives the English verse where they differ.
	// Several Hebrew verses can land on one English verse (psalm titles), so they are joined in order.
	const originalRows =
		book.testament === 'OT'
			? query<{ verse: number; text: string }>(
					`SELECT COALESCE(m.target_verse, v.verse) AS verse,
					        string_agg(v.text, ' ' ORDER BY v.chapter, v.verse) AS text
					   FROM verses v
					   LEFT JOIN versification_map m
					     ON m.source_translation = v.translation_code
					    AND m.source_book = v.book_abbrev
					    AND m.source_chapter = v.chapter
					    AND m.source_verse = v.verse
					  WHERE v.translation_code = 'he_wlc'
					    AND v.book_abbrev = $1
					    AND v.chapter BETWEEN $2 - 1 AND $2 + 1
					    AND COALESCE(m.target_chapter, v.chapter) = $2
					  GROUP BY 1
					  ORDER BY 1`,
					[book.abbrev, chapter]
				)
			: query<{ verse: number; text: string }>(
					`SELECT verse, text FROM verses
					  WHERE translation_code = 'grc_grctr' AND book_abbrev = $1 AND chapter = $2
					  ORDER BY verse`,
					[book.abbrev, chapter]
				);

	const layoutRows = query<{
		verse: number;
		block: BlockKind | null;
		indent: 1 | 2 | null;
		stanza_break: boolean;
		headings: string[] | null;
		psalm_title: string | null;
		breaks: LayoutBreak[] | null;
	}>(
		`SELECT verse, block, indent, stanza_break, headings, psalm_title, breaks
		   FROM verse_layout
		  WHERE translation_code = 'en_bsb' AND book_abbrev = $1 AND chapter = $2
		  ORDER BY verse`,
		[book.abbrev, chapter]
	);

	const [rows, original, layoutData] = await Promise.all([englishRows, originalRows, layoutRows]);

	const verses = Math.max(0, ...rows.map((r) => r.verse));
	const text: Partial<Record<TextId, string[]>> = {};
	const blank = () => Array.from({ length: verses }, () => '');

	for (const row of rows) {
		const id = codeToId.get(row.translation_code);
		if (!id || row.verse < 1) continue;
		(text[id] ??= blank())[row.verse - 1] = row.text;
	}
	const originalId: TextId = book.testament === 'OT' ? 'wlc' : 'tr';
	const originalText = blank();
	for (const row of original) {
		if (row.verse >= 1 && row.verse <= verses) originalText[row.verse - 1] = row.text;
	}
	text[originalId] = originalText;
	for (const id of readerEnglish) text[id] ??= blank();

	// Only what is set is sent, so a chapter's layout stays a few hundred bytes.
	const layout = layoutData
		.filter((r) => r.verse >= 1 && r.verse <= verses)
		.map((r) => {
			const l: VerseLayout = { verse: r.verse };
			if (r.block) l.block = r.block;
			if (r.indent) l.indent = r.indent;
			if (r.stanza_break) l.stanza = true;
			if (r.headings?.length) l.headings = r.headings;
			if (r.psalm_title) l.title = r.psalm_title;
			if (r.breaks?.length) l.breaks = r.breaks;
			return l;
		});

	return { verses, text, layout };
}

// ---------------------------------------------------------------------------------------------
// Echoes: cross-references for one verse, in both directions
// ---------------------------------------------------------------------------------------------

export type Relationship = 'direct_quote' | 'fulfillment' | 'allusion' | 'thematic_parallel';

export interface Echo {
	/** "later" when this verse is heard again further on; "earlier" when this verse draws on an earlier one. */
	direction: 'later' | 'earlier';
	kind: Relationship;
	book: string;
	chapter: number;
	verse: number;
	text: string;
}

export interface EchoResult {
	total: number;
	echoes: Echo[];
}

export const ECHO_LIMIT = 40;

export async function getEchoes(book: BibleBook, chapter: number, verse: number): Promise<EchoResult> {
	const rows = await query<{
		direction: 'later' | 'earlier';
		kind: Relationship;
		book: string;
		chapter: number;
		verse: number;
		text: string | null;
		total: string;
	}>(
		`WITH links AS (
		   SELECT 'later' AS direction, relationship_type AS kind, confidence_score AS score,
		          echo_book_abbrev AS book, echo_chapter AS chapter, echo_verse AS verse
		     FROM scripture_echoes
		    WHERE origin_book_abbrev = $1 AND origin_chapter = $2 AND origin_verse = $3
		   UNION ALL
		   SELECT 'earlier', relationship_type, confidence_score,
		          origin_book_abbrev, origin_chapter, origin_verse
		     FROM scripture_echoes
		    WHERE echo_book_abbrev = $1 AND echo_chapter = $2 AND echo_verse = $3
		 ), ranked AS (
		   SELECT l.*, COUNT(*) OVER () AS total
		     FROM links l
		    ORDER BY CASE l.kind WHEN 'direct_quote' THEN 0 WHEN 'fulfillment' THEN 1 WHEN 'allusion' THEN 2 ELSE 3 END,
		             l.score DESC
		    LIMIT $4
		 )
		 SELECT r.direction, r.kind, r.book, r.chapter, r.verse, v.text, r.total
		   FROM ranked r
		   LEFT JOIN verses v
		     ON v.translation_code = 'en_bsb' AND v.book_abbrev = r.book AND v.chapter = r.chapter AND v.verse = r.verse
		  ORDER BY CASE r.kind WHEN 'direct_quote' THEN 0 WHEN 'fulfillment' THEN 1 WHEN 'allusion' THEN 2 ELSE 3 END,
		           r.score DESC`,
		[book.abbrev, chapter, verse, ECHO_LIMIT]
	);

	return {
		total: rows.length ? Number(rows[0].total) : 0,
		echoes: rows
			.filter((r) => bookByAbbrev(r.book))
			.map((r) => ({
				direction: r.direction,
				kind: r.kind,
				book: r.book,
				chapter: r.chapter,
				verse: r.verse,
				text: r.text ?? ''
			}))
	};
}

// ---------------------------------------------------------------------------------------------
// One passage's wording, for a citation preview
// ---------------------------------------------------------------------------------------------

export interface VerseText {
	book: string;
	chapter: number;
	verse: number;
	/** Last verse given; a long range is cut to VERSE_TEXT_SPAN verses. */
	end: number;
	text: string;
	/** The text it is in: the BSB, or the KJV for a verse the BSB does not number. */
	textId: 'bsb' | 'kjv';
}

export const VERSE_TEXT_SPAN = 6;

/** The wording of a verse or a short run of verses; null when the library holds none of them. */
export async function getVerseText(
	book: BibleBook,
	chapter: number,
	verse: number,
	end = verse
): Promise<VerseText | null> {
	const last = Math.min(Math.max(end, verse), verse + VERSE_TEXT_SPAN - 1);
	const rows = await query<{ translation_code: string; verse: number; text: string }>(
		`SELECT translation_code, verse, text
		   FROM verses
		  WHERE book_abbrev = $1 AND chapter = $2 AND verse BETWEEN $3 AND $4
		    AND translation_code IN ('en_bsb', 'en_kjv')
		  ORDER BY verse`,
		[book.abbrev, chapter, verse, last]
	);
	for (const [code, textId] of [
		['en_bsb', 'bsb'],
		['en_kjv', 'kjv']
	] as const) {
		const found = rows.filter((r) => r.translation_code === code && r.text.trim());
		if (found.length) {
			return {
				book: book.abbrev,
				chapter,
				verse: found[0].verse,
				end: found[found.length - 1].verse,
				text: found.map((r) => r.text.trim()).join(' '),
				textId
			};
		}
	}
	return null;
}

// ---------------------------------------------------------------------------------------------
// Word search
// ---------------------------------------------------------------------------------------------

export interface SearchHit {
	book: string;
	chapter: number;
	verse: number;
	/** Verse text split into plain and matched runs; odd indexes are matches. Rendered as text, never HTML (PS-12). */
	parts: string[];
}

export const SEARCH_MAX_LENGTH = 80;
export const SEARCH_LIMIT = 30;

const START = '\u0002';
const STOP = '\u0003';

const RRF_K = 60;

export async function searchWords(text: string, translation: TextId = 'bsb'): Promise<SearchHit[]> {
	const code = dbCode[translation];
	const vec = hashEmbedding(text);
	const hasVec = vec.some((x) => x !== 0);
	// Word match and meaning match run side by side; neither waits on the other.
	const ftsQuery = query<{ book: string; chapter: number; verse: number; headline: string }>(
		`WITH q AS (SELECT websearch_to_tsquery('english', $1) AS query)
		 SELECT v.book_abbrev AS book, v.chapter, v.verse,
		        ts_headline('english', v.text, q.query,
		          'StartSel=${START}, StopSel=${STOP}, HighlightAll=true') AS headline
		   FROM verses v
		   JOIN books b ON b.abbrev = v.book_abbrev
		  CROSS JOIN q
		  WHERE v.translation_code = $2
		    AND v.search_vector @@ q.query
		  ORDER BY ts_rank(v.search_vector, q.query) DESC, b.canonical_order, v.chapter, v.verse
		  LIMIT $3`,
		[text, code, SEARCH_LIMIT]
	);
	const vecQuery = hasVec
		? query<{ book: string; chapter: number; verse: number; text: string }>(
				`SELECT e.book_abbrev AS book, e.start_chapter AS chapter, e.start_verse AS verse,
				        v.text
				   FROM verse_embeddings e
				   JOIN verses v
				     ON v.translation_code = e.translation_code
				    AND v.book_abbrev = e.book_abbrev
				    AND v.chapter = e.start_chapter
				    AND v.verse = e.start_verse
				  WHERE e.translation_code = $1
				    AND e.embedding_model = $2
				  ORDER BY e.embedding <=> $3::vector
				  LIMIT 15`,
				[code, HASH_MODEL, toVectorLiteral(vec)]
			)
		: Promise.resolve([]);
	const [ftsRows, vecRows] = await Promise.all([ftsQuery, vecQuery]);

	const fused = new Map<string, { hit: SearchHit; score: number }>();
	const keyOf = (book: string, chapter: number, verse: number) => `${book}:${chapter}:${verse}`;

	ftsRows.forEach((r, idx) => {
		if (!bookByAbbrev(r.book)) return;
		const k = keyOf(r.book, r.chapter, r.verse);
		const score = 1 / (RRF_K + idx + 1);
		fused.set(k, {
			hit: {
				book: r.book,
				chapter: r.chapter,
				verse: r.verse,
				parts: r.headline.split(new RegExp(`[${START}${STOP}]`))
			},
			score
		});
	});

	vecRows.forEach((r, idx) => {
		if (!bookByAbbrev(r.book)) return;
		const k = keyOf(r.book, r.chapter, r.verse);
		const score = 1 / (RRF_K + idx + 1);
		const existing = fused.get(k);
		if (existing) {
			existing.score += score;
		} else {
			fused.set(k, {
				hit: {
					book: r.book,
					chapter: r.chapter,
					verse: r.verse,
					parts: [r.text]
				},
				score
			});
		}
	});

	return Array.from(fused.values())
		.sort((a, b) => b.score - a.score)
		.slice(0, SEARCH_LIMIT)
		.map((entry) => entry.hit);
}
