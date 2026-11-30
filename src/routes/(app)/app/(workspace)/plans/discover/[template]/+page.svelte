<script lang="ts">
	import ShareMeta from '#lib/components/ShareMeta.svelte';
	import TemplatePage from '#lib/components/plans/TemplatePage.svelte';
	import { templateById } from '#lib/plans/catalog.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Public: a link to a library plan previews with its own name and description.
	const template = $derived(templateById(data.templateId)!);
</script>

<ShareMeta
	title="{template.title}: a reading plan"
	description="{template.blurb} {template.description}"
	path="/app/plans/discover/{template.id}"
/>

<!-- A fresh form for each plan, so a start date or name chosen on one doesn't carry to the next. -->
{#key template.id}
	<TemplatePage id={template.id} />
{/key}
