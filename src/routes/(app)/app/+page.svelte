<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Mark from '#lib/components/Mark.svelte';
	import { placeHref } from '#lib/bible.js';
	import { lastPlace, loadPrefs } from '#lib/prefs.js';

	// Open where this browser last left off, or at the beginning.
	onMount(() => {
		const place = lastPlace(loadPrefs());
		goto(place ? placeHref(place) : '/app/genesis/1', { replace: true });
	});
</script>

<svelte:head>
	<title>Reader — scripture.works</title>
</svelte:head>

<main class="opening">
	<Mark size={28} />
	<p>Opening the reader…</p>
	<a href="/app/genesis/1">Start at Genesis 1</a>
</main>

<style>
	.opening {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.75rem;
		min-height: 100dvh;
		text-align: center;
	}
	p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.125rem;
		color: var(--text-body);
	}
	a {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-underline-offset: 3px;
	}
</style>
