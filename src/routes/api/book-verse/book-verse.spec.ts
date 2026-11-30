import { describe, expect, it, vi } from 'vitest';

// A plain function, not vi.fn: what the route catches must be the only place the error goes.
let answer: () => Promise<unknown> = async () => null;
vi.mock('#lib/server/atlas.js', () => ({ getBookVerse: () => answer() }));

const { GET } = await import('./+server.js');

function call(query: string) {
	const setHeaders = vi.fn();
	const event = { url: new URL(`http://localhost/api/book-verse?${query}`), setHeaders };
	return { setHeaders, response: GET(event as unknown as Parameters<typeof GET>[0]) };
}

describe('GET /api/book-verse', () => {
	it('answers 404 when the book has no verse, not 503', async () => {
		answer = async () => null;
		await expect(call('book=isaiah').response).rejects.toMatchObject({ status: 404 });
	});

	it('answers 503 when the library cannot be reached', async () => {
		answer = async () => {
			throw new Error('connection refused');
		};
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(call('book=isaiah').response).rejects.toMatchObject({ status: 503 });
	});

	it('returns the verse with a public cache header', async () => {
		answer = async () => ({ links: 3 });
		const { response, setHeaders } = call('book=isaiah');
		const res = await response;
		expect(await res.json()).toEqual({ links: 3 });
		expect(setHeaders).toHaveBeenCalledWith({ 'cache-control': 'public, max-age=3600' });
	});

	it('refuses unknown books and parameters', async () => {
		await expect(call('book=nope').response).rejects.toMatchObject({ status: 400 });
		await expect(call('book=isaiah&x=1').response).rejects.toMatchObject({ status: 400 });
	});
});
