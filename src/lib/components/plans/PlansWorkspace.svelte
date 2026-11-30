<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { PLAN_SECTIONS, plansHref } from '#lib/plans/nav.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { vault } from '#lib/stores/vault.svelte.js';

	// The frame of every Plans screen: the reader's own plans, the library, a plan's page, the builder
	// and the study queue, each at its own address under /app/plans. The sidebar (BookRail) moves
	// between them; on narrow screens, or with the sidebar folded, the tabs below do instead.
	let { children }: { children: Snippet } = $props();

	// Fresh on every visit: chapters may have been marked read in the reader meanwhile.
	onMount(() => {
		void plansNav.refresh();
	});

	$effect(() => {
		void plansNav.plans;
		void plansNav.decryptTitles(vault.key);
	});

	const section = $derived(plansNav.section);

	// Each new screen opens at its top.
	let scroller = $state<HTMLElement>();
	afterNavigate((navigation) => {
		if (navigation.from?.url.pathname !== navigation.to?.url.pathname) scroller?.scrollTo({ top: 0 });
	});
</script>

<main class="canvas" id="main">
	<section class="plans-ui" aria-label="Reading plans" bind:this={scroller}>
		<nav class="tabs" aria-label="Plans">
			{#each PLAN_SECTIONS as t (t.label)}
				<a href={plansHref(t.section)} aria-current={t.match.includes(section.kind) ? 'page' : undefined}>
					{t.label}
				</a>
			{/each}
		</nav>

		{@render children()}
	</section>
</main>

<style>
	.plans-ui {
		min-width: 0;
		height: 100%;
		overflow: auto;
	}
	.tabs {
		display: none;
		align-items: center;
		gap: 0.25rem;
		padding: 0.5rem 1rem 0;
		border-bottom: 1px solid var(--border-subtle);
		overflow-x: auto;
	}
	.tabs a {
		flex: none;
		padding: 0.5rem 0.75rem;
		border-bottom: 2px solid transparent;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		text-decoration: none;
	}
	.tabs a:hover {
		color: var(--text-primary);
	}
	.tabs a[aria-current='page'] {
		color: var(--text-primary);
		border-bottom-color: var(--accent-gold);
	}
	/* Shown only when the sidebar is not. */
	:global(.ws.rail-collapsed) .tabs {
		display: flex;
	}
	@container workspace (max-width: 62rem) {
		.tabs {
			display: flex;
		}
	}

	/* Controls shared by every Plans screen. */
	.plans-ui :global(.pbtn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		justify-self: start;
		min-height: 2.25rem;
		padding: 0 1rem;
		border-radius: 6px;
		font-size: 0.875rem;
		font-weight: 500;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	.plans-ui :global(.pbtn:active:not(:disabled)) {
		transform: translateY(1px);
	}
	.plans-ui :global(.pbtn:disabled) {
		opacity: 0.6;
		cursor: default;
	}
	.plans-ui :global(.pbtn.primary) {
		border: 0;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.35),
			0 1px 2px rgba(0, 0, 0, 0.6);
	}
	.plans-ui :global(.pbtn.primary:hover:not(:disabled)) {
		background: var(--gold-pale);
	}
	.plans-ui :global(.pbtn.ghost) {
		border: 1px solid var(--border-strong);
		background: none;
		color: var(--text-primary);
	}
	.plans-ui :global(.pbtn.ghost:hover) {
		border-color: var(--gold-line);
	}
	.plans-ui :global(.pbtn.danger) {
		border: 1px solid color-mix(in srgb, var(--status-revisit) 60%, transparent);
		background: color-mix(in srgb, var(--status-revisit) 14%, transparent);
		color: var(--text-primary);
	}
	.plans-ui :global(.pbtn.small) {
		min-height: 1.875rem;
		padding: 0 0.75rem;
		font-size: 0.8125rem;
	}
	/* Back links and failure notes, shared by every plans page. */
	.plans-ui :global(.back) {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.plans-ui :global(.back:hover) {
		color: var(--text-primary);
	}
	.plans-ui :global(.back svg) {
		width: 0.875rem;
		height: 0.875rem;
	}
	.plans-ui :global(.failure) {
		margin: 0;
		padding: 0.625rem 1rem;
		border: 1px solid color-mix(in srgb, var(--status-revisit) 45%, transparent);
		border-radius: 8px;
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	.plans-ui :global(.plink) {
		padding: 0;
		border: 0;
		background: none;
		color: var(--gold-pale);
		font: inherit;
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.plans-ui :global(.plink:hover) {
		text-decoration: underline;
	}
	.plans-ui :global(input[type='text']),
	.plans-ui :global(input[type='date']),
	.plans-ui :global(input[type='number']) {
		min-height: 2.25rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font: inherit;
		font-size: 0.875rem;
		color-scheme: dark;
	}
	.plans-ui :global(input:focus-visible) {
		outline: none;
		border-color: var(--gold-line);
		box-shadow: 0 0 0 3px var(--gold-dim);
	}
	@media (pointer: coarse) {
		.plans-ui :global(.pbtn) {
			min-height: 2.75rem;
		}
	}
</style>
