<script lang="ts">
	// The public site: the landing page and the sign-in door. It never runs the reader itself;
	// every link into /app carries data-sveltekit-reload, so the reader starts as its own page.
	import '#lib/styles/site.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="site">{@render children()}</div>
