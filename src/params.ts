import type { ParamMatcher } from '@sveltejs/kit/params';

// Route parameter matchers, by name: `[id=uuid]` in a route folder uses `uuid` below. Each is a
// Standard Schema validator of the parameter's text. (Kept self-contained: SvelteKit loads this
// module directly in Node during build.)
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A plan's id. Anything else under /app/plans is a named screen or not found. */
const uuid: ParamMatcher<string> = {
	'~standard': {
		version: 1,
		vendor: 'scripture.works',
		validate: (value) =>
			typeof value === 'string' && UUID_RE.test(value)
				? { value: value.toLowerCase() }
				: { issues: [{ message: 'Not a plan id.' }] }
	}
};

export const params = { uuid };
