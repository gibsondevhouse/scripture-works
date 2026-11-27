import { error } from '@sveltejs/kit';

export type SignedInUser = NonNullable<App.Locals['user']>;

/**
 * Single entry point for every endpoint that reads or writes visitor-owned data (PS-1, PS-2).
 * Never read a user id from the request body, query string, or URL.
 */
export function requireUser(locals: App.Locals): SignedInUser {
	if (!locals.user) {
		throw error(401, 'Sign in required.');
	}
	return locals.user;
}
