<script lang="ts">
	import { vault } from '#lib/stores/vault.svelte.js';

	// The one way to your account from inside the workspace (CC-002-03). In the sidebar it is a row at
	// the foot; in the top bar it is a key. Both open the same small menu, set against the control that
	// opened it. Signed out, the sidebar row goes straight to sign-in.
	let {
		user,
		next = '/app',
		variant
	}: {
		user: App.Locals['user'];
		/** Where sign-in returns to. */
		next?: string;
		variant: 'row' | 'key';
	} = $props();

	const id = $props.id();
	const menuId = `account-menu-${id}`;
	const loginHref = $derived(`/login?next=${encodeURIComponent(next)}`);
	const initial = $derived((user?.name?.trim() || user?.email || '?').charAt(0).toUpperCase());

	let trigger = $state<HTMLElement>();
	let menu = $state<HTMLElement>();
	let leaving = $state(false);

	// Placed against its trigger: above the sidebar row, below the bar's key.
	function place(event: ToggleEvent) {
		if (event.newState !== 'open' || !trigger || !menu) return;
		const r = trigger.getBoundingClientRect();
		const gap = 6;
		if (variant === 'row') {
			menu.style.left = `${r.left}px`;
			menu.style.width = `${Math.max(r.width, 14 * 16)}px`;
			menu.style.top = 'auto';
			menu.style.bottom = `${innerHeight - r.top + gap}px`;
		} else {
			menu.style.left = 'auto';
			menu.style.right = `${Math.max(8, innerWidth - r.right)}px`;
			menu.style.top = `${r.bottom + gap}px`;
			menu.style.bottom = 'auto';
		}
	}

	// The notes key leaves this device before the session does, as on the Account page.
	async function signOut(event: SubmitEvent) {
		event.preventDefault();
		if (leaving) return;
		leaving = true;
		const form = event.currentTarget as HTMLFormElement;
		await vault.lock().catch(() => {});
		form.submit();
	}
</script>

{#if variant === 'row' && !user}
	<a class="row" href={loginHref} data-sveltekit-reload>
		<span class="disc" aria-hidden="true">
			<svg viewBox="0 0 16 16" fill="none">
				<circle cx="8" cy="5.75" r="2.75" stroke="currentColor" stroke-width="1.25" /><path
					d="M2.75 13.5c.75-2.5 2.75-3.75 5.25-3.75s4.5 1.25 5.25 3.75"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
				/>
			</svg>
		</span>
		<span class="who">
			<b>Sign in</b>
			<small>No account needed to read</small>
		</span>
	</a>
{:else}
	<button
		bind:this={trigger}
		type="button"
		class={variant}
		popovertarget={menuId}
		aria-haspopup="true"
		aria-label={variant === 'key' ? (user ? `Account: ${user.email}` : 'Sign in') : undefined}
	>
		{#if variant === 'row' && user}
			<span class="disc" aria-hidden="true">{initial}</span>
			<span class="who">
				<b title={user.email}>{user.email}</b>
				<small>Account</small>
			</span>
			<svg class="updown" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path
					d="m5.5 6.5 2.5-2.5 2.5 2.5M5.5 9.5 8 12l2.5-2.5"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		{:else if user}
			<span class="disc small" aria-hidden="true">{initial}</span>
		{:else}
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<circle cx="8" cy="5.75" r="2.75" stroke="currentColor" stroke-width="1.25" /><path
					d="M2.75 13.5c.75-2.5 2.75-3.75 5.25-3.75s4.5 1.25 5.25 3.75"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
				/>
			</svg>
		{/if}
	</button>

	<div class="menu" id={menuId} popover bind:this={menu} ontoggle={place}>
		{#if user}
			<p class="signed-in">Signed in as <b title={user.email}>{user.email}</b></p>
			<ul>
				<li><a href="/account" data-sveltekit-reload>Account</a></li>
				<li><a href="/privacy" data-sveltekit-reload>Privacy</a></li>
			</ul>
			<form method="POST" action="/account?/signOut" onsubmit={signOut}>
				<button type="submit" disabled={leaving}>{leaving ? 'Signing out…' : 'Sign out'}</button>
			</form>
		{:else}
			<p class="signed-in">No account needed to read. Sign in to keep your place, plans and notes.</p>
			<ul>
				<li><a class="lit" href={loginHref} data-sveltekit-reload>Sign in</a></li>
				<li><a href="/privacy" data-sveltekit-reload>Privacy</a></li>
			</ul>
		{/if}
	</div>
{/if}

<style>
	/* ---------- the sidebar row ---------- */
	.row {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0.375rem 0.5rem;
		border-radius: 6px;
		color: var(--text-secondary);
		text-align: start;
		text-decoration: none;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.row:hover,
	.row:has(+ .menu:popover-open) {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.row:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.who {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.3;
	}
	.who b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.who small {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.disc {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 50%;
		background: var(--bg-raised);
		box-shadow: inset 0 1px 0 var(--edge-light);
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text-primary);
	}
	.disc.small {
		width: 1.5rem;
		height: 1.5rem;
		font-size: 0.6875rem;
	}
	.disc svg,
	.key svg,
	.updown {
		flex: none;
		width: 1rem;
		height: 1rem;
	}
	.updown {
		color: var(--text-secondary);
	}

	/* ---------- the bar's key ---------- */
	.key {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-raised);
		color: var(--text-body);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.key:hover,
	.key:has(+ .menu:popover-open) {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.key:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	.key .disc.small {
		border: 0;
		background: none;
		box-shadow: none;
	}

	/* ---------- the menu ---------- */
	.menu {
		position: fixed;
		inset: auto;
		width: 15rem;
		max-width: calc(100vw - 1rem);
		margin: 0;
		padding: 0.375rem;
		border: 1px solid var(--border-strong);
		border-radius: 10px;
		background: var(--bg-surface);
		color: var(--text-secondary);
		box-shadow:
			inset 0 1px 0 var(--edge-light),
			0 1px 2px rgba(0, 0, 0, 0.5),
			0 16px 40px -8px rgba(0, 0, 0, 0.7);
		opacity: 0;
		transform: translateY(-3px) scale(0.98);
		transition:
			opacity 0.16s var(--ease-out),
			transform 0.16s var(--ease-out),
			overlay 0.16s allow-discrete,
			display 0.16s allow-discrete;
	}
	.menu:popover-open {
		opacity: 1;
		transform: none;
	}
	@starting-style {
		.menu:popover-open {
			opacity: 0;
			transform: translateY(-3px) scale(0.98);
		}
	}
	.signed-in {
		margin: 0;
		padding: 0.375rem 0.5rem 0.5rem;
		font-size: 0.75rem;
		line-height: 1.45;
	}
	.signed-in b {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
		color: var(--text-primary);
	}
	ul {
		display: grid;
		gap: 1px;
		margin: 0;
		padding: 0.25rem 0;
		border-top: 1px solid var(--border-subtle);
		list-style: none;
	}
	.menu a,
	.menu form button {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 2rem;
		padding: 0 0.5rem;
		border: 0;
		border-radius: 6px;
		background: none;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-body);
		text-align: start;
		text-decoration: none;
		cursor: pointer;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.menu a:hover,
	.menu form button:hover:not(:disabled) {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.menu a.lit {
		color: var(--gold-pale);
	}
	.menu form {
		padding-top: 0.25rem;
		border-top: 1px solid var(--border-subtle);
	}
	.menu form button:disabled {
		color: var(--text-secondary);
		cursor: default;
	}
	@media (pointer: coarse) {
		.key {
			width: 2.75rem;
			height: 2.75rem;
		}
		.menu a,
		.menu form button {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.menu {
			transition: none;
		}
	}
</style>
