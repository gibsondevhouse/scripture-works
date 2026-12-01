// "Updated just now", "Updated 4 minutes ago": how long since a note was saved, in words.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A timestamp as Postgres prints it (`2026-11-30 17:20:01.12-05`) or as ISO. */
export function parseStamp(raw: string): Date {
	return new Date(raw.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
}

/** How long ago `then` was, for a line such as "Updated {ago}". Dates the server sent are UTC. */
export function ago(then: Date | string, now: Date = new Date()): string {
	const at = typeof then === 'string' ? parseStamp(then) : then;
	const ms = now.getTime() - at.getTime();
	if (!Number.isFinite(ms) || ms < 45_000) return 'just now';
	if (ms < HOUR) {
		const m = Math.max(1, Math.round(ms / MINUTE));
		return m === 1 ? 'a minute ago' : `${m} minutes ago`;
	}
	if (ms < DAY) {
		const h = Math.round(ms / HOUR);
		return h === 1 ? 'an hour ago' : `${h} hours ago`;
	}
	if (ms < 2 * DAY) return 'yesterday';
	if (ms < 7 * DAY) return `${Math.floor(ms / DAY)} days ago`;
	const sameYear = at.getFullYear() === now.getFullYear();
	return `on ${at.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })}`;
}
