<script lang="ts">
	let {
		message = 'Sign in to save reading progress and plans.',
		next = '/app'
	}: {
		message?: string;
		next?: string;
	} = $props();

	const href = $derived(`/login?next=${encodeURIComponent(next)}`);
</script>

<p class="signin-prompt" role="status">
	<span>{message}</span>
	<a {href} data-sveltekit-reload>Sign in</a>
</p>

<style>
	.signin-prompt {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	a {
		color: var(--accent-gold);
		text-decoration: none;
		font-weight: 500;
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
