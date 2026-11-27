<script lang="ts">
	// The reader. It loads none of the landing page's styles, and its links back to the site
	// carry data-sveltekit-reload, so leaving the reader is a full page load.
	import '#lib/styles/app.css';
	import { vault } from '#lib/stores/vault.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	$effect(() => {
		void vault.sync(data.user?.id ?? null);
	});
</script>

<div class="app">{@render children()}</div>
