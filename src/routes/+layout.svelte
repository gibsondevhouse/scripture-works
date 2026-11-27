<script lang="ts">
	// Shared by the landing site, the reader and the error page: brand tokens and typefaces only.
	// Each surface brings its own stylesheet from its route group, (site) or (app).
	import '#lib/styles/foundation.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
