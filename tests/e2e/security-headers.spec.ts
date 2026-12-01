import { expect, test } from '@playwright/test';

// PS-8, PS-9: the protective headers on a page, the workspace and an API route.

for (const path of ['/', '/app/john/3', '/api/search?q=light']) {
	test(`protective headers on ${path}`, async ({ request }) => {
		const res = await request.get(path);
		expect(res.status()).toBe(200);
		const h = res.headers();
		expect(h['x-content-type-options']).toBe('nosniff');
		expect(h['x-frame-options']).toBe('DENY');
		expect(h['referrer-policy']).toBe('no-referrer');
		expect(h['permissions-policy']).toContain('camera=()');
		expect(h['permissions-policy']).toContain('microphone=()');
		expect(h['permissions-policy']).toContain('geolocation=()');
	});
}

test('the content policy lets the browser load from this site only', async ({ request }) => {
	const res = await request.get('/app/john/3');
	const csp = res.headers()['content-security-policy'];
	expect(csp).toBeTruthy();
	const directive = (name: string) =>
		csp
			.split(';')
			.map((d) => d.trim())
			.find((d) => d.startsWith(`${name} `)) ?? '';
	expect(directive('default-src')).toBe("default-src 'self'");
	expect(directive('script-src')).toContain("'self'");
	expect(directive('script-src')).toContain("'nonce-");
	expect(directive('script-src')).not.toContain('unsafe-inline');
	expect(directive('script-src')).not.toContain('unsafe-eval');
	expect(directive('font-src')).toBe("font-src 'self'");
	expect(directive('img-src')).toBe("img-src 'self' data:");
	// The one outside address: Google's Gemini API, for readers who add their own key.
	expect(directive('connect-src').replace(/ wss?:\S+/g, '')).toBe(
		"connect-src 'self' https://generativelanguage.googleapis.com"
	);
	expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
	expect(directive('base-uri')).toBe("base-uri 'self'");
	expect(directive('object-src')).toBe("object-src 'none'");
});

test('API answers are private unless a route says otherwise, and saved data needs sign-in', async ({
	request
}) => {
	expect((await request.get('/api/vault')).status()).toBe(401);
	expect((await request.get('/api/notes')).status()).toBe(401);
	expect((await request.get('/api/tracking?book=jo&chapter=3')).status()).toBe(401);
	expect((await request.get('/api/plans')).status()).toBe(401);
	const refused = await request.get('/api/vault');
	expect(refused.headers()['cache-control']).toBe('private, no-store');
	const publicData = await request.get('/api/echoes/lineage?b=is&c=40&v=3');
	expect(publicData.headers()['cache-control']).toBe('public, max-age=3600');
	expect(publicData.headers()['set-cookie']).toBeUndefined();
});

test('pages arrive with no inline styles for the content policy to block', async ({ request }) => {
	// The policy allows one inline style, by its hash: the screen-reader announcer's. Any other
	// `style` attribute in the page as sent would be blocked in production, and what it styled
	// would be wrong until the page started. Styles set later by the page's own script are allowed.
	for (const path of [
		'/',
		'/privacy',
		'/login',
		'/app/john/3',
		'/app/isaiah/40?v=3',
		'/app/psalms/119?v=100',
		'/app/echoes?b=is&c=40&v=3',
		'/app/echoes?b=is&c=40&v=3&view=tree',
		'/app/plans',
		'/app/plans/discover',
		'/app/plans/study'
	]) {
		const html = await (await request.get(path)).text();
		const inline = [...html.matchAll(/<([a-z0-9-]+)[^>]*?\sstyle="([^"]*)"/g)]
			.filter((m) => !m[0].includes('svelte-announcer'))
			.map((m) => `<${m[1]} style="${m[2]}">`);
		expect(inline, path).toEqual([]);
	}
});
