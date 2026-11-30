import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_BUCKETS, _bucketCount, _resetBuckets, allow } from './rate-limit.js';

describe('allow (PS-16)', () => {
	beforeEach(() => _resetBuckets());

	it('allows `limit` requests per window, then refuses until the window resets', () => {
		const t = 1_000_000;
		for (let i = 0; i < 3; i++) expect(allow('k', 3, 60_000, t + i)).toBe(true);
		expect(allow('k', 3, 60_000, t + 10)).toBe(false);
		expect(allow('k', 3, 60_000, t + 60_000)).toBe(true);
	});

	it('keeps separate keys apart', () => {
		const t = 1_000_000;
		expect(allow('plan-create:u', 1, 60_000, t)).toBe(true);
		expect(allow('plan-create:u', 1, 60_000, t)).toBe(false);
		expect(allow('plan-edit:u', 1, 60_000, t)).toBe(true);
	});

	it('sweeps expired buckets whatever window each caller used', () => {
		const t = 1_000_000;
		allow('short', 5, 1_000, t);
		allow('long', 5, 15 * 60_000, t);
		expect(_bucketCount()).toBe(2);
		// A minute later the short bucket has expired and is swept on the next call; the long one stays.
		allow('other', 5, 1_000, t + 61_000);
		expect(_bucketCount()).toBe(2);
		expect(allow('long', 1, 15 * 60_000, t + 61_000)).toBe(false);
	});

	it('never tracks more than MAX_BUCKETS keys, evicting the oldest first', () => {
		const t = 1_000_000;
		for (let i = 0; i < MAX_BUCKETS; i++) allow(`ip:${i}`, 1, 60_000, t);
		expect(_bucketCount()).toBe(MAX_BUCKETS);
		expect(allow('ip:new', 1, 60_000, t)).toBe(true);
		expect(_bucketCount()).toBe(MAX_BUCKETS);
		// The newest keys are still limited; only the oldest was forgotten.
		expect(allow(`ip:${MAX_BUCKETS - 1}`, 1, 60_000, t)).toBe(false);
		expect(allow('ip:0', 1, 60_000, t)).toBe(true);
	});
});
