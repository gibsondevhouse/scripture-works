<script lang="ts">
	// Draws a study note's Markdown with plain elements (no {@html}): see src/lib/study/markdown.ts.
	// A note speaks about Scripture, so it is set in the serif (the Two Voices Rule).
	import { parseMarkdown, type Block, type Inline } from '#lib/study/markdown.js';

	import CiteText from '#lib/components/gemini/CiteText.svelte';

	let {
		source,
		citations = false
	}: {
		source: string;
		/** Draw Scripture references as pills that preview and open the verse (AI answers). */
		citations?: boolean;
	} = $props();

	const blocks = $derived(parseMarkdown(source));
</script>

<!-- Kept on tight lines: whitespace inside these inline tags would show as stray spaces. -->
<!-- prettier-ignore -->
{#snippet inlines(xs: Inline[])}{#each xs as x, i (i)}{#if x.type === 'text'}{#if citations}<CiteText text={x.text} />{:else}{x.text}{/if}{:else if x.type === 'strong'}<strong>{@render inlines(x.children)}</strong>{:else if x.type === 'em'}<em>{@render inlines(x.children)}</em>{:else if x.type === 'code'}<code>{x.text}</code>{:else if x.type === 'link'}<a href={x.href} rel="noopener noreferrer nofollow" target="_blank">{@render inlines(x.children)}</a>{:else}<br />{/if}{/each}{/snippet}

{#snippet blockList(bs: Block[])}
	{#each bs as b, i (i)}
		{#if b.type === 'heading'}
			{#if b.level === 1}
				<h4 class="h1">{@render inlines(b.children)}</h4>
			{:else}
				<h5 class="h2">{@render inlines(b.children)}</h5>
			{/if}
		{:else if b.type === 'paragraph'}
			<p dir="auto">{@render inlines(b.children)}</p>
		{:else if b.type === 'quote'}
			<blockquote>{@render blockList(b.children)}</blockquote>
		{:else if b.type === 'list'}
			{#if b.ordered}
				<ol start={b.start}>
					{#each b.items as item, k (k)}<li dir="auto">{@render inlines(item)}</li>{/each}
				</ol>
			{:else}
				<ul>
					{#each b.items as item, k (k)}<li dir="auto">{@render inlines(item)}</li>{/each}
				</ul>
			{/if}
		{:else if b.type === 'code'}
			<pre><code>{b.text}</code></pre>
		{:else}
			<hr />
		{/if}
	{/each}
{/snippet}

<div class="md">{@render blockList(blocks)}</div>

<style>
	.md {
		display: grid;
		gap: 0.625rem;
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.6;
		color: var(--text-body);
		overflow-wrap: anywhere;
	}
	.md :global(:is(p, ul, ol, blockquote, pre, h4, h5)) {
		margin: 0;
	}
	.h1,
	.h2 {
		font-weight: 600;
		line-height: 1.3;
		color: var(--text-primary);
	}
	.h1 {
		font-size: 1.25rem;
	}
	.h2 {
		font-size: 1.0625rem;
	}
	.md :global(:is(ul, ol)) {
		display: grid;
		gap: 0.25rem;
		padding-inline-start: 1.25rem;
	}
	.md :global(ul) {
		list-style: disc;
	}
	.md :global(ol) {
		list-style: decimal;
	}
	.md :global(li::marker) {
		color: var(--text-secondary);
	}
	.md :global(blockquote) {
		display: grid;
		gap: 0.5rem;
		padding-inline-start: 0.875rem;
		font-style: italic;
		color: var(--text-secondary);
	}
	.md :global(strong) {
		font-weight: 600;
		color: var(--text-primary);
	}
	.md :global(code) {
		padding: 0.0625rem 0.3125rem;
		border-radius: 3px;
		background: var(--bg-input);
		font-family: var(--mono);
		font-size: 0.8125rem;
		color: var(--text-primary);
	}
	.md :global(pre) {
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		overflow-x: auto;
	}
	.md :global(pre code) {
		padding: 0;
		background: none;
		white-space: pre;
	}
	.md :global(a) {
		color: var(--text-primary);
		text-decoration: underline;
		text-decoration-color: var(--border-active);
		text-underline-offset: 3px;
	}
	.md :global(a:hover) {
		text-decoration-color: currentColor;
	}
	.md :global(hr) {
		height: 1px;
		border: 0;
		background: var(--border-subtle);
	}
</style>
