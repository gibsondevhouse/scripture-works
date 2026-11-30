// Better Auth instance for scripture.works (Subphase 1.5; PS-4, PS-14, PS-17, PS-30, PS-31).
// Two sign-in methods only: Google (redirect, verified email) and 6-digit email OTP (hashed).
// No passwords. Database-backed sessions. Minimal data persisted.

import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { transaction, writer } from './db-write.js';
import { sendEmail } from './email.js';
import { loadLocalEnv } from './env.js';
import { signInCodeEmail } from './email-templates/sign-in-code.js';

loadLocalEnv();

const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-do-not-use-in-production-0000';

/** The server secret. Also keys the login page's same-browser OTP binding (PS-31). */
export function authSecret(): string {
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

/**
 * The public origin Better Auth builds callback URLs from and trusts for requests. It is never
 * inferred from the incoming Host header in production (CC-001-06). `ORIGIN` is the adapter-node
 * setting for the same value, so either one configures it.
 */
function authBaseURL(): string | undefined {
	const configured = process.env.BETTER_AUTH_URL || process.env.ORIGIN;
	if (configured) return new URL(configured).origin;
	if (process.env.NODE_ENV === 'production') {
		throw new Error('BETTER_AUTH_URL (or ORIGIN) must be set to the public site origin in production.');
	}
	return undefined;
}

// Better Auth's email-OTP plugin keys pending codes as `<type>-otp-<email>` in "verification".
const OTP_TYPES = ['sign-in', 'email-verification', 'forget-password'] as const;

/**
 * Deletes the account and everything keyed to it (PS-14). Rows owned by the user cascade from
 * "user"; pending sign-in codes in "verification" are keyed by email, not user id, so they are
 * removed here in the same transaction.
 */
export async function deleteUserAccount(userId: string): Promise<void> {
	await transaction(async (client) => {
		const found = await client.query<{ email: string }>('SELECT email FROM "user" WHERE id = $1', [userId]);
		const email = found.rows[0]?.email;
		if (email) {
			const identifiers = OTP_TYPES.map((type) => `${type}-otp-${normalizeEmail(email)}`);
			await client.query(
				`DELETE FROM "verification" WHERE identifier = ANY($1::text[]) OR starts_with(identifier, $2)`,
				[identifiers, `change-email-otp-${userId}:`]
			);
		}
		await client.query('DELETE FROM "user" WHERE id = $1', [userId]);
	});
}

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

let _auth: ReturnType<typeof createAuth> | undefined;

function createAuth() {
	const baseURL = authBaseURL();
	return betterAuth({
		database: writer(),
		secret: authSecret(),
		...(baseURL ? { baseURL, trustedOrigins: [baseURL] } : {}),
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
			// Accounts are deleted by the /account form action (deleteUserAccount), never over HTTP.
			deleteUser: {
				enabled: false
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
