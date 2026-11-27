// Cross-reference normalisation and relationship classification (Subphase 1.4, `scripture_echoes`).
//
// Source: the OpenBible.info cross-reference dataset (CC BY; attribution required on the site).
// Each edge is stored origin -> echo with the canonically earlier passage as the origin, so the
// Echoes views always read "where did this passage go next".
//
// Classification is deterministic and offline:
//   1. A curated list of well-known New Testament uses of Old Testament passages wins outright.
//   2. Old Testament -> New Testament edges are a direct quote when the two verses (in the BSB)
//      share a run of at least QUOTE_RUN words; a fulfillment when the New Testament verse, or the
//      verse before it, speaks of fulfilment; an allusion when readers' votes reach ALLUSION_VOTES.
//   3. Everything else is a thematic parallel.
// A later, optional Gemini pass (Phase 5) may refine these; it never runs during seeding.

import { normalizeAbbrev, bookByAbbrev } from './corpus-allowlist.ts';

export type Relationship = 'direct_quote' | 'allusion' | 'thematic_parallel' | 'fulfillment';

export interface Ref {
	book: string;
	chapter: number;
	verse: number;
}

export const MIN_VOTES = 5;
export const ALLUSION_VOTES = 20;
export const QUOTE_RUN = 5;
/** Ranges up to this many verses (within one chapter) become one edge per verse; longer ranges keep their first verse. */
export const MAX_EXPAND = 6;

/** Parses an OpenBible reference such as "Gen.1.1". */
export function parseRef(s: string): Ref | null {
	const m = /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/.exec(s.trim());
	if (!m) return null;
	const book = normalizeAbbrev(m[1]);
	return book ? { book, chapter: Number(m[2]), verse: Number(m[3]) } : null;
}

/** Parses "Rom.1.19-Rom.1.20" or "Gen.1.1" into the verses it should produce edges for. */
export function parseRange(s: string): Ref[] {
	const [a, b] = s.split('-');
	const start = parseRef(a);
	if (!start) return [];
	if (!b) return [start];
	const end = parseRef(b);
	if (!end || end.book !== start.book || end.chapter !== start.chapter) return [start];
	const n = end.verse - start.verse + 1;
	if (n < 1 || n > MAX_EXPAND) return [start];
	return Array.from({ length: n }, (_, i) => ({ ...start, verse: start.verse + i }));
}

function order(r: Ref): number {
	return (bookByAbbrev(r.book)?.order ?? 999) * 1_000_000 + r.chapter * 1000 + r.verse;
}

/** Puts the canonically earlier passage first. Returns null for a verse linked to itself. */
export function orient(a: Ref, b: Ref): [origin: Ref, echo: Ref] | null {
	const oa = order(a);
	const ob = order(b);
	if (oa === ob) return null;
	return oa < ob ? [a, b] : [b, a];
}

export function refKey(r: Ref): string {
	return `${r.book}.${r.chapter}.${r.verse}`;
}

/** Votes to a 0-1 confidence, on a log scale that reaches 1.0 at 100 votes. */
export function confidence(votes: number): number {
	return Math.round(Math.min(1, Math.log10(1 + Math.max(0, votes)) / 2) * 1000) / 1000;
}

const STOP = new Set(
	'a all an and are as at be but by for from had has have he her him his i in into is it its me my no not o of on or our out say says said shall she so that the their them then there they this to unto up upon us was we were what when which who will with you your'.split(
		' '
	)
);

export function words(text: string): string[] {
	return text
		.toLowerCase()
		.replace(/[’']/g, '')
		.split(/[^a-z0-9]+/)
		.filter(Boolean);
}

/** Length of the longest run of identical words shared by two verses that contains at least two uncommon words. */
export function sharedRun(a: string, b: string): number {
	const wa = words(a);
	const wb = words(b);
	let best = 0;
	const prev = new Array<number>(wb.length + 1).fill(0);
	for (let i = 1; i <= wa.length; i++) {
		let diag = 0;
		for (let j = 1; j <= wb.length; j++) {
			const above = prev[j];
			prev[j] = wa[i - 1] === wb[j - 1] ? diag + 1 : 0;
			if (prev[j] > best) {
				const run = wa.slice(i - prev[j], i);
				if (run.filter((w) => !STOP.has(w)).length >= 2) best = prev[j];
			}
			diag = above;
		}
	}
	return best;
}

const FULFIL = /\bfulfill?(?:ed|s|ing|ment)?\b/i;

export interface ClassifyInput {
	origin: Ref;
	echo: Ref;
	votes: number;
	originText?: string;
	echoText?: string;
	echoPreviousText?: string;
}

export function classify(input: ClassifyInput): Relationship {
	const curated = CURATED.get(`${refKey(input.origin)}>${refKey(input.echo)}`);
	if (curated) return curated;

	const from = bookByAbbrev(input.origin.book)?.section;
	const to = bookByAbbrev(input.echo.book)?.section;
	if (from !== 'OT' || to !== 'NT') return 'thematic_parallel';

	if (input.originText && input.echoText && sharedRun(input.originText, input.echoText) >= QUOTE_RUN)
		return 'direct_quote';
	if (FULFIL.test(input.echoText ?? '') || FULFIL.test(input.echoPreviousText ?? '')) return 'fulfillment';
	if (input.votes >= ALLUSION_VOTES) return 'allusion';
	return 'thematic_parallel';
}

// ---------------------------------------------------------------------------------------------
// Curated edges: widely recognised New Testament uses of Old Testament passages, in English
// numbering. These are always present, whatever the vote data says, and always classified as listed.
// ---------------------------------------------------------------------------------------------

type C = [origin: string, echo: string, rel: Relationship];

const q = 'direct_quote' as const;
const f = 'fulfillment' as const;
const al = 'allusion' as const;
const tp = 'thematic_parallel' as const;

export const CURATED_EDGES: readonly C[] = [
	// Isaiah 40:3 — the voice in the wilderness
	['is.40.3', 'mt.3.3', q],
	['is.40.3', 'mc.1.3', q],
	['is.40.3', 'lc.3.4', q],
	['is.40.3', 'jo.1.23', q],
	['is.40.3', 'mt.3.1', f],
	['is.40.3', 'ml.3.1', tp],
	['is.40.3', 'lc.1.76', al],
	['ml.3.1', 'mt.11.10', q],
	['ml.3.1', 'mc.1.2', q],
	['ml.3.1', 'lc.7.27', q],
	// Isaiah 53 — the suffering servant
	['is.53.1', 'jo.12.38', f],
	['is.53.1', 'rm.10.16', q],
	['is.53.4', 'mt.8.17', f],
	['is.53.5', '1pe.2.24', q],
	['is.53.6', '1pe.2.25', al],
	['is.53.7', 'atos.8.32', q],
	['is.53.8', 'atos.8.33', q],
	['is.53.7', 'atos.8.35', f],
	['is.53.9', '1pe.2.22', q],
	['is.53.12', 'lc.22.37', f],
	// The birth and early life of Jesus
	['is.7.14', 'mt.1.23', f],
	['mq.5.2', 'mt.2.6', q],
	['os.11.1', 'mt.2.15', f],
	['jr.31.15', 'mt.2.18', f],
	['is.9.1', 'mt.4.15', f],
	['is.9.2', 'mt.4.16', f],
	['is.42.1', 'mt.12.18', f],
	['is.61.1', 'lc.4.18', f],
	['is.6.9', 'mt.13.14', f],
	['is.6.9', 'atos.28.26', q],
	// The passion
	['zc.9.9', 'mt.21.5', f],
	['zc.9.9', 'jo.12.15', q],
	['sl.118.22', 'mt.21.42', q],
	['sl.118.22', 'atos.4.11', q],
	['sl.118.22', '1pe.2.7', q],
	['sl.41.9', 'jo.13.18', f],
	['sl.69.9', 'jo.2.17', q],
	['sl.22.1', 'mt.27.46', q],
	['sl.22.1', 'mc.15.34', q],
	['sl.22.18', 'jo.19.24', f],
	['ex.12.46', 'jo.19.36', f],
	['zc.12.10', 'jo.19.37', f],
	// Resurrection, exaltation and the church
	['sl.16.10', 'atos.2.27', q],
	['sl.16.10', 'atos.13.35', q],
	['sl.110.1', 'mt.22.44', q],
	['sl.110.1', 'atos.2.34', q],
	['sl.110.1', 'hb.1.13', q],
	['sl.2.7', 'atos.13.33', q],
	['sl.2.7', 'hb.1.5', q],
	['sl.8.6', '1co.15.27', q],
	['jl.2.28', 'atos.2.17', f],
	['am.9.11', 'atos.15.16', q],
	['dt.18.15', 'atos.3.22', q],
	['dt.18.15', 'atos.7.37', q],
	['gn.22.18', 'atos.3.25', q],
	// Faith, law and covenant
	['gn.2.24', 'mt.19.5', q],
	['gn.2.24', 'ef.5.31', q],
	['gn.12.3', 'gl.3.8', q],
	['gn.15.6', 'rm.4.3', q],
	['gn.15.6', 'gl.3.6', q],
	['gn.15.6', 'tg.2.23', f],
	['hc.2.4', 'rm.1.17', q],
	['hc.2.4', 'gl.3.11', q],
	['hc.2.4', 'hb.10.38', q],
	['ex.3.6', 'mt.22.32', q],
	['dt.6.5', 'mt.22.37', q],
	['dt.6.5', 'mc.12.30', q],
	['dt.8.3', 'mt.4.4', q],
	['lv.19.18', 'mt.22.39', q],
	['lv.19.18', 'rm.13.9', q],
	['lv.19.18', 'gl.5.14', q],
	['is.28.16', 'rm.9.33', q],
	['is.28.16', '1pe.2.6', q],
	['jr.31.31', 'hb.8.8', q]
];

const CURATED = new Map<string, Relationship>(CURATED_EDGES.map(([o, e, rel]) => [`${o}>${e}`, rel]));

export function curatedRef(key: string): Ref {
	const [book, chapter, verse] = key.split('.');
	return { book, chapter: Number(chapter), verse: Number(verse) };
}
