<script lang="ts">
	// One verse in every English text, measured against the BSB, with the original beneath. The
	// stack is the reader's own Compare stack, fed from the live corpus, in its measured form: each
	// text's share of differing words, and a scale placing every text by how far it reads.
	//
	// Beside a few well-known verses, the chosen book (shared with the sections above) offers its
	// own most linked verse. The verse shown is kept in the address.
	import { SvelteMap } from 'svelte/reactivity';
	import CompareStack from '#lib/components/reader/CompareStack.svelte';
	import { bible, placeHref, readerEnglish } from '#lib/bible.js';
	import type { Passage } from '#lib/data/passages.js';
	import { refLabel, type Atlas, type WordedVerse } from '#lib/atlas.js';
	import { homeView, setView } from '#lib/home-view.svelte.js';

	let { atlas, bookVerse = null }: { atlas: Atlas; bookVerse?: (WordedVerse & { links: number }) | null } = $props();

	const chosen = $derived(homeView.chosen);
	const keyOf = (v: { book: number; chapter: number; verse: number }) => `${bible[v.book].slug}-${v.chapter}-${v.verse}`;
	const labelOf = (v: { book: number; chapter: number; verse: number }) => refLabel({ book: bible[v.book], chapter: v.chapter, verse: v.verse });

	// A book's most linked verse arrives with the page when the address names the book, and is
	// fetched once when a book is chosen later. Its chip appears when its words have arrived.
	const loaded = new SvelteMap<number, WordedVerse & { links: number }>();
	$effect.pre(() => {
		if (bookVerse && !loaded.has(bookVerse.book)) loaded.set(bookVerse.book, bookVerse);
	});
	$effect(() => {
		const b = chosen;
		if (b === null || loaded.has(b)) return;
		const controller = new AbortController();
		fetch(`/api/book-verse?book=${bible[b].slug}`, { signal: controller.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((v) => v && loaded.set(b, v))
			.catch(() => {});
		return () => controller.abort();
	});
	const ownVerse = $derived(chosen === null ? null : (loaded.get(chosen) ?? bookVerse ?? null));
	const own = $derived(ownVerse && ownVerse.book === chosen ? ownVerse : null);

	const choices = $derived<{ v: WordedVerse; own: boolean }[]>([
		...atlas.featured.map((v) => ({ v, own: false })),
		...(own && !atlas.featured.some((f) => keyOf(f) === keyOf(own)) ? [{ v: own as WordedVerse, own: true }] : [])
	]);
	const at = $derived(Math.max(0, choices.findIndex((c) => keyOf(c.v) === homeView.verse)));
	const verse = $derived(choices[at].v);
	const book = $derived(bible[verse.book]);
	const place = $derived({ book, chapter: verse.chapter, verse: verse.verse });
	const passage = $derived<Passage>({
		id: `${book.slug}-${verse.chapter}-${verse.verse}`,
		book: book.name,
		short: book.short,
		chapter: verse.chapter,
		from: verse.verse,
		to: verse.verse,
		testament: book.testament,
		text: Object.fromEntries(Object.entries(verse.text).map(([id, t]) => [id, [t]]))
	});

	// The panel eases to each verse's height instead of jumping. It follows its content with the
	// object model (allowed under the strict style policy), never an inline style in the markup.
	function ease(node: HTMLElement) {
		const inner = node.firstElementChild as HTMLElement;
		let ready = false;
		const follow = () => {
			node.style.height = `${inner.offsetHeight}px`;
			if (!ready) requestAnimationFrame(() => node.classList.add('easing'));
			ready = true;
		};
		const observer = new ResizeObserver(follow);
		observer.observe(inner);
		return { destroy: () => observer.disconnect() };
	}
</script>

<div class="wordings">
	<div class="verses at-{at} n-{choices.length}" role="group" aria-label="Choose a verse">
		{#each choices as c, i (keyOf(c.v))}
			<button
				type="button"
				class:own={c.own}
				aria-pressed={at === i}
				aria-label={c.own ? `${labelOf(c.v)}, the most linked verse in ${bible[c.v.book].name}` : undefined}
				onclick={() => setView({ verse: i === 0 ? null : keyOf(c.v) })}
			>
				{labelOf(c.v)}
			</button>
		{/each}
	</div>

	<div class="panel">
		<div class="ease" use:ease>
			<div>
				<CompareStack {passage} verse={verse.verse} english={readerEnglish} heading={false} measured />
			</div>
		</div>
	</div>

	<a class="more" href={placeHref(place)} data-sveltekit-reload>Read {refLabel({ book, chapter: verse.chapter })} in the reader <span aria-hidden="true">→</span></a>
</div>

<style>
	/* ---------- choosing a verse: keys on a sunken track, one raised thumb that slides ---------- */
	.verses {
		--cols: var(--n);
		--rows: round(up, calc(var(--n) / var(--cols)), 1);
		--x: mod(var(--i), var(--cols));
		--y: round(down, calc(var(--i) / var(--cols)), 1);
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		width: min(100%, calc(var(--cols) * 9.75rem));
		margin-bottom: 1rem;
		padding: 2px;
		border-radius: 8px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.n-5 {
		--n: 5;
	}
	.n-6 {
		--n: 6;
	}
	.at-0 {
		--i: 0;
	}
	.at-1 {
		--i: 1;
	}
	.at-2 {
		--i: 2;
	}
	.at-3 {
		--i: 3;
	}
	.at-4 {
		--i: 4;
	}
	.at-5 {
		--i: 5;
	}
	.verses::before {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: calc((100% - 4px) / var(--cols));
		height: calc((100% - 4px) / var(--rows));
		border-radius: 6px;
		background: var(--bg-hover);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.07);
		transform: translate(calc(100% * var(--x)), calc(100% * var(--y)));
		transition: transform 0.32s var(--ease-out);
	}
	.verses button {
		all: unset;
		position: relative;
		box-sizing: border-box;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0 0.625rem;
		border-radius: 6px;
		overflow: hidden;
		font-family: var(--serif);
		font-size: 0.9375rem;
		line-height: 2.25rem;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.verses button:hover,
	.verses button[aria-pressed='true'] {
		color: var(--text-primary);
	}
	.verses button:active {
		transform: translateY(1px);
	}
	.verses button:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: -1px;
	}
	/* The chosen book's own verse keeps the book's gold, and arrives with a soft settle. */
	.verses .own {
		color: var(--gold-pale);
		animation: arrive 0.3s var(--ease-out);
	}
	.verses .own[aria-pressed='true'] {
		color: var(--accent-gold);
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}

	/* ---------- the panel ---------- */
	.panel {
		padding: 1.125rem 1.5rem 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #16191e 0, var(--bg-surface) 8rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			0 0 0 1px rgba(0, 0, 0, 0.6),
			0 18px 40px -18px rgba(0, 0, 0, 0.8);
	}
	.ease {
		overflow: clip;
		overflow-clip-margin: 0.75rem;
	}
	.ease:global(.easing) {
		transition: height 0.32s var(--ease-out);
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		margin-top: 1rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--gold-pale);
		text-decoration: none;
	}
	.more:hover {
		color: #fff;
	}
	@media (max-width: 60rem) {
		.verses {
			--cols: 3;
		}
	}
	@media (max-width: 36rem) {
		.verses {
			--cols: 2;
		}
		.panel {
			padding: 1rem 1.125rem 0.375rem;
		}
	}
	@media (pointer: coarse) {
		.verses button {
			min-height: 2.75rem;
			line-height: 2.75rem;
		}
		.more {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.verses::before,
		.verses button,
		.ease:global(.easing) {
			transition: none;
		}
		.verses .own {
			animation: none;
		}
	}
</style>
