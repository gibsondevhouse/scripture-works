import { error, json } from '@sveltejs/kit';
import { rebalancePlan } from '#lib/server/plans.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	if (!allow(`plan-rebalance:${user.id}`, 10, 60_000)) {
		throw error(429, 'Too many requests. Wait a moment and try again.');
	}
	const result = await rebalancePlan(user.id);
	if (!result) {
		throw error(404, 'No active reading plan.');
	}
	return json(result);
};
