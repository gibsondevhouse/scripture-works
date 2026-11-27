import { json } from '@sveltejs/kit';
import { getActivePlan } from '#lib/server/plans.js';
import { requireUser } from '#lib/server/require-user.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	const plan = await getActivePlan(user.id);
	return json({ plan });
};
