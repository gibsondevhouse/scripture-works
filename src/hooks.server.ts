import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building, dev } from '$app/env';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { getAuth, normalizeEmail } from '#lib/server/auth.js';
import { allow } from '#lib/server/rate-limit.js';

// Reading endpoints allow a generous pace for a person and stop a scraper (PS-16).
const API_LIMIT = 120;
const API_WINDOW_MS = 60_000;
const OTP_SEND_IP_LIMIT = 10;
const OTP_SEND_EMAIL_LIMIT = 5;
const OTP_VERIFY_IP_LIMIT = 15;
const OTP_WINDOW_MS = 10 * 60_000;

function clientAddress(event: Parameters<Handle>[0]['event']): string {
	try {
		return event.getClientAddress();
	} catch {
		return 'unknown';
	}
}

function tooManyRequests(retryAfterSeconds = 60): Response {
	return new Response(JSON.stringify({ message: 'Too many requests. Wait a moment and try again.' }), {
		status: 429,
		headers: { 'content-type': 'application/json', 'retry-after': String(retryAfterSeconds) }
	});
}

const rateLimit: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;
	if (pathname.startsWith('/api/')) {
		const address = clientAddress(event);

		if (pathname === '/api/auth/email-otp/send-verification-otp' && event.request.method === 'POST') {
			if (!allow(`otp-send-ip:${address}`, OTP_SEND_IP_LIMIT, OTP_WINDOW_MS)) {
				return tooManyRequests(600);
			}
			try {
				const body = (await event.request.clone().json()) as { email?: unknown };
				if (typeof body?.email === 'string') {
					const email = normalizeEmail(body.email);
					if (!allow(`otp-send-email:${email}`, OTP_SEND_EMAIL_LIMIT, OTP_WINDOW_MS)) {
						return tooManyRequests(600);
					}
				}
			} catch {
				// Let the endpoint validate malformed JSON.
			}
		} else if (pathname === '/api/auth/sign-in/email-otp' && event.request.method === 'POST') {
			if (!allow(`otp-verify-ip:${address}`, OTP_VERIFY_IP_LIMIT, OTP_WINDOW_MS)) {
				return tooManyRequests(600);
			}
		}

		if (!allow(`api:${address}`, API_LIMIT, API_WINDOW_MS)) {
			return tooManyRequests(60);
		}
	}

	return resolve(event);
};

const authHook: Handle = async ({ event, resolve }) => {
	if (building) {
		event.locals.user = null;
		return resolve(event);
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
	} catch {
		event.locals.user = null;
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

const securityHeaders: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	// PS-9. The Content Security Policy (PS-8) is set by SvelteKit from the `csp` option in vite.config.ts.
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
	if (!dev) response.headers.set('Strict-Transport-Security', 'max-age=31536000');
	return response;
};

export const handle: Handle = sequence(rateLimit, authHook, securityHeaders);
