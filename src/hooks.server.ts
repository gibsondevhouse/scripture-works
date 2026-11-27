import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { allow } from '#lib/server/rate-limit.js';

// Reading endpoints allow a generous pace for a person and stop a scraper (PS-16).
const API_LIMIT = 120;
const API_WINDOW_MS = 60_000;

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('/api/')) {
		let address = 'unknown';
		try {
			address = event.getClientAddress();
		} catch {
			// Prerendering has no client.
		}
		if (!allow(`api:${address}`, API_LIMIT, API_WINDOW_MS)) {
			return new Response(JSON.stringify({ message: 'Too many requests. Wait a minute and try again.' }), {
				status: 429,
				headers: { 'content-type': 'application/json', 'retry-after': '60' }
			});
		}
	}

	const response = await resolve(event);

	// PS-9. The Content Security Policy (PS-8) is set by SvelteKit from the `csp` option in vite.config.ts.
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
	if (!dev) response.headers.set('Strict-Transport-Security', 'max-age=31536000');
	return response;
};
