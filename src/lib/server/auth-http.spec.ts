import { describe, expect, it } from 'vitest';
import { authPathAllowed } from './auth-http';

describe('Better Auth endpoints open over HTTP (CC-001-02)', () => {
	it('lets Google return to the site and the session be read', () => {
		expect(authPathAllowed('GET', '/api/auth/callback/google')).toBe(true);
		expect(authPathAllowed('POST', '/api/auth/callback/google')).toBe(true);
		expect(authPathAllowed('GET', '/api/auth/get-session')).toBe(true);
		expect(authPathAllowed('GET', '/api/auth/get-session/')).toBe(true);
	});

	it.each([
		['POST', '/api/auth/sign-in/email-otp'],
		['POST', '/api/auth/email-otp/send-verification-otp'],
		['POST', '/api/auth/email-otp/check-verification-otp'],
		['POST', '/api/auth/email-otp/verify-email'],
		['POST', '/api/auth/delete-user'],
		['POST', '/api/auth/sign-out'],
		['POST', '/api/auth/sign-in/social'],
		['POST', '/api/auth/get-session'],
		['GET', '/api/auth/list-sessions']
	])('closes %s %s', (method, path) => {
		expect(authPathAllowed(method, path)).toBe(false);
	});
});
