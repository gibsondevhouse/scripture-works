import { error, json } from '@sveltejs/kit';
import {
	deletePlan,
	getPlan,
	isValidPlanId,
	isValidPlanStatus,
	parseScheduleChange,
	rebalancePlan,
	reschedulePlan,
	resolveToday,
	setPlanStatus,
	setPlanTitle
} from '#lib/server/plans.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import { validateEncryptedEnvelope } from '#lib/server/vault.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	const plan = await getPlan(user.id, params.id, resolveToday(url.searchParams.get('today')));
	if (!plan) throw error(404, 'No such plan.');
	return json({ plan });
};

/**
 * Pause or resume a plan (`status`, plus `rebalance: true` to spread missed days on resuming), rename it (`titleEnc`, an sw1. envelope, or null), or change
 * its reading days and finish date (`schedule: { readDays, endDate }`, with `today` the browser's date).
 */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	if (!allow(`plan-write:${user.id}`, 30, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}

	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		throw error(400, 'Invalid JSON.');
	}
	if (!body || typeof body !== 'object') throw error(400, 'Invalid request body.');

	let changed = false;
	if (body.status !== undefined) {
		if (!isValidPlanStatus(body.status)) throw error(400, 'Invalid status.');
		changed = await setPlanStatus(user.id, params.id, body.status);
		if (!changed) throw error(404, 'No such plan.');
		// Resuming can spread the days missed while paused from today on, in the same request.
		if (body.status === 'active' && body.rebalance === true) {
			await rebalancePlan(user.id, params.id, resolveToday(body.today));
		}
	}
	if (body.titleEnc !== undefined) {
		const titleEnc = body.titleEnc === null ? null : validateEncryptedEnvelope(body.titleEnc, 4096);
		if (body.titleEnc !== null && !titleEnc) throw error(400, 'Invalid encrypted title.');
		changed = await setPlanTitle(user.id, params.id, titleEnc);
		if (!changed) throw error(404, 'No such plan.');
	}
	let schedule: { rescheduled: number; targetEndDate: string } | undefined;
	if (body.schedule !== undefined) {
		const today = resolveToday(body.today);
		const change = parseScheduleChange(body.schedule, today);
		if (typeof change === 'string') throw error(400, change);
		const result = await reschedulePlan(user.id, params.id, today, change);
		if (result === null) throw error(404, 'No such plan.');
		if (typeof result === 'string') throw error(400, result);
		schedule = result;
		changed = true;
	}
	if (!changed) throw error(400, 'Nothing to change.');
	return json({ ok: true, ...(schedule ? { schedule } : {}) });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	if (!allow(`plan-write:${user.id}`, 30, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}
	if (!(await deletePlan(user.id, params.id))) throw error(404, 'No such plan.');
	return json({ ok: true });
};
