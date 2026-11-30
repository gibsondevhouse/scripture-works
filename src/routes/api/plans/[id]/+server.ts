import { error, json } from '@sveltejs/kit';
import {
	deletePlan,
	getPlan,
	isValidPlanId,
	isValidPlanStatus,
	parseScheduleChange,
	resolveToday,
	updatePlan,
	type PlanPatch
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

const PATCH_FIELDS = new Set(['status', 'rebalance', 'today', 'titleEnc', 'schedule']);

/**
 * Pause or resume a plan (`status`, plus `rebalance: true` to spread missed days on resuming), rename it (`titleEnc`, an sw1. envelope, or null), or change
 * its reading days and finish date (`schedule: { readDays, endDate }`, with `today` the browser's date).
 * The whole request is checked before anything is written, and every change lands together or not at all.
 */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	if (!allow(`plan-edit:${user.id}`, 30, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON.');
	}
	if (!body || typeof body !== 'object' || Array.isArray(body)) throw error(400, 'Invalid request body.');
	const b = body as Record<string, unknown>;
	if (Object.keys(b).some((k) => !PATCH_FIELDS.has(k))) throw error(400, 'Unknown field.');

	const today = resolveToday(b.today);
	const patch: PlanPatch = {};
	if (b.status !== undefined) {
		if (!isValidPlanStatus(b.status)) throw error(400, 'Invalid status.');
		patch.status = b.status;
	}
	if (b.rebalance !== undefined) {
		if (typeof b.rebalance !== 'boolean') throw error(400, 'Invalid rebalance.');
		patch.rebalance = b.rebalance;
	}
	if (b.titleEnc !== undefined) {
		const titleEnc = b.titleEnc === null ? null : validateEncryptedEnvelope(b.titleEnc, 4096);
		if (b.titleEnc !== null && !titleEnc) throw error(400, 'Invalid encrypted title.');
		patch.titleEnc = titleEnc;
	}
	if (b.schedule !== undefined) {
		const change = parseScheduleChange(b.schedule, today);
		if (typeof change === 'string') throw error(400, change);
		patch.schedule = change;
	}
	if (patch.status === undefined && patch.titleEnc === undefined && !patch.schedule) {
		throw error(400, 'Nothing to change.');
	}

	const result = await updatePlan(user.id, params.id, today, patch);
	if (result === null) throw error(404, 'No such plan.');
	if (typeof result === 'string') throw error(400, result);
	return json({ ok: true, ...result });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	if (!allow(`plan-edit:${user.id}`, 30, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}
	if (!(await deletePlan(user.id, params.id))) throw error(404, 'No such plan.');
	return json({ ok: true });
};
