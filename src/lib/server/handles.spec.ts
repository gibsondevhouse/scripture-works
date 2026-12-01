import { describe, expect, it, vi } from 'vitest';

// The real Better Auth instance needs a database; these tests only exercise the hook chain.
vi.mock('./auth.js', () => ({
	getAuth: () => ({ api: { getSession: async () => null } })
}));
vi.mock('better-auth/svelte-kit', () => ({
	svelteKitHandler: ({ event, resolve }: { event: unknown; resolve: (e: unknown) => unknown }) =>
		resolve(event)
}));

const { authHook, rateLimit, securityHeaders } = await import('./handles');

type HandleInput = Parameters<typeof securityHeaders>[0];

// The same order as `sequence(securityHeaders, rateLimit, authHook)` in src/hooks.server.ts.
const handle: typeof securityHeaders = ({ event, resolve }) =>
	securityHeaders({
		event,
		resolve: async (e) => rateLimit({ event: e, resolve: async (e2) => authHook({ event: e2, resolve }) })
	});

function run(path: string, init: { method?: string; address?: string; response?: Response } = {}) {
	const url = new URL(`http://localhost${path}`);
	const event = {
		url,
		request: new Request(url, { method: init.method ?? 'GET' }),
		locals: {} as App.Locals,
		getClientAddress: () => init.address ?? '203.0.113.1'
	} as unknown as HandleInput['event'];
	const resolve = (async () => init.response ?? new Response('ok')) as HandleInput['resolve'];
	return handle({ event, resolve });
}

function expectSecurityHeaders(res: Response) {
	expect(res.headers.get('x-content-type-options')).toBe('nosniff');
	expect(res.headers.get('x-frame-options')).toBe('DENY');
	expect(res.headers.get('referrer-policy')).toBe('no-referrer');
	expect(res.headers.get('permissions-policy')).toContain('camera=()');
}

describe('server hooks', () => {
	it('sets security headers and private caching on API responses (CC-001-03, CC-001-05)', async () => {
		const res = await run('/api/vault', { address: '203.0.113.10' });
		expectSecurityHeaders(res);
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});

	it('keeps a cache header a public route set itself', async () => {
		const res = await run('/api/search?q=light', {
			address: '203.0.113.11',
			response: new Response('[]', { headers: { 'cache-control': 'public, max-age=3600' } })
		});
		expect(res.headers.get('cache-control')).toBe('public, max-age=3600');
	});

	it('never lets a response that sets a cookie be cached for others', async () => {
		const res = await run('/api/echoes/lineage?b=is&c=40&v=3', {
			address: '203.0.113.13',
			response: new Response('{}', {
				headers: { 'cache-control': 'public, max-age=3600', 'set-cookie': 'session=abc; HttpOnly' }
			})
		});
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});

	it('leaves pages for signed-out visitors without a forced cache header', async () => {
		const res = await run('/', { address: '203.0.113.12' });
		expectSecurityHeaders(res);
		expect(res.headers.get('cache-control')).toBeNull();
	});

	it('closes Better Auth endpoints that skip the /login checks (CC-001-02)', async () => {
		const res = await run('/api/auth/sign-in/email-otp', { method: 'POST', address: '203.0.113.13' });
		expect(res.status).toBe(404);
		expectSecurityHeaders(res);
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});

	it('puts security headers on 429 responses too (CC-001-03)', async () => {
		let last: Response | undefined;
		for (let i = 0; i < 121; i++) last = await run('/api/book-verse', { address: '203.0.113.14' });
		expect(last?.status).toBe(429);
		expectSecurityHeaders(last!);
		expect(last?.headers.get('cache-control')).toBe('private, no-store');
	});

	it('can add headers to a redirect, whose headers are read-only', async () => {
		const res = await run('/api/auth/get-session', {
			address: '203.0.113.15',
			response: Response.redirect('http://localhost/app', 302)
		});
		expect(res.status).toBe(302);
		expectSecurityHeaders(res);
	});
});
