<script lang="ts">
	import WorkspaceShell from '#lib/components/app/WorkspaceShell.svelte';
	import type { LayoutProps } from './$types';

	// The reader, Plans and the Echoes timeline share one frame, kept on screen between them.
	let { children }: LayoutProps = $props();
</script>

<WorkspaceShell>{@render children()}</WorkspaceShell>
