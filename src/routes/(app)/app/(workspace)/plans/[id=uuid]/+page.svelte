<script lang="ts">
	import { page } from '$app/state';
	import ShareMeta from '#lib/components/ShareMeta.svelte';
	import PlanView from '#lib/components/plans/PlanView.svelte';

	// A plan belongs to one reader. Its name is private (encrypted in the browser), so the page title
	// never carries it, and the page is kept out of search and link previews.
	const id = $derived((page.params.id ?? '').toLowerCase());
</script>

<ShareMeta title="Your plan" share={false} />

{#key id}
	<PlanView {id} />
{/key}
