import { afterAll, describe, expect, it, vi } from 'vitest';

vi.mock('$app/server', () => ({
	getRequestEvent: () => undefined
}));

import { getAuth } from './auth.js';
import { writer } from './db-write.js';
import { _sanitizeNext } from '../../routes/(site)/login/+page.server.js';

const MAILPIT = process.env.MAILPIT_URL || 'http://127.0.0.1:8025';
const mailpitUp =
	!process.env.RESEND_API_KEY &&
	(await fetch(`${MAILPIT}/api/v1/info`, { signal: AbortSignal.timeout(1_000) }).then(
		(r) => r.ok,
		() => false
	));

const createdEmails: string[] = [];

function testEmail(tag: string): string {
	const email = `otp-${tag}-${crypto.randomUUID()}@example.test`;
	createdEmails.push(email);
	return email;
}

async function latestOtpFor(email: string): Promise<string> {
	const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
	const data = (await res.json()) as { messages?: Array<{ ID: string }> };
	const first = data.messages?.[0];
	if (!first) throw new Error(`No Mailpit message found for ${email}`);
	const msg = (await fetch(`${MAILPIT}/api/v1/message/${first.ID}`).then((r) => r.json())) as {
		Text: string;
	};
	const match = /\b(\d{6})\b/.exec(msg.Text);
	if (!match) throw new Error(`No 6-digit code in message text: ${msg.Text}`);
	return match[1];
}

describe('login ?next= sanitization', () => {
	it('accepts relative paths and rejects protocol-relative or external URLs', () => {
		expect(_sanitizeNext('/app/genesis/1')).toBe('/app/genesis/1');
		expect(_sanitizeNext('/account')).toBe('/account');
		expect(_sanitizeNext(null)).toBe('/app');
		expect(_sanitizeNext('https://evil.example')).toBe('/app');
		expect(_sanitizeNext('//evil.example')).toBe('/app');
		expect(_sanitizeNext('/\\evil.example')).toBe('/app');
	});
});

// Skipping quietly is fine on a laptop without Docker, never in CI.
it.runIf(process.env.CI === 'true')('has the local inbox in CI', () => {
	expect(mailpitUp).toBe(true);
});

describe.skipIf(!mailpitUp)('email OTP sign-in (needs `npm run db:up`)', () => {
	afterAll(async () => {
		// Database rows first and in one go, so a Mailpit hiccup can never leave them behind.
		const pool = writer();
		try {
			await pool.query('DELETE FROM "user" WHERE email = ANY($1::text[])', [createdEmails]);
			await pool.query(
				`DELETE FROM "verification" WHERE identifier LIKE ANY (SELECT '%' || e || '%' FROM unnest($1::text[]) AS e)`,
				[createdEmails]
			);
		} finally {
			for (const email of createdEmails) {
				try {
					const found = (await fetch(
						`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`
					).then((r) => r.json())) as { messages?: Array<{ ID: string }> };
					const IDs = (found.messages ?? []).map((m) => m.ID);
					if (IDs.length) {
						await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE', body: JSON.stringify({ IDs }) });
					}
				} catch {
					// Mailpit is a local catcher; a message left there is harmless.
				}
			}
		}
	});

	it('stores OTP hashed, signs in once, refuses reuse, and strips session IP/user-agent', async () => {
		const email = testEmail('once');
		const sendRes = await getAuth().api.sendVerificationOTP({
			body: { email, type: 'sign-in' }
		});
		expect(sendRes).toEqual({ success: true });

		const otp = await latestOtpFor(email);
		const pool = writer();
		const verRow = await pool.query<{ value: string }>(
			'SELECT value FROM "verification" WHERE identifier = $1',
			[`sign-in-otp-${email}`]
		);
		expect(verRow.rows).toHaveLength(1);
		expect(verRow.rows[0].value).not.toContain(otp);

		const signInRes = await getAuth().api.signInEmailOTP({
			body: { email, otp }
		});
		expect(signInRes.user.email).toBe(email);
		expect(signInRes.user.emailVerified).toBe(true);

		const sessRow = await pool.query<{ ipAddress: string | null; userAgent: string | null }>(
			'SELECT "ipAddress", "userAgent" FROM "session" WHERE "userId" = $1',
			[signInRes.user.id]
		);
		expect(sessRow.rows[0]).toEqual({ ipAddress: null, userAgent: null });

		// Reuse must be refused.
		await expect(getAuth().api.signInEmailOTP({ body: { email, otp } })).rejects.toThrow();
	});

	it('refuses an expired code', async () => {
		const email = testEmail('expired');
		await getAuth().api.sendVerificationOTP({ body: { email, type: 'sign-in' } });
		const otp = await latestOtpFor(email);

		const pool = writer();
		await pool.query(
			`UPDATE "verification" SET "expiresAt" = NOW() - INTERVAL '1 minute' WHERE identifier = $1`,
			[`sign-in-otp-${email}`]
		);

		await expect(getAuth().api.signInEmailOTP({ body: { email, otp } })).rejects.toThrow();
	});

	it('invalidates the code after 5 wrong attempts even with the right code', async () => {
		const email = testEmail('attempts');
		await getAuth().api.sendVerificationOTP({ body: { email, type: 'sign-in' } });
		const otp = await latestOtpFor(email);
		const wrong = otp === '000000' ? '111111' : '000000';

		for (let i = 0; i < 5; i++) {
			await expect(getAuth().api.signInEmailOTP({ body: { email, otp: wrong } })).rejects.toThrow();
		}

		// Sixth attempt with the correct code must still be refused.
		await expect(getAuth().api.signInEmailOTP({ body: { email, otp } })).rejects.toThrow();
	});

	it('returns identical responses for known and unknown addresses', async () => {
		const knownEmail = testEmail('known');
		const unknownEmail = testEmail('unknown');

		// Make knownEmail a real account first.
		await getAuth().api.sendVerificationOTP({ body: { email: knownEmail, type: 'sign-in' } });
		const otp = await latestOtpFor(knownEmail);
		await getAuth().api.signInEmailOTP({ body: { email: knownEmail, otp } });
		const known = await writer().query('SELECT 1 FROM "user" WHERE email = $1', [knownEmail]);
		expect(known.rowCount).toBe(1);

		const toKnown = await getAuth().api.sendVerificationOTP({ body: { email: knownEmail, type: 'sign-in' } });
		const toUnknown = await getAuth().api.sendVerificationOTP({
			body: { email: unknownEmail, type: 'sign-in' }
		});
		expect(toKnown).toEqual({ success: true });
		expect(toUnknown).toEqual(toKnown);
	});
});
