import { describe, expect, it } from 'vitest';
import { GET } from './+server.js';

function get(query: string) {
	const event = { locals: { user: { id: 'nobody' } }, url: new URL(`http://localhost/api/notes?${query}`) };
	return GET(event as unknown as Parameters<typeof GET>[0]);
}

describe('GET /api/notes (CC-001-20)', () => {
	it('refuses a book without a chapter, or a chapter without a book, before any query', async () => {
		await expect(get('book=gn')).rejects.toMatchObject({ status: 400 });
		await expect(get('chapter=1')).rejects.toMatchObject({ status: 400 });
		await expect(get('book=gn&chapter=99')).rejects.toMatchObject({ status: 400 });
	});
});
