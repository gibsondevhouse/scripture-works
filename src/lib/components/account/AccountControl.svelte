<script lang="ts">
	let {
		user,
		next = '/app'
	}: {
		user: App.Locals['user'];
		next?: string;
	} = $props();

	const loginHref = $derived(`/login?next=${encodeURIComponent(next)}`);
</script>

<div class="account-foot">
	{#if user}
		<p class="signed-in">
			<span class="email" title={user.email}>{user.email}</span>
		</p>
		<div class="links">
			<a href="/account">Account</a>
			<form method="POST" action="/account?/signOut">
				<button type="submit">Sign out</button>
			</form>
		</div>
	{:else}
		<p class="signed-out">
			No account needed to read.
			<a href={loginHref} data-sveltekit-reload>Sign in</a> to keep your place.
		</p>
	{/if}
</div>

<style>
	.account-foot {
		margin-top: auto;
		padding: 0.625rem 0.5rem 0.25rem;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		line-height: 1.45;
		color: var(--text-secondary);
	}
	.signed-out,
	.signed-in {
		margin: 0;
	}
	.email {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-primary);
		font-weight: 500;
	}
	.links {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.25rem;
	}
	a,
	button {
		color: var(--accent-gold);
		text-decoration: none;
		background: none;
		border: 0;
		padding: 0;
		font: inherit;
		cursor: pointer;
	}
	a:hover,
	button:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
