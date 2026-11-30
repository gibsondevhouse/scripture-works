import { error, json } from '@sveltejs/kit';
import { createPlan, listPlans, parseNewPlan, resolveToday } from '#lib/server/plans.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

/** The signed-in visitor's plans. `?today=YYYY-MM-DD` is the browser's date (see resolveToday). */
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const plans = await listPlans(user.id, resolveToday(url.searchParams.get('today')));
	return json({ plans });
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`plan-create:${user.id}`, 10, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON.');
	}

	const today = resolveToday((body as { today?: unknown } | null)?.today);
	const plan = parseNewPlan(body, today);
	if (typeof plan === 'string') throw error(400, plan);

	const created = await createPlan(user.id, plan);
	if (typeof created === 'string') throw error(400, created);
	return json(created, { status: 201 });
};
