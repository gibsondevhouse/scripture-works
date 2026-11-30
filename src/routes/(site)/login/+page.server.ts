import { createHmac, timingSafeEqual } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { getAuth, googleEnabled, normalizeEmail } from '#lib/server/auth.js';
import { allow } from '#lib/server/rate-limit.js';
import type { Actions, PageServerLoad } from './$types';

const OTP_PENDING_COOKIE = 'sw_otp_pending';
const OTP_WINDOW_MS = 10 * 60_000;
const OTP_SEND_IP_LIMIT = 10;
const OTP_SEND_EMAIL_LIMIT = 5;
const OTP_VERIFY_IP_LIMIT = 15;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function _sanitizeNext(raw: string | null): string {
	if (!raw) return '/app';
	if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
		return '/app';
	}
	return raw;
}

function bindingSecret(): string {
	return process.env.BETTER_AUTH_SECRET || 'dev-only-insecure-secret-do-not-use-in-production-0000';
}

function signPendingEmail(email: string): string {
	return createHmac('sha256', bindingSecret()).update(normalizeEmail(email)).digest('hex');
}

function verifyPendingCookie(cookieValue: string | undefined, email: string): boolean {
	if (!cookieValue) return false;
	const expected = signPendingEmail(email);
	const a = Buffer.from(cookieValue, 'utf8');
	const b = Buffer.from(expected, 'utf8');
	return a.length === b.length && timingSafeEqual(a, b);
}

function clientIp(getClientAddress: () => string): string {
	try {
		return getClientAddress();
	} catch {
		return 'unknown';
	}
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const next = _sanitizeNext(url.searchParams.get('next'));
	if (locals.user) {
		throw redirect(303, next);
	}
	return {
		next,
		googleEnabled
	};
};

export const actions: Actions = {
	google: async ({ request, url }) => {
		if (!googleEnabled) {
			return fail(400, { error: 'Google sign-in is not configured on this server yet.' });
		}
		const next = _sanitizeNext(url.searchParams.get('next'));
		const result = await getAuth().api.signInSocial({
			body: {
				provider: 'google',
				callbackURL: next
			},
			headers: request.headers
		});
		if (result?.url) {
			throw redirect(303, result.url);
		}
		return fail(500, { error: 'Could not start Google sign-in. Please try again.' });
	},

	sendCode: async ({ request, cookies, getClientAddress }) => {
		const data = await request.formData();
		const rawEmail = String(data.get('email') ?? '');
		const email = normalizeEmail(rawEmail);

		if (!EMAIL_RE.test(email) || email.length > 254) {
			return fail(400, {
				step: 'email' as const,
				email: rawEmail.trim(),
				error: 'Enter a valid email address.'
			});
		}

		const ip = clientIp(getClientAddress);
		if (
			!allow(`otp-send-ip:${ip}`, OTP_SEND_IP_LIMIT, OTP_WINDOW_MS) ||
			!allow(`otp-send-email:${email}`, OTP_SEND_EMAIL_LIMIT, OTP_WINDOW_MS)
		) {
			return fail(429, {
				step: 'email' as const,
				email,
				error: 'Too many code requests. Wait a few minutes and try again.'
			});
		}

		try {
			await getAuth().api.sendVerificationOTP({
				body: { email, type: 'sign-in' },
				headers: request.headers
			});
		} catch {
			return fail(500, {
				step: 'email' as const,
				email,
				error: 'Could not send a sign-in code right now. Please try again.'
			});
		}

		cookies.set(OTP_PENDING_COOKIE, signPendingEmail(email), {
			path: '/login',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			maxAge: 600
		});

		return { step: 'code' as const, email, resent: false };
	},

	verifyCode: async ({ request, cookies, url, getClientAddress }) => {
		const data = await request.formData();
		const email = normalizeEmail(String(data.get('email') ?? ''));
		const code = String(data.get('code') ?? '').replace(/\D/g, '');
		const next = _sanitizeNext(url.searchParams.get('next'));

		if (!EMAIL_RE.test(email)) {
			return fail(400, { step: 'email' as const, email: '', error: 'Enter a valid email address.' });
		}
		if (code.length !== 6) {
			return fail(400, { step: 'code' as const, email, error: 'Enter the 6-digit code from your email.' });
		}

		const pending = cookies.get(OTP_PENDING_COOKIE);
		if (!verifyPendingCookie(pending, email)) {
			return fail(400, {
				step: 'code' as const,
				email,
				error: 'This code must be entered in the browser that requested it. Request a new code to continue.'
			});
		}

		const ip = clientIp(getClientAddress);
		if (!allow(`otp-verify-ip:${ip}`, OTP_VERIFY_IP_LIMIT, OTP_WINDOW_MS)) {
			return fail(429, {
				step: 'code' as const,
				email,
				error: 'Too many attempts. Wait a few minutes and try again.'
			});
		}

		try {
			await getAuth().api.signInEmailOTP({
				body: { email, otp: code },
				headers: request.headers
			});
		} catch {
			return fail(400, {
				step: 'code' as const,
				email,
				error: 'That code did not work or has expired. Request a new code to try again.'
			});
		}

		cookies.delete(OTP_PENDING_COOKIE, { path: '/login' });
		throw redirect(303, next);
	}
};
