<script lang="ts">
	import { placeHref, placeLabel, type Place } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';

	let {
		prev,
		next,
		isRead = false,
		showSignInPrompt = false,
		ontoggleRead,
		onreachedend
	}: {
		prev?: Place | null;
		next?: Place | null;
		isRead?: boolean;
		showSignInPrompt?: boolean;
		ontoggleRead?: () => void;
		/** Called once the mark button, which sits after the last verse, has come into view. */
		onreachedend?: () => void;
	} = $props();

	let row = $state<HTMLElement>();

	$effect(() => {
		if (!row || !onreachedend) return;
		const reached = onreachedend;
		const watcher = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) reached();
		});
		watcher.observe(row);
		return () => watcher.disconnect();
	});
</script>

{#if ontoggleRead}
	<div class="mark-row" bind:this={row}>
		<button type="button" class="mark-btn" class:read={isRead} aria-pressed={isRead} onclick={ontoggleRead}>
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path
					d="M3.5 8.25 6.5 11.25 12.5 5"
					stroke="currentColor"
					stroke-width="1.35"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			<span>{isRead ? 'Read' : 'Mark as read'}</span>
			<kbd aria-hidden="true">M</kbd>
		</button>
		{#if showSignInPrompt}
			<SignInPrompt message="Sign in to save reading progress." />
		{/if}
	</div>
{/if}

<nav class="turn" aria-label="Chapters">
	{#if prev}
		<a class="page prev" href={placeHref(prev)}>
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path
					d="M10 3.5 5.5 8l4.5 4.5"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			<small>Previous</small>
			<span>{placeLabel(prev)}</span>
		</a>
	{/if}
	{#if next}
		<a class="page next" href={placeHref(next)}>
			<small>Continue reading</small>
			<span>{placeLabel(next)}</span>
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path
					d="m6 3.5 4.5 4.5L6 12.5"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</a>
	{:else}
		<p class="end">The end of the Bible. Thank you for reading.</p>
	{/if}
</nav>

<style>
	.mark-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin: 2.5rem 0 0;
		padding: 0 var(--pad) 0 var(--inset);
	}
	.mark-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.4375rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 7px;
		background: var(--bg-surface);
		color: var(--text-secondary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.mark-btn svg {
		width: 0.875rem;
		height: 0.875rem;
	}
	.mark-btn kbd {
		font-family: var(--mono);
		font-size: 0.6875rem;
		color: var(--text-secondary);
	}
	.mark-btn:hover {
		color: var(--text-primary);
		border-color: var(--border-strong);
	}
	.mark-btn.read {
		color: var(--gold-pale);
		border-color: var(--gold-line);
		background: color-mix(in srgb, var(--gold-dim) 40%, var(--bg-surface));
	}
	.turn {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		margin: 1.75rem 0 1.5rem;
		padding: 0 var(--pad) 0 var(--inset);
	}
	.page {
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		column-gap: 0.75rem;
		min-width: 0;
		padding: 0.75rem 1.125rem 0.8125rem 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		background: var(--bg-surface);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		text-decoration: none;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.page svg {
		grid-row: 1 / 3;
		width: 1rem;
		height: 1rem;
		color: var(--text-secondary);
		transition:
			transform 0.2s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.page:hover {
		background: var(--bg-raised);
		border-color: var(--border-active);
	}
	.page.prev:hover svg {
		transform: translateX(-2px);
		color: var(--text-primary);
	}
	.page:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.page small {
		font-size: 0.75rem;
		line-height: 1.4;
		color: var(--text-secondary);
	}
	.page span {
		grid-column: 2;
		font-family: var(--serif);
		font-size: 1.125rem;
		line-height: 1.3;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.page.next {
		margin-left: auto;
		padding: 0.75rem 0.75rem 0.8125rem 1.125rem;
		text-align: end;
		border-color: var(--gold-line);
	}
	.page.next small,
	.page.next span {
		grid-column: 1;
	}
	.page.next svg {
		grid-column: 2;
		color: var(--accent-gold);
	}
	.page.next span {
		color: var(--gold-pale);
	}
	.page.next:hover {
		background: color-mix(in srgb, var(--gold-dim) 60%, var(--bg-surface));
		border-color: var(--gold-edge);
	}
	.page.next:hover svg {
		transform: translateX(2px);
	}
	.end {
		margin: 0 0 0 auto;
		align-self: center;
		font-family: var(--serif);
		font-size: 1.0625rem;
		font-style: italic;
		color: var(--text-body);
	}

	@container workspace (max-width: 44rem) {
		.turn {
			margin-top: 2.5rem;
			padding-left: var(--pad);
		}
	}
</style>
