import { afterAll, describe, expect, it } from 'vitest';
import { chooseTransport, sendEmail } from './email';

describe('email transport', () => {
	it('uses Resend whenever its key is set', () => {
		expect(chooseTransport({ RESEND_API_KEY: 're_test', NODE_ENV: 'production' })).toEqual({
			kind: 'resend',
			apiKey: 're_test'
		});
	});

	it('never falls back to the local inbox in production', () => {
		expect(chooseTransport({ NODE_ENV: 'production', MAILPIT_URL: 'http://127.0.0.1:8025' })).toBeNull();
	});

	it('sends to the local inbox in development and tests', () => {
		expect(chooseTransport({ NODE_ENV: 'development' })).toEqual({
			kind: 'mailpit',
			url: 'http://127.0.0.1:8025'
		});
		expect(chooseTransport({ NODE_ENV: 'test', MAILPIT_URL: 'http://127.0.0.1:9025' })).toEqual({
			kind: 'mailpit',
			url: 'http://127.0.0.1:9025'
		});
	});
});

// Delivers one real message to the local Mailpit container. Skipped when it is not running.
const MAILPIT = process.env.MAILPIT_URL || 'http://127.0.0.1:8025';
const mailpitUp =
	!process.env.RESEND_API_KEY &&
	(await fetch(`${MAILPIT}/api/v1/info`, { signal: AbortSignal.timeout(1_000) }).then(
		(r) => r.ok,
		() => false
	));
const subject = `delivery check ${crypto.randomUUID()}`;

// Skipping quietly is fine on a laptop without Docker, never in CI.
it.runIf(process.env.CI === 'true')('has the local inbox in CI', () => {
	expect(mailpitUp).toBe(true);
});

describe.skipIf(!mailpitUp)('local inbox delivery (needs `npm run db:up`)', () => {
	afterAll(async () => {
		const found = await fetch(
			`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`subject:"${subject}"`)}`
		).then((r) => r.json());
		const IDs = (found.messages ?? []).map((m: { ID: string }) => m.ID);
		if (IDs.length)
			await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE', body: JSON.stringify({ IDs }) });
	});

	it('arrives with the sender, recipient, subject and both bodies', async () => {
		await sendEmail({ to: 'reader@example.test', subject, text: 'Plain body', html: '<p>HTML body</p>' });
		const found = await fetch(
			`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`subject:"${subject}"`)}`
		).then((r) => r.json());
		expect(found.messages).toHaveLength(1);
		const message = await fetch(`${MAILPIT}/api/v1/message/${found.messages[0].ID}`).then((r) => r.json());
		expect(message.From.Address).toBe('sign-in@scripture.works');
		expect(message.To[0].Address).toBe('reader@example.test');
		expect(message.Text.trim()).toBe('Plain body');
		expect(message.HTML).toContain('HTML body');
	});
});
