<script lang="ts">
	import { page } from '$app/state';
	import ShareMeta from '#lib/components/ShareMeta.svelte';
	import Discover from '#lib/components/plans/Discover.svelte';
	import { shelfFrom } from '#lib/plans/nav.js';

	const shelf = $derived(shelfFrom(page.url.searchParams.get('shelf')));
</script>

<ShareMeta
	title="Reading plans"
	description="Plans for reading the whole Bible, the New or Old Testament, or one part of it, at a pace you set. Free, with nothing to install."
	path="/app/plans/discover"
/>

<Discover {shelf} />
