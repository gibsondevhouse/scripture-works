import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every write must pass through a server module that checks ownership (PS-2), so no route,
// component or browser-side file may reach the writer pool itself.

function files(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return files(path);
		return /\.(ts|js|svelte)$/.test(entry.name) ? [path] : [];
	});
}

const importsWriter = /from\s+['"][^'"]*db-write(\.[jt]s)?['"]|import\(\s*['"][^'"]*db-write/;

describe('writer pool boundary', () => {
	it('is imported only by modules in src/lib/server', () => {
		const offenders = files('src')
			.filter((path) => !path.startsWith(join('src', 'lib', 'server')))
			// Tests set up and clean their own fixtures; they never ship.
			.filter((path) => !/\.(spec|test)\.[jt]s$/.test(path))
			.filter((path) => importsWriter.test(readFileSync(path, 'utf8')));
		expect(offenders).toEqual([]);
	});

	it('is not imported by the read-only reader modules', () => {
		for (const path of ['src/lib/server/db.ts', 'src/lib/server/bible.ts', 'src/lib/server/crossrefs.ts']) {
			expect(importsWriter.test(readFileSync(path, 'utf8')), path).toBe(false);
		}
	});

	it('detects an import when one is present', () => {
		expect(importsWriter.test("import { writer } from '#lib/server/db-write.js';")).toBe(true);
		expect(importsWriter.test("const m = await import('$lib/server/db-write');")).toBe(true);
		expect(importsWriter.test("import { query } from './db.js';")).toBe(false);
	});
});
