// In-memory request limits for public read endpoints (PS-16).
// Addresses live only in this process's memory for one window and are never written anywhere.

interface Bucket {
	count: number;
	reset: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

/** True when the request is allowed; false once `limit` requests arrive within `windowMs`. */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
	if (now - lastSweep > windowMs) {
		for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
		lastSweep = now;
	}
	const bucket = buckets.get(key);
	if (!bucket || bucket.reset <= now) {
		buckets.set(key, { count: 1, reset: now + windowMs });
		return true;
	}
	bucket.count += 1;
	return bucket.count <= limit;
}
