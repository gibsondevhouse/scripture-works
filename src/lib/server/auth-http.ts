/**
 * The Better Auth endpoints reachable over HTTP. Every sign-in step that takes an email or a code
 * runs through the /login form actions, which bind the code to the requesting browser and apply
 * their own rate limits (PS-31). Better Auth's direct endpoints for the same steps
 * (`/sign-in/email-otp`, `/email-otp/*`, `/delete-user`, …) would skip those checks, so they are
 * closed (CC-001-02). Only Google's redirect back to the site and the session read stay open.
 */
const AUTH_HTTP_ALLOWED: ReadonlyArray<readonly [method: string, path: string]> = [
	['GET', '/api/auth/callback/google'],
	['POST', '/api/auth/callback/google'],
	['GET', '/api/auth/get-session']
];

export function authPathAllowed(method: string, pathname: string): boolean {
	const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
	return AUTH_HTTP_ALLOWED.some(([m, p]) => m === method && p === path);
}
