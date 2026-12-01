// The server hooks, composed in order by src/hooks.server.ts and tested in handles.spec.ts.

import type { Handle } from '@sveltejs/kit/hooks';
import { building, dev } from '$app/env';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { getAuth } from './auth.js';
import { authPathAllowed } from './auth-http.js';
import { allow } from './rate-limit.js';

// Reading endpoints allow a generous pace for a person and stop a scraper (PS-16).
// The end-to-end suite makes more calls a minute from one address than any visitor does. In
// development only, SW_DEV_API_LIMIT may raise the limit for it; a production build ignores it.
const devLimit = dev ? Number(process.env.SW_DEV_API_LIMIT) : NaN;
const API_LIMIT = Number.isInteger(devLimit) && devLimit > 0 ? devLimit : 120;
const API_WINDOW_MS = 60_000;

function clientAddress(event: Parameters<Handle>[0]['event']): string {
	try {
		return event.getClientAddress();
	} catch {
		return 'unknown';
	}
}

function jsonMessage(status: number, message: string, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify({ message }), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
}

export const rateLimit: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('/api/')) {
		if (!allow(`api:${clientAddress(event)}`, API_LIMIT, API_WINDOW_MS)) {
			return jsonMessage(429, 'Too many requests. Wait a moment and try again.', { 'retry-after': '60' });
		}
	}
	return resolve(event);
};

export const authHook: Handle = async ({ event, resolve }) => {
	if (building) {
		event.locals.user = null;
		return resolve(event);
	}

	const { pathname } = event.url;
	if (pathname.startsWith('/api/auth/') && !authPathAllowed(event.request.method, pathname)) {
		return jsonMessage(404, 'Not found.');
	}

	const auth = getAuth();
	try {
		const session = await auth.api.getSession({ headers: event.request.headers });
		event.locals.user = session
			? {
					id: session.user.id,
					email: session.user.email,
					name: session.user.name ?? null
				}
			: null;
	} catch (err) {
		// Log the failure kind only; never the cookie or session contents (PS-19).
		console.error('auth: session lookup failed', err instanceof Error ? err.name : typeof err);
		event.locals.user = null;
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

const SECURITY_HEADERS: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'no-referrer',
	'X-Frame-Options': 'DENY',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()'
};

/** Responses from `Response.redirect()` or `fetch()` have read-only headers; copy those first. */
function withMutableHeaders(response: Response): Response {
	try {
		response.headers.set('X-Content-Type-Options', 'nosniff');
		return response;
	} catch {
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: new Headers(response.headers)
		});
	}
}

/**
 * Runs first so its headers reach every response, including the 429s above and the responses
 * Better Auth returns without calling `resolve` (CC-001-03).
 */
export const securityHeaders: Handle = async ({ event, resolve }) => {
	const response = withMutableHeaders(await resolve(event));

	// PS-9. The Content Security Policy (PS-8) is set by SvelteKit from the `csp` option in vite.config.ts.
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	if (!dev) response.headers.set('Strict-Transport-Security', 'max-age=31536000');

	// Private by default (CC-001-05): an API response, or any response to a signed-in visitor, may
	// carry their data, so neither the browser nor a shared cache keeps it unless the route itself
	// marked the response cacheable. Routes that do so must not include per-visitor data.
	// A response that sets a cookie is for one visitor whatever the route said: the session cookie
	// is refreshed on whichever request comes first after a day, and that can be a public one.
	if (
		response.headers.has('set-cookie') ||
		(!response.headers.has('cache-control') && (event.url.pathname.startsWith('/api/') || event.locals.user))
	) {
		response.headers.set('Cache-Control', 'private, no-store');
	}
	return response;
};
