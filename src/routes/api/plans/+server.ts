import { error, json } from '@sveltejs/kit';
import { isValidPlanType, startPlan } from '#lib/server/plans.js';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`plan-write:${user.id}`, 10, 60_000)) {
		throw error(429, 'Too many plan changes. Wait a moment and try again.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON.');
	}

	if (!body || typeof body !== 'object') {
		throw error(400, 'Invalid request body.');
	}
	const { planType, startDate, targetEndDate } = body as Record<string, unknown>;
	if (!isValidPlanType(planType)) {
		throw error(400, 'Invalid planType.');
	}
	if (startDate !== undefined && (typeof startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startDate))) {
		throw error(400, 'Invalid startDate.');
	}
	if (
		targetEndDate !== undefined &&
		(typeof targetEndDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(targetEndDate))
	) {
		throw error(400, 'Invalid targetEndDate.');
	}

	const created = await startPlan(user.id, planType, startDate, targetEndDate);
	return json(created, { status: 201 });
};
