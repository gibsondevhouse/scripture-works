<script lang="ts">
	import { page } from '$app/state';
	import ShareMeta from '#lib/components/ShareMeta.svelte';
	import PlanBuilder from '#lib/components/plans/PlanBuilder.svelte';
	import { templateFrom } from '#lib/plans/nav.js';

	// ?from=<library plan> starts the builder filled in from that plan.
	const from = $derived(templateFrom(page.url.searchParams.get('from')));
</script>

<ShareMeta title="Create a plan" share={false} />

{#key from}
	<PlanBuilder {from} />
{/key}
