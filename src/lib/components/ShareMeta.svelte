<script lang="ts">
	// The page's title, description and the tags a link preview is drawn from (Messages, WhatsApp,
	// Slack and the like). Only public pages use the preview tags; a reader's own pages say noindex.
	let {
		title,
		fullTitle,
		description,
		summary = description,
		path,
		share = true
	}: {
		/** The page's own name; " — scripture.works" is added. */
		title: string;
		/** The whole title, for a page that words it its own way (the home page). */
		fullTitle?: string;
		description?: string;
		/** A shorter description for link previews; the description by default. */
		summary?: string;
		/** The canonical path, from the root. */
		path?: string;
		/** False for pages that belong to one reader: no preview, and kept out of search. */
		share?: boolean;
	} = $props();

	const full = $derived(fullTitle ?? `${title} — scripture.works`);
	const shareTitle = $derived(fullTitle ?? title);
	const url = $derived(path ? `https://scripture.works${path}` : null);
	const image = 'https://scripture.works/brand/og-image.png';
</script>

<svelte:head>
	<title>{full}</title>
	{#if description}
		<meta name="description" content={description} />
	{/if}
	{#if !share}
		<meta name="robots" content="noindex" />
	{:else}
		{#if url}
			<link rel="canonical" href={url} />
			<meta property="og:url" content={url} />
		{/if}
		<meta property="og:title" content={shareTitle} />
		{#if summary}
			<meta property="og:description" content={summary} />
			<meta name="twitter:description" content={summary} />
		{/if}
		<meta property="og:type" content="website" />
		<meta property="og:site_name" content="scripture.works" />
		<meta property="og:image" content={image} />
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
		<meta property="og:image:alt" content="scripture.works — A quiet workspace for deep Bible study." />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={shareTitle} />
		<meta name="twitter:image" content={image} />
	{/if}
</svelte:head>
