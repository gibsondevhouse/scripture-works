<script lang="ts">
	import type { Snippet } from 'svelte';
	import Mark from './Mark.svelte';

	// One header for the public pages and Account (CC-002-06): the lockup home, an optional row of
	// links for the page itself, and the two doors (your account, and the reader). It carries its own
	// styles so it looks the same from the (site) and (app) route groups.
	let {
		signedIn,
		current,
		links
	}: {
		/** Whether someone is signed in; nothing more about them is needed here. */
		signedIn: boolean;
		/** The page this header sits on, when it is one of the header's own doors. */
		current?: 'account';
		/** Links within the page, shown when there is room. */
		links?: Snippet;
	} = $props();
</script>

<header class="site-header">
	<div class="bar">
		<a class="lockup" href="/" data-sveltekit-reload>
			<Mark size={24} />
			<span>scripture<b>.works</b></span>
		</a>
		{#if links}
			<nav class="links" aria-label="On this page">{@render links()}</nav>
		{/if}
		<div class="doors">
			{#if signedIn}
				<a
					class="door"
					href="/account"
					data-sveltekit-reload
					aria-current={current === 'account' ? 'page' : undefined}
				>
					Account
				</a>
			{:else}
				<a class="door" href="/login" data-sveltekit-reload>Sign in</a>
			{/if}
			<a class="reader" href="/app" data-sveltekit-reload>Open the reader</a>
		</div>
	</div>
</header>

<style>
	.site-header {
		position: sticky;
		top: 0;
		z-index: 10;
		background: color-mix(in srgb, var(--bg-canvas) 82%, transparent);
		backdrop-filter: blur(14px) saturate(1.4);
		border-bottom: 1px solid var(--border-subtle);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 1rem 2rem;
		max-width: 80rem;
		min-height: 3.5rem;
		margin-inline: auto;
		padding-inline: 1.5rem;
	}
	.lockup {
		display: inline-flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.25rem;
		font-size: 1rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--text-primary);
		text-decoration: none;
		white-space: nowrap;
	}
	.lockup b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	.links {
		display: flex;
		gap: 1.5rem;
		margin-inline-start: auto;
	}
	.links :global(a),
	.door {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-decoration: none;
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.door {
		color: var(--text-body);
	}
	.links :global(a:hover),
	.door:hover,
	.door[aria-current='page'] {
		color: var(--text-primary);
	}
	.doors {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		margin-inline-start: auto;
	}
	.links + .doors {
		margin-inline-start: 0;
	}
	/* The gold door into the reader: a raised key that sets down when pressed. */
	.reader {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.25rem;
		padding: 0 0.875rem;
		border-radius: 7px;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		text-decoration: none;
		white-space: nowrap;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.4),
			inset 0 -1px 0 rgba(0, 0, 0, 0.18),
			0 1px 2px rgba(0, 0, 0, 0.6),
			0 8px 24px -8px rgba(212, 163, 89, 0.45);
		transition:
			background-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out),
			box-shadow 0.15s var(--ease-out);
	}
	.reader:hover {
		background: var(--gold-pale);
		transform: translateY(-1px);
	}
	.reader:active {
		transform: translateY(1px);
		box-shadow:
			inset 0 1px 2px rgba(0, 0, 0, 0.3),
			0 1px 1px rgba(0, 0, 0, 0.6);
	}
	@media (max-width: 52rem) {
		.links {
			display: none;
		}
		.links + .doors {
			margin-inline-start: auto;
		}
	}
	@media (max-width: 36rem) {
		.bar {
			gap: 0.5rem;
			padding-inline: 1rem;
		}
		.doors {
			gap: 0.75rem;
		}
	}
	/* The smallest phones keep both doors by dropping the wordmark beside the mark. */
	@media (max-width: 24rem) {
		.lockup span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	@media (pointer: coarse) {
		.lockup,
		.links :global(a),
		.door,
		.reader {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.links :global(a),
		.door,
		.reader {
			transition: none;
		}
	}
</style>
