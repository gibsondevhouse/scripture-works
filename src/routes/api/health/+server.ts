import { json } from '@sveltejs/kit';
import { query } from '#lib/server/db.js';
import type { RequestHandler } from './$types';

export const prerender = false;

/** The ten texts of the safe corpus (Subphase 1.3). */
const EXPECTED_TRANSLATIONS = 10;

/**
 * GET /api/health — whether the site can serve readers (Subphase 6.3): the library answers, all
 * ten texts are loaded, the cross-references are seeded and the vector extension is installed.
 * 200 when all hold, 503 otherwise. It says nothing about visitors and names no internals (PS-13).
 */
export const GET: RequestHandler = async ({ setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	try {
		const [row] = await query<{ translations: number; echoes: boolean; vector: boolean }>(
			`SELECT (SELECT COUNT(*) FROM translations)::int AS translations,
			        EXISTS (SELECT 1 FROM scripture_echoes) AS echoes,
			        EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') AS vector`,
			[]
		);
		const ok = row.translations === EXPECTED_TRANSLATIONS && row.echoes && row.vector;
		return json(
			{
				status: ok ? 'ok' : 'degraded',
				corpusTranslations: row.translations,
				echoesSeeded: row.echoes,
				vectorExtension: row.vector
			},
			{ status: ok ? 200 : 503 }
		);
	} catch {
		console.error('health: the library did not answer');
		return json({ status: 'down' }, { status: 503 });
	}
};
