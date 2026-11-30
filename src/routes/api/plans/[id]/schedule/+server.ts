import { error, json } from '@sveltejs/kit';
import { getPlanSchedule, isValidPlanId } from '#lib/server/plans.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

/** Every reading day of one of the visitor's plans, with what has been read. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	if (!isValidPlanId(params.id)) throw error(400, 'Invalid plan id.');
	const schedule = await getPlanSchedule(user.id, params.id);
	if (!schedule) throw error(404, 'No such plan.');
	return json(schedule);
};
