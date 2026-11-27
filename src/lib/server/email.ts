// Sends the site's one kind of email: the sign-in code (PS-30; Subphase 1.5).
//
// Production sends through Resend's HTTP API (no SDK). Development and tests send to the local
// Mailpit container from docker-compose.yml, so no real email can leave a development machine.
// Production never falls back to Mailpit: without RESEND_API_KEY it refuses to send.
//
// Nothing here logs an address, a subject or a body (PS-5). Errors carry only a status code.

import { existsSync } from 'node:fs';

export interface Email {
	to: string;
	subject: string;
	text: string;
	html: string;
}

export type Transport = { kind: 'resend'; apiKey: string } | { kind: 'mailpit'; url: string };

export class EmailNotSent extends Error {}

const DEFAULT_FROM = 'scripture.works <sign-in@scripture.works>';
const TIMEOUT_MS = 8_000;

/** Decides where mail goes. Pure, so the production rule can be tested. */
export function chooseTransport(env: Record<string, string | undefined>): Transport | null {
	if (env.RESEND_API_KEY) return { kind: 'resend', apiKey: env.RESEND_API_KEY };
	if (env.NODE_ENV === 'production') return null;
	return { kind: 'mailpit', url: env.MAILPIT_URL || 'http://127.0.0.1:8025' };
}

function fromAddress(): { name: string; email: string } {
	const raw = process.env.EMAIL_FROM || DEFAULT_FROM;
	const match = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(raw);
	return match ? { name: match[1], email: match[2] } : { name: '', email: raw.trim() };
}

let envLoaded = false;

/** Development reads .env like db.ts does; values already in the environment win. */
function loadLocalEnv(): void {
	if (envLoaded) return;
	envLoaded = true;
	if (process.env.NODE_ENV !== 'production' && existsSync('.env')) process.loadEnvFile('.env');
}

export async function sendEmail(message: Email): Promise<void> {
	loadLocalEnv();
	const transport = chooseTransport(process.env);
	if (!transport) throw new EmailNotSent('No email service is configured.');

	const from = fromAddress();
	let response: Response;
	try {
		response =
			transport.kind === 'resend'
				? await fetch('https://api.resend.com/emails', {
						method: 'POST',
						headers: { authorization: `Bearer ${transport.apiKey}`, 'content-type': 'application/json' },
						body: JSON.stringify({
							from: from.name ? `${from.name} <${from.email}>` : from.email,
							to: [message.to],
							subject: message.subject,
							text: message.text,
							html: message.html
						}),
						signal: AbortSignal.timeout(TIMEOUT_MS)
					})
				: await fetch(`${transport.url}/api/v1/send`, {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({
							From: { Email: from.email, Name: from.name },
							To: [{ Email: message.to }],
							Subject: message.subject,
							Text: message.text,
							HTML: message.html
						}),
						signal: AbortSignal.timeout(TIMEOUT_MS)
					});
	} catch {
		throw new EmailNotSent(`The ${transport.kind} service could not be reached.`);
	}
	if (!response.ok) throw new EmailNotSent(`The ${transport.kind} service answered ${response.status}.`);
}
