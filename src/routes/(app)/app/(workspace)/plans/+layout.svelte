<script lang="ts">
	import PlansWorkspace from '#lib/components/plans/PlansWorkspace.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<PlansWorkspace>{@render children()}</PlansWorkspace>
