// Search-vector seeder (Subphase 1.4): 5-verse BSB windows into `verse_embeddings`.
//
//   npm run db:seed:embeddings        (after db:seed:corpus)
//
// Without GEMINI_API_KEY: offline word-match vectors ('hash-bow-v1'), no outside service involved.
// With GEMINI_API_KEY: Gemini embeddings at 1,536 dimensions (GEMINI_EMBEDDING_MODEL, default
// gemini-embedding-001). Only public Bible text is sent, from this machine, at seeding time.
// Chunks whose text and model are unchanged are skipped, so re-runs are cheap.

import { createPool, describeTarget, loadEnv } from './lib/db.ts';
import {
	EMBEDDING_DIMENSIONS,
	HASH_MODEL,
	chunkChapter,
	chunkText,
	hashEmbedding,
	normalise,
	toVectorLiteral,
	type ChunkVerse
} from '../src/lib/server/embeddings.ts';

loadEnv();
const started = performance.now();
const TRANSLATION = 'en_bsb';
const apiKey = process.env.GEMINI_API_KEY?.trim();
const geminiModel = process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
const model = apiKey ? geminiModel : HASH_MODEL;

async function geminiBatch(texts: string[]): Promise<number[][]> {
	const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:batchEmbedContents`;
	const body = JSON.stringify({
		requests: texts.map((text) => ({
			model: `models/${geminiModel}`,
			content: { parts: [{ text }] },
			taskType: 'RETRIEVAL_DOCUMENT',
			outputDimensionality: EMBEDDING_DIMENSIONS
		}))
	});
	const ATTEMPTS = 6;
	for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
		const res = await fetch(url, {
			method: 'POST',
			// The key travels in a header, never in the URL (PS-18 applies the same rule to visitors' keys).
			headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey! },
			body,
			signal: AbortSignal.timeout(60_000)
		});
		if (res.status === 429 || res.status >= 500) {
			// Wait before the next try only; after the last one there is nothing to wait for.
			if (attempt < ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 2 ** attempt * 1000));
			continue;
		}
		if (!res.ok) throw new Error(`Gemini answered ${res.status}`);
		const json = (await res.json()) as { embeddings: { values: number[] }[] };
		return json.embeddings.map((e) => {
			if (e.values.length !== EMBEDDING_DIMENSIONS)
				throw new Error(`Gemini returned ${e.values.length} dimensions`);
			return normalise(e.values);
		});
	}
	throw new Error('Gemini kept refusing requests (rate limit or server error)');
}

const pool = createPool();
try {
	console.log(`Building ${TRANSLATION} search vectors in ${describeTarget()} with ${model}`);

	const { rows: verses } = await pool.query<{
		book: string;
		name: string;
		chapter: number;
		verse: number;
		text: string;
	}>(
		`SELECT v.book_abbrev AS book, b.display_name AS name, v.chapter, v.verse, v.text
		 FROM verses v JOIN books b ON b.abbrev = v.book_abbrev
		 WHERE v.translation_code = $1 ORDER BY b.canonical_order, v.chapter, v.verse`,
		[TRANSLATION]
	);
	if (!verses.length) throw new Error(`No ${TRANSLATION} verses found. Run: npm run db:seed:corpus`);

	// Build every chunk.
	interface Row {
		book: string;
		chapter: number;
		start: number;
		end: number;
		text: string;
	}
	const chunks: Row[] = [];
	let current: { book: string; name: string; chapter: number; verses: ChunkVerse[] } | null = null;
	const flush = () => {
		if (!current) return;
		for (const c of chunkChapter(current.verses)) {
			chunks.push({
				book: current.book,
				chapter: current.chapter,
				start: c.startVerse,
				end: c.endVerse,
				text: chunkText(current.name, current.chapter, c)
			});
		}
	};
	for (const v of verses) {
		if (!current || current.book !== v.book || current.chapter !== v.chapter) {
			flush();
			current = { book: v.book, name: v.name, chapter: v.chapter, verses: [] };
		}
		current.verses.push({ verse: v.verse, text: v.text });
	}
	flush();

	// Skip chunks that are already stored with the same text and model.
	const { rows: existing } = await pool.query<{ k: string; chunk_text: string; embedding_model: string }>(
		`SELECT book_abbrev || ' ' || start_chapter || ':' || start_verse || '-' || end_verse AS k, chunk_text, embedding_model
		 FROM verse_embeddings WHERE translation_code = $1`,
		[TRANSLATION]
	);
	const have = new Map(existing.map((e) => [e.k, e]));
	const todo = chunks.filter((c) => {
		const e = have.get(`${c.book} ${c.chapter}:${c.start}-${c.end}`);
		return !e || e.chunk_text !== c.text || e.embedding_model !== model;
	});
	console.log(
		`  ${chunks.length.toLocaleString('en-US')} chunks; ${todo.length.toLocaleString('en-US')} new or changed.`
	);

	// Each batch is one INSERT, committed on its own, so no transaction stays open while Gemini is
	// asked for vectors. A failed run keeps the batches already stored; re-running skips them.
	const BATCH = apiKey ? 100 : 500;
	for (let i = 0; i < todo.length; i += BATCH) {
		const b = todo.slice(i, i + BATCH);
		const vectors = apiKey ? await geminiBatch(b.map((c) => c.text)) : b.map((c) => hashEmbedding(c.text));
		await pool.query(
			`INSERT INTO verse_embeddings (translation_code, book_abbrev, start_chapter, start_verse, end_chapter, end_verse, chunk_text, embedding, embedding_model)
				 SELECT $1, book, ch, sv, ch, ev, txt, vec::vector, $2
				 FROM unnest($3::text[], $4::int[], $5::int[], $6::int[], $7::text[], $8::text[]) AS u(book, ch, sv, ev, txt, vec)
				 ON CONFLICT (translation_code, book_abbrev, start_chapter, start_verse, end_chapter, end_verse)
				 DO UPDATE SET chunk_text = EXCLUDED.chunk_text, embedding = EXCLUDED.embedding, embedding_model = EXCLUDED.embedding_model`,
			[
				TRANSLATION,
				model,
				b.map((c) => c.book),
				b.map((c) => c.chapter),
				b.map((c) => c.start),
				b.map((c) => c.end),
				b.map((c) => c.text),
				vectors.map(toVectorLiteral)
			]
		);
		if (apiKey) process.stdout.write(`\r  embedded ${Math.min(i + BATCH, todo.length)} / ${todo.length}`);
	}
	if (apiKey && todo.length) process.stdout.write('\n');

	// Remove chunks the current text no longer produces, once every batch has been stored.
	const removed = await pool.query(
		`DELETE FROM verse_embeddings e WHERE e.translation_code = $1
			 AND NOT EXISTS (SELECT 1 FROM unnest($2::text[], $3::int[], $4::int[], $5::int[]) AS u(book, ch, sv, ev)
			                 WHERE u.book = e.book_abbrev AND u.ch = e.start_chapter AND u.sv = e.start_verse AND u.ev = e.end_verse)`,
		[
			TRANSLATION,
			chunks.map((c) => c.book),
			chunks.map((c) => c.chapter),
			chunks.map((c) => c.start),
			chunks.map((c) => c.end)
		]
	);
	if (removed.rowCount) console.log(`  ${removed.rowCount} stale chunks removed.`);

	const { rows: summary } = await pool.query<{ embedding_model: string; n: string; cross: string }>(
		`SELECT embedding_model, COUNT(*) AS n, COUNT(*) FILTER (WHERE start_chapter <> end_chapter) AS cross
		 FROM verse_embeddings WHERE translation_code = $1 GROUP BY 1`,
		[TRANSLATION]
	);
	for (const s of summary)
		console.log(
			`  ${Number(s.n).toLocaleString('en-US')} chunks with ${s.embedding_model}; ${s.cross} cross a chapter boundary.`
		);
	console.log(`Done in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
} catch (err) {
	console.error(`Embedding seed failed: ${(err as Error).message}`);
	process.exitCode = 1;
} finally {
	await pool.end();
}
