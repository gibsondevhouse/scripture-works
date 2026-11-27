<script lang="ts">
	import { page } from '$app/state';
	import Mark from '#lib/components/Mark.svelte';

	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? 'Not found' : 'Something went wrong'} — scripture.works</title>
</svelte:head>

<main class="error">
	<a class="brand" href="/" data-sveltekit-reload><Mark size={24} /><span>scripture<b>.works</b></span></a>
	<h1>{missing ? 'This page is not here.' : 'Something went wrong.'}</h1>
	<p>{page.error?.message ?? (missing ? 'The address may be mistyped.' : 'Please try again in a moment.')}</p>
	<div class="actions">
		<a class="button" href="/app" data-sveltekit-reload>Open the reader</a>
		<a class="plain" href="/" data-sveltekit-reload>Home</a>
	</div>
</main>

<style>
	.error {
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 1rem;
		max-width: 34rem;
		min-height: 100dvh;
		margin: 0 auto;
		padding: 2rem 1.5rem;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 1.5rem;
		font-size: 0.9375rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--text-primary);
		text-decoration: none;
	}
	.brand b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	h1 {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(2rem, 5vw, 2.75rem);
		font-weight: 400;
		line-height: 1.1;
		letter-spacing: -0.02em;
		color: var(--text-primary);
	}
	p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.1875rem;
		line-height: 1.5;
		color: var(--text-body);
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		margin-top: 0.75rem;
	}
	.button {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 1.25rem;
		border-radius: 8px;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-size: 0.9375rem;
		font-weight: 600;
		text-decoration: none;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.4),
			inset 0 -1px 0 rgba(0, 0, 0, 0.18),
			0 1px 2px rgba(0, 0, 0, 0.6);
		transition:
			background-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	.button:hover {
		background: var(--gold-pale);
		transform: translateY(-1px);
	}
	.button:active {
		transform: translateY(1px);
	}
	.plain {
		font-size: 0.875rem;
		color: var(--text-secondary);
		text-underline-offset: 3px;
	}
	.plain:hover {
		color: var(--text-primary);
	}
</style>
