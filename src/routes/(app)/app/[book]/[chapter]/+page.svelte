<script lang="ts">
	import AppWorkspace from '#lib/components/app/AppWorkspace.svelte';
	import { bookBySlug, placeLabel } from '#lib/bible.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const book = $derived(bookBySlug(data.slug)!);
	const label = $derived(placeLabel({ book, chapter: data.chapter }));
	const firstLine = $derived((data.text.bsb?.[0] ?? '').slice(0, 150));
</script>

<svelte:head>
	<title>{label} — scripture.works</title>
	<meta
		name="description"
		content="{label} in the Berean Standard Bible beside the King James, four more English texts and the {book.testament ===
		'OT'
			? 'Hebrew'
			: 'Greek'}. {firstLine}"
	/>
	<link rel="canonical" href="https://scripture.works/app/{data.slug}/{data.chapter}" />
</svelte:head>

<AppWorkspace
	{book}
	chapter={data.chapter}
	verse={data.verse}
	verses={data.verses}
	text={data.text}
	layout={data.layout}
/>
