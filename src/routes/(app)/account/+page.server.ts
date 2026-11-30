import { fail, redirect } from '@sveltejs/kit';
import { deleteUserAccount, getAuth } from '#lib/server/auth.js';
import { requireUser } from '#lib/server/require-user.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(303, '/login?next=/account');
	}
	return {
		user: locals.user
	};
};

export const actions: Actions = {
	signOut: async ({ request }) => {
		await getAuth().api.signOut({ headers: request.headers });
		throw redirect(303, '/app');
	},

	deleteAccount: async ({ locals, request }) => {
		const user = requireUser(locals);
		const data = await request.formData();
		if (data.get('confirm') !== 'yes') {
			return fail(400, { deleteError: 'Please confirm that you want to delete your account.' });
		}

		// Sign out first to clear the session cookie, then delete the user row (cascades to all data).
		await getAuth()
			.api.signOut({ headers: request.headers })
			.catch(() => {});
		await deleteUserAccount(user.id);

		throw redirect(303, '/');
	}
};
