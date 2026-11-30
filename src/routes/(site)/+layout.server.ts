import type { LayoutServerLoad } from './$types';

// The public pages need to know only whether someone is signed in, to offer "Account" instead of
// "Sign in" (CC-002-07). Nothing else about the visitor is sent with them. A response to a signed-in
// visitor is already private and not stored (src/lib/server/handles.ts, CC-001-05).
export const load: LayoutServerLoad = async ({ locals }) => {
	return { signedIn: Boolean(locals.user) };
};
