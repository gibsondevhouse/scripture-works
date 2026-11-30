<script lang="ts">
	import ShareMeta from '#lib/components/ShareMeta.svelte';
	import EchoesTimeline from '#lib/components/echoes/EchoesTimeline.svelte';
</script>

<ShareMeta
	title="Scripture Echoes"
	description="One verse traced through the passages that quote it, allude to it, parallel it or see it fulfilled, book by book."
	path="/app/echoes"
/>

<main class="canvas" id="main">
	<EchoesTimeline />
</main>
