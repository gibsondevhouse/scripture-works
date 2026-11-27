// Passage chunking and the offline search vector (Subphase 1.4, `verse_embeddings`).
//
// Chunks: 5-verse windows over the BSB with a 1-verse overlap (1-5, 5-9, 9-13 …), never crossing
// a chapter boundary.
//
// Offline vector ('hash-bow-v1'): a deterministic word-match vector made by hashing each word into
// one of 1,536 slots. It finds passages that share wording with a query; it does not understand
// meaning the way a trained model does. Queries must be embedded with the same function, which runs
// on the server with no outside service, so a visitor's search text never leaves scripture.works.

export const EMBEDDING_DIMENSIONS = 1536;
export const HASH_MODEL = 'hash-bow-v1';
export const WINDOW = 5;
export const STEP = 4;

export interface ChunkVerse {
	verse: number;
	text: string;
}

export interface Chunk {
	startVerse: number;
	endVerse: number;
	verses: ChunkVerse[];
}

/** Splits one chapter's verses (in order) into overlapping windows bounded by the chapter. */
export function chunkChapter(verses: readonly ChunkVerse[]): Chunk[] {
	const chunks: Chunk[] = [];
	if (!verses.length) return chunks;
	for (let i = 0; ; i += STEP) {
		const window = verses.slice(i, i + WINDOW);
		chunks.push({ startVerse: window[0].verse, endVerse: window.at(-1)!.verse, verses: window });
		if (i + WINDOW >= verses.length) break;
	}
	return chunks;
}

export function chunkText(bookName: string, chapter: number, chunk: Chunk, short = 'BSB'): string {
	const range =
		chunk.startVerse === chunk.endVerse ? `${chunk.startVerse}` : `${chunk.startVerse}-${chunk.endVerse}`;
	return `[${bookName} ${chapter}:${range} (${short})] ${chunk.verses.map((v) => v.text).join(' ')}`;
}

const STOP = new Set(
	'a about after all also am an and any are as at be because been before being but by can come came did do does down each even every for from had has have he her here him his how i if in into is it its just let like made make many may me more most much must my no nor not now o of on one only or other our out over said say says shall she should so some such than that the their them then there these they this those through thus to too under unto up upon us very was we were what when where which while who whom why will with would ye yet you your'.split(
		' '
	)
);

/** Light English stemming so "fear", "fears" and "feared" share a slot. */
function stem(word: string): string {
	if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
	if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
	if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
	if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
	return word;
}

export function tokens(text: string): string[] {
	return text
		.toLowerCase()
		.replace(/\[[^\]]*\]/g, ' ')
		.replace(/[’']/g, '')
		.split(/[^a-z0-9]+/)
		.filter((w) => w.length > 1 && !STOP.has(w))
		.map(stem);
}

/** 32-bit FNV-1a. */
function fnv1a(s: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** Deterministic, L2-normalised word-match vector. All zeros for text with no indexable words. */
export function hashEmbedding(text: string): number[] {
	const v = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
	const counts = new Map<string, number>();
	for (const t of tokens(text)) counts.set(t, (counts.get(t) ?? 0) + 1);
	for (const [term, n] of counts) {
		const h = fnv1a(term);
		const sign = h & 0x80000000 ? -1 : 1;
		v[h % EMBEDDING_DIMENSIONS] += sign * (1 + Math.log(n));
	}
	return normalise(v);
}

export function normalise(v: number[]): number[] {
	const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
	return norm === 0 ? v : v.map((x) => x / norm);
}

/** pgvector text literal, rounded to keep the payload small. */
export function toVectorLiteral(v: readonly number[]): string {
	return `[${v.map((x) => (x === 0 ? '0' : x.toFixed(6))).join(',')}]`;
}
