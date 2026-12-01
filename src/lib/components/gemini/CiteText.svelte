<script lang="ts" module>
	import type { VerseText as Verse } from '#lib/server/bible.js';

	// Previews already fetched, shared by every pill on the page.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table, never shown
	const cache = new Map<string, { status: 'ready'; verse: Verse } | { status: 'none' }>();
</script>

<script lang="ts">
	// A run of text in which Scripture references become pills (Subphase 5.3). Each pill is a plain
	// link to the verse in the reader; hovering or focusing it shows the verse from this library,
	// so the answer's quotation can be checked against the text itself.
	import { placeHref } from '#lib/bible.js';
	import { findCitations, type Citation } from '#lib/gemini/citations.js';
	import type { VerseText } from '#lib/server/bible.js';

	let { text }: { text: string } = $props();

	const pieces = $derived(findCitations(text));

	type Preview = { status: 'loading' } | { status: 'ready'; verse: VerseText } | { status: 'none' };
	const keyOf = (c: Citation) => `${c.book.abbrev}.${c.chapter}.${c.verse}.${c.end}`;

	let open = $state<string | null>(null);
	let preview = $state.raw<Preview | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** Whether the preview opens leftward, for a pill near the right edge. */
	let flip = $state(false);

	function show(c: Citation, key: string, pill: HTMLElement) {
		clearTimeout(timer);
		flip = pill.getBoundingClientRect().left + 336 > document.documentElement.clientWidth;
		// A short wait, so sweeping the pointer across an answer asks for nothing.
		timer = setTimeout(async () => {
			open = key;
			const cached = cache.get(keyOf(c));
			if (cached) {
				preview = cached;
				return;
			}
			preview = { status: 'loading' };
			const range = c.end > c.verse ? `&e=${c.end}` : '';
			const result: Preview = await fetch(`/api/verse?b=${c.book.abbrev}&c=${c.chapter}&v=${c.verse}${range}`)
				.then(async (res) =>
					res.ok
						? { status: 'ready' as const, verse: (await res.json()) as VerseText }
						: { status: 'none' as const }
				)
				.catch(() => ({ status: 'none' as const }));
			if (result.status === 'ready' || result.status === 'none') cache.set(keyOf(c), result);
			if (open === key) preview = result;
		}, 180);
	}
	function hide(key: string) {
		clearTimeout(timer);
		if (open === key) {
			open = null;
			preview = null;
		}
	}
</script>

<!-- Kept on tight lines: whitespace here would show as stray spaces in the sentence. -->
<!-- prettier-ignore -->
{#each pieces as piece, i (i)}{#if piece.type === 'text'}{piece.text}{:else}{@const key = `${i}`}<span class="wrap"><a
	class="cite"
	href={placeHref({ book: piece.ref.book, chapter: piece.ref.chapter, verse: piece.ref.verse })}
	aria-describedby={open === key ? `cite-${i}-preview` : undefined}
	onpointerenter={(e) => show(piece.ref, key, e.currentTarget)}
	onpointerleave={() => hide(key)}
	onfocus={(e) => show(piece.ref, key, e.currentTarget)}
	onblur={() => hide(key)}
	onkeydown={(e) => { if (e.key === 'Escape' && open === key) { e.stopPropagation(); hide(key); } }}
>{piece.text}</a>{#if open === key && preview}<span class="pop" class:flip id="cite-{i}-preview" role="tooltip">{#if preview.status === 'loading'}Looking up the verse…{:else if preview.status === 'none'}This verse is not in the library.{:else}<span class="text">{preview.verse.text}</span><span class="src">{preview.verse.textId === 'kjv' ? 'KJV' : 'BSB'}{preview.verse.end < piece.ref.end ? ` · first ${preview.verse.end - preview.verse.verse + 1} verses` : ''}</span>{/if}</span>{/if}</span>{/if}{/each}

<style>
	.wrap {
		position: relative;
		display: inline;
	}
	.cite {
		padding: 0.0625rem 0.375rem;
		border: 1px solid var(--gold-line);
		border-radius: 999px;
		background: var(--gold-dim);
		font-family: var(--sans);
		font-size: 0.8125rem;
		font-weight: 500;
		white-space: nowrap;
		text-decoration: none;
		color: var(--gold-pale);
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out);
	}
	.cite:hover,
	.cite:focus-visible {
		border-color: var(--gold-edge);
		background: color-mix(in srgb, var(--accent-gold) 24%, transparent);
	}
	.pop {
		position: absolute;
		left: 0;
		top: calc(100% + 0.375rem);
		z-index: 5;
		display: grid;
		gap: 0.25rem;
		width: min(20rem, 72vw);
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-active);
		border-radius: 6px;
		background: var(--bg-raised);
		box-shadow: var(--shadow-ink, 0 8px 24px rgba(0, 0, 0, 0.5));
		font-family: var(--sans);
		font-size: 0.75rem;
		font-weight: 400;
		line-height: 1.5;
		white-space: normal;
		color: var(--text-secondary);
		pointer-events: none;
	}
	.pop.flip {
		left: auto;
		right: 0;
	}
	.pop .text {
		font-family: var(--serif);
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	@media (prefers-reduced-motion: reduce) {
		.cite {
			transition: none;
		}
	}
</style>
