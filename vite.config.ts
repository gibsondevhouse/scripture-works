import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { ANNOUNCER_STYLE_HASH } from './src/lib/csp/announcer.ts';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter(),
			// PS-8: the browser may load from this site only. SvelteKit adds a per-request nonce to
			// the scripts and styles it writes inline, so neither directive needs 'unsafe-inline'.
			// connect-src names Google's Gemini API for readers who add their own key (Phase 5, PS-18);
			// their browser calls it directly. Sign-in adds
			// https://accounts.google.com to form-action only if Google sign-in starts with a form post.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// One exception, allowed by its exact hash: the inline style that visually hides
					// SvelteKit's screen-reader announcer. No other inline style can run (see csp.spec.ts).
					'style-src': ['self', 'unsafe-hashes', ANNOUNCER_STYLE_HASH],
					'font-src': ['self'],
					'img-src': ['self', 'data:'],
					'connect-src': ['self', 'https://generativelanguage.googleapis.com'],
					'frame-ancestors': ['none'],
					'base-uri': ['self'],
					'object-src': ['none'],
					'form-action': ['self', 'https://accounts.google.com']
				}
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
