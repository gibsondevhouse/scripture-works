<script lang="ts">
	import { bookByAbbrev, placeHref } from '#lib/bible.js';
	import { kindOf, nodeLabel, type Link } from '#lib/echoes/model.js';
	import type { LineageNode } from '#lib/server/echoes/lineage-service.js';
	import type { Snippet } from 'svelte';

	let {
		origin,
		picked,
		link,
		onreroot,
		actions
	}: {
		/** The chosen verse. */
		origin: LineageNode;
		/** The passage picked on the timeline or the tree, if any. */
		picked: LineageNode | null;
		/** How `picked` is joined to the chosen verse, when it is joined directly. */
		link: Link | null;
		onreroot: (node: LineageNode) => void;
		/** Further actions on the picked passage (Phase 5 adds one). */
		actions?: Snippet<[LineageNode]>;
	} = $props();

	const href = (n: LineageNode) => {
		const book = bookByAbbrev(n.book);
		return book ? placeHref({ book, chapter: n.chapter, verse: n.verse }) : '/app';
	};
	const script = (n: LineageNode) =>
		n.textId === 'wlc' ? { lang: 'he', dir: 'rtl' as const } : n.textId === 'tr' ? { lang: 'grc' } : {};
	const kind = $derived(link ? kindOf(link.kind) : null);
	const relation = $derived(
		!picked
			? ''
			: link
				? link.direction === 'earlier'
					? `${kind!.label} · earlier`
					: kind!.label
				: `Generation ${picked.generation}`
	);
</script>

<section class="compare" aria-label="Compare with the origin" aria-live="polite">
	<article>
		<header>
			<b>{nodeLabel(origin)}</b><span><i class="dot origin" aria-hidden="true"></i>Origin</span>
		</header>
		<p class={origin.textId} {...script(origin)}>{origin.text}</p>
		<p class="acts"><a href={href(origin)}>Open in the reader</a></p>
	</article>
	<article>
		{#if picked}
			<header>
				<b>{nodeLabel(picked)}</b>
				<span class={kind?.css}>
					{#if kind}<i class="dot" aria-hidden="true"></i>{/if}{relation}
				</span>
			</header>
			<p class={picked.textId} {...script(picked)}>{picked.text}</p>
			<p class="acts">
				<button type="button" onclick={() => onreroot(picked)}>Re-root on this passage</button>
				<a href={href(picked)}>Open in the reader</a>
				{@render actions?.(picked)}
			</p>
		{:else}
			<p class="quiet">Choose a passage to read it beside {nodeLabel(origin)}.</p>
		{/if}
	</article>
</section>

<style>
	.compare {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	article {
		min-width: 0;
		padding: 0 1.25rem 0 0;
	}
	article + article {
		padding: 0 0 0 1.25rem;
		border-left: 1px solid var(--border-subtle);
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.375rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	b {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.dot {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-inline-end: 0.375rem;
		border-radius: 2px;
		background: var(--c);
	}
	.dot.origin {
		--c: var(--accent-gold);
	}
	p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1rem;
		line-height: 1.6;
		color: var(--text-primary);
	}
	p.wlc {
		font-family: var(--hebrew);
	}
	p.tr {
		font-family: var(--greek);
	}
	p.quiet,
	p.acts {
		font-family: var(--sans);
		font-size: 0.75rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	p.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		margin-top: 0.5rem;
	}
	.acts :global(a),
	.acts :global(button) {
		min-height: 1.75rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
		text-decoration: underline;
		text-decoration-color: var(--border-active);
		text-underline-offset: 0.2em;
	}
	.acts :global(a) {
		display: inline-flex;
		align-items: center;
	}
	.acts :global(a:hover),
	.acts :global(button:hover) {
		color: var(--text-primary);
		text-decoration-color: var(--gold-edge);
	}
	@container echoes (max-width: 44rem) {
		.compare {
			grid-template-columns: minmax(0, 1fr);
			gap: 1rem;
		}
		article,
		article + article {
			padding: 0;
			border-left: 0;
		}
	}
	@media (pointer: coarse) {
		.acts :global(a),
		.acts :global(button) {
			min-height: 2.75rem;
		}
	}
</style>
