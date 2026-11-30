// Better Auth instance for scripture.works (Subphase 1.5; PS-4, PS-14, PS-17, PS-30, PS-31).
// Two sign-in methods only: Google (redirect, verified email) and 6-digit email OTP (hashed).
// No passwords. Database-backed sessions. Minimal data persisted.

import { existsSync } from 'node:fs';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { writer } from './db-write.js';
import { sendEmail } from './email.js';
import { signInCodeEmail } from './email-templates/sign-in-code.js';

if (process.env.NODE_ENV !== 'production' && existsSync('.env')) {
	process.loadEnvFile('.env');
}

const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-do-not-use-in-production-0000';

function authSecret(): string {
	const secret = process.env.BETTER_AUTH_SECRET;
	if (secret && secret.length >= 32) return secret;
	if (process.env.NODE_ENV === 'production') {
		throw new Error('BETTER_AUTH_SECRET must be set to at least 32 characters in production.');
	}
	return secret || DEV_FALLBACK_SECRET;
}

export function normalizeEmail(raw: string): string {
	return raw.trim().toLowerCase();
}

export async function deleteUserAccount(userId: string): Promise<void> {
	await writer().query('DELETE FROM "user" WHERE id = $1', [userId]);
}

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

let _auth: ReturnType<typeof createAuth> | undefined;

function createAuth() {
	return betterAuth({
		database: writer(),
		secret: authSecret(),
		...(process.env.BETTER_AUTH_URL ? { baseURL: process.env.BETTER_AUTH_URL } : {}),
		emailAndPassword: {
			enabled: false
		},
		socialProviders: googleEnabled
			? {
					google: {
						clientId: process.env.GOOGLE_CLIENT_ID!,
						clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
						accessType: 'online'
					}
				}
			: {},
		account: {
			accountLinking: {
				enabled: true,
				trustedProviders: ['google', 'email-otp'],
				requireLocalEmailVerified: true
			}
		},
		session: {
			cookieCache: {
				enabled: false
			}
		},
		user: {
			deleteUser: {
				enabled: true
			}
		},
		advanced: {
			ipAddress: {
				disableIpTracking: true
			},
			useSecureCookies: process.env.NODE_ENV === 'production'
		},
		databaseHooks: {
			user: {
				create: {
					before: async (user, ctx) => {
						// PS-17: refuse Google sign-in if email is not verified.
						if (ctx?.path?.includes('/callback/google') && !user.emailVerified) {
							throw APIError.fromStatus('FORBIDDEN', {
								message: 'Your Google email address must be verified.'
							});
						}
						return {
							data: {
								...user,
								email: normalizeEmail(user.email)
							}
						};
					}
				}
			},
			session: {
				create: {
					before: async (session) => ({
						data: {
							...session,
							ipAddress: null,
							userAgent: null
						}
					})
				}
			},
			account: {
				create: {
					before: async (account) => ({
						data: {
							...account,
							accessToken: null,
							refreshToken: null,
							idToken: null,
							accessTokenExpiresAt: null,
							refreshTokenExpiresAt: null
						}
					})
				},
				update: {
					before: async (account) => ({
						data: {
							...account,
							accessToken: null,
							refreshToken: null,
							idToken: null,
							accessTokenExpiresAt: null,
							refreshTokenExpiresAt: null
						}
					})
				}
			}
		},
		plugins: [
			emailOTP({
				otpLength: 6,
				expiresIn: 600,
				allowedAttempts: 5,
				storeOTP: 'hashed',
				disableSignUp: false,
				async sendVerificationOTP({ email, otp, type }) {
					if (type !== 'sign-in') return;
					const template = signInCodeEmail(otp, 10);
					await sendEmail({
						to: normalizeEmail(email),
						subject: template.subject,
						text: template.text,
						html: template.html
					});
				}
			}),
			sveltekitCookies(getRequestEvent)
		]
	});
}

export function getAuth() {
	if (!_auth) _auth = createAuth();
	return _auth;
}
