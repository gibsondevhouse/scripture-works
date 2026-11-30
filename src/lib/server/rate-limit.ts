// In-memory request limits for public read endpoints (PS-16).
// Addresses live only in this process's memory for one window and are never written anywhere.

interface Bucket {
	count: number;
	reset: number;
}

/** Expired buckets are cleared at most this often, whatever window each caller uses. */
const SWEEP_MS = 60_000;
/** Hard cap on tracked keys, so a flood of distinct addresses cannot grow memory without bound. */
export const MAX_BUCKETS = 50_000;

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number): void {
	for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
	lastSweep = now;
}

/** True when the request is allowed; false once `limit` requests arrive within `windowMs`. */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
	if (now - lastSweep > SWEEP_MS) sweep(now);
	const bucket = buckets.get(key);
	if (!bucket || bucket.reset <= now) {
		// Re-insert so the map stays in creation order and the first key is always the oldest.
		buckets.delete(key);
		if (buckets.size >= MAX_BUCKETS) {
			sweep(now);
			if (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value!);
		}
		buckets.set(key, { count: 1, reset: now + windowMs });
		return true;
	}
	bucket.count += 1;
	return bucket.count <= limit;
}

/** Number of keys currently tracked. For tests. */
export function _bucketCount(): number {
	return buckets.size;
}

/** Forgets every key. For tests. */
export function _resetBuckets(): void {
	buckets.clear();
	lastSweep = 0;
}
