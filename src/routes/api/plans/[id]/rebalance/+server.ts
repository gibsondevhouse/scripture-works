import { error, json } from '@sveltejs/kit';
import { isValidPlanId, rebalancePlan, resolveToday } from '#lib/server/plans.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, params, url }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	if (!allow(`plan-rebalance:${user.id}`, 10, 60_000)) {
		throw error(429, 'Too many requests. Wait a moment and try again.');
	}
	const result = await rebalancePlan(user.id, params.id, resolveToday(url.searchParams.get('today')));
	if (!result) throw error(404, 'No such plan.');
	return json(result);
};
