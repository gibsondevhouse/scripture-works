import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANNOUNCER_STYLE_HASH } from './announcer';

describe('content security policy (PS-8)', () => {
	it("allows exactly the inline style of SvelteKit's announcer, and it still matches", () => {
		const root = readFileSync('node_modules/@sveltejs/kit/src/runtime/components/root.svelte', 'utf8');
		const announcer = /id="svelte-announcer"[^>]*?style="([^"]*)"/.exec(root);
		expect(announcer, 'announcer markup not found in SvelteKit').not.toBeNull();
		const hash = `sha256-${createHash('sha256').update(announcer![1]).digest('base64')}`;
		expect(hash, 'SvelteKit changed the announcer style: update ANNOUNCER_STYLE_HASH').toBe(
			ANNOUNCER_STYLE_HASH
		);
	});

	it('never allows inline scripts or styles wholesale', () => {
		const config = readFileSync('vite.config.ts', 'utf8').replace(/\/\/.*$/gm, ''); // directives, not comments
		expect(config).not.toMatch(/'unsafe-inline'|'unsafe-eval'|\bunsafe-inline\b|\bunsafe-eval\b/);
		expect(config).toMatch(/'script-src': \['self'\]/);
		expect(config).toMatch(/'frame-ancestors': \['none'\]/);
	});
});
