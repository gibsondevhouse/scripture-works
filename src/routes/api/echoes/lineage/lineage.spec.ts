import { afterAll, describe, expect, it, vi } from 'vitest';
import { db } from '#lib/server/db.js';
import type { Lineage } from '#lib/server/echoes/lineage-service.js';
import { GET } from './+server.js';

// Subphase 4.1. Needs the local database (`npm run db:up`), like tracking.spec.ts.

afterAll(async () => {
	await db().end();
});

async function get(query: string): Promise<{ status: number; body: Lineage | null; cache: string | null }> {
	const headers = new Map<string, string>();
	const event = {
		url: new URL(`http://localhost/api/echoes/lineage${query}`),
		setHeaders: (h: Record<string, string>) => {
			for (const [k, v] of Object.entries(h)) headers.set(k, v);
		}
	};
	try {
		const response = await GET(event as unknown as Parameters<typeof GET>[0]);
		return {
			status: response.status,
			body: await response.json(),
			cache: headers.get('cache-control') ?? null
		};
	} catch (thrown) {
		// SvelteKit's error() throws an HttpError carrying the status.
		const status = (thrown as { status?: number }).status;
		if (typeof status !== 'number') throw thrown;
		return { status, body: null, cache: headers.get('cache-control') ?? null };
	}
}

describe('GET /api/echoes/lineage', () => {
	it('returns two generations by default, cacheable by anyone', async () => {
		const { status, body, cache } = await get('?b=is&c=40&v=3');
		expect(status).toBe(200);
		expect(cache).toBe('public, max-age=3600');
		expect(body!.root).toBe('is.40.3');
		expect(body!.depth).toBe(2);
		expect(body!.textId).toBe('bsb');
		expect(body!.nodes.some((n) => n.generation === 2)).toBe(true);
		expect(body!.nodes.some((n) => n.generation === 3)).toBe(false);
	});

	it('honours depth and text', async () => {
		const { body } = await get('?b=is&c=40&v=3&depth=1&t=kjv');
		expect(body!.depth).toBe(1);
		expect(body!.textId).toBe('kjv');
		expect(body!.nodes.every((n) => n.generation <= 1)).toBe(true);
	});

	it('refuses anything that is not a real verse, depth or text', async () => {
		const bad = [
			'',
			'?b=is&c=40',
			'?b=zz&c=1&v=1',
			'?b=is&c=67&v=1',
			'?b=is&c=0&v=1',
			'?b=is&c=40&v=0',
			'?b=is&c=40&v=32', // Isaiah 40 has 31 verses
			'?b=sl&c=118&v=100', // a verse only the Douay numbering has: in range, but no verse here
			'?b=is&c=40&v=3.0',
			'?b=is&c=40&v=-3',
			'?b=is&c=40&v=3&depth=0',
			'?b=is&c=40&v=3&depth=4',
			'?b=is&c=40&v=3&depth=two',
			'?b=is&c=40&v=3&depth=',
			'?b=is&c=40&v=3&t=nope',
			'?b=is&c=40&v=3&t=__proto__',
			'?b=is&c=40&v=3&t=constructor',
			'?b=is&c=40&v=3&translation=en_bsb',
			'?b=is&b=gn&c=40&v=3',
			'?b=is&c=40&v=3&depth=1&depth=3',
			"?b=is'--&c=40&v=3"
		];
		for (const query of bad) {
			const { status, cache } = await get(query);
			expect(status, query).toBe(400);
			expect(cache, query).toBeNull();
		}
	});

	it('says so, uncached, when the library cannot be reached', async () => {
		const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
		const down = vi.spyOn(db(), 'query').mockRejectedValue(new Error('connection refused') as never);
		try {
			const { status, cache } = await get('?b=is&c=40&v=3');
			expect(status).toBe(503);
			expect(cache).toBeNull();
			// PS-5: the log names the failure, never its details.
			expect(quiet.mock.calls.flat().join(' ')).not.toContain('connection refused');
		} finally {
			down.mockRestore();
			quiet.mockRestore();
		}
		expect((await get('?b=is&c=40&v=3')).status).toBe(200);
	});
});
