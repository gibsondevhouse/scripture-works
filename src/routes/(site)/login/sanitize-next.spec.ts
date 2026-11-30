import { describe, expect, it } from 'vitest';
import { _sanitizeNext } from './+page.server';

describe('_sanitizeNext (CC-001-01)', () => {
	it('keeps paths on this site, with their query and hash', () => {
		expect(_sanitizeNext('/app/john/3?v=16#v16')).toBe('/app/john/3?v=16#v16');
		expect(_sanitizeNext('/account')).toBe('/account');
	});

	it('falls back to the reader when there is nothing to return to', () => {
		expect(_sanitizeNext(null)).toBe('/app');
		expect(_sanitizeNext('')).toBe('/app');
	});

	it.each([
		'https://evil.example',
		'//evil.example',
		'/\\evil.example',
		'/\t/evil.example',
		'/\n/evil.example',
		'/\r//evil.example',
		'/\x00/evil.example',
		'/\x7f/evil.example',
		'\\\\evil.example',
		'javascript:alert(1)',
		`/${'a'.repeat(2048)}`
	])('refuses %j', (raw) => {
		expect(_sanitizeNext(raw)).toBe('/app');
	});

	it('leaves an encoded slash as a path, not a host', () => {
		expect(_sanitizeNext('/%2F%2Fevil.example')).toBe('/%2F%2Fevil.example');
	});
});
